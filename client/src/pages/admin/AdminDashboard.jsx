import { useState } from 'react'
import { api } from '../../api/client'
import DataTable from '../../components/DataTable'
import Page from '../../components/Page'
import StatusBadge from '../../components/StatusBadge'
import { useApi } from '../../hooks/useApi'

const TABS = ['Agencies', 'Responders', 'Teams', 'Resources', 'Facilities']

export default function AdminDashboard() {
  const [tab, setTab] = useState('Agencies')

  return (
    <Page
      title="Administration"
      tint="#3d5fc4"
      sub="Agencies, response teams, resources and facilities registered in ReliefNet."
      tabs={
        <div className="tabbar" role="tablist">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={t === tab} className="tab" onClick={() => setTab(t)}>{t}</button>
          ))}
        </div>
      }
    >
      <h2 className="sr-only">{tab}</h2>
      {tab === 'Agencies' && <AgenciesTab />}
      {tab === 'Responders' && <RespondersTab />}
      {tab === 'Teams' && <TeamsTab />}
      {tab === 'Resources' && <ResourcesTab />}
      {tab === 'Facilities' && <FacilitiesTab />}
    </Page>
  )
}

function AgenciesTab() {
  const agencies = useApi('/agencies')
  const empty = { name: '', type: '', contact: '' }
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [edit, setEdit] = useState(empty)
  const [confirmingId, setConfirmingId] = useState(null)
  const [tableError, setTableError] = useState('')
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })
  const setE = (field) => (e) => setEdit({ ...edit, [field]: e.target.value })

  async function add(e) {
    e.preventDefault()
    setError('')
    try {
      await api.post('/agencies', form)
      setForm(empty)
      agencies.reload()
    } catch (err) {
      setError(err.message)
    }
  }

  function startEdit(a) {
    setTableError('')
    setConfirmingId(null)
    setEditingId(a.Agency_ID)
    setEdit({ name: a.Name || '', type: a.Type || '', contact: a.Contact || '' })
  }

  async function save(id) {
    setTableError('')
    try {
      await api.patch(`/agencies/${id}`, edit)
      setEditingId(null)
      agencies.reload()
    } catch (err) {
      setTableError(err.message)
    }
  }

  async function remove(a) {
    setTableError('')
    try {
      await api.del(`/agencies/${a.Agency_ID}`)
      setConfirmingId(null)
      agencies.reload()
    } catch (err) {
      setConfirmingId(null)
      setTableError(`${a.Name}: ${err.message}`)
    }
  }

  const editing = (a) => editingId === a.Agency_ID

  return (
    <>
      <form className="card row" onSubmit={add} aria-label="Add an agency">
        <input placeholder="Agency name" value={form.name} onChange={set('name')} required />
        <input placeholder="Type (Fire, EMS…)" value={form.type} onChange={set('type')} />
        <input placeholder="Contact" value={form.contact} onChange={set('contact')} />
        <button type="submit">Add agency</button>
        {error && <p className="error">{error}</p>}
      </form>

      {tableError && <p className="error">{tableError}</p>}
      <DataTable rows={agencies.data} columns={[
        { key: 'Agency_ID', label: 'ID' },
        { key: 'Name', label: 'Name', render: (a) => editing(a)
          ? <input value={edit.name} onChange={setE('name')} required />
          : <span className="primary">{a.Name}</span> },
        { key: 'Type', label: 'Type', render: (a) => editing(a)
          ? <input value={edit.type} onChange={setE('type')} />
          : a.Type },
        { key: 'Contact', label: 'Contact', render: (a) => editing(a)
          ? <input value={edit.contact} onChange={setE('contact')} />
          : a.Contact },
        { key: 'Responders', label: 'Responders' },
        { key: 'Teams', label: 'Teams' },
        { key: 'Resources', label: 'Resources' },
        { key: 'actions', label: '', render: (a) => {
          if (editing(a)) {
            return (
              <span className="actions">
                <button className="small" onClick={() => save(a.Agency_ID)}>Save</button>
                <button className="small secondary" onClick={() => setEditingId(null)}>Cancel</button>
              </span>
            )
          }
          if (confirmingId === a.Agency_ID) {
            return (
              <span className="actions">
                <span>
                  Delete {a.Name}?
                  {a.Responders > 0 && ` ${a.Responders} responder${a.Responders === 1 ? '' : 's'} will have no agency.`}
                </span>
                <button className="small" onClick={() => remove(a)}>Yes</button>
                <button className="small secondary" onClick={() => setConfirmingId(null)}>No</button>
              </span>
            )
          }
          return (
            <span className="actions">
              <button className="small secondary" onClick={() => startEdit(a)}>Edit</button>
              <button className="small secondary" onClick={() => { setTableError(''); setConfirmingId(a.Agency_ID) }}>Delete</button>
            </span>
          )
        } },
      ]} />
    </>
  )
}

