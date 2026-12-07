import { useCallback, useEffect, useMemo, useState } from 'react'
import { Calendar, Camera, ImagePlus, Trash2, UploadCloud } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { createClientNotification } from '../../lib/notifications'
import { supabase } from '../../lib/supabase'
import { CONSTRUCTION_STAGES, formatDate } from '../../lib/constants'
import {
  attachSignedPhotoUrls,
  deleteConstructionPhotoFile,
  uploadConstructionPhoto,
  validatePhotoFile,
} from '../../lib/storage'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import {
  EmptyState,
  FeedbackBanner,
  LoadingScreen,
  PageHeader,
} from '../../components/ui/FeedbackBanner'
import { Modal } from '../../components/ui/Modal'
import { PhotoLightbox } from '../../components/ui/PhotoLightbox'

export function PhotosManagementPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [properties, setProperties] = useState([])
  const [updates, setUpdates] = useState([])
  const [photos, setPhotos] = useState([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState(null)

  const [propertyFilter, setPropertyFilter] = useState('all')
  const [stageFilter, setStageFilter] = useState('all')
  const [lightboxIndex, setLightboxIndex] = useState(null)

  // Upload modal state
  const [uploadModalOpen, setUploadModalOpen] = useState(false)
  const [uploadPropertyId, setUploadPropertyId] = useState('')
  const [uploadUpdateId, setUploadUpdateId] = useState('')
  const [uploadStage, setUploadStage] = useState(CONSTRUCTION_STAGES[0])
  const [uploadCaption, setUploadCaption] = useState('')
  const [uploadDate, setUploadDate] = useState(() => new Date().toISOString().split('T')[0])
  const [selectedFiles, setSelectedFiles] = useState([])
  const [uploading, setUploading] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [propsRes, updatesRes, photosRes] = await Promise.all([
        supabase.from('properties').select('id, title, current_stage').order('title'),
        supabase
          .from('construction_updates')
          .select('id, property_id, title, stage_name, update_date')
          .order('update_date', { ascending: false }),
        supabase
          .from('progress_photos')
          .select('*, property:properties(id, title), update:construction_updates(id, title)')
          .order('taken_at', { ascending: false })
          .order('created_at', { ascending: false }),
      ])

      if (propsRes.error) throw propsRes.error
      if (updatesRes.error) throw updatesRes.error
      if (photosRes.error) throw photosRes.error

      const propList = propsRes.data || []
      setProperties(propList)
      setUpdates(updatesRes.data || [])

      const signedPhotos = await attachSignedPhotoUrls(photosRes.data || [])
      setPhotos(signedPhotos)

      setUploadPropertyId((prev) => prev || propList[0]?.id || '')
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to load site photos.' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const updatesForUploadProperty = useMemo(
    () => updates.filter((u) => u.property_id === uploadPropertyId),
    [updates, uploadPropertyId]
  )

  const filteredPhotos = useMemo(() => {
    return photos.filter((photo) => {
      const matchProp = propertyFilter === 'all' || photo.property_id === propertyFilter
      const matchStage = stageFilter === 'all' || photo.stage_name === stageFilter
      return matchProp && matchStage
    })
  }, [photos, propertyFilter, stageFilter])

  const openUploadModal = () => {
    const defaultProp =
      properties.find((p) => p.id === propertyFilter) || properties[0] || null
    setUploadPropertyId(defaultProp?.id || '')
    setUploadStage(defaultProp?.current_stage || CONSTRUCTION_STAGES[0])
    setUploadUpdateId('')
    setUploadCaption('')
    setUploadDate(new Date().toISOString().split('T')[0])
    setSelectedFiles([])
    setUploadModalOpen(true)
  }

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || [])
    for (const file of files) {
      const err = validatePhotoFile(file)
      if (err) {
        setFeedback({ type: 'error', message: err })
        return
      }
    }
    setSelectedFiles(files)
  }

  const handleUploadSubmit = async (e) => {
    e.preventDefault()
    if (!uploadPropertyId) {
      setFeedback({ type: 'error', message: 'Please select a property.' })
      return
    }
    if (selectedFiles.length === 0) {
      setFeedback({ type: 'error', message: 'Please choose at least one image to upload.' })
      return
    }

    setUploading(true)
    setFeedback(null)

    try {
      const rowsToInsert = []
      for (const file of selectedFiles) {
        const storagePath = await uploadConstructionPhoto({
          propertyId: uploadPropertyId,
          file,
        })

        rowsToInsert.push({
          property_id: uploadPropertyId,
          update_id: uploadUpdateId || null,
          storage_path: storagePath,
          caption: uploadCaption.trim() || file.name.replace(/\.[^/.]+$/, ''),
          stage_name: uploadStage,
          taken_at: uploadDate,
          uploaded_by: user?.id || null,
        })
      }

      const { error } = await supabase.from('progress_photos').insert(rowsToInsert)
      if (error) throw error

      try {
        await createClientNotification({
          propertyId: uploadPropertyId,
          updateId: uploadUpdateId || null,
          type: 'photo',
          title: `${rowsToInsert.length} New Construction Photo${rowsToInsert.length > 1 ? 's' : ''} Uploaded`,
          message: `${uploadStage}: ${uploadCaption.trim() || 'New site inspection photos are ready to view.'}`,
          linkPath: '/client/photos',
          createdBy: user?.id || null,
        })
      } catch {
        // Ignore non-fatal notification insert issues
      }

      const msg = `${rowsToInsert.length} photo${rowsToInsert.length > 1 ? 's' : ''} uploaded securely.`
      setFeedback({
        type: 'success',
        message: msg,
      })
      showToast({ type: 'success', message: msg })
      setUploadModalOpen(false)
      await loadData()
    } catch (err) {
      const msg = err.message || 'Photo upload failed.'
      setFeedback({ type: 'error', message: msg })
      showToast({ type: 'error', message: msg })
    } finally {
      setUploading(false)
    }
  }

  const handleDeletePhoto = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteConstructionPhotoFile(deleteTarget.storage_path)
      const { error } = await supabase
        .from('progress_photos')
        .delete()
        .eq('id', deleteTarget.id)
      if (error) throw error

      setFeedback({ type: 'success', message: 'Photo deleted.' })
      setDeleteTarget(null)
      await loadData()
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to delete photo.' })
    } finally {
      setDeleting(false)
    }
  }

  if (loading) return <LoadingScreen message="Loading progress photos..." />

  return (
    <div className="space-y-6">
      <PageHeader
        title="Progress Photos"
        subtitle="Upload private site photos visible only to the assigned homeowner."
        action={
          <button
            type="button"
            onClick={openUploadModal}
            disabled={properties.length === 0}
            className="inline-flex items-center gap-2 rounded-full bg-[#172B4D] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B1324] disabled:opacity-50"
          >
            <ImagePlus className="h-4 w-4 text-[#F59E0B]" />
            Upload Photos
          </button>
        }
      />

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Filters */}
      <div className="solutionx-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={propertyFilter}
            onChange={(e) => setPropertyFilter(e.target.value)}
            className="rounded-full border border-slate-200 bg-[#F5F7FA] px-4 py-2 text-sm font-medium text-[#172B4D] outline-none focus:border-[#172B4D]"
          >
            <option value="all">All Properties</option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="rounded-full border border-slate-200 bg-[#F5F7FA] px-4 py-2 text-sm font-medium text-[#172B4D] outline-none focus:border-[#172B4D]"
          >
            <option value="all">All Stages</option>
            {CONSTRUCTION_STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>
        </div>

        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
          {filteredPhotos.length} photo{filteredPhotos.length === 1 ? '' : 's'}
        </span>
      </div>

      {filteredPhotos.length === 0 ? (
        <EmptyState
          icon={Camera}
          title="No site photos yet"
          description="Upload construction progress images to showcase real-time site milestones."
          action={
            properties.length > 0 && (
              <button
                type="button"
                onClick={openUploadModal}
                className="rounded-full bg-[#172B4D] px-5 py-2 text-sm font-semibold text-white"
              >
                Upload First Photo
              </button>
            )
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPhotos.map((photo, index) => (
            <div
              key={photo.id}
              className="solutionx-card group overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <button
                type="button"
                onClick={() => setLightboxIndex(index)}
                className="relative block aspect-video w-full overflow-hidden bg-slate-100 text-left"
              >
                {photo.signedUrl ? (
                  <img
                    src={photo.signedUrl}
                    alt={photo.caption || 'Construction progress'}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
                    Unable to load signed image
                  </div>
                )}
                {photo.stage_name && (
                  <span className="absolute left-3 top-3 rounded-full bg-[#172B4D]/85 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                    {photo.stage_name}
                  </span>
                )}
              </button>

              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#172B4D]">
                      {photo.caption || 'Site progress photo'}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {photo.property?.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(photo)}
                    className="rounded-full p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    title="Delete photo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatDate(photo.taken_at || photo.created_at)}
                  </span>
                  {photo.update?.title && (
                    <span className="max-w-[160px] truncate rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                      {photo.update.title}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      <Modal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        title="Upload Construction Photos"
        subtitle="JPG, PNG, or WEBP up to 5 MB per photo."
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Property *
              </label>
              <select
                value={uploadPropertyId}
                onChange={(e) => {
                  const nextId = e.target.value
                  setUploadPropertyId(nextId)
                  setUploadUpdateId('')
                  const p = properties.find((item) => item.id === nextId)
                  if (p?.current_stage) setUploadStage(p.current_stage)
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Stage</label>
              <select
                value={uploadStage}
                onChange={(e) => setUploadStage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              >
                {CONSTRUCTION_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Link to Milestone Update (Optional)
            </label>
            <select
              value={uploadUpdateId}
              onChange={(e) => setUploadUpdateId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
            >
              <option value="">-- General Site Photo --</option>
              {updatesForUploadProperty.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.title} ({formatDate(u.update_date)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Caption</label>
              <input
                type="text"
                value={uploadCaption}
                onChange={(e) => setUploadCaption(e.target.value)}
                placeholder="e.g., West elevation brickwork"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#172B4D]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Date Taken</label>
              <input
                type="date"
                value={uploadDate}
                onChange={(e) => setUploadDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#172B4D]"
              />
            </div>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-[#F5F7FA] px-4 py-7 text-center transition hover:border-[#F59E0B] hover:bg-amber-50/30">
            <UploadCloud className="h-8 w-8 text-[#172B4D]" />
            <span className="mt-2 text-sm font-semibold text-[#172B4D]">
              Click to select site photos
            </span>
            <span className="mt-1 text-xs text-slate-500">
              You can select multiple JPG, PNG, or WEBP files (max 5 MB each)
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {selectedFiles.length > 0 && (
            <div className="rounded-2xl bg-[#F5F7FA] p-3.5 text-xs text-slate-700">
              <p className="font-semibold text-[#172B4D]">
                {selectedFiles.length} file{selectedFiles.length > 1 ? 's' : ''} ready:
              </p>
              <ul className="mt-1 space-y-0.5 text-slate-600">
                {selectedFiles.map((f) => (
                  <li key={f.name} className="truncate">
                    &bull; {f.name} ({(f.size / 1024 / 1024).toFixed(2)} MB)
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setUploadModalOpen(false)}
              className="rounded-full border border-slate-200 px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || selectedFiles.length === 0}
              className="rounded-full bg-[#172B4D] px-6 py-2 text-sm font-semibold text-white hover:bg-[#0B1324] disabled:opacity-60"
            >
              {uploading ? 'Uploading...' : 'Upload Photos'}
            </button>
          </div>
        </form>
      </Modal>

      <PhotoLightbox
        photos={filteredPhotos}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onSelectIndex={setLightboxIndex}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeletePhoto}
        loading={deleting}
        title="Delete Photo"
        message={`Are you sure you want to permanently delete "${deleteTarget?.caption || 'this photo'}"?`}
      />
    </div>
  )
}
