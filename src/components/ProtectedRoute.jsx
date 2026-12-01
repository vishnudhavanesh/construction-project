import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isSupabaseConfigured } from '../lib/supabase'
import { LoadingScreen } from './ui/FeedbackBanner'

export function ProtectedRoute({ allowedRoles }) {
  const { isAuthenticated, profile, loading } = useAuth()

  if (!isSupabaseConfigured) {
    return <Navigate to="/login" replace />
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center">
        <LoadingScreen message="Verifying your session..." />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center">
        <LoadingScreen message="Loading your account profile..." />
      </div>
    )
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    const fallbackPath = profile.role === 'admin' ? '/admin' : '/client'
    return <Navigate to={fallbackPath} replace />
  }

  return <Outlet />
}