function RespondersTab() {
  const responders = useApi('/responders')
  const agencies = useApi('/agencies')
  const empty = { firstName: '', lastName: '', phone: '', email: '', certification: '', rankTitle: '', agencyId: '' }
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  async function add(e) {
    e.preventDefault()
    setError('')
    try {
      await api.post('/responders', { ...form, agencyId: Number(form.agencyId) })
      setForm(empty)
      responders.reload()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <form className="card row" onSubmit={add} aria-label="Add a responder">
        <input placeholder="First name" value={form.firstName} onChange={set('firstName')} required />
        <input placeholder="Last name" value={form.lastName} onChange={set('lastName')} required />
        <input placeholder="Phone" value={form.phone} onChange={set('phone')} />
        <input type="email" placeholder="Email" value={form.email} onChange={set('email')} />
        <input placeholder="Certification" value={form.certification} onChange={set('certification')} />
        <input placeholder="Rank" value={form.rankTitle} onChange={set('rankTitle')} />
        <select value={form.agencyId} onChange={set('agencyId')} required>
          <option value="">Agency…</option>
          {(agencies.data || []).map((a) => <option key={a.Agency_ID} value={a.Agency_ID}>{a.Name}</option>)}
        </select>
        <button type="submit">Add responder</button>
        {error && <p className="error">{error}</p>}
      </form>
      <DataTable rows={responders.data} columns={[
        { key: 'name', label: 'Name', render: (r) => <span className="primary">{r.First_Name} {r.Last_Name}</span> },
        { key: 'Rank_Title', label: 'Rank' },
        { key: 'Certification', label: 'Certification' },
        { key: 'Agency_Name', label: 'Agency' },
        { key: 'Teams', label: 'Teams', render: (r) => r.Teams || '—' },
        { key: 'Email', label: 'Email' },
      ]} />
    </>
  )
}

function TeamsTab() {
  const teams = useApi('/teams')
  const agencies = useApi('/agencies')
  const empty = { teamName: '', specialty: '', agencyId: '', location: '', latitude: '', longitude: '', size: '' }
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [statusError, setStatusError] = useState('')
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })
  const num = (v) => (v === '' ? null : Number(v))

  async function add(e) {
    e.preventDefault()
    setError('')
    try {
      await api.post('/teams', {
        ...form,
        agencyId: Number(form.agencyId),
        latitude: num(form.latitude),
        longitude: num(form.longitude),
        size: num(form.size),
      })
      setForm(empty)
      teams.reload()
    } catch (err) {
      setError(err.message)
    }
  }

  async function setStatus(team, status) {
    setStatusError('')
    try {
      await api.patch(`/teams/${team.Team_ID}`, { status })
      teams.reload()
    } catch (err) {
      setStatusError(`${team.Team_Name}: ${err.message}`)
    }
  }

  return (
    <>
      <form className="card row" onSubmit={add} aria-label="Add a team">
        <input placeholder="Team name" value={form.teamName} onChange={set('teamName')} required />
        <input placeholder="Specialty" value={form.specialty} onChange={set('specialty')} />
        <select value={form.agencyId} onChange={set('agencyId')} required>
          <option value="">Agency…</option>
          {(agencies.data || []).map((a) => <option key={a.Agency_ID} value={a.Agency_ID}>{a.Name}</option>)}
        </select>
        <input placeholder="Location" value={form.location} onChange={set('location')} />
        <input type="number" step="any" placeholder="Latitude" value={form.latitude} onChange={set('latitude')} />
        <input type="number" step="any" placeholder="Longitude" value={form.longitude} onChange={set('longitude')} />
        <input type="number" min="0" placeholder="Size" value={form.size} onChange={set('size')} />
        <button type="submit">Add team</button>
        {error && <p className="error">{error}</p>}
      </form>
      {statusError && <p className="error">{statusError}</p>}
      <DataTable rows={teams.data} columns={[
        { key: 'Team_Name', label: 'Team', render: (t) => (
          <button className="small secondary" onClick={() => setSelected(t)}>{t.Team_Name}</button>) },
        { key: 'Specialty', label: 'Specialty' },
        { key: 'Agency_Name', label: 'Agency' },
        { key: 'Leader_Name', label: 'Leader' },
        { key: 'Member_Count', label: 'Members' },
        { key: 'Status', label: 'Status', render: (t) => t.Status === 'Deployed'
          ? <StatusBadge value={t.Status} />
          : (
            <select value={t.Status} onChange={(e) => setStatus(t, e.target.value)}>
              <option>Available</option>
              <option>Off Duty</option>
            </select>
          ) },
        { key: 'Location', label: 'Location' },
      ]} />
      { selected && (
        <TeamMembersPanel
          key={selected.Team_ID}
          team={selected}
          onChange={teams.reload}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  )
}

function ResourcesTab() {
  const resources = useApi('/resources')
  const owners = useApi('/resource-owners')
  const empty = {
    name: '', location: '', ownerId: '', kind: 'Vehicle',
    plateNumber: '', vehicleType: '', seats: '', fuelLevel: '',
    equipmentType: '', quantity: '1', isMedical: false,
  }
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })
  const num = (v) => (v === '' ? null : Number(v))

  async function add(e) {
    e.preventDefault()
    setError('')
    const body = {
      name: form.name,
      location: form.location,
      ownerId: Number(form.ownerId),
      kind: form.kind,
    }
    if (form.kind === 'Vehicle') {
      body.vehicle = {
        plateNumber: form.plateNumber,
        vehicleType: form.vehicleType,
        seats: num(form.seats),
        fuelLevel: num(form.fuelLevel),
      }
    } else {
      body.equipment = {
        equipmentType: form.equipmentType,
        quantity: Number(form.quantity),
        isMedical: form.isMedical,
      }
    }
    try {
      await api.post('/resources', body)
      setForm(empty)
      resources.reload()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <form className="card row" onSubmit={add} aria-label="Add a resource">
        <input placeholder="Name" value={form.name} onChange={set('name')} required />
        <input placeholder="Location" value={form.location} onChange={set('location')} />
        <select value={form.ownerId} onChange={set('ownerId')} required>
          <option value="">Owner…</option>
          {(owners.data || []).map((o) => (
            <option key={o.Owner_ID} value={o.Owner_ID}>{o.Owner_Name} ({o.Owner_Type})</option>
          ))}
        </select>

        <fieldset className="row" style={{ border: 'none', padding: 0 }}>
          <legend className="sr-only">Kind</legend>
          {['Vehicle', 'Equipment'].map((k) => (
            <label key={k}>
              <input
                type="radio"
                name="kind"
                value={k}
                checked={form.kind === k}
                onChange={set('kind')}
              />{' '}
              {k}
            </label>
          ))}
        </fieldset>

        {form.kind === 'Vehicle' ? (
          <>
            <input placeholder="Plate number" value={form.plateNumber} onChange={set('plateNumber')} required />
            <input placeholder="Vehicle type" value={form.vehicleType} onChange={set('vehicleType')} />
            <input type="number" min="0" placeholder="Seats" value={form.seats} onChange={set('seats')} />
            <input type="number" min="0" max="100" placeholder="Fuel %" value={form.fuelLevel} onChange={set('fuelLevel')} />
          </>
        ) : (
          <>
            <input placeholder="Equipment type" value={form.equipmentType} onChange={set('equipmentType')} required />
            <input type="number" min="1" placeholder="Quantity" value={form.quantity} onChange={set('quantity')} />
            <label>
              <input
                type="checkbox"
                checked={form.isMedical}
                onChange={(e) => setForm({ ...form, isMedical: e.target.checked })}
              />{' '}
              Medical
            </label>
          </>
        )}

        <button type="submit">Add resource</button>
        {error && <p className="error">{error}</p>}
      </form>

      <DataTable rows={resources.data} columns={[
        { key: 'Name', label: 'Resource', render: (r) => <span className="primary">{r.Name}</span> },
        { key: 'Kind', label: 'Kind' },
        { key: 'detail', label: 'Details', render: (r) => r.Kind === 'Vehicle'
          ? `${r.Vehicle_Type}, plate ${r.Plate_Number}, fuel ${r.Fuel_Level}%`
          : `${r.Equipment_Type} × ${r.Quantity}${r.Is_Medical ? ', medical' : ''}` },
        { key: 'Owner_Name', label: 'Owner' },
        { key: 'In_Use', label: 'In use', render: (r) => (r.In_Use ? 'Yes' : 'No') },
      ]} />
    </>
  )
}

