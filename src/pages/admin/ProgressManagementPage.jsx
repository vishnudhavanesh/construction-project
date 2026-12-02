import { useCallback, useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Calendar,
  ClipboardList,
  Edit2,
  FileText,
  Plus,
  Trash2,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import {
  CONSTRUCTION_STAGES,
  UPDATE_STATUS_OPTIONS,
  formatDate,
} from '../../lib/constants'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import {
  EmptyState,
  FeedbackBanner,
  LoadingScreen,
  PageHeader,
} from '../../components/ui/FeedbackBanner'
import { Modal } from '../../components/ui/Modal'
import { ProgressBar } from '../../components/ui/ProgressBar'
import { StageStepper } from '../../components/ui/StageStepper'
import { StatusBadge } from '../../components/ui/StatusBadge'

const updateSchema = z.object({
  property_id: z.string().min(1, 'Please select a property.'),
  stage_name: z.string().min(1, 'Stage is required.'),
  title: z.string().min(3, 'Update title is required.'),
  description: z.string().optional(),
  progress_percentage: z.coerce.number().min(0).max(100),
  status: z.enum(['pending', 'in_progress', 'completed', 'delayed']),
  update_date: z.string().min(1, 'Update date is required.'),
  inspector_notes: z.string().optional(),
  syncPropertyProgress: z.boolean().optional(),
})

export function ProgressManagementPage() {
  const { user } = useAuth()
  const [properties, setProperties] = useState([])
  const [selectedPropertyId, setSelectedPropertyId] = useState('')
  const [updates, setUpdates] = useState([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingUpdate, setEditingUpdate] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const form = useForm({
    resolver: zodResolver(updateSchema),
    defaultValues: {
      property_id: '',
      stage_name: CONSTRUCTION_STAGES[0],
      title: '',
      description: '',
      progress_percentage: 0,
      status: 'in_progress',
      update_date: '',
      inspector_notes: '',
      syncPropertyProgress: true,
    },
  })

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [propsRes, updatesRes] = await Promise.all([
        supabase
          .from('properties')
          .select('*, client:clients(id, full_name)')
          .order('title', { ascending: true }),
        supabase
          .from('construction_updates')
          .select('*, property:properties(id, title, property_code)')
          .order('update_date', { ascending: false })
          .order('created_at', { ascending: false }),
      ])

      if (propsRes.error) throw propsRes.error
      if (updatesRes.error) throw updatesRes.error

      const propList = propsRes.data || []
      setProperties(propList)
      setUpdates(updatesRes.data || [])
      setSelectedPropertyId((prev) => prev || propList[0]?.id || 'all')
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to load progress updates.' })
    } finally {
      setLoading(false)
    }
  }, [])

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

  const openAddModal = () => {
    const defaultProp = selectedProperty || properties[0] || null
    setEditingUpdate(null)
    form.reset({
      property_id: defaultProp?.id || '',
      stage_name: defaultProp?.current_stage || CONSTRUCTION_STAGES[0],
      title: '',
      description: '',
      progress_percentage: defaultProp?.overall_progress ?? 0,
      status: 'in_progress',
      update_date: new Date().toISOString().split('T')[0],
      inspector_notes: '',
      syncPropertyProgress: true,
    })
    setModalOpen(true)
  }

  const openEditModal = (upd) => {
    setEditingUpdate(upd)
    form.reset({
      property_id: upd.property_id,
      stage_name: upd.stage_name,
      title: upd.title,
      description: upd.description || '',
      progress_percentage: upd.progress_percentage ?? 0,
      status: upd.status,
      update_date: upd.update_date || new Date().toISOString().split('T')[0],
      inspector_notes: upd.inspector_notes || '',
      syncPropertyProgress: true,
    })
    setModalOpen(true)
  }

  const onSubmit = async (values) => {
    setFeedback(null)
    const payload = {
      property_id: values.property_id,
      stage_name: values.stage_name,
      title: values.title.trim(),
      description: values.description?.trim() || null,
      progress_percentage: Number(values.progress_percentage) || 0,
      status: values.status,
      update_date: values.update_date,
      inspector_notes: values.inspector_notes?.trim() || null,
    }

    try {
      if (editingUpdate) {
        const { error } = await supabase
          .from('construction_updates')
          .update(payload)
          .eq('id', editingUpdate.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('construction_updates').insert({
          ...payload,
          created_by: user?.id || null,
        })
        if (error) throw error
      }

      if (values.syncPropertyProgress) {
        const pct = Number(values.progress_percentage) || 0
        const nextPropertyStatus =
          pct >= 100 || values.stage_name === 'Completed' ? 'completed' : 'in_progress'

        const { error: propErr } = await supabase
          .from('properties')
          .update({
            current_stage: values.stage_name,
            overall_progress: pct,
            status: nextPropertyStatus,
          })
          .eq('id', values.property_id)

        if (propErr) throw propErr
      }

      setFeedback({
        type: 'success',
        message: editingUpdate
          ? 'Construction update saved.'
          : 'New construction milestone posted to client timeline.',
      })
      setModalOpen(false)
      await loadData()
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to save update.' })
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
      setFeedback({ type: 'success', message: 'Progress update deleted.' })
      setDeleteTarget(null)
      await loadData()
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to delete update.' })
    } finally {
      setDeleting(false)
    }
  }

  if (loading) return <LoadingScreen message="Loading construction progress..." />

  return (
    <div className="space-y-6">
      <PageHeader
        title="Construction Progress"
        subtitle="Update building stages, log site milestones, and sync homeowner timelines."
        action={
          <button
            type="button"
            onClick={openAddModal}
            disabled={properties.length === 0}
            className="inline-flex items-center gap-2 rounded-full bg-[#172B4D] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B1324] disabled:opacity-50"
          >
            <Plus className="h-4 w-4 text-[#F59E0B]" />
            Add Progress Update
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
          description="Create a property first before logging construction progress updates."
        />
      ) : (
        <>
          {/* Property Filter */}
          <div className="solutionx-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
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
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {filteredUpdates.length} update{filteredUpdates.length === 1 ? '' : 's'}
            </span>
          </div>

          {/* Selected Property Stage Stepper */}
          {selectedProperty && (
            <div className="solutionx-card p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#172B4D]">
                    {selectedProperty.title}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Client: {selectedProperty.client?.full_name || 'Unassigned'} &bull; Current
                    Stage: <span className="font-semibold text-[#172B4D]">{selectedProperty.current_stage}</span>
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

          {/* Timeline List */}
          {filteredUpdates.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No updates recorded yet"
              description="Post the first milestone update for this house."
              action={
                <button
                  type="button"
                  onClick={openAddModal}
                  className="rounded-full bg-[#172B4D] px-5 py-2 text-sm font-semibold text-white"
                >
                  + Post First Update
                </button>
              }
            />
          ) : (
            <div className="space-y-4">
              {filteredUpdates.map((upd) => (
                <div
                  key={upd.id}
                  className="solutionx-card p-5 transition hover:shadow-md"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#172B4D] px-3 py-0.5 text-xs font-semibold text-white">
                          {upd.stage_name}
                        </span>
                        <StatusBadge status={upd.status} />
                        <span className="tabular-nums text-xs font-semibold text-[#D97706]">
                          {upd.progress_percentage}% Overall
                        </span>
                      </div>
                      <h3 className="mt-2.5 text-base font-bold text-[#172B4D]">{upd.title}</h3>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">
                        {upd.property?.title} &bull;{' '}
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatDate(upd.update_date)}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(upd)}
                        className="rounded-full border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                        title="Edit update"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(upd)}
                        className="rounded-full border border-slate-200 p-2 text-rose-600 hover:bg-rose-50"
                        title="Delete update"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {upd.description && (
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">
                      {upd.description}
                    </p>
                  )}

                  {upd.inspector_notes && (
                    <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-100 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                      <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97706]" />
                      <div>
                        <span className="font-semibold">Engineer / Inspector Note: </span>
                        {upd.inspector_notes}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Add / Edit Progress Update Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUpdate ? 'Edit Construction Update' : 'Post Construction Update'}
        subtitle="Record stage progress visible on the homeowner's timeline."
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
              Update Title *
            </label>
            <input
              type="text"
              placeholder="e.g., First Floor Slab Concrete Pour Completed"
              {...form.register('title')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
            />
            {form.formState.errors.title && (
              <p className="mt-1 text-xs text-rose-600">{form.formState.errors.title.message}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Overall Progress (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                {...form.register('progress_percentage')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#172B4D]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
              <select
                {...form.register('status')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#172B4D]"
              >
                {UPDATE_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Date *</label>
              <input
                type="date"
                {...form.register('update_date')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#172B4D]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Description</label>
            <textarea
              rows={3}
              placeholder="Describe work completed, materials used, or upcoming tasks..."
              {...form.register('description')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#172B4D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Inspector / Site Engineer Notes
            </label>
            <input
              type="text"
              placeholder="Quality checks, curing duration, or inspection sign-off..."
              {...form.register('inspector_notes')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#172B4D]"
            />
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
              {form.formState.isSubmitting ? 'Saving...' : 'Save Update'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteUpdate}
        loading={deleting}
        title="Delete Progress Update"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
      />
    </div>
  )
}
