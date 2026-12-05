import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, Mail } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { BrandLogo } from '../components/ui/BrandLogo'
import { FeedbackBanner } from '../components/ui/FeedbackBanner'

function parseAuthParams() {
  const searchParams = new URLSearchParams(window.location.search)
  const rawHash = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash
  const hashParams = new URLSearchParams(rawHash)

  const getParam = (key) => searchParams.get(key) || hashParams.get(key) || ''

  return {
    code: getParam('code'),
    tokenHash: getParam('token_hash'),
    type: getParam('type'),
    accessToken: getParam('access_token'),
    error: getParam('error'),
    errorCode: getParam('error_code'),
    errorDescription: getParam('error_description'),
  }
}

function formatCallbackError(errorCode, errorDescription, error) {
  const cleanDesc = (errorDescription || '').replace(/\+/g, ' ').trim()
  if (errorCode === 'otp_expired') {
    return 'This confirmation link has expired or has already been used. Request a new confirmation link below, or sign in if your email is already verified.'
  }
  if (cleanDesc) return cleanDesc
  if (errorCode) return `Authentication error (${errorCode}). Please try again.`
  if (error) return `Authentication error (${error}). Please try again.`
  return 'Unable to verify your email link.'
}

export function AuthCallbackPage() {
  const navigate = useNavigate()
  const { isAuthenticated, profile, loading, profileLoading, authError, resendConfirmation } =
    useAuth()

  const [callbackState, setCallbackState] = useState('verifying') // verifying | success | error
  const [callbackError, setCallbackError] = useState('')
  const [flowType, setFlowType] = useState('')
  const [resendEmail, setResendEmail] = useState('')
  const [resendSubmitting, setResendSubmitting] = useState(false)
  const [resendFeedback, setResendFeedback] = useState(null)

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setCallbackState('error')
      setCallbackError('Supabase environment variables are not configured.')
      return undefined
    }

    let isMounted = true

    const handleCallback = async () => {
      const params = parseAuthParams()
      if (isMounted) setFlowType(params.type || '')

      if (params.error || params.errorCode) {
        if (isMounted) {
          setCallbackState('error')
          setCallbackError(
            formatCallbackError(params.errorCode, params.errorDescription, params.error)
          )
        }
        window.history.replaceState({}, document.title, '/auth/callback')
        return
      }

      try {
        // 1. Token-hash OTP verification (if Supabase email template uses token_hash)
        if (params.tokenHash && params.type) {
          const { error: otpError } = await supabase.auth.verifyOtp({
            token_hash: params.tokenHash,
            type: params.type,
          })
          if (otpError) throw otpError
          window.history.replaceState({}, document.title, '/auth/callback')
        } else if (params.code) {
          // 2. PKCE authorization code exchange (exchange only if detectSessionInUrl didn't already)
          const {
            data: { session: existingSession },
          } = await supabase.auth.getSession()

          if (!existingSession) {
            const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(
              params.code
            )
            if (exchangeError) throw exchangeError
          }
          window.history.replaceState({}, document.title, '/auth/callback')
        } else if (params.accessToken) {
          // 3. Implicit hash tokens: wait briefly for Supabase detectSessionInUrl to persist session
          await supabase.auth.getSession()
          window.history.replaceState({}, document.title, '/auth/callback')
        }

        if (isMounted) {
          setCallbackState('success')
        }
      } catch (err) {
        if (isMounted) {
          const isExpired =
            err?.code === 'otp_expired' ||
            err?.message?.toLowerCase().includes('expired') ||
            err?.message?.toLowerCase().includes('invalid')
          setCallbackState('error')
          setCallbackError(
            isExpired
              ? 'This confirmation link has expired or has already been used. Request a fresh confirmation email below, or sign in if your account is already verified.'
              : err?.message || 'Could not complete email verification.'
          )
        }
      }
    }

    handleCallback()
    return () => {
      isMounted = false
    }
  }, [])

  // Redirect once session + profile are ready
  useEffect(() => {
    if (callbackState !== 'success') return undefined
    if (loading || profileLoading) return undefined

    if (isAuthenticated && profile) {
      if (flowType === 'recovery') {
        navigate(profile.role === 'admin' ? '/admin/settings' : '/client/profile', {
          replace: true,
        })
        return undefined
      }
      navigate(profile.role === 'admin' ? '/admin' : '/client', { replace: true })
      return undefined
    }

    if (isAuthenticated && !profile && authError) {
      setCallbackState('error')
      setCallbackError(authError)
      return undefined
    }

    if (!isAuthenticated) {
      const timer = setTimeout(() => {
        navigate('/login', { replace: true })
      }, 1500)
      return () => clearTimeout(timer)
    }

    return undefined
  }, [
    callbackState,
    loading,
    profileLoading,
    isAuthenticated,
    profile,
    authError,
    flowType,
    navigate,
  ])

  const handleResend = async (e) => {
    e.preventDefault()
    if (!resendEmail.trim()) {
      setResendFeedback({ type: 'error', message: 'Please enter your email address.' })
      return
    }
    setResendSubmitting(true)
    setResendFeedback(null)
    try {
      await resendConfirmation(resendEmail)
      setResendFeedback({
        type: 'success',
        message: `A new confirmation email has been sent to ${resendEmail.trim()}. Please open the latest link right away.`,
      })
    } catch (err) {
      setResendFeedback({
        type: 'error',
        message: err.message || 'Unable to resend confirmation email.',
      })
    } finally {
      setResendSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F7FA] p-4">
      <div className="solutionx-card w-full max-w-md p-6 sm:p-8">
        <BrandLogo showTagline />

        {callbackState === 'verifying' && (
          <div className="mt-8 flex flex-col items-center py-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#172B4D]/8 text-[#F59E0B]">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
            <h1 className="mt-4 text-lg font-bold text-[#172B4D]">Verifying your account...</h1>
            <p className="mt-1 text-sm text-slate-500">
              Please wait while we confirm your Sugam Construction portal link.
            </p>
          </div>
        )}

        {callbackState === 'success' && (
          <div className="mt-8 flex flex-col items-center py-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-lg font-bold text-[#172B4D]">
              {isAuthenticated ? 'Email Verified!' : 'Verification Complete'}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {isAuthenticated
                ? 'Loading your Sugam Construction portal...'
                : 'Your email is confirmed. Redirecting you to Sign In...'}
            </p>
          </div>
        )}

        {callbackState === 'error' && (
          <div className="mt-6 space-y-5">
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">Email Verification Issue</p>
                <p className="mt-1 text-xs leading-relaxed text-rose-700">{callbackError}</p>
              </div>
            </div>

            {resendFeedback && (
              <FeedbackBanner
                type={resendFeedback.type}
                message={resendFeedback.message}
                onDismiss={() => setResendFeedback(null)}
              />
            )}

            <form onSubmit={handleResend} className="space-y-3 rounded-2xl bg-[#F5F7FA] p-4">
              <label className="block text-xs font-semibold text-[#172B4D]">
                Need a fresh confirmation link?
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  placeholder="Enter your registered email"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-3.5 text-sm outline-none focus:border-[#172B4D]"
                />
              </div>
              <button
                type="submit"
                disabled={resendSubmitting}
                className="w-full rounded-full bg-[#F59E0B] px-4 py-2.5 text-xs font-semibold text-[#172B4D] transition hover:bg-[#D97706] disabled:opacity-60"
              >
                {resendSubmitting ? 'Sending new link...' : 'Resend Confirmation Email'}
              </button>
            </form>

            <Link
              to="/login"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#172B4D] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B1324]"
            >
              Go to Sign In
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
