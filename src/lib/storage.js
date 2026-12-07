import { STORAGE_BUCKET, sanitizeFilename } from './constants'
import { supabase } from './supabase'

const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export function validatePhotoFile(file) {
  if (!file) return 'Please choose an image file.'
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return `${file.name}: Only JPG, PNG, and WEBP images are allowed.`
  }
  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    return `${file.name}: File size must be 5 MB or less.`
  }
  return null
}

/**
 * Uploads a progress photo into `<propertyId>/<timestamp>-<filename>` inside the private bucket.
 */
export async function uploadConstructionPhoto({ propertyId, file }) {
  if (!supabase) throw new Error('Supabase is not configured.')

  const validationError = validatePhotoFile(file)
  if (validationError) {
    throw new Error(validationError)
  }

  const safeName = sanitizeFilename(file.name)
  const storagePath = `${propertyId}/${Date.now()}-${safeName}`

  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
    })

  if (error) {
    throw error
  }

  return storagePath
}

/**
 * Uploads a private client feedback attachment under `<propertyId>/feedback/<timestamp>-<filename>`.
 */
export async function uploadFeedbackAttachment({ propertyId, file }) {
  if (!supabase) throw new Error('Supabase is not configured.')

  const validationError = validatePhotoFile(file)
  if (validationError) {
    throw new Error(validationError)
  }

  const safeName = sanitizeFilename(file.name)
  const storagePath = `${propertyId}/feedback/${Date.now()}-${safeName}`

  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
    })

  if (error) {
    throw error
  }

  return storagePath
}

export async function getSignedPhotoUrl(storagePath, expiresInSeconds = 3600) {
  if (!supabase || !storagePath) return null
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(storagePath, expiresInSeconds)
  if (error) return null
  return data?.signedUrl || null
}

export async function deleteConstructionPhotoFile(storagePath) {
  if (!supabase || !storagePath) return
  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .remove([storagePath])

  if (error) {
    throw error
  }
}

/**
 * Generates temporary signed URLs for a list of photo records stored in the private bucket.
 */
export async function attachSignedPhotoUrls(photoRows, expiresInSeconds = 3600) {
  if (!supabase || !Array.isArray(photoRows) || photoRows.length === 0) {
    return photoRows || []
  }

  const paths = photoRows.map((p) => p.storage_path).filter(Boolean)
  if (paths.length === 0) return photoRows

  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrls(paths, expiresInSeconds)

  if (error || !data) {
    return photoRows.map((photo) => ({ ...photo, signedUrl: null }))
  }

  const urlMap = new Map()
  data.forEach((item) => {
    if (item?.path && item?.signedUrl) {
      urlMap.set(item.path, item.signedUrl)
    }
  })

  return photoRows.map((photo) => ({
    ...photo,
    signedUrl: urlMap.get(photo.storage_path) || null,
  }))
}
