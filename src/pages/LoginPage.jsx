import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  HardHat,
  Home,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { isSupabaseConfigured, supabaseConfigError } from '../lib/supabase'
import { BrandLogo } from '../components/ui/BrandLogo'
import { FeedbackBanner } from '../components/ui/FeedbackBanner'

const CURRENT_YEAR = new Date().getFullYear()

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
})

const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Full name must be at least 2 characters.'),
    email: z.string().email('Please enter a valid email address.'),
    phone: z.string().optional(),
    password: z.string().min(6, 'Password must be at least 6 characters.'),
    confirmPassword: z.string().min(6, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

const resetSchema = z.object({
  email: z.string().email('Please enter your account email address.'),
})

const SHOWCASE_SLIDES = [
  {
    id: 'pipeline',
    title: 'Visual build pipeline',
    subtitle: 'Easily track every construction stage from foundation to handover in one view.',
  },
  {
    id: 'workflow',
    title: 'Automated milestone sync',
    subtitle: 'Post site updates once so homeowners stay informed automatically.',
  },
  {
    id: 'photos',
    title: 'Private site photo vault',
    subtitle: 'Inspection photos are encrypted and visible only to the assigned homeowner.',
  },
  {
    id: 'handover',
    title: 'Transparent home handover',
    subtitle: 'Clear completion percentages, target dates, and verified engineer notes.',
  },
]

function ShowcaseIllustration({ slideIndex }) {
  if (slideIndex === 0) {
    return (
      <div className="animate-fade-slide mx-auto w-full max-w-[440px] rounded-2xl bg-white p-5 text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#172B4D]">Construction Pipeline</span>
          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-[#D97706]">
            Live Progress
          </span>
        </div>

        <div className="mt-4 grid grid-cols-5 gap-2 text-left">
          {[
            { stage: 'Site Prep', pct: '100%', delta: 'Done', ok: true },
            { stage: 'Foundation', pct: '100%', delta: 'Done', ok: true },
            { stage: 'Structure', pct: '78%', delta: '+14%', ok: true },
            { stage: 'Interiors', pct: '45%', delta: '+8%', ok: true },
            { stage: 'Handover', pct: '15%', delta: 'Next', ok: false },
          ].map((col) => (
            <div key={col.stage}>
              <p className="truncate text-[10px] text-slate-400">{col.stage}</p>
              <p className="mt-0.5 text-sm font-bold text-[#172B4D] tabular-nums">{col.pct}</p>
              <span
                className={`text-[10px] font-semibold ${
                  col.ok ? 'text-emerald-600' : 'text-amber-600'
                }`}
              >
                {col.delta}
              </span>
            </div>
          ))}
        </div>

        {/* Solutionx-inspired tapering horizontal gradient funnel */}
        <div className="mt-4 overflow-hidden rounded-xl bg-slate-50 p-1">
          <svg viewBox="0 0 400 54" className="h-12 w-full" preserveAspectRatio="none">
            <defs>
              <linearGradient id="sugamFunnel" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#172B4D" />
                <stop offset="55%" stopColor="#2B509E" />
                <stop offset="100%" stopColor="#F59E0B" />
              </linearGradient>
              <linearGradient id="sugamFunnelTop" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.45" />
              </linearGradient>
            </defs>
            <path
              d="M0,4 C95,4 140,12 220,16 C300,20 350,22 400,22 L400,32 C350,32 300,34 220,38 C140,42 95,50 0,50 Z"
              fill="url(#sugamFunnel)"
            />
            <path
              d="M0,4 C95,4 140,12 220,16 C300,20 350,22 400,22 L400,25 C345,25 295,24 220,21 C140,17 95,10 0,10 Z"
              fill="url(#sugamFunnelTop)"
            />
          </svg>
        </div>
      </div>
    )
  }

  if (slideIndex === 1) {
    return (
      <div className="animate-fade-slide mx-auto flex w-full max-w-[400px] flex-col items-center">
        <div className="inline-flex items-center gap-2.5 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#172B4D] shadow-2xl">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F59E0B]/20 text-[#D97706]">
            <HardHat className="h-3.5 w-3.5" />
          </span>
          Site engineer posted Stage 4 update.
        </div>

        {/* Glowing Workflow Branch */}
        <div className="relative h-14 w-64">
          <div className="absolute left-1/2 top-0 h-7 w-0.5 -translate-x-1/2 bg-gradient-to-b from-[#F59E0B] to-sky-400" />
          <div className="absolute left-8 right-8 top-7 h-0.5 bg-white/25" />
          <div className="absolute left-8 top-7 h-7 w-0.5 bg-white/25" />
          <div className="absolute right-8 top-7 h-7 w-0.5 bg-white/25" />
          <span className="absolute left-1/2 top-7 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-400 shadow-[0_0_10px_#38bdf8]" />
        </div>

        <div className="flex w-full max-w-[320px] items-center justify-between gap-4">
          <div className="flex-1 rounded-full border border-white/15 bg-white/20 px-4 py-2 text-center text-xs font-medium text-white backdrop-blur-md">
            Timeline Synced
          </div>
          <div className="flex-1 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-center text-xs font-medium text-slate-300 backdrop-blur-md">
            Client Notified
          </div>
        </div>
      </div>
    )
  }

  if (slideIndex === 2) {
    return (
      <div className="animate-fade-slide mx-auto w-full max-w-[420px] rounded-2xl bg-white p-5 text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#172B4D] text-[#F59E0B]">
              <Camera className="h-3.5 w-3.5" />
            </span>
            <div>
              <p className="text-xs font-semibold text-[#172B4D]">Verified Site Gallery</p>
              <p className="text-[10px] text-slate-400">Private Bucket &bull; RLS Protected</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
            <Lock className="h-2.5 w-2.5" /> Private
          </span>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
            <div className="flex h-16 items-center justify-center rounded-lg bg-gradient-to-br from-[#172B4D] to-[#2E4E85] text-white">
              <Home className="h-6 w-6 text-[#F59E0B]" />
            </div>
            <p className="mt-2 truncate text-xs font-semibold text-[#172B4D]">
              Slab Casting Complete
            </p>
            <p className="text-[10px] text-slate-500">Framing &amp; Structure</p>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
            <div className="flex h-16 items-center justify-center rounded-lg bg-gradient-to-br from-[#1E3A6D] to-[#D97706]/80 text-white">
              <Sparkles className="h-6 w-6 text-white" />
            </div>
            <p className="mt-2 truncate text-xs font-semibold text-[#172B4D]">
              Conduit Pressure Check
            </p>
            <p className="text-[10px] text-slate-500">Plumbing &amp; Electrical</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="animate-fade-slide mx-auto w-full max-w-[410px] rounded-2xl bg-white p-5 text-slate-900 shadow-2xl">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Assigned Homeowner View
          </p>
          <p className="mt-0.5 text-sm font-bold text-[#172B4D]">Plot 14 — Villa Horizon</p>
        </div>
        <span className="rounded-full bg-[#172B4D] px-3 py-1 text-xs font-bold text-[#F59E0B]">
          65% Built
        </span>
      </div>

      <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div className="h-full w-[65%] rounded-full bg-gradient-to-r from-[#172B4D] to-[#F59E0B]" />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-xl bg-[#F5F7FA] p-3">
          <span className="text-[10px] text-slate-500">Current Stage</span>
          <p className="mt-0.5 font-semibold text-[#172B4D]">Plumbing &amp; Electrical</p>
        </div>
        <div className="rounded-xl bg-[#F5F7FA] p-3">
          <span className="text-[10px] text-slate-500">Inspector Sign-off</span>
          <p className="mt-0.5 inline-flex items-center gap-1 font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" /> Verified
          </p>
        </div>
      </div>
    </div>
  )
}

export function LoginPage() {
  const [mode, setMode] = useState('signin')
  const [showPassword, setShowPassword] = useState(false)
  const [activeSlide, setActiveSlide] = useState(0)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [canResendConfirm, setCanResendConfirm] = useState(false)
  const [resendingEmail, setResendingEmail] = useState(false)

  const {
    isAuthenticated,
    profile,
    authError,
    signIn,
    signUpClient,
    resendConfirmation,
    resetPassword,
    signOut,
  } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search)
    const rawHash = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash
    const hashParams = new URLSearchParams(rawHash)
    const urlErrCode = searchParams.get('error_code') || hashParams.get('error_code')
    const urlErrDesc = searchParams.get('error_description') || hashParams.get('error_description')

    if (urlErrCode || urlErrDesc) {
      if (urlErrCode === 'otp_expired') {
        setErrorMsg(
          'Your email confirmation link expired or was already used. Sign in below or resend a new confirmation link.'
        )
        setCanResendConfirm(true)
      } else {
        setErrorMsg((urlErrDesc || `Authentication error (${urlErrCode})`).replace(/\+/g, ' '))
      }
      window.history.replaceState({}, document.title, '/login')
    }
  }, [])

  useEffect(() => {
    if (isAuthenticated && profile?.role) {
      navigate(profile.role === 'admin' ? '/admin' : '/client', { replace: true })
    }
  }, [isAuthenticated, profile, navigate])

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SHOWCASE_SLIDES.length)
    }, 5000)
    return () => clearInterval(timer)
  }, [])

  const signInForm = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const registerForm = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  })

  const resetForm = useForm({
    resolver: zodResolver(resetSchema),
    defaultValues: { email: '' },
  })

  const handleSignIn = async (values) => {
    setErrorMsg('')
    setSuccessMsg('')
    setCanResendConfirm(false)
    try {
      const { profile: loadedProfile, profileError } = await signIn(values)
      if (!loadedProfile) {
        setErrorMsg(
          profileError ||
            'Signed in, but your account profile could not be loaded. Please check your Supabase database permissions.'
        )
        return
      }
      if (loadedProfile.role === 'admin') {
        navigate('/admin', { replace: true })
      } else {
        navigate('/client', { replace: true })
      }
    } catch (err) {
      const msg = err.message || 'Unable to sign in. Please check your credentials.'
      setErrorMsg(msg)
      if (msg.toLowerCase().includes('email not confirmed')) {
        setCanResendConfirm(true)
      }
    }
  }

  const handleResendConfirmation = async () => {
    const email = signInForm.getValues('email')?.trim()
    if (!email) {
      setErrorMsg('Please enter your email address above first so we can resend the link.')
      return
    }
    setResendingEmail(true)
    try {
      await resendConfirmation(email)
      setErrorMsg('')
      setCanResendConfirm(false)
      setSuccessMsg(`A new confirmation link was sent to ${email}. Please check your inbox.`)
    } catch (err) {
      setErrorMsg(err.message || 'Unable to resend confirmation email.')
    } finally {
      setResendingEmail(false)
    }
  }

  const handleRegister = async (values) => {
    setErrorMsg('')
    setSuccessMsg('')
    try {
      const data = await signUpClient(values)
      if (data?.session) {
        navigate('/client', { replace: true })
      } else {
        setSuccessMsg(
          'Account created! Please check your email inbox to confirm your address before signing in.'
        )
        registerForm.reset()
        setMode('signin')
      }
    } catch (err) {
      setErrorMsg(err.message || 'Unable to create account. Please try again.')
    }
  }

  const handleResetPassword = async (values) => {
    setErrorMsg('')
    setSuccessMsg('')
    try {
      await resetPassword(values.email)
      setSuccessMsg(
        'Password reset email sent! Check your inbox for the reset link from Sugam Construction.'
      )
      resetForm.reset()
      setMode('signin')
    } catch (err) {
      setErrorMsg(err.message || 'Could not send reset email. Please verify your email address.')
    }
  }

  const currentSlide = SHOWCASE_SLIDES[activeSlide]

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-12">
      {/* Left Authentication Canvas (Solutionx-inspired pure white column) */}
      <div className="flex flex-col justify-between px-6 py-8 sm:px-10 lg:col-span-5 lg:py-10">
        <div className="mx-auto w-full max-w-[380px]">
          <BrandLogo showTagline={false} />
        </div>

        <div className="mx-auto my-8 w-full max-w-[380px]">
          {!isSupabaseConfigured && (
            <div className="mb-5">
              <FeedbackBanner
                type="info"
                message={
                  supabaseConfigError ||
                  'Supabase is not connected yet. Copy .env.example to .env and add your VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable login.'
                }
              />
            </div>
          )}

          <h1 className="text-[28px] font-bold tracking-tight text-[#0A0A0A]">
            {mode === 'signin'
              ? 'Welcome back'
              : mode === 'register'
              ? 'Activate client portal'
              : 'Reset password'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {mode === 'signin'
              ? 'Sign in to manage projects or track your home.'
              : mode === 'register'
              ? 'Use the email registered with Sugam Construction to link your house.'
              : 'Enter your email and we will send you a password reset link.'}
          </p>

          {/* Solutionx-style Pill Switcher */}
          {mode !== 'forgot' && (
            <>
              <div className="mt-6 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin')
                    setErrorMsg('')
                  }}
                  className={`flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold transition-all ${
                    mode === 'signin'
                      ? 'bg-[#172B4D]/10 text-[#172B4D] ring-1 ring-[#172B4D]/20'
                      : 'bg-[#F3F4F6] text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4 text-[#172B4D]" />
                  Sign in as Admin or Homeowner
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register')
                    setErrorMsg('')
                    setSuccessMsg('')
                  }}
                  className={`flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold transition-all ${
                    mode === 'register'
                      ? 'bg-amber-50 text-[#172B4D] ring-1 ring-[#F59E0B]/50'
                      : 'bg-[#F3F4F6] text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  <UserCheck className="h-4 w-4 text-[#D97706]" />
                  Activate New Client Account
                </button>
              </div>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-[11px] font-medium text-slate-400">
                  {mode === 'signin' ? 'or login using email' : 'enter your client details'}
                </span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>
            </>
          )}

          {(errorMsg || (isAuthenticated && !profile && authError)) && (
            <div className="mb-4 space-y-2">
              <FeedbackBanner
                type="error"
                message={errorMsg || authError}
                onDismiss={
                  errorMsg
                    ? () => {
                        setErrorMsg('')
                        setCanResendConfirm(false)
                      }
                    : undefined
                }
              />
              {canResendConfirm && (
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={resendingEmail}
                  className="text-xs font-semibold text-[#D97706] underline hover:text-[#172B4D] disabled:opacity-60"
                >
                  {resendingEmail ? 'Sending new confirmation link...' : 'Resend confirmation email'}
                </button>
              )}
              {isAuthenticated && !profile && (
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="block text-xs font-semibold text-[#172B4D] underline hover:text-[#D97706]"
                >
                  Sign out of current session
                </button>
              )}
            </div>
          )}

          {successMsg && (
            <div className="mb-4">
              <FeedbackBanner
                type="success"
                message={successMsg}
                onDismiss={() => setSuccessMsg('')}
              />
            </div>
          )}

          {mode === 'signin' && (
            <form onSubmit={signInForm.handleSubmit(handleSignIn)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-800">Email</label>
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="Enter your email"
                  {...signInForm.register('email')}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/10"
                />
                {signInForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-rose-600">
                    {signInForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-800">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    {...signInForm.register('password')}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {signInForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-rose-600">
                    {signInForm.formState.errors.password.message}
                  </p>
                )}
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg('')
                      setSuccessMsg('')
                      setMode('forgot')
                    }}
                    className="text-xs font-medium text-slate-700 underline underline-offset-2 hover:text-[#172B4D]"
                  >
                    Forgot Password?
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={signInForm.formState.isSubmitting || !isSupabaseConfigured}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#172B4D] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B1324] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {signInForm.formState.isSubmitting ? 'Signing in...' : 'Login'}
                {!signInForm.formState.isSubmitting && <ArrowRight className="h-4 w-4" />}
              </button>

              <p className="pt-1 text-center text-xs text-slate-500">
                First time here?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register')
                    setErrorMsg('')
                  }}
                  className="font-semibold text-[#172B4D] underline underline-offset-2 hover:text-[#D97706]"
                >
                  Activate Client
                </button>
              </p>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={registerForm.handleSubmit(handleRegister)} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-800">
                  Full Name
                </label>
                <input
                  type="text"
                  placeholder="Aarav Sharma"
                  {...registerForm.register('fullName')}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/10"
                />
                {registerForm.formState.errors.fullName && (
                  <p className="mt-1 text-xs text-rose-600">
                    {registerForm.formState.errors.fullName.message}
                  </p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-800">Email</label>
                  <input
                    type="email"
                    placeholder="client@example.com"
                    {...registerForm.register('email')}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/10"
                  />
                  {registerForm.formState.errors.email && (
                    <p className="mt-1 text-xs text-rose-600">
                      {registerForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-800">
                    Phone (Optional)
                  </label>
                  <input
                    type="tel"
                    placeholder="+91 98765 43210"
                    {...registerForm.register('phone')}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/10"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-800">
                    Password
                  </label>
                  <input
                    type="password"
                    placeholder="Min 6 chars"
                    {...registerForm.register('password')}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/10"
                  />
                  {registerForm.formState.errors.password && (
                    <p className="mt-1 text-xs text-rose-600">
                      {registerForm.formState.errors.password.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-800">
                    Confirm
                  </label>
                  <input
                    type="password"
                    placeholder="Repeat password"
                    {...registerForm.register('confirmPassword')}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/10"
                  />
                  {registerForm.formState.errors.confirmPassword && (
                    <p className="mt-1 text-xs text-rose-600">
                      {registerForm.formState.errors.confirmPassword.message}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={registerForm.formState.isSubmitting || !isSupabaseConfigured}
                className="w-full rounded-full bg-[#F59E0B] px-5 py-3 text-sm font-semibold text-[#172B4D] shadow-sm transition hover:bg-[#D97706] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {registerForm.formState.isSubmitting
                  ? 'Activating Account...'
                  : 'Create Client Account'}
              </button>

              <p className="pt-1 text-center text-xs text-slate-500">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin')
                    setErrorMsg('')
                  }}
                  className="font-semibold text-[#172B4D] underline underline-offset-2"
                >
                  Sign In
                </button>
              </p>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={resetForm.handleSubmit(handleResetPassword)} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-800">Email</label>
                <input
                  type="email"
                  placeholder="Enter your registered email"
                  {...resetForm.register('email')}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/10"
                />
                {resetForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-rose-600">
                    {resetForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={resetForm.formState.isSubmitting || !isSupabaseConfigured}
                className="w-full rounded-full bg-[#172B4D] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B1324] disabled:opacity-60"
              >
                {resetForm.formState.isSubmitting ? 'Sending link...' : 'Send Reset Link'}
              </button>

              <p className="text-center text-xs text-slate-500">
                Remembered your password?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin')
                    setErrorMsg('')
                  }}
                  className="font-semibold text-[#172B4D] underline underline-offset-2"
                >
                  Back to Sign In
                </button>
              </p>
            </form>
          )}
        </div>

        <div className="mx-auto w-full max-w-[380px] text-center text-[11px] leading-relaxed text-slate-400">
          <p>Sugam Construction &bull; Building Trust, One Home at a Time.</p>
          <p className="mt-0.5">&copy; {CURRENT_YEAR} All rights reserved.</p>
        </div>
      </div>

      {/* Right Showcase Card (Solutionx inset dark gradient panel with 4-step carousel) */}
      <div className="hidden lg:col-span-7 lg:flex lg:p-4">
        <div className="solutionx-showcase-bg relative flex w-full flex-col justify-between overflow-hidden rounded-[24px] p-10 text-white shadow-xl">
          {/* Subtle atmospheric bokeh rings */}
          <div className="pointer-events-none absolute -bottom-16 left-12 h-48 w-48 rounded-full bg-white/[0.03]" />
          <div className="pointer-events-none absolute bottom-10 right-16 h-64 w-64 rounded-full bg-white/[0.03]" />
          <div className="pointer-events-none absolute right-1/3 top-1/3 h-40 w-40 rounded-full bg-[#F59E0B]/[0.06] blur-2xl" />

          {/* Top 4-Bar Stepper Indicator */}
          <div className="relative z-10 flex flex-col items-center pt-10">
            <div className="flex items-center gap-2" role="tablist" aria-label="Portal highlights">
              {SHOWCASE_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setActiveSlide(idx)}
                  aria-label={`Show ${slide.title}`}
                  className={`h-1 rounded-full transition-all duration-300 ${
                    idx === activeSlide
                      ? 'w-8 bg-white'
                      : idx < activeSlide
                      ? 'w-7 bg-white/60 hover:bg-white/80'
                      : 'w-7 bg-white/20 hover:bg-white/40'
                  }`}
                />
              ))}
            </div>

            <h2 className="mt-7 text-center text-2xl font-semibold text-white">
              {currentSlide.title}
            </h2>
            <p className="mt-2 max-w-md text-center text-xs leading-relaxed text-slate-300">
              {currentSlide.subtitle}
            </p>
          </div>

          {/* Center Dynamic Illustration */}
          <div className="relative z-10 my-auto py-8">
            <ShowcaseIllustration slideIndex={activeSlide} />
          </div>

          {/* Bottom Subtle Tag */}
          <div className="relative z-10 flex items-center justify-between text-xs text-slate-300/80">
            <span>Sugam Construction Portal</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
              Building Trust, One Home at a Time.
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
