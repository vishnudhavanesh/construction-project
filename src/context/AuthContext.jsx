import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { getAuthRedirectUrl, isSupabaseConfigured, supabase } from '../lib/supabase'

const AuthContext = createContext(null)

function formatProfileError(error) {
  if (!error) return 'Unable to load your account profile.'
  if (error.code === '42501' || error.message?.toLowerCase().includes('permission denied')) {
    return `Database permission denied (${error.message}). Please run the updated Supabase SQL grants in supabase/01_schema_and_rls.sql.`
  }
  return error.message || 'Unable to load your account profile.'
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [profileLoading, setProfileLoading] = useState(false)
  const [authError, setAuthError] = useState(null)
  const activeFetchRef = useRef(0)

  const fetchProfile = useCallback(async (authUser) => {
    if (!supabase || !authUser?.id) {
      setProfile(null)
      setProfileLoading(false)
      return { profile: null, error: null }
    }

    const fetchId = ++activeFetchRef.current
    setProfileLoading(true)
    setAuthError(null)

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle()

      if (fetchId !== activeFetchRef.current) {
        return { profile: null, error: null }
      }

      if (error) {
        const message = formatProfileError(error)
        setAuthError(message)
        setProfile(null)
        return { profile: null, error: message }
      }

      if (data) {
        setProfile(data)
        return { profile: data, error: null }
      }

      // If user verified email or signed up before the trigger was installed,
      // try creating their default 'client' profile row safely (enforced by RLS).
      const fallbackName =
        authUser.user_metadata?.full_name?.trim() ||
        authUser.email?.split('@')[0] ||
        'Homeowner'

      const { data: inserted, error: insertError } = await supabase
        .from('profiles')
        .insert({
          id: authUser.id,
          email: authUser.email || '',
          full_name: fallbackName,
          phone: authUser.user_metadata?.phone?.trim() || null,
          role: 'client',
        })
        .select()
        .single()

      if (fetchId !== activeFetchRef.current) {
        return { profile: null, error: null }
      }

      if (insertError) {
        const message =
          insertError.code === '42501'
            ? `No profile record exists for ${authUser.email} and automatic creation was blocked (${insertError.message}). Please run supabase/01_schema_and_rls.sql in Supabase SQL Editor.`
            : `Profile record not found for ${authUser.email}: ${insertError.message}`
        setAuthError(message)
        setProfile(null)
        return { profile: null, error: message }
      }

      setProfile(inserted)
      return { profile: inserted, error: null }
    } catch (err) {
      const message = err?.message || 'Unexpected error while loading your account profile.'
      setAuthError(message)
      setProfile(null)
      return { profile: null, error: message }
    } finally {
      if (fetchId === activeFetchRef.current) {
        setProfileLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return undefined
    }

    let isMounted = true

    const initAuth = async () => {
      try {
        const {
          data: { session: initialSession },
          error,
        } = await supabase.auth.getSession()

        if (error && isMounted) {
          setAuthError(error.message)
        }

        if (isMounted) {
          setSession(initialSession)
        }

        if (initialSession?.user) {
          await fetchProfile(initialSession.user)
        }
      } catch (err) {
        if (isMounted) setAuthError(err.message || 'Failed to initialize session.')
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    initAuth()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return
      setSession(nextSession)

      if (!nextSession?.user) {
        setProfile(null)
        setProfileLoading(false)
        if (event === 'SIGNED_OUT') {
          setAuthError(null)
        }
        return
      }

      // Skip redundant initial event since initAuth already fetches profile
      if (event === 'INITIAL_SESSION') return

      setTimeout(() => {
        if (isMounted) {
          fetchProfile(nextSession.user)
        }
      }, 0)
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [fetchProfile])

  const signIn = async ({ email, password }) => {
    if (!supabase) {
      throw new Error('Supabase is not configured. Please add your .env keys first.')
    }
    setAuthError(null)
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) throw error

    setSession(data.session)
    if (data?.user) {
      const { profile: loadedProfile, error: profileErr } = await fetchProfile(data.user)
      return {
        session: data.session,
        user: data.user,
        profile: loadedProfile,
        profileError: profileErr,
      }
    }

    return { session: data.session, user: data.user, profile: null, profileError: null }
  }

  const signUpClient = async ({ fullName, email, phone, password }) => {
    if (!supabase) {
      throw new Error('Supabase is not configured. Please add your .env keys first.')
    }
    setAuthError(null)
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: getAuthRedirectUrl('/auth/callback'),
        data: {
          full_name: fullName.trim(),
          phone: phone?.trim() || '',
        },
      },
    })
    if (error) throw error

    if (data?.session && data?.user) {
      setSession(data.session)
      await fetchProfile(data.user)
    }

    return data
  }

  const resendConfirmation = async (email) => {
    if (!supabase) {
      throw new Error('Supabase is not configured. Please add your .env keys first.')
    }
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: {
        emailRedirectTo: getAuthRedirectUrl('/auth/callback'),
      },
    })
    if (error) throw error
  }

  const signOut = async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    setSession(null)
    setProfile(null)
    setProfileLoading(false)
    setAuthError(null)
  }

  const updateProfile = async (updates) => {
    if (!supabase || !session?.user) {
      throw new Error('You must be signed in to update your profile.')
    }

    const { data, error } = await supabase
      .from('profiles')
      .update({
        full_name: updates.full_name,
        phone: updates.phone || null,
        company_name: updates.company_name || null,
      })
      .eq('id', session.user.id)
      .select()
      .single()

    if (error) throw error
    setProfile(data)
    return data
  }

  const updatePassword = async (newPassword) => {
    if (!supabase || !session?.user) {
      throw new Error('You must be signed in to change your password.')
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) throw error
  }

  const resetPassword = async (email) => {
    if (!supabase) {
      throw new Error('Supabase is not configured. Please add your .env keys first.')
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: getAuthRedirectUrl('/auth/callback?type=recovery'),
    })
    if (error) throw error
  }

  const refreshProfile = useCallback(async () => {
    if (!session?.user) return null
    const { profile: refreshed } = await fetchProfile(session.user)
    return refreshed
  }, [session, fetchProfile])

  const value = {
    session,
    user: session?.user ?? null,
    profile,
    role: profile?.role ?? null,
    loading,
    profileLoading,
    authError,
    isAuthenticated: Boolean(session?.user),
    isAdmin: profile?.role === 'admin',
    isClient: profile?.role === 'client',
    signIn,
    signUpClient,
    resendConfirmation,
    signOut,
    updateProfile,
    updatePassword,
    resetPassword,
    refreshProfile,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider')
  }
  return ctx
}
