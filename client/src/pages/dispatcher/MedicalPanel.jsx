import { useEffect, useRef, useState } from 'react'
import { api } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { useApi } from '../../hooks/useApi'

/**
 * Medical records for one person (weak entity: owner Person, partial key Info_Number).
 * Mobility needs and allergies are highlighted, since a dispatcher needs those first.
 */
export default function MedicalPanel({ person, onClose }) {
  const { user } = useAuth()
  const records = useApi(`/people/${person.Person_ID}/medical`)
  const [error, setError] = useState('')
  const panelRef = useRef(null)

  // The panel renders under the table, so bring it into view when it opens
  useEffect(() => {
    panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  async function remove(infoNumber) {
    if (!window.confirm(`Delete medical record #${infoNumber} for ${person.Name}? This can't be undone.`)) return
    setError('')
    try {
      await api.del(`/people/${person.Person_ID}/medical/${infoNumber}`)
      records.reload()
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <div className="card" ref={panelRef}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0 }}>Medical info: {person.Name}</h3>
        <button className="small secondary" onClick={onClose}>Close</button>
      </div>

      {error && <p className="error">{error}</p>}
      {records.data?.length === 0 && <p className="muted">No medical records yet.</p>}

      {records.data?.map((m) => (
        <div key={m.Info_Number} className="panel" style={{ padding: 12, marginTop: 10 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>Record #{m.Info_Number}</strong>
            <span className="muted small">{m.Facility_Name ? `Held at ${m.Facility_Name}` : 'Not held by a facility'}</span>
          </div>
          <div className="row" style={{ gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
            {m.Mobility_Needs && <span className="badge orange">Mobility: {m.Mobility_Needs}</span>}
            {m.Allergy && <span className="badge red">Allergy: {m.Allergy}</span>}
          </div>
          {m.Medical_Condition && <div>Condition: {m.Medical_Condition}</div>}
          {m.Medication && <div>Medication: {m.Medication}</div>}
          {user?.role === 'Admin' && (
            <button className="small secondary" style={{ marginTop: 8 }} onClick={() => remove(m.Info_Number)}>Delete</button>
          )}
        </div>
      ))}

      <AddMedicalForm personId={person.Person_ID} onAdded={records.reload} />
    </div>
  )
}

function AddMedicalForm({ personId, onAdded }) {
  const empty = { mobilityNeeds: '', allergy: '', medicalCondition: '', medication: '' }
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setError('')
    try {
      await api.post(`/people/${personId}/medical`, form)
      setForm(empty)
      onAdded()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <form onSubmit={submit} style={{ marginTop: 16 }}>
      <strong>Add a record</strong>
      <div className="row">
        <label>Mobility needs<input value={form.mobilityNeeds} onChange={set('mobilityNeeds')} placeholder="e.g. Wheelchair" /></label>
        <label>Allergy<input value={form.allergy} onChange={set('allergy')} placeholder="e.g. Penicillin" /></label>
      </div>
      <div className="row">
        <label>Condition<input value={form.medicalCondition} onChange={set('medicalCondition')} /></label>
        <label>Medication<input value={form.medication} onChange={set('medication')} /></label>
      </div>
      {error && <p className="error">{error}</p>}
      <div><button type="submit">Add record</button></div>
    </form>
  )
}
