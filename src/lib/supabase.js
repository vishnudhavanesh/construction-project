import { createClient } from '@supabase/supabase-js'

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
