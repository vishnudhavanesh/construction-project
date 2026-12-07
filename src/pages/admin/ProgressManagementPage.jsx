import { useCallback, useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  ClipboardList,
  Edit2,
  Plus,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { createClientNotification } from '../../lib/notifications'
import { supabase } from '../../lib/supabase'
import {
  CONSTRUCTION_STAGES,
  UPDATE_STATUS_OPTIONS,
  toLocalDateISO,
} from '../../lib/constants'
import {
  attachSignedPhotoUrls,
  deleteConstructionPhotoFile,
  uploadConstructionPhoto,
  validatePhotoFile,
} from '../../lib/storage'
import { ActivityCard } from '../../components/ui/ActivityCard'
import {
  ActivityDateFilter,
  resolveDateFilterRange,
} from '../../components/ui/ActivityDateFilter'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import {
  EmptyState,
  FeedbackBanner,
  LoadingScreen,
  PageHeader,
} from '../../components/ui/FeedbackBanner'
import { Modal } from '../../components/ui/Modal'
import { PhotoLightbox } from '../../components/ui/PhotoLightbox'
import { ProgressBar } from '../../components/ui/ProgressBar'
import { StageStepper } from '../../components/ui/StageStepper'
import { StatusBadge } from '../../components/ui/StatusBadge'

const activitySchema = z.object({
  property_id: z.string().min(1, 'Please select a property.'),
  stage_name: z.string().min(1, 'Construction stage is required.'),
  custom_stage: z.string().optional(),
  title: z.string().min(3, 'Work title is required.'),
  description: z.string().optional(),
  progress_percentage: z.coerce.number().min(0).max(100),
  status: z.enum(['pending', 'in_progress', 'completed', 'delayed']),
  update_date: z.string().min(1, 'Work date is required.'),
  inspector_notes: z.string().optional(),
  syncPropertyProgress: z.boolean().optional(),
})

export function ProgressManagementPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [properties, setProperties] = useState([])
  const [selectedPropertyId, setSelectedPropertyId] = useState('')
  const [updates, setUpdates] = useState([])
  const [photos, setPhotos] = useState([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState(null)

  const [datePreset, setDatePreset] = useState('all')
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingUpdate, setEditingUpdate] = useState(null)
  const [selectedFiles, setSelectedFiles] = useState([])
  const [photoError, setPhotoError] = useState('')
  const [removingPhotoId, setRemovingPhotoId] = useState('')

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const [lightboxPhotos, setLightboxPhotos] = useState([])
  const [lightboxIndex, setLightboxIndex] = useState(null)

  const { startDate, endDate } = useMemo(
    () => resolveDateFilterRange(datePreset, customStart, customEnd),
    [datePreset, customStart, customEnd]
  )

  const form = useForm({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      property_id: '',
      stage_name: CONSTRUCTION_STAGES[0],
      custom_stage: '',
      title: '',
      description: '',
      progress_percentage: 0,
      status: 'in_progress',
      update_date: '',
      inspector_notes: '',
      syncPropertyProgress: true,
    },
  })

  const watchedStage = form.watch('stage_name')

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      let updatesQuery = supabase
        .from('construction_updates')
        .select('*, property:properties(id, title, property_code)')
        .order('update_date', { ascending: false })
        .order('created_at', { ascending: false })

      if (startDate) {
        updatesQuery = updatesQuery.gte('update_date', startDate)
      }
      if (endDate) {
        updatesQuery = updatesQuery.lte('update_date', endDate)
      }

      const [propsRes, updatesRes, photosRes] = await Promise.all([
        supabase
          .from('properties')
          .select('*, client:clients(id, full_name)')
          .order('title', { ascending: true }),
        updatesQuery,
        supabase
          .from('progress_photos')
          .select('*')
          .order('taken_at', { ascending: false })
          .order('created_at', { ascending: false }),
      ])

      if (propsRes.error) throw propsRes.error
      if (updatesRes.error) throw updatesRes.error
      if (photosRes.error) throw photosRes.error

      const propList = propsRes.data || []
      const signedPhotos = await attachSignedPhotoUrls(photosRes.data || [])

      setProperties(propList)
      setUpdates(updatesRes.data || [])
      setPhotos(signedPhotos)
      setSelectedPropertyId((prev) => prev || propList[0]?.id || 'all')
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to load progress updates.' })
    } finally {
      setLoading(false)
    }
  }, [startDate, endDate])

  useEffect(() => {
    loadData()
  }, [loadData])

  const selectedProperty = useMemo(
    () => properties.find((p) => p.id === selectedPropertyId) || null,
    [properties, selectedPropertyId]
  )

  const filteredUpdates = useMemo(() => {
    if (!selectedPropertyId || selectedPropertyId === 'all') return updates
    return updates.filter((u) => u.property_id === selectedPropertyId)
  }, [updates, selectedPropertyId])

  const photosByUpdateId = useMemo(() => {
    const map = new Map()
    photos.forEach((photo) => {
      if (!photo.update_id) return
      const existing = map.get(photo.update_id) || []
      existing.push(photo)
      map.set(photo.update_id, existing)
    })
    return map
  }, [photos])

  const openAddModal = () => {
    const defaultProp = selectedProperty || properties[0] || null
    setEditingUpdate(null)
    setSelectedFiles([])
    setPhotoError('')
    form.reset({
      property_id: defaultProp?.id || '',
      stage_name: defaultProp?.current_stage || CONSTRUCTION_STAGES[0],
      custom_stage: '',
      title: '',
      description: '',
      progress_percentage: defaultProp?.overall_progress ?? 0,
      status: 'in_progress',
      update_date: toLocalDateISO(),
      inspector_notes: '',
      syncPropertyProgress: true,
    })
    setModalOpen(true)
  }

  const openEditModal = (upd) => {
    const isStandardStage = CONSTRUCTION_STAGES.includes(upd.stage_name)
    setEditingUpdate(upd)
    setSelectedFiles([])
    setPhotoError('')
    form.reset({
      property_id: upd.property_id,
      stage_name: isStandardStage ? upd.stage_name : '__custom__',
      custom_stage: isStandardStage ? '' : upd.stage_name,
      title: upd.title,
      description: upd.description || '',
      progress_percentage: upd.progress_percentage ?? 0,
      status: upd.status,
      update_date: upd.update_date || toLocalDateISO(),
      inspector_notes: upd.inspector_notes || '',
      syncPropertyProgress: true,
    })
    setModalOpen(true)
  }

  const handleFilesSelected = (e) => {
    setPhotoError('')
    const files = Array.from(e.target.files || [])
    for (const file of files) {
      const err = validatePhotoFile(file)
      if (err) {
        setPhotoError(err)
        return
      }
    }
    setSelectedFiles((prev) => [...prev, ...files])
    e.target.value = ''
  }

  const removeQueuedFile = (index) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const handleRemoveAttachedPhoto = async (photo) => {
    setRemovingPhotoId(photo.id)
    setPhotoError('')
    try {
      await deleteConstructionPhotoFile(photo.storage_path)
      const { error } = await supabase.from('progress_photos').delete().eq('id', photo.id)
      if (error) throw error
      setPhotos((prev) => prev.filter((item) => item.id !== photo.id))
    } catch (err) {
      setPhotoError(err.message || 'Failed to remove attached photo.')
    } finally {
      setRemovingPhotoId('')
    }
  }

  const onSubmit = async (values) => {
    setFeedback(null)
    setPhotoError('')

    const resolvedStage =
      values.stage_name === '__custom__'
        ? values.custom_stage?.trim() || 'General Work'
        : values.stage_name

    const payload = {
      property_id: values.property_id,
      stage_name: resolvedStage,
      title: values.title.trim(),
      description: values.description?.trim() || null,
      progress_percentage: Number(values.progress_percentage) || 0,
      status: values.status,
      update_date: values.update_date,
      inspector_notes: values.inspector_notes?.trim() || null,
    }

    try {
      let savedUpdate = null

      if (editingUpdate) {
        const { data, error } = await supabase
          .from('construction_updates')
          .update(payload)
          .eq('id', editingUpdate.id)
          .select()
          .single()
        if (error) throw error
        savedUpdate = data
      } else {
        const { data, error } = await supabase
          .from('construction_updates')
          .insert({
            ...payload,
            created_by: user?.id || null,
          })
          .select()
          .single()
        if (error) throw error
        savedUpdate = data
      }

      // Upload any attached activity photos to the private bucket
      if (selectedFiles.length > 0 && savedUpdate?.id) {
        const photoRows = []
        for (const file of selectedFiles) {
          const storagePath = await uploadConstructionPhoto({
            propertyId: values.property_id,
            file,
          })
          photoRows.push({
            property_id: values.property_id,
            update_id: savedUpdate.id,
            storage_path: storagePath,
            caption: values.title.trim(),
            stage_name: resolvedStage,
            taken_at: values.update_date,
            uploaded_by: user?.id || null,
          })
        }

        const { error: photoInsertErr } = await supabase
          .from('progress_photos')
          .insert(photoRows)
        if (photoInsertErr) throw photoInsertErr
      }

      if (values.syncPropertyProgress) {
        const pct = Number(values.progress_percentage) || 0
        const nextPropertyStatus =
          pct >= 100 || resolvedStage === 'Completed' ? 'completed' : 'in_progress'

        const { error: propErr } = await supabase
          .from('properties')
          .update({
            current_stage: resolvedStage,
            overall_progress: pct,
            status: nextPropertyStatus,
          })
          .eq('id', values.property_id)

        if (propErr) throw propErr
      }

      // Notify assigned client ONLY when a new activity is created (avoid duplicates on edit)
      if (!editingUpdate && savedUpdate?.id) {
        const isStageDone =
          resolvedStage === 'Completed' || Number(values.progress_percentage) >= 100
        const photoNote =
          selectedFiles.length > 0
            ? ` (${selectedFiles.length} site photo${selectedFiles.length > 1 ? 's' : ''} attached)`
            : ''
        try {
          await createClientNotification({
            propertyId: values.property_id,
            updateId: savedUpdate.id,
            type: isStageDone ? 'stage_completed' : 'activity',
            title: isStageDone
              ? `Stage Completed: ${resolvedStage}`
              : `New Site Activity: ${values.title.trim()}`,
            message: `${resolvedStage} — ${values.title.trim()}${photoNote}`,
            linkPath: '/client/timeline',
            dedupKey: `activity:${savedUpdate.id}`,
            createdBy: user?.id || null,
          })
        } catch {
          // Notification failure should not block saving the activity
        }
      }

      const photoSummary =
        selectedFiles.length > 0
          ? ` with ${selectedFiles.length} photo${selectedFiles.length > 1 ? 's' : ''}`
          : ''

      const successText = editingUpdate
        ? `Construction activity updated${photoSummary}.`
        : `Daily construction activity saved${photoSummary}.`
      setFeedback({
        type: 'success',
        message: successText,
      })
      showToast({ type: 'success', message: successText })
      setModalOpen(false)
      setSelectedFiles([])
      await loadData()
    } catch (err) {
      const msg = err.message || 'Failed to save activity.'
      setFeedback({ type: 'error', message: msg })
      showToast({ type: 'error', message: msg })
    }
  }

  const handleDeleteUpdate = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const { error } = await supabase
        .from('construction_updates')
        .delete()
        .eq('id', deleteTarget.id)
      if (error) throw error
      setFeedback({ type: 'success', message: 'Construction activity deleted.' })
      setDeleteTarget(null)
      await loadData()
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to delete activity.' })
    } finally {
      setDeleting(false)
    }
  }

  if (loading) return <LoadingScreen message="Loading construction progress..." />

  const existingActivityPhotos = editingUpdate
    ? photosByUpdateId.get(editingUpdate.id) || []
    : []

  return (
    <div className="space-y-6">
      <PageHeader
        title="Construction Progress & Daily Activity"
        subtitle="Log daily site activities, upload multiple photos, add remarks, and track stage completion."
        action={
          <button
            type="button"
            onClick={openAddModal}
            disabled={properties.length === 0}
            className="inline-flex items-center gap-2 rounded-full bg-[#172B4D] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B1324] disabled:opacity-50"
          >
            <Plus className="h-4 w-4 text-[#F59E0B]" />
            Add Daily Activity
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

      {properties.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No properties available"
          description="Create a property first before logging construction activities."
        />
      ) : (
        <>
          {/* Property + Date Range Filter Bar */}
          <div className="solutionx-card space-y-4 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Property
                </label>
                <select
                  value={selectedPropertyId}
                  onChange={(e) => setSelectedPropertyId(e.target.value)}
                  className="rounded-full border border-slate-200 bg-[#F5F7FA] px-4 py-2 text-sm font-medium text-[#172B4D] outline-none focus:border-[#172B4D]"
                >
                  <option value="all">All Properties</option>
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} {p.client ? `(${p.client.full_name})` : '(Unassigned)'}
                    </option>
                  ))}
                </select>
              </div>
              <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                {filteredUpdates.length} activit{filteredUpdates.length === 1 ? 'y' : 'ies'}
              </span>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <ActivityDateFilter
                preset={datePreset}
                onPresetChange={setDatePreset}
                customStart={customStart}
                onCustomStartChange={setCustomStart}
                customEnd={customEnd}
                onCustomEndChange={setCustomEnd}
              />
            </div>
          </div>

          {/* Selected Property Stage Stepper */}
          {selectedProperty && (
            <div className="solutionx-card space-y-5 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#172B4D]">
                    {selectedProperty.title}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Client: {selectedProperty.client?.full_name || 'Unassigned'} &bull; Current
                    Stage:{' '}
                    <span className="font-semibold text-[#172B4D]">
                      {selectedProperty.current_stage}
                    </span>
                  </p>
                </div>
                <StatusBadge status={selectedProperty.status} />
              </div>

              <ProgressBar value={selectedProperty.overall_progress} size="lg" />
              <StageStepper
                currentStage={selectedProperty.current_stage}
                status={selectedProperty.status}
              />
            </div>
          )}

          {/* Activities List (Newest First) */}
          {filteredUpdates.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No construction updates available for this period"
              description="Log a daily construction activity or broaden the date filter to see older records."
              action={
                <button
                  type="button"
                  onClick={openAddModal}
                  className="rounded-full bg-[#172B4D] px-5 py-2 text-sm font-semibold text-white"
                >
                  + Add Daily Activity
                </button>
              }
            />
          ) : (
            <div className="space-y-4">
              {filteredUpdates.map((upd) => (
                <ActivityCard
                  key={upd.id}
                  activity={upd}
                  photos={photosByUpdateId.get(upd.id) || []}
                  propertyLabel={upd.property?.title}
                  onPhotoClick={(photoGroup, idx) => {
                    setLightboxPhotos(photoGroup)
                    setLightboxIndex(idx)
                  }}
                  actions={
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(upd)}
                        className="rounded-full border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100"
                        title="Edit activity"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(upd)}
                        className="rounded-full border border-slate-200 p-2 text-rose-600 transition hover:bg-rose-50"
                        title="Delete activity"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  }
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* Add / Edit Daily Activity Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUpdate ? 'Edit Construction Activity' : 'Log Daily Construction Activity'}
        subtitle="Save daily work details, remarks, and photos visible on the homeowner dashboard."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Property *
              </label>
              <select
                {...form.register('property_id')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              {form.formState.errors.property_id && (
                <p className="mt-1 text-xs text-rose-600">
                  {form.formState.errors.property_id.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Work Date *
              </label>
              <input
                type="date"
                {...form.register('update_date')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              />
              {form.formState.errors.update_date && (
                <p className="mt-1 text-xs text-rose-600">
                  {form.formState.errors.update_date.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Construction Stage *
              </label>
              <select
                {...form.register('stage_name')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              >
                {CONSTRUCTION_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
                <option value="__custom__">Custom Stage...</option>
              </select>
            </div>

            {watchedStage === '__custom__' ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Custom Stage Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g., Compound Wall Brickwork"
                  {...form.register('custom_stage')}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
                />
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Activity Status
                </label>
                <select
                  {...form.register('status')}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
                >
                  {UPDATE_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Work Title *
              </label>
              <input
                type="text"
                placeholder="e.g., First Floor Slab Concrete Pour Completed"
                {...form.register('title')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              />
              {form.formState.errors.title && (
                <p className="mt-1 text-xs text-rose-600">
                  {form.formState.errors.title.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Overall Progress (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                {...form.register('progress_percentage')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Detailed Description of Completed Work
            </label>
            <textarea
              rows={3}
              placeholder="Describe the daily work completed, materials used, team progress, and quality checks..."
              {...form.register('description')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Admin / Site Engineer Remarks (Optional)
            </label>
            <input
              type="text"
              placeholder="Optional remarks for the homeowner (e.g., Curing starts tomorrow morning)..."
              {...form.register('inspector_notes')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
            />
          </div>

          {/* Multi-photo Upload Section */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-[#F5F7FA] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#172B4D]">
                Activity Photos (Optional, multiple allowed)
              </span>
              <span className="text-[11px] text-slate-500">JPG, PNG, WEBP &le; 5 MB</span>
            </div>

            {photoError && <FeedbackBanner type="error" message={photoError} />}

            {existingActivityPhotos.length > 0 && (
              <div>
                <p className="mb-2 text-[11px] font-semibold text-slate-600">
                  Existing Attached Photos ({existingActivityPhotos.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {existingActivityPhotos.map((photo) => (
                    <div
                      key={photo.id}
                      className="relative h-16 w-20 overflow-hidden rounded-xl border border-slate-200 bg-white"
                    >
                      {photo.signedUrl ? (
                        <img
                          src={photo.signedUrl}
                          alt={photo.caption || 'Attached photo'}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                      <button
                        type="button"
                        disabled={removingPhotoId === photo.id}
                        onClick={() => handleRemoveAttachedPhoto(photo)}
                        className="absolute right-1 top-1 rounded-full bg-rose-600 p-0.5 text-white shadow-xs hover:bg-rose-700 disabled:opacity-50"
                        title="Remove photo"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white px-4 py-4 text-xs font-semibold text-[#172B4D] transition hover:border-[#F59E0B]">
              <UploadCloud className="h-4 w-4 text-[#F59E0B]" />
              Choose Photos to Attach
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleFilesSelected}
                className="hidden"
              />
            </label>

            {selectedFiles.length > 0 && (
              <ul className="space-y-1.5 text-xs">
                {selectedFiles.map((file, idx) => (
                  <li
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between rounded-lg bg-white px-3 py-1.5 text-slate-700 border border-slate-200"
                  >
                    <span className="truncate pr-2">
                      {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                    </span>
                    <button
                      type="button"
                      onClick={() => removeQueuedFile(idx)}
                      className="text-rose-600 hover:text-rose-800"
                      aria-label={`Remove ${file.name}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl bg-[#F5F7FA] px-4 py-3 text-sm font-medium text-[#172B4D]">
            <input
              type="checkbox"
              {...form.register('syncPropertyProgress')}
              className="h-4 w-4 rounded border-slate-300"
            />
            Automatically update property&apos;s current stage &amp; overall progress
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-full border border-slate-200 px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="rounded-full bg-[#172B4D] px-6 py-2 text-sm font-semibold text-white hover:bg-[#0B1324] disabled:opacity-60"
            >
              {form.formState.isSubmitting ? 'Saving Activity...' : 'Save Activity'}
            </button>
          </div>
        </form>
      </Modal>

      <PhotoLightbox
        photos={lightboxPhotos}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onSelectIndex={setLightboxIndex}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteUpdate}
        loading={deleting}
        title="Delete Construction Activity"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
      />
    </div>
  )
}
