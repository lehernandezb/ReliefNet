import { useState } from 'react'
import { api } from '../../api/client'
import DataTable from '../../components/DataTable'
import Page, { Section } from '../../components/Page'
import StatusBadge from '../../components/StatusBadge'
import { useApi } from '../../hooks/useApi'
import MedicalPanel from './MedicalPanel'

// 'Admitted' is only set by the Admit dropdown (admit endpoint), so it isn't offered here
const STATUSES = ['Missing', 'Located', 'Evacuated']

export default function Victims() {
  const [emergencyId, setEmergencyId] = useState('')
  const victims = useApi(emergencyId ? `/victims?emergencyId=${emergencyId}` : '/victims')
  // Unfiltered list, so the add form knows every person who is already a victim
  const allVictims = useApi('/victims')
  const emergencies = useApi('/emergencies')
  const facilities = useApi('/facilities')
  const [error, setError] = useState('')
  const [medicalFor, setMedicalFor] = useState(null) // victim whose medical panel is open

  // Every row action: call the API, show any error, then reload victims and facility space
  async function run(action) {
    setError('')
    try {
      await action()
      victims.reload()
      facilities.reload()
    } catch (e) {
      setError(e.message)
    }
  }

  const setStatus = (personId, evacStatus) => run(() => api.patch(`/victims/${personId}`, { evacStatus }))
  const admit = (personId, facilityId) => run(() => api.post(`/victims/${personId}/admit`, { facilityId: Number(facilityId) }))
  const discharge = (personId) => run(() => api.post(`/victims/${personId}/discharge`))

  const list = victims.data

  return (
    <Page
      title="Victims"
      tint="#a3242b"
      sub="People affected by an emergency: where they were last seen, which zone they are in, and whether they have been found."
      stats={[
        ['Victims', list?.length],
        ['Missing', list?.filter((v) => v.Evac_Status === 'Missing').length],
        ['Evacuated', list?.filter((v) => v.Evac_Status === 'Evacuated').length],
        ['Admitted', list?.filter((v) => v.Evac_Status === 'Admitted').length],
      ]}
      sections={[
        ['list', 'All victims'],
        ['add', 'Add a victim'],
      ]}
    >
      <Section id="list" title="All victims">
        <div className="row" style={{ marginBottom: 12 }}>
          <label>
            Emergency
            <select value={emergencyId} onChange={(e) => setEmergencyId(e.target.value)}>
              <option value="">All emergencies</option>
              {emergencies.data?.map((e) => <option key={e.Emergency_ID} value={e.Emergency_ID}>{e.Name}</option>)}
            </select>
          </label>
        </div>
        {error && <p className="error">{error}</p>}
        <DataTable
          rows={list}
          empty="No victims for this emergency."
          columns={[
            { key: 'Name', label: 'Name', render: (v) => <span className="primary">{v.Name}</span> },
            {
              key: 'Evac_Status', label: 'Status', render: (v) =>
                v.Evac_Status === 'Admitted' ? (
                  <StatusBadge value="Admitted" />
                ) : (
                  <select value={v.Evac_Status} onChange={(e) => setStatus(v.Person_ID, e.target.value)}>
                    {STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                ),
            },
            { key: 'Last_Known_Loc', label: 'Last known location', render: (v) => v.Last_Known_Loc || <span className="muted">Unknown</span> },
            { key: 'Emergency_Name', label: 'Emergency', render: (v) => v.Emergency_Name || <span className="muted">None</span> },
            { key: 'Zone_Name', label: 'Zone', render: (v) => (v.Zone_Name ? `${v.Zone_No}. ${v.Zone_Name}` : <span className="muted">None</span>) },
            { key: 'Facility_Name', label: 'Facility', render: (v) => v.Facility_Name || <span className="muted">Not admitted</span> },
            {
              key: 'admit', label: '', render: (v) => {
                // Only facilities with space, and not the one they're already in
                const options = (facilities.data || []).filter((f) => f.Spaces_Left > 0 && f.Facility_ID !== v.Facility_ID)
                return (
                  <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                    <select value="" onChange={(e) => admit(v.Person_ID, e.target.value)} disabled={options.length === 0}>
                      <option value="" disabled>{v.Facility_ID ? 'Move to…' : 'Admit to…'}</option>
                      {options.map((f) => (
                        <option key={f.Facility_ID} value={f.Facility_ID}>{f.Name} ({f.Spaces_Left} left)</option>
                      ))}
                    </select>
                    {v.Facility_ID && <button className="small secondary" onClick={() => discharge(v.Person_ID)}>Discharge</button>}
                    <button className="small secondary" onClick={() => setMedicalFor(v)}>Medical</button>
                    {v.Facility_ID && <button className="small secondary" onClick={() => window.confirm(`Discharge ${v.Name} from ${v.Facility_Name}?`) && discharge(v.Person_ID)}>Discharge</button>}
                  </div>
                )
              },
            },
          ]}
        />
        {medicalFor && (
          <div style={{ marginTop: 16 }}>
            <MedicalPanel key={medicalFor.Person_ID} person={medicalFor} onClose={() => setMedicalFor(null)} />
          </div>
        )}
      </Section>

      <Section id="add" title="Add a victim" note="Register someone new, or mark a volunteer as a victim too (a person can be both).">
        <AddVictimForm
          emergencies={emergencies.data || []}
          victims={allVictims.data || []}
          onAdded={() => {
            victims.reload()
            allVictims.reload()
          }}
        />
      </Section>
    </Page>
  )
}

function AddVictimForm({ emergencies, victims, onAdded }) {
  const empty = { mode: 'new', personId: '', firstName: '', lastName: '', dob: '', phone: '', address: '', lastKnownLoc: '', emergencyId: '', zoneNo: '', evacStatus: 'Missing' }
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  // Zones belong to an emergency (weak entity), so only load them once one is picked
  const emergency = useApi(form.emergencyId ? `/emergencies/${form.emergencyId}` : null)
  const zones = form.emergencyId ? emergency.data?.zones || [] : []

  // Volunteers who aren't victims yet can be marked as victims (overlapping specialization)
  const volunteers = useApi('/volunteers')
  const victimIds = new Set(victims.map((v) => v.Person_ID))
  const candidates = (volunteers.data || []).filter((v) => !victimIds.has(v.Person_ID))

  async function submit(e) {
    e.preventDefault()
    setError('')
    const victim = {
      evacStatus: form.evacStatus,
      lastKnownLoc: form.lastKnownLoc || undefined,
      emergencyId: form.emergencyId ? Number(form.emergencyId) : undefined,
      zoneNo: form.zoneNo ? Number(form.zoneNo) : undefined,
    }
    try {
      if (form.mode === 'new') {
        const { firstName, lastName, dob, phone, address } = form
        await api.post('/victims', { firstName, lastName, dob: dob || undefined, phone: phone || undefined, address: address || undefined, ...victim })
      } else {
        await api.post(`/victims/${form.personId}`, victim)
      }
      setForm(empty)
      onAdded()
      volunteers.reload()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <div className="row">
        <label className="option">
          <input type="radio" name="mode" checked={form.mode === 'new'} onChange={() => setForm({ ...form, mode: 'new' })} />
          New person
        </label>
        <label className="option">
          <input type="radio" name="mode" checked={form.mode === 'existing'} onChange={() => setForm({ ...form, mode: 'existing' })} />
          Existing volunteer
        </label>
      </div>

      {form.mode === 'new' ? (
        <>
          <div className="row">
            <label>First name<input value={form.firstName} onChange={set('firstName')} required /></label>
            <label>Last name<input value={form.lastName} onChange={set('lastName')} required /></label>
            <label>Date of birth<input type="date" value={form.dob} onChange={set('dob')} /></label>
          </div>
          <div className="row">
            <label>Phone<input value={form.phone} onChange={set('phone')} /></label>
            <label>Home address<input value={form.address} onChange={set('address')} /></label>
          </div>
        </>
      ) : (
        <label>
          Volunteer
          <select value={form.personId} onChange={set('personId')} required>
            <option value="" disabled>{candidates.length ? 'Choose a volunteer…' : 'Every volunteer is already a victim'}</option>
            {candidates.map((v) => <option key={v.Person_ID} value={v.Person_ID}>{v.Name}</option>)}
          </select>
        </label>
      )}

      <div className="row">
        <label>
          Emergency
          <select value={form.emergencyId} onChange={(e) => setForm({ ...form, emergencyId: e.target.value, zoneNo: '' })}>
            <option value="">None</option>
            {emergencies.map((e) => <option key={e.Emergency_ID} value={e.Emergency_ID}>{e.Name}</option>)}
          </select>
        </label>
        <label>
          Evacuation zone
          <select value={form.zoneNo} onChange={set('zoneNo')} disabled={!form.emergencyId}>
            <option value="">{form.emergencyId ? 'None' : 'Pick an emergency first'}</option>
            {zones.map((z) => <option key={z.Zone_No} value={z.Zone_No}>{z.Zone_No}. {z.Name} ({z.Status})</option>)}
          </select>
        </label>
        <label>
          Status
          <select value={form.evacStatus} onChange={set('evacStatus')}>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
      </div>
      <label>Last known location<input value={form.lastKnownLoc} onChange={set('lastKnownLoc')} placeholder="e.g. 30 9 Ave SE" /></label>

      {error && <p className="error">{error}</p>}
      <div><button type="submit">Add victim</button></div>
    </form>
  )
}
