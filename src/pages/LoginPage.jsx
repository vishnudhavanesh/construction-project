import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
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

export function LoginPage() {
  const [mode, setMode] = useState('signin')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const { isAuthenticated, profile, signIn, signUpClient } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (isAuthenticated && profile?.role) {
      navigate(profile.role === 'admin' ? '/admin' : '/client', { replace: true })
    }
  }, [isAuthenticated, profile, navigate])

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

  const handleSignIn = async (values) => {
    setErrorMsg('')
    setSuccessMsg('')
    try {
      const { profile: loadedProfile } = await signIn(values)
      if (loadedProfile?.role === 'admin') {
        navigate('/admin', { replace: true })
      } else {
        navigate('/client', { replace: true })
      }
    } catch (err) {
      setErrorMsg(err.message || 'Unable to sign in. Please check your credentials.')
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

  return (
    <div className="min-h-screen bg-[#F5F7FA] lg:grid lg:grid-cols-12">
      {/* Left Brand Panel */}
      <div className="relative flex flex-col justify-between bg-[#172B4D] px-8 py-10 text-white lg:col-span-5 lg:px-12 lg:py-14">
        <div>
          <BrandLogo dark showTagline />
          <div className="mt-12 max-w-md">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#F59E0B]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Client & Project Portal
            </span>
            <h1 className="mt-4 text-3xl font-bold leading-tight text-white sm:text-4xl">
              Transparent home building, every step of the way.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              Track live construction milestones, inspect verified site progress photos, and
              stay connected with the Sugam Construction team from foundation to handover.
            </p>
          </div>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
            <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" />
            <div>
              <h3 className="text-sm font-semibold text-white">Real-Time Stage Tracking</h3>
              <p className="mt-0.5 text-xs text-slate-300">
                Follow every phase from site preparation through final inspection.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" />
            <div>
              <h3 className="text-sm font-semibold text-white">Private Client Access</h3>
              <p className="mt-0.5 text-xs text-slate-300">
                Row-level database security ensures you only see your assigned property.
              </p>
            </div>
          </div>
        </div>

        <p className="mt-8 text-xs text-slate-400">
          &copy; {CURRENT_YEAR} Sugam Construction. All rights reserved.
        </p>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {!isSupabaseConfigured && (
            <div className="mb-6">
              <FeedbackBanner
                type="info"
                message={
                  supabaseConfigError ||
                  'Supabase is not connected yet. Copy .env.example to .env and add your VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable login.'
                }
              />
            </div>
          )}

          {/* Mode Tabs */}
          <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('signin')
                setErrorMsg('')
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                mode === 'signin'
                  ? 'bg-white text-[#172B4D] shadow-xs'
                  : 'text-slate-600 hover:text-[#172B4D]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register')
                setErrorMsg('')
                setSuccessMsg('')
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                mode === 'register'
                  ? 'bg-white text-[#172B4D] shadow-xs'
                  : 'text-slate-600 hover:text-[#172B4D]'
              }`}
            >
              Activate Client
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4">
              <FeedbackBanner type="error" message={errorMsg} onDismiss={() => setErrorMsg('')} />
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

          {mode === 'signin' ? (
            <form onSubmit={signInForm.handleSubmit(handleSignIn)} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-[#172B4D]">Welcome back</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Sign in with your Admin or Client credentials.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    {...signInForm.register('email')}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-800 outline-none transition focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/15"
                  />
                </div>
                {signInForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-rose-600">
                    {signInForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    {...signInForm.register('password')}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-800 outline-none transition focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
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
              </div>

              <button
                type="submit"
                disabled={signInForm.formState.isSubmitting || !isSupabaseConfigured}
                className="w-full rounded-xl bg-[#172B4D] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#223C69] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {signInForm.formState.isSubmitting ? 'Signing in...' : 'Sign In to Portal'}
              </button>
            </form>
          ) : (
            <form onSubmit={registerForm.handleSubmit(handleRegister)} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-[#172B4D]">Activate Client Account</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Use the same email registered with Sugam Construction to link your house.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Aarav Sharma"
                    {...registerForm.register('fullName')}
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/15"
                  />
                </div>
                {registerForm.formState.errors.fullName && (
                  <p className="mt-1 text-xs text-rose-600">
                    {registerForm.formState.errors.fullName.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    placeholder="client@example.com"
                    {...registerForm.register('email')}
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/15"
                  />
                </div>
                {registerForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-rose-600">
                    {registerForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Phone Number (Optional)
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="tel"
                    placeholder="+91 98765 43210"
                    {...registerForm.register('phone')}
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/15"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Password
                  </label>
                  <input
                    type="password"
                    placeholder="Min 6 chars"
                    {...registerForm.register('password')}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/15"
                  />
                  {registerForm.formState.errors.password && (
                    <p className="mt-1 text-xs text-rose-600">
                      {registerForm.formState.errors.password.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    placeholder="Repeat password"
                    {...registerForm.register('confirmPassword')}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/15"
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
                className="w-full rounded-xl bg-[#F59E0B] px-4 py-3 text-sm font-semibold text-[#172B4D] shadow-sm transition hover:bg-[#D97706] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {registerForm.formState.isSubmitting
                  ? 'Activating Account...'
                  : 'Create Client Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
