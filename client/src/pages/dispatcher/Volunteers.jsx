import { useState } from 'react'
import { api } from '../../api/client'
import DataTable from '../../components/DataTable'
import Page, { Section } from '../../components/Page'
import StatusBadge from '../../components/StatusBadge'
import { useApi } from '../../hooks/useApi'

export default function Volunteers() {
  const volunteers = useApi('/volunteers')
  const emergencies = useApi('/emergencies')
  const [error, setError] = useState('')

  // Every action follows the same shape: call the API, show any error, reload the table
  async function run(action) {
    setError('')
    try {
      await action()
      volunteers.reload()
    } catch (e) {
      setError(e.message)
    }
  }

  const list = volunteers.data

  return (
    <Page
      title="Volunteers"
      tint="#2f7d55"
      sub="Members of the public helping out. Register them, track who is available, and assign them to emergencies."
      stats={[
        ['Volunteers', list?.length],
        ['Available now', list?.filter((v) => v.Availability).length],
        ['With a vehicle', list?.filter((v) => v.Has_Vehicle).length],
      ]}
      sections={[
        ['list', 'All volunteers'],
        ['add', 'Register a volunteer'],
      ]}
    >
      <Section id="list" title="All volunteers">
        {error && <p className="error">{error}</p>}
        <DataTable
          rows={list}
          empty="No volunteers registered yet."
          columns={[
            { key: 'Name', label: 'Name', render: (v) => <span className="primary">{v.Name}</span> },
            { key: 'Skills', label: 'Skills' },
            {
              key: 'Availability', label: 'Availability', render: (v) => (
                <button
                  className="small secondary"
                  title="Click to toggle"
                  onClick={() => run(() => api.patch(`/volunteers/${v.Person_ID}`, { availability: !v.Availability }))}
                >
                  <StatusBadge value={v.Availability ? 'Available' : 'Off Duty'} />
                </button>
              ),
            },
            { key: 'Has_Vehicle', label: 'Vehicle', render: (v) => (v.Has_Vehicle ? 'Yes' : 'No') },
            { key: 'Resources', label: 'Resources owned' },
            { key: 'Emergencies', label: 'Assigned to', render: (v) => v.Emergencies || <span className="muted">Not assigned</span> },
            {
              key: 'assign', label: '', render: (v) => {
                // Only offer emergencies this volunteer isn't already on
                const assigned = (v.Emergencies || '').split(', ')
                const options = (emergencies.data || []).filter((e) => !assigned.includes(e.Name))
                if (options.length === 0) return null
                return (
                  <select
                    value=""
                    onChange={(e) => run(() => api.post(`/volunteers/${v.Person_ID}/emergencies`, { emergencyId: Number(e.target.value) }))}
                  >
                    <option value="" disabled>Assign to emergency…</option>
                    {options.map((e) => <option key={e.Emergency_ID} value={e.Emergency_ID}>{e.Name}</option>)}
                  </select>
                )
              },
            },
          ]}
        />
      </Section>

      <Section id="add" title="Register a volunteer" note="Creates the person, a new resource owner, and the volunteer record in one transaction.">
        <AddVolunteerForm onAdded={volunteers.reload} />
      </Section>
    </Page>
  )
}

function AddVolunteerForm({ onAdded }) {
  const empty = { firstName: '', lastName: '', phone: '', email: '', skills: '', hasVehicle: false }
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  async function submit(e) {
    e.preventDefault()
    setError('')
    try {
      await api.post('/volunteers', form)
      setForm(empty)
      onAdded()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <div className="row">
        <label>First name<input value={form.firstName} onChange={set('firstName')} required /></label>
        <label>Last name<input value={form.lastName} onChange={set('lastName')} required /></label>
      </div>
      <div className="row">
        <label>Phone<input value={form.phone} onChange={set('phone')} /></label>
        <label>Email<input type="email" value={form.email} onChange={set('email')} /></label>
      </div>
      <label>Skills<input value={form.skills} onChange={set('skills')} placeholder="e.g. First aid, boat operator" /></label>
      <label className="option">
        <input type="checkbox" checked={form.hasVehicle} onChange={set('hasVehicle')} />
        Has a vehicle
      </label>
      {error && <p className="error">{error}</p>}
      <div><button type="submit">Register volunteer</button></div>
    </form>
  )
}
