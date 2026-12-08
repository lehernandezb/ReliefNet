import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api/client'
import Page, { Section } from '../../components/Page'
import { useApi } from '../../hooks/useApi'

const TYPES = ['Flood', 'Wildfire', 'Earthquake', 'Storm', 'Other']
const PRIORITIES = ['Low', 'Medium', 'High', 'Critical']
const EMPTY = { name: '', type: 'Flood', priority: 'Medium', location: '', latitude: '', longitude: '' }

/** Used for both /dispatcher/emergencies/new and /dispatcher/emergencies/:id/edit */
export default function EmergencyForm() {
  const { id } = useParams()
  const editing = Boolean(id)
  const navigate = useNavigate()
  const existing = useApi(editing ? `/emergencies/${id}` : null)
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  // When editing, fill the form once the emergency has loaded
  useEffect(() => {
    const e = existing.data
    if (!e) return
    setForm({
      name: e.Name,
      type: TYPES.includes(e.Type) ? e.Type : 'Other',
      priority: e.Priority,
      location: e.Location || '',
      latitude: e.Latitude ?? '',
      longitude: e.Longitude ?? '',
    })
  }, [existing.data])

  async function submit(e) {
    e.preventDefault()
    setError('')
    const body = {
      ...form,
      location: form.location || null,
      latitude: form.latitude === '' ? null : Number(form.latitude),
      longitude: form.longitude === '' ? null : Number(form.longitude),
    }
    try {
      if (editing) {
        await api.patch(`/emergencies/${id}`, body)
        navigate(`/dispatcher/emergencies/${id}`)
      } else {
        const created = await api.post('/emergencies', body)
        navigate(`/dispatcher/emergencies/${created.Emergency_ID}`)
      }
    } catch (err) {
      setError(err.message)
    }
  }

  if (editing && existing.error) return <div className="page"><p className="error">{existing.error}</p></div>
  if (editing && !existing.data) return <div className="page"><p className="muted">Loading…</p></div>

  const title = editing ? `Edit ${existing.data.Name}` : 'New emergency'

  return (
    <Page
      title={title}
      tint="#a3242b"
      crumbs={<><Link to="/dispatcher">Emergencies</Link> / {editing ? existing.data.Name : 'New'}</>}
      sub={editing
        ? 'Change the details of this emergency. To change its status, post a status update on its page.'
        : 'Open a new emergency. It starts as Active.'}
    >
      <Section title="Details" note="Latitude and longitude are needed for team recommendations.">
        <form className="card" onSubmit={submit}>
          <label>Name<input value={form.name} onChange={set('name')} required autoFocus placeholder="e.g. Bow River Flood" /></label>
          <div className="row">
            <label>
              Type
              <select value={form.type} onChange={set('type')}>
                {TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label>
              Priority
              <select value={form.priority} onChange={set('priority')}>
                {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </label>
          </div>
          <label>Location<input value={form.location} onChange={set('location')} placeholder="e.g. East Village / Inglewood" /></label>
          <div className="row">
            <label>Latitude<input type="number" step="any" min="-90" max="90" value={form.latitude} onChange={set('latitude')} placeholder="e.g. 51.045" /></label>
            <label>Longitude<input type="number" step="any" min="-180" max="180" value={form.longitude} onChange={set('longitude')} placeholder="e.g. -114.05" /></label>
          </div>
          {error && <p className="error">{error}</p>}
          <div className="row">
            <button type="submit">{editing ? 'Save changes' : 'Create emergency'}</button>
            <button type="button" className="secondary" onClick={() => navigate(editing ? `/dispatcher/emergencies/${id}` : '/dispatcher')}>Cancel</button>
          </div>
        </form>
      </Section>
    </Page>
  )
}
