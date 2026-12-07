import { useCallback, useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Columns2, Edit2, Plus, Trash2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { supabase } from '../../lib/supabase'
import { CONSTRUCTION_STAGES, formatDate } from '../../lib/constants'
import { attachSignedPhotoUrls } from '../../lib/storage'
import { BeforeAfterViewer } from '../../components/ui/BeforeAfterViewer'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import {
  EmptyState,
  FeedbackBanner,
  LoadingScreen,
  PageHeader,
} from '../../components/ui/FeedbackBanner'
import { Modal } from '../../components/ui/Modal'
import { PhotoLightbox } from '../../components/ui/PhotoLightbox'

const comparisonSchema = z
  .object({
    property_id: z.string().min(1, 'Please select a property.'),
    title: z.string().min(3, 'Comparison title is required.'),
    description: z.string().optional(),
    stage_name: z.string().min(1, 'Construction stage is required.'),
    before_photo_id: z.string().min(1, 'Please select a Before photo.'),
    after_photo_id: z.string().min(1, 'Please select an After photo.'),
  })
  .refine((data) => data.before_photo_id !== data.after_photo_id, {
    message: 'Before and After photos must be two different photos.',
    path: ['after_photo_id'],
  })

export function ComparisonsPage() {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [properties, setProperties] = useState([])
  const [photos, setPhotos] = useState([])
  const [comparisons, setComparisons] = useState([])
  const [propertyFilter, setPropertyFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingComp, setEditingComp] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const [lightboxPhotos, setLightboxPhotos] = useState([])
  const [lightboxIndex, setLightboxIndex] = useState(null)

  const form = useForm({
    resolver: zodResolver(comparisonSchema),
    defaultValues: {
      property_id: '',
      title: '',
      description: '',
      stage_name: CONSTRUCTION_STAGES[0],
      before_photo_id: '',
      after_photo_id: '',
    },
  })

  const modalPropertyId = form.watch('property_id')
  const watchedBeforeId = form.watch('before_photo_id')
  const watchedAfterId = form.watch('after_photo_id')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [propsRes, photosRes, compsRes] = await Promise.all([
        supabase.from('properties').select('id, title').order('title'),
        supabase
          .from('progress_photos')
          .select('*')
          .order('taken_at', { ascending: true })
          .order('created_at', { ascending: true }),
        supabase
          .from('photo_comparisons')
          .select('*, property:properties(id, title)')
          .order('created_at', { ascending: false }),
      ])

      if (propsRes.error) throw propsRes.error
      if (photosRes.error) throw photosRes.error
      if (compsRes.error) throw compsRes.error

      const signedPhotos = await attachSignedPhotoUrls(photosRes.data || [])
      setProperties(propsRes.data || [])
      setPhotos(signedPhotos)
      setComparisons(compsRes.data || [])
    } catch (err) {
      setError(err.message || 'Failed to load photo comparisons.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const photoMap = useMemo(() => {
    const map = new Map()
    photos.forEach((p) => map.set(p.id, p))
    return map
  }, [photos])

  const photosForModalProperty = useMemo(
    () => photos.filter((p) => p.property_id === modalPropertyId),
    [photos, modalPropertyId]
  )

  const filteredComparisons = useMemo(() => {
    if (propertyFilter === 'all') return comparisons
    return comparisons.filter((c) => c.property_id === propertyFilter)
  }, [comparisons, propertyFilter])

  const openAddModal = () => {
    const defaultPropId =
      propertyFilter !== 'all' ? propertyFilter : properties[0]?.id || ''
    const propPhotos = photos.filter((p) => p.property_id === defaultPropId)
    setEditingComp(null)
    form.reset({
      property_id: defaultPropId,
      title: '',
      description: '',
      stage_name: CONSTRUCTION_STAGES[0],
      before_photo_id: propPhotos[0]?.id || '',
      after_photo_id: propPhotos[1]?.id || '',
    })
    setModalOpen(true)
  }

  const openEditModal = (comp) => {
    setEditingComp(comp)
    form.reset({
      property_id: comp.property_id,
      title: comp.title,
      description: comp.description || '',
      stage_name: comp.stage_name,
      before_photo_id: comp.before_photo_id,
      after_photo_id: comp.after_photo_id,
    })
    setModalOpen(true)
  }

  const onSubmit = async (values) => {
    try {
      const payload = {
        property_id: values.property_id,
        title: values.title.trim(),
        description: values.description?.trim() || null,
        stage_name: values.stage_name,
        before_photo_id: values.before_photo_id,
        after_photo_id: values.after_photo_id,
      }

      if (editingComp) {
        const { error: updateErr } = await supabase
          .from('photo_comparisons')
          .update(payload)
          .eq('id', editingComp.id)
        if (updateErr) throw updateErr
        showToast({ type: 'success', message: 'Before & After comparison updated.' })
      } else {
        const { error: insertErr } = await supabase.from('photo_comparisons').insert({
          ...payload,
          created_by: user?.id || null,
        })
        if (insertErr) throw insertErr
        showToast({ type: 'success', message: 'Before & After comparison created.' })
      }

      setModalOpen(false)
      await loadData()
    } catch (err) {
      showToast({ type: 'error', message: err.message || 'Failed to save comparison.' })
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const { error: delErr } = await supabase
        .from('photo_comparisons')
        .delete()
        .eq('id', deleteTarget.id)
      if (delErr) throw delErr
      showToast({ type: 'success', message: 'Comparison deleted.' })
      setDeleteTarget(null)
      await loadData()
    } catch (err) {
      showToast({ type: 'error', message: err.message || 'Failed to delete comparison.' })
    } finally {
      setDeleting(false)
    }
  }

  if (loading) return <LoadingScreen message="Loading Before & After comparisons..." />

  return (
    <div className="space-y-6">
      <PageHeader
        title="Before & After Comparisons"
        subtitle="Pair earlier and recent site photos from the same property for client visual comparison."
        action={
          <button
            type="button"
            onClick={openAddModal}
            disabled={properties.length === 0}
            className="inline-flex items-center gap-2 rounded-full bg-[#172B4D] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B1324] disabled:opacity-50"
          >
            <Plus className="h-4 w-4 text-[#F59E0B]" />
            Create Comparison
          </button>
        }
      />

      {error && <FeedbackBanner type="error" message={error} onDismiss={() => setError('')} />}

      <div className="solutionx-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Property
          </label>
          <select
            value={propertyFilter}
            onChange={(e) => setPropertyFilter(e.target.value)}
            className="rounded-full border border-slate-200 bg-[#F5F7FA] px-4 py-2 text-sm font-medium text-[#172B4D] outline-none"
          >
            <option value="all">All Properties</option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
          {filteredComparisons.length} comparison{filteredComparisons.length === 1 ? '' : 's'}
        </span>
      </div>

      {filteredComparisons.length === 0 ? (
        <EmptyState
          icon={Columns2}
          title="No Before & After comparisons yet"
          description="Select two photos from a property to build a side-by-side & slider comparison for the homeowner."
          action={
            properties.length > 0 && (
              <button
                type="button"
                onClick={openAddModal}
                className="rounded-full bg-[#172B4D] px-5 py-2 text-sm font-semibold text-white"
              >
                + Create First Comparison
              </button>
            )
          }
        />
      ) : (
        <div className="space-y-6">
          {filteredComparisons.map((comp) => (
            <BeforeAfterViewer
              key={comp.id}
              title={`${comp.title}${comp.property?.title ? ` — ${comp.property.title}` : ''}`}
              description={comp.description}
              stageName={comp.stage_name}
              beforePhoto={photoMap.get(comp.before_photo_id)}
              afterPhoto={photoMap.get(comp.after_photo_id)}
              onFullscreen={(group, idx) => {
                setLightboxPhotos(group.filter(Boolean))
                setLightboxIndex(idx)
              }}
              actions={
                <>
                  <button
                    type="button"
                    onClick={() => openEditModal(comp)}
                    className="rounded-full border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                    title="Edit comparison"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(comp)}
                    className="rounded-full border border-slate-200 p-2 text-rose-600 hover:bg-rose-50"
                    title="Delete comparison"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              }
            />
          ))}
        </div>
      )}

      {/* Create / Edit Comparison Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingComp ? 'Edit Before & After Comparison' : 'Create Before & After Comparison'}
        subtitle="Only photos belonging to the selected property can be paired."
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
                onChange={(e) => {
                  const nextPropId = e.target.value
                  form.setValue('property_id', nextPropId)
                  const propPhotos = photos.filter((p) => p.property_id === nextPropId)
                  form.setValue('before_photo_id', propPhotos[0]?.id || '')
                  form.setValue('after_photo_id', propPhotos[1]?.id || '')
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
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Comparison Title *
            </label>
            <input
              type="text"
              placeholder="e.g., Ground Floor Living Room — Bare Structure vs Plastering"
              {...form.register('title')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
            />
            {form.formState.errors.title && (
              <p className="mt-1 text-xs text-rose-600">{form.formState.errors.title.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Description
            </label>
            <textarea
              rows={2}
              placeholder="Briefly describe what changed between these two milestones..."
              {...form.register('description')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#172B4D]"
            />
          </div>

          {photosForModalProperty.length < 2 ? (
            <FeedbackBanner
              type="info"
              message="This property needs at least 2 uploaded site photos before you can create a Before & After comparison."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#172B4D]">
                  Before Photo (Earlier) *
                </label>
                <select
                  {...form.register('before_photo_id')}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#172B4D] outline-none"
                >
                  {photosForModalProperty.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatDate(p.taken_at || p.created_at)} — {p.caption || p.stage_name}
                    </option>
                  ))}
                </select>
                {photoMap.get(watchedBeforeId)?.signedUrl && (
                  <img
                    src={photoMap.get(watchedBeforeId).signedUrl}
                    alt="Before preview"
                    className="aspect-video w-full rounded-xl border border-slate-200 object-cover"
                  />
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#D97706]">
                  After Photo (Recent) *
                </label>
                <select
                  {...form.register('after_photo_id')}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#172B4D] outline-none"
                >
                  {photosForModalProperty.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatDate(p.taken_at || p.created_at)} — {p.caption || p.stage_name}
                    </option>
                  ))}
                </select>
                {form.formState.errors.after_photo_id && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.after_photo_id.message}
                  </p>
                )}
                {photoMap.get(watchedAfterId)?.signedUrl && (
                  <img
                    src={photoMap.get(watchedAfterId).signedUrl}
                    alt="After preview"
                    className="aspect-video w-full rounded-xl border border-slate-200 object-cover"
                  />
                )}
              </div>
            </div>
          )}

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
              disabled={form.formState.isSubmitting || photosForModalProperty.length < 2}
              className="rounded-full bg-[#172B4D] px-6 py-2 text-sm font-semibold text-white hover:bg-[#0B1324] disabled:opacity-60"
            >
              {form.formState.isSubmitting ? 'Saving...' : 'Save Comparison'}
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
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Comparison"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? The underlying photos in your gallery will not be deleted.`}
      />
    </div>
  )
}
