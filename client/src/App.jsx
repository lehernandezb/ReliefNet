import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import Login from './pages/Login'
import Settings from './pages/Settings'
import AdminDashboard from './pages/admin/AdminDashboard'
import ClientHome from './pages/client/ClientHome'
import DispatcherDashboard from './pages/dispatcher/DispatcherDashboard'
import EmergencyDetail from './pages/dispatcher/EmergencyDetail'
import EmergencyForm from './pages/dispatcher/EmergencyForm'
import Victims from './pages/dispatcher/Victims'
import Volunteers from './pages/dispatcher/Volunteers'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route element={<ProtectedRoute roles={['Client']} />}>
            <Route path="/client" element={<ClientHome />} />
          </Route>

          <Route element={<ProtectedRoute roles={['Dispatcher', 'Admin']} />}>
            <Route path="/dispatcher" element={<DispatcherDashboard />} />
            <Route path="/dispatcher/emergencies/new" element={<EmergencyForm />} />
            <Route path="/dispatcher/emergencies/:id" element={<EmergencyDetail />} />
            <Route path="/dispatcher/emergencies/:id/edit" element={<EmergencyForm />} />
            <Route path="/dispatcher/victims" element={<Victims />} />
            <Route path="/dispatcher/volunteers" element={<Volunteers />} />
          </Route>

          <Route element={<ProtectedRoute roles={['Admin']} />}>
            <Route path="/admin" element={<AdminDashboard />} />
          </Route>

          {/* Any signed-in role */}
          <Route element={<ProtectedRoute />}>
            <Route path="/settings" element={<Settings />} />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
