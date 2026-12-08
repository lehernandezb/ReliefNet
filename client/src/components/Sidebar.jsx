import { useEffect, useRef } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useApi } from '../hooks/useApi'
import { PRIORITY_TINT } from '../utils/format'
import Logo from './Logo'

const ICONS = {
  overview: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  emergencies: <path d="M12 3 2.5 20h19L12 3zm0 6.5v5m0 2.8v.2" />,
  victims: <path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10zm0-12v5m-2.5-2.5h5" />,
  volunteers: <path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-6 10v-1a6 6 0 0 1 12 0v1m2-10 2 2 4-4" />,
  requests: <path d="M5 4h14v12H9.5L5 20V4zm4 4.5h6M9 12h4" />,
  settings: <path d="M4 7h9m6 0h1M4 17h1m6 0h9M13 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0M5 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0" />,
}

const LINKS = {
  Admin: [
    ['/admin', 'Administration', 'overview'],
    ['/dispatcher', 'Emergencies', 'emergencies'],
    ['/dispatcher/victims', 'Victims', 'victims'],
    ['/dispatcher/volunteers', 'Volunteers', 'volunteers'],
  ],
  Dispatcher: [
    ['/dispatcher', 'Emergencies', 'emergencies'],
    ['/dispatcher/victims', 'Victims', 'victims'],
    ['/dispatcher/volunteers', 'Volunteers', 'volunteers'],
  ],
  Client: [['/client', 'My requests', 'requests']],
}

export default function Sidebar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  // Staff can open an emergency's page; clients only see the list
  const canOpen = user.role !== 'Client'

  return (
    <aside className="sidebar">
      <div className="panel sidebar-top">
        <div className="brand">
          <Logo />
          <span>ReliefNet</span>
        </div>
        <nav>
          {[...(LINKS[user.role] || []), ['/settings', 'Settings', 'settings']].map(([to, label, icon]) => (
            <NavLink key={to} to={to} end className="nav-link">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {ICONS[icon]}
              </svg>
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="account">
          <span className="avatar" aria-hidden="true">{user.name?.[0]?.toUpperCase()}</span>
          <span className="text">
            <span className="name">{user.name}</span>
            <span className="muted small">{user.role}</span>
          </span>
          <button
            className="secondary small"
            onClick={() => {
              logout()
              navigate('/login')
            }}
          >
            Log out
          </button>
        </div>
      </div>

      <div className="panel library">
        <EmergencyList canOpen={canOpen} />
      </div>
    </aside>
  )
}

/**
 * Every active or contained emergency, most urgent first; the bar colour is the priority.
 * Staff get links to each emergency's page, clients a read-only list.
 */
function EmergencyList({ canOpen }) {
  const emergencies = useApi('/emergencies')
  const { pathname } = useLocation()

  // The sidebar stays mounted while the user moves between pages, so reload on every
  // page change (after the first load) to pick up new emergencies and status changes
  const firstLoad = useRef(true)
  const { reload } = emergencies
  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false
      return
    }
    reload()
  }, [pathname, reload])

  const list = emergencies.data

  return (
    <>
      <p className="library-title">Active emergencies{list?.length ? ` (${list.length})` : ''}</p>
      <div className="library-list">
        {!list && !emergencies.error && <p className="library-empty muted small">Loading…</p>}
        {emergencies.error && <p className="library-empty error small">Couldn't load emergencies: {emergencies.error}</p>}
        {list?.length === 0 && <p className="library-empty muted small">Nothing active right now.</p>}
        {list?.map((e) => {
          const body = (
            <>
              <span className="name">{e.Name}</span>
              <span className="muted small">
                {e.Type}, {e.Priority?.toLowerCase()} priority{e.Status === 'Contained' ? ', contained' : ''}
              </span>
            </>
          )
          const style = { '--tint': PRIORITY_TINT[e.Priority] }
          return canOpen ? (
            <NavLink key={e.Emergency_ID} to={`/dispatcher/emergencies/${e.Emergency_ID}`} className="library-item" style={style}>
              {body}
            </NavLink>
          ) : (
            <div key={e.Emergency_ID} className="library-item static" style={style}>
              {body}
            </div>
          )
        })}
      </div>
    </>
  )
}
