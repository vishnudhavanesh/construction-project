import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [authError, setAuthError] = useState(null)

  const fetchProfile = useCallback(async (userId) => {
    if (!supabase || !userId) {
      setProfile(null)
      return null
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()

    if (error) {
      setAuthError(error.message)
      setProfile(null)
      return null
    }

    setProfile(data)
    return data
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

        if (error) {
          if (isMounted) setAuthError(error.message)
        }

        if (isMounted) {
          setSession(initialSession)
        }

        if (initialSession?.user) {
          await fetchProfile(initialSession.user.id)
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
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return
      setSession(nextSession)

      if (nextSession?.user) {
        // Defer profile query slightly so trigger-created rows are visible right after signup
        setTimeout(() => {
          if (isMounted) {
            fetchProfile(nextSession.user.id)
          }
        }, 0)
      } else {
        setProfile(null)
      }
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

    const loadedProfile = data?.user ? await fetchProfile(data.user.id) : null
    return { session: data.session, user: data.user, profile: loadedProfile }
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
        data: {
          full_name: fullName.trim(),
          phone: phone?.trim() || '',
        },
      },
    })
    if (error) throw error

    if (data?.session && data?.user) {
      await fetchProfile(data.user.id)
    }

    return data
  }

  const signOut = async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    setSession(null)
    setProfile(null)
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

  const refreshProfile = useCallback(async () => {
    if (!session?.user) return null
    return fetchProfile(session.user.id)
  }, [session, fetchProfile])

  const value = {
    session,
    user: session?.user ?? null,
    profile,
    role: profile?.role ?? null,
    loading,
    authError,
    isAuthenticated: Boolean(session?.user),
    isAdmin: profile?.role === 'admin',
    isClient: profile?.role === 'client',
    signIn,
    signUpClient,
    signOut,
    updateProfile,
    updatePassword,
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
