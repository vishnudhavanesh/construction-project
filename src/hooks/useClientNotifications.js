import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'

export function useClientNotifications() {
  const { isAuthenticated, isClient, user } = useAuth()
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const fetchNotifications = useCallback(async () => {
    if (!supabase || !isAuthenticated || !isClient) {
      setNotifications([])
      return
    }

    setLoading(true)
    setError('')
    try {
      const { data, error: fetchErr } = await supabase
        .from('notifications')
        .select('*, property:properties(id, title, property_code)')
        .order('created_at', { ascending: false })
        .limit(100)

      if (fetchErr) throw fetchErr
      setNotifications(data || [])
    } catch (err) {
      setError(err.message || 'Failed to load notifications.')
    } finally {
      setLoading(false)
    }
  }, [isAuthenticated, isClient])

  useEffect(() => {
    fetchNotifications()
  }, [fetchNotifications])

  // Subscribe to Supabase Realtime when available; fallback gracefully if unavailable
  useEffect(() => {
    if (!supabase || !isAuthenticated || !isClient || !user?.id) {
      return undefined
    }

    let channel = null
    try {
      channel = supabase
        .channel(`client-notifications-${user.id}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'notifications' },
          () => {
            fetchNotifications()
          }
        )
        .subscribe()
    } catch {
      // Safe fallback: normal fetching remains active
    }

    const onWindowFocus = () => {
      fetchNotifications()
    }
    window.addEventListener('focus', onWindowFocus)

    return () => {
      window.removeEventListener('focus', onWindowFocus)
      if (channel && supabase) {
        supabase.removeChannel(channel)
      }
    }
  }, [isAuthenticated, isClient, user?.id, fetchNotifications])

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  )

  const markAsRead = useCallback(async (notificationId) => {
    if (!supabase || !notificationId) return
    const nowIso = new Date().toISOString()

    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, is_read: true, read_at: nowIso } : n))
    )

    const { error: updateErr } = await supabase
      .from('notifications')
      .update({ is_read: true, read_at: nowIso })
      .eq('id', notificationId)

    if (updateErr) {
      await fetchNotifications()
      throw updateErr
    }
  }, [fetchNotifications])

  const markAllAsRead = useCallback(async () => {
    if (!supabase) return
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id)
    if (unreadIds.length === 0) return

    const nowIso = new Date().toISOString()
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, is_read: true, read_at: n.read_at || nowIso }))
    )

    const { error: updateErr } = await supabase
      .from('notifications')
      .update({ is_read: true, read_at: nowIso })
      .in('id', unreadIds)

    if (updateErr) {
      await fetchNotifications()
      throw updateErr
    }
  }, [notifications, fetchNotifications])

  return {
    notifications,
    unreadCount,
    loading,
    error,
    markAsRead,
    markAllAsRead,
    refresh: fetchNotifications,
  }
}