function FacilitiesTab() {
  const facilities = useApi('/facilities')
  const emergencies = useApi('/emergencies')
  const empty = {
    name: '', address: '', maxCapacity: '', currentOccupancy: '', staffNumber: '',
    emergencyId: '', zoneNo: '', kind: 'Shelter',
    isAccessible: false, hasFood: false, petFriendly: false,
    erWaitTime: '', bedsAvailable: '',
  }
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const [tableError, setTableError] = useState('')

  // Zones belong to an emergency (weak entity), so only load them once one is picked.
  // Only use the response if it is for the emergency picked now: when switching quickly,
  // an older, slower response could otherwise show the previous emergency's zones.
  const emergency = useApi(form.emergencyId ? `/emergencies/${form.emergencyId}` : null)
  const zones = emergency.data && String(emergency.data.Emergency_ID) === form.emergencyId
    ? emergency.data.zones || []
    : []
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })
  const check = (field) => (e) => setForm({ ...form, [field]: e.target.checked })
  const num = (v) => (v === '' ? null : Number(v))

  async function add(e) {
    e.preventDefault()
    setError('')
    const body = {
      name: form.name,
      address: form.address,
      maxCapacity: num(form.maxCapacity),
      currentOccupancy: num(form.currentOccupancy),
      staffNumber: num(form.staffNumber),
      emergencyId: num(form.emergencyId),
      zoneNo: num(form.zoneNo),
      kind: form.kind,
    }
    if (form.kind === 'Shelter') {
      body.shelter = {
        isAccessible: form.isAccessible,
        hasFood: form.hasFood,
        petFriendly: form.petFriendly,
      }
    } else {
      body.hospital = {
        erWaitTime: num(form.erWaitTime),
        bedsAvailable: num(form.bedsAvailable),
      }
    }
    try {
      await api.post('/facilities', body)
      setForm(empty)
      facilities.reload()
    } catch (err) {
      setError(err.message)
    }
  }

  async function adjust(id, delta) {
    setTableError('')
    try {
      await api.patch(`/facilities/${id}/occupancy`, { delta })
      facilities.reload()
    } catch (err) {
      setTableError(err.message)
    }
  }

  return (
    <>
      <form className="card row" onSubmit={add} aria-label="Add a facility">
        <input placeholder="Name" value={form.name} onChange={set('name')} required />
        <input placeholder="Address" value={form.address} onChange={set('address')} />
        <input type="number" min="0" placeholder="Max capacity" value={form.maxCapacity} onChange={set('maxCapacity')} required />
        <input type="number" placeholder="Current occupancy" value={form.currentOccupancy} onChange={set('currentOccupancy')} />
        <input type="number" min="0" placeholder="Staff" value={form.staffNumber} onChange={set('staffNumber')} />

        <select
          value={form.emergencyId}
          onChange={(e) => setForm({ ...form, emergencyId: e.target.value, zoneNo: '' })}
        >
          <option value="">Emergency (optional)…</option>
          {(emergencies.data || []).map((em) => (
            <option key={em.Emergency_ID} value={em.Emergency_ID}>
              {em.Name} ({em.Type})
            </option>
          ))}
        </select>
        <select value={form.zoneNo} onChange={set('zoneNo')} disabled={!form.emergencyId} required={!!form.emergencyId}>
          <option value="">Zone…</option>
          {zones.map((z) => (
            <option key={z.Zone_No} value={z.Zone_No}>
              Zone {z.Zone_No}{z.Name ? `: ${z.Name}` : ''}
            </option>
          ))}
        </select>

        <fieldset className="row" style={{ border: 'none', padding: 0 }}>
          <legend className="sr-only">Kind</legend>
          {['Shelter', 'Hospital'].map((k) => (
            <label key={k}>
              <input type="radio" name="facility-kind" value={k} checked={form.kind === k} onChange={set('kind')} />{' '}
              {k}
            </label>
          ))}
        </fieldset>

        {form.kind === 'Shelter' ? (
          <>
            <label><input type="checkbox" checked={form.isAccessible} onChange={check('isAccessible')} /> Accessible</label>
            <label><input type="checkbox" checked={form.hasFood} onChange={check('hasFood')} /> Food</label>
            <label><input type="checkbox" checked={form.petFriendly} onChange={check('petFriendly')} /> Pet friendly</label>
          </>
        ) : (
          <>
            <input type="number" min="0" placeholder="ER wait (min)" value={form.erWaitTime} onChange={set('erWaitTime')} />
            <input type="number" min="0" placeholder="Beds available" value={form.bedsAvailable} onChange={set('bedsAvailable')} />
          </>
        )}

        <button type="submit">Add facility</button>
        {error && <p className="error">{error}</p>}
      </form>

      {tableError && <p className="error">{tableError}</p>}
      <DataTable rows={facilities.data} columns={[
        { key: 'Name', label: 'Facility', render: (f) => <span className="primary">{f.Name}</span> },
        { key: 'Kind', label: 'Kind' },
        { key: 'occ', label: 'Occupancy', render: (f) => (
          <span className="meter">
            <span className="meter-track">
              <span
                className={`meter-fill${f.Spaces_Left <= 0 ? ' full' : ''}`}
                style={{ width: `${Math.min(100, (f.Current_Occupancy / f.Max_Capacity) * 100)}%` }}
              />
            </span>
            <span className="num">{f.Current_Occupancy} / {f.Max_Capacity}</span>
          </span>
        ) },
        { key: 'Spaces_Left', label: 'Spaces left' },
        { key: 'er', label: 'ER wait (min)', render: (f) => f.Kind === 'Hospital'
          ? <HospitalStat facility={f} field="ER_Wait_Time" apiField="erWaitTime" onSaved={facilities.reload} onError={setTableError} />
          : '—' },
        { key: 'beds', label: 'Beds', render: (f) => f.Kind === 'Hospital'
          ? <HospitalStat facility={f} field="Beds_Available" apiField="bedsAvailable" onSaved={facilities.reload} onError={setTableError} />
          : '—' },
        { key: 'actions', label: '', render: (f) => (
          <span className="actions">
            <button className="small secondary" aria-label={`Remove one person from ${f.Name}`} onClick={() => adjust(f.Facility_ID, -1)}>−1</button>
            <button className="small secondary" aria-label={`Add one person to ${f.Name}`} onClick={() => adjust(f.Facility_ID, 1)}>+1</button>
          </span>
        ) },
      ]} />
    </>
  )
}

