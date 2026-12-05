import { createClient } from '@supabase/supabase-js'

export const PRODUCTION_SITE_URL = 'https://construction-project-lyart.vercel.app'
export const LOCAL_DEV_SITE_URL = 'http://localhost:5173'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || ''
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || ''

const isSecretKey = supabaseAnonKey.startsWith('sb_secret_')

const hasPlaceholderValues =
  !supabaseUrl ||
  !supabaseAnonKey ||
  supabaseUrl.includes('your-project-id') ||
  supabaseAnonKey.includes('your-supabase')

export const supabaseConfigError = isSecretKey
  ? 'Never use a Supabase secret key (sb_secret_...) in the frontend. Use your publishable/anon key instead.'
  : hasPlaceholderValues
    ? 'Supabase environment variables are missing. Check your .env file.'
    : ''

export const isSupabaseConfigured = Boolean(
  !isSecretKey &&
    !hasPlaceholderValues &&
    supabaseUrl.startsWith('http') &&
    supabaseAnonKey.length > 20
)

/**
 * Resolves the auth confirmation / recovery redirect URL.
 * Uses VITE_SITE_URL if provided, http://localhost:5173 in local Vite dev,
 * and https://construction-project-lyart.vercel.app in production.
 */
export function getAuthRedirectUrl(path = '/auth/callback') {
  const envSiteUrl = import.meta.env.VITE_SITE_URL?.trim()
  let baseUrl = envSiteUrl

  if (!baseUrl) {
    if (import.meta.env.DEV) {
      baseUrl =
        typeof window !== 'undefined' && window.location.hostname === 'localhost'
          ? window.location.port === '5173'
            ? window.location.origin
            : LOCAL_DEV_SITE_URL
          : LOCAL_DEV_SITE_URL
    } else if (
      typeof window !== 'undefined' &&
      !window.location.hostname.includes('localhost') &&
      !window.location.hostname.includes('127.0.0.1')
    ) {
      baseUrl = window.location.origin
    } else {
      baseUrl = PRODUCTION_SITE_URL
    }
  }

  const normalizedBase = baseUrl.replace(/\/+$/, '')
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${normalizedBase}${normalizedPath}`
}

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

/**
 * Creates a non-persisting Supabase client for admin-initiated client signup
 * so creating a client's login account does not overwrite the active admin session.
 */
export function createEphemeralAuthClient() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase environment variables are not configured.')
  }

  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}
