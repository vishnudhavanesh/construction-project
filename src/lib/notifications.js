import { supabase } from './supabase'

/**
 * Inserts an in-app notification for the homeowner assigned to `propertyId` (or `clientId`).
 * Uses `dedupKey` when provided so repeated saves or edits never generate duplicate alerts.
 */
export async function createClientNotification({
  clientId = null,
  propertyId = null,
  updateId = null,
  type = 'activity',
  title,
  message,
  linkPath = '/client',
  dedupKey = null,
  createdBy = null,
}) {
  if (!supabase) return { skipped: true }

  let targetClientId = clientId

  if (!targetClientId && propertyId) {
    const { data: prop, error: propErr } = await supabase
      .from('properties')
      .select('client_id')
      .eq('id', propertyId)
      .maybeSingle()

    if (propErr) throw propErr
    targetClientId = prop?.client_id || null
  }

  if (!targetClientId) {
    return { skipped: true, reason: 'Property is not assigned to a client yet.' }
  }

  const payload = {
    client_id: targetClientId,
    property_id: propertyId || null,
    update_id: updateId || null,
    type,
    title: title.trim(),
    message: message.trim(),
    link_path: linkPath,
    dedup_key: dedupKey || null,
    created_by: createdBy || null,
  }

  if (dedupKey) {
    const { error } = await supabase
      .from('notifications')
      .upsert(payload, { onConflict: 'dedup_key', ignoreDuplicates: true })
    if (error) throw error
  } else {
    const { error } = await supabase.from('notifications').insert(payload)
    if (error) throw error
  }

  return { skipped: false }
}
