import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import { DashboardLayout } from './components/layout/DashboardLayout'
import { LoadingScreen } from './components/ui/FeedbackBanner'
import { AuthCallbackPage } from './pages/AuthCallbackPage'
import { LoginPage } from './pages/LoginPage'
import { ProfileSettingsPage } from './pages/ProfileSettingsPage'
import { AdminDashboard } from './pages/admin/AdminDashboard'
import { ClientsPage } from './pages/admin/ClientsPage'
import { PropertiesPage } from './pages/admin/PropertiesPage'
import { ProgressManagementPage } from './pages/admin/ProgressManagementPage'
import { PhotosManagementPage } from './pages/admin/PhotosManagementPage'
import { ClientDashboard } from './pages/client/ClientDashboard'
import { MyHousePage } from './pages/client/MyHousePage'
import { ClientTimelinePage } from './pages/client/ClientTimelinePage'
import { ClientPhotosPage } from './pages/client/ClientPhotosPage'

function hasAuthCallbackParams() {
  if (typeof window === 'undefined') return false
  const search = window.location.search || ''
  const hash = window.location.hash || ''
  return (
    search.includes('code=') ||
    search.includes('token_hash=') ||
    search.includes('error=') ||
    search.includes('error_code=') ||
    hash.includes('access_token=') ||
    hash.includes('error=') ||
    hash.includes('error_code=')
  )
}

function RootRedirect() {
  const { isAuthenticated, profile, loading, profileLoading } = useAuth()

  if (hasAuthCallbackParams()) {
    return <Navigate to={`/auth/callback${window.location.search}${window.location.hash}`} replace />
  }

  if (loading || (isAuthenticated && profileLoading && !profile)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7FA]">
        <LoadingScreen />
      </div>
    )
  }

  if (!isAuthenticated || !profile) {
    return <Navigate to="/login" replace />
  }

  return <Navigate to={profile.role === 'admin' ? '/admin' : '/client'} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />

          {/* Admin Portal Routes */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="/admin" element={<DashboardLayout role="admin" />}>
              <Route index element={<AdminDashboard />} />
              <Route path="clients" element={<ClientsPage />} />
              <Route path="properties" element={<PropertiesPage />} />
              <Route path="progress" element={<ProgressManagementPage />} />
              <Route path="photos" element={<PhotosManagementPage />} />
              <Route path="settings" element={<ProfileSettingsPage />} />
            </Route>
          </Route>

          {/* Client Portal Routes */}
          <Route element={<ProtectedRoute allowedRoles={['client']} />}>
            <Route path="/client" element={<DashboardLayout role="client" />}>
              <Route index element={<ClientDashboard />} />
              <Route path="house" element={<MyHousePage />} />
              <Route path="timeline" element={<ClientTimelinePage />} />
              <Route path="photos" element={<ClientPhotosPage />} />
              <Route path="profile" element={<ProfileSettingsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
