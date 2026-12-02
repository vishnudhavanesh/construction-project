import { Navigate, Outlet } from 'react-router-dom'
import { AlertCircle, LogOut, RefreshCw } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { isSupabaseConfigured } from '../lib/supabase'
import { BrandLogo } from './ui/BrandLogo'
import { LoadingScreen } from './ui/FeedbackBanner'

export function ProtectedRoute({ allowedRoles }) {
  const {
    isAuthenticated,
    user,
    profile,
    loading,
    profileLoading,
    authError,
    refreshProfile,
    signOut,
  } = useAuth()

  if (!isSupabaseConfigured) {
    return <Navigate to="/login" replace />
  }

  if (loading || (isAuthenticated && profileLoading && !profile)) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center">
        <LoadingScreen
          message={loading ? 'Verifying your session...' : 'Loading your account profile...'}
        />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <BrandLogo showTagline />
          <div className="mt-6 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Unable to load your account profile</p>
              <p className="mt-1 text-xs leading-relaxed text-rose-700">
                {authError ||
                  `Your account (${user?.email || 'authenticated user'}) is signed in, but no profile record could be retrieved from Supabase.`}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => refreshProfile()}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#172B4D] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#223C69]"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </button>
            <button
              type="button"
              onClick={() => signOut()}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    const fallbackPath = profile.role === 'admin' ? '/admin' : '/client'
    return <Navigate to={fallbackPath} replace />
  }

  return <Outlet />
}
