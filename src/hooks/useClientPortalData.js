import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { attachSignedPhotoUrls } from '../lib/storage'

export function useClientPortalData({ startDate = '', endDate = '' } = {}) {
  const [properties, setProperties] = useState([])
  const [activePropertyId, setActivePropertyId] = useState('')
  const [updates, setUpdates] = useState([])
  const [photos, setPhotos] = useState([])
  const [loading, setLoading] = useState(true)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [error, setError] = useState('')

  const loadProperties = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data: propRows, error: propErr } = await supabase
        .from('properties')
        .select('*')
        .order('created_at', { ascending: false })

      if (propErr) throw propErr
      const list = propRows || []
      setProperties(list)
      setActivePropertyId((prev) => {
        if (prev && list.some((p) => p.id === prev)) return prev
        return list[0]?.id || ''
      })
    } catch (err) {
      setError(err.message || 'Failed to load your assigned property.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadProperties()
  }, [loadProperties])

  useEffect(() => {
    if (!activePropertyId) {
      setUpdates([])
      setPhotos([])
      return undefined
    }

    let isMounted = true

    const loadPropertyDetails = async () => {
      setDetailsLoading(true)
      try {
        let updatesQuery = supabase
          .from('construction_updates')
          .select('*')
          .eq('property_id', activePropertyId)
          .order('update_date', { ascending: false })
          .order('created_at', { ascending: false })

        if (startDate) {
          updatesQuery = updatesQuery.gte('update_date', startDate)
        }
        if (endDate) {
          updatesQuery = updatesQuery.lte('update_date', endDate)
        }

        const [updatesRes, photosRes] = await Promise.all([
          updatesQuery,
          supabase
            .from('progress_photos')
            .select('*')
            .eq('property_id', activePropertyId)
            .order('taken_at', { ascending: false })
            .order('created_at', { ascending: false }),
        ])

        if (updatesRes.error) throw updatesRes.error
        if (photosRes.error) throw photosRes.error

        const signedPhotos = await attachSignedPhotoUrls(photosRes.data || [])

        if (isMounted) {
          setUpdates(updatesRes.data || [])
          setPhotos(signedPhotos)
        }
      } catch (err) {
        if (isMounted) {
          setError(err.message || 'Failed to load construction details.')
        }
      } finally {
        if (isMounted) {
          setDetailsLoading(false)
        }
      }
    }

    loadPropertyDetails()
    return () => {
      isMounted = false
    }
  }, [activePropertyId, startDate, endDate])

  const activeProperty = useMemo(
    () => properties.find((p) => p.id === activePropertyId) || null,
    [properties, activePropertyId]
  )

  return {
    loading,
    detailsLoading,
    error,
    properties,
    activeProperty,
    activePropertyId,
    setActivePropertyId,
    updates,
    photos,
    refresh: loadProperties,
  }
}