/** Number input that saves to PATCH /facilities/:id/hospital on blur or Enter */
function HospitalStat({ facility, field, apiField, onSaved, onError }) {
  const value = facility[field]

  async function save(e) {
    const v = e.target.value
    if (v === '' || Number(v) === value) return
    onError('')
    try {
      await api.patch(`/facilities/${facility.Facility_ID}/hospital`, { [apiField]: Number(v) })
      onSaved()
    } catch (err) {
      onError(err.message)
    }
  }

  return (
    <input
      type="number"
      min="0"
      style={{ width: 80 }}
      key={`${facility.Facility_ID}-${field}-${value}`}
      defaultValue={value ?? ''}
      onBlur={save}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  )
}

function TeamMembersPanel({ team, onChange, onClose }) {
  const members = useApi(`/teams/${team.Team_ID}/members`)
  const responders = useApi('/responders')
  const [personId, setPersonId] = useState('')
  const [error, setError] = useState('')

  async function run(action) {
    setError('')
    try {
      await action()
      members.reload()
      onChange() // refresh member count and leader name in the teams table
    } catch (err) {
      setError(err.message)
    }
  }

  const add = () => run(async () => {
    await api.post(`/teams/${team.Team_ID}/members`, { personId: Number(personId) })
    setPersonId('')
  })
  const makeLeader = (id) => run(async () => {
    await api.patch(`/teams/${team.Team_ID}/leader`, { personId: Number(id) })
    setPersonId('')
  })
  const remove = (id) => run(() => api.del(`/teams/${team.Team_ID}/members/${id}`))

  const memberIds = new Set((members.data || []).map((m) => m.Person_ID))
  const candidates = (responders.data || []).filter((r) => !memberIds.has(r.Person_ID))

  return (
    <section className="card" style={{ marginTop: 16 }}>
      <div className="row">
        <h3 className="grow">{team.Team_Name}: members</h3>
        <button className="small secondary" onClick={onClose}>Close</button>
      </div>

      <form className="row" onSubmit={(e) => { e.preventDefault(); add() }}>
        <select value={personId} onChange={(e) => setPersonId(e.target.value)} required>
          <option value="">Choose a responder…</option>
          {candidates.map((r) => (
            <option key={r.Person_ID} value={r.Person_ID}>{r.First_Name} {r.Last_Name}</option>
          ))}
        </select>
        <button type="submit">Add member</button>
        <button type="button" className="secondary" disabled={!personId} onClick={() => makeLeader(personId)}>
          Make leader
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      <DataTable rows={members.data} empty="No members yet." columns={[
        { key: 'name', label: 'Name', render: (m) => (
          <span className="primary">
            {m.First_Name} {m.Last_Name} {m.Is_Leader ? <span className="badge green">Leader</span> : null}
          </span>
        ) },
        { key: 'Rank_Title', label: 'Rank' },
        { key: 'Certification', label: 'Certification' },
        { key: 'actions', label: '', render: (m) => (
          <span className="actions">
            {!m.Is_Leader && (
              <button className="small secondary" onClick={() => makeLeader(m.Person_ID)}>Make leader</button>
            )}
            <button className="small secondary" onClick={() => remove(m.Person_ID)}>Remove</button>
          </span>
        ) },
      ]} />
    </section>
  )
}
