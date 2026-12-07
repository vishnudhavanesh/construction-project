import { useCallback, useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Building2,
  Calendar,
  Edit2,
  MapPin,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { createClientNotification } from '../../lib/notifications'
import { supabase } from '../../lib/supabase'
import {
  CONSTRUCTION_STAGES,
  PROPERTY_STATUS_OPTIONS,
  PROPERTY_TYPES,
  formatCurrency,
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
import { StatusBadge } from '../../components/ui/StatusBadge'

const optionalNum = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
  z.number().nullable().optional()
)

const propertySchema = z.object({
  title: z.string().min(2, 'Property title is required.'),
  property_code: z.string().optional(),
  property_type: z.string().min(1, 'Property type is required.'),
  address: z.string().min(3, 'Site address is required.'),
  city: z.string().optional(),
  client_id: z.string().optional(),
  area_sqft: optionalNum,
  bedrooms: optionalNum,
  bathrooms: optionalNum,
  floors: optionalNum,
  budget: optionalNum,
  start_date: z.string().optional(),
  expected_completion_date: z.string().optional(),
  current_stage: z.string().min(1),
  overall_progress: z.coerce.number().min(0).max(100),
  status: z.enum(['planning', 'in_progress', 'on_hold', 'completed']),
  description: z.string().optional(),
})

export function PropertiesPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [properties, setProperties] = useState([])
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [feedback, setFeedback] = useState(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingProperty, setEditingProperty] = useState(null)
  const [assignTarget, setAssignTarget] = useState(null)
  const [selectedClientId, setSelectedClientId] = useState('')
  const [assignSaving, setAssignSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const form = useForm({
    resolver: zodResolver(propertySchema),
    defaultValues: {
      title: '',
      property_code: '',
      property_type: 'Residential House',
      address: '',
      city: '',
      client_id: '',
      area_sqft: '',
      bedrooms: '',
      bathrooms: '',
      floors: 1,
      budget: '',
      start_date: '',
      expected_completion_date: '',
      current_stage: 'Site Preparation',
      overall_progress: 0,
      status: 'planning',
      description: '',
    },
  })

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [propsRes, clientsRes] = await Promise.all([
        supabase
          .from('properties')
          .select('*, client:clients(id, full_name, email)')
          .order('created_at', { ascending: false }),
        supabase
          .from('clients')
          .select('id, full_name, email, status')
          .order('full_name', { ascending: true }),
      ])

      if (propsRes.error) throw propsRes.error
      if (clientsRes.error) throw clientsRes.error

      setProperties(propsRes.data || [])
      setClients(clientsRes.data || [])
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to load properties.' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const openAddModal = () => {
    setEditingProperty(null)
    form.reset({
      title: '',
      property_code: '',
      property_type: 'Residential House',
      address: '',
      city: '',
      client_id: '',
      area_sqft: '',
      bedrooms: '',
      bathrooms: '',
      floors: 1,
      budget: '',
      start_date: '',
      expected_completion_date: '',
      current_stage: 'Site Preparation',
      overall_progress: 0,
      status: 'planning',
      description: '',
    })
    setModalOpen(true)
  }

  const openEditModal = (prop) => {
    setEditingProperty(prop)
    form.reset({
      title: prop.title || '',
      property_code: prop.property_code || '',
      property_type: prop.property_type || 'Residential House',
      address: prop.address || '',
      city: prop.city || '',
      client_id: prop.client_id || '',
      area_sqft: prop.area_sqft ?? '',
      bedrooms: prop.bedrooms ?? '',
      bathrooms: prop.bathrooms ?? '',
      floors: prop.floors ?? 1,
      budget: prop.budget ?? '',
      start_date: prop.start_date || '',
      expected_completion_date: prop.expected_completion_date || '',
      current_stage: prop.current_stage || 'Site Preparation',
      overall_progress: prop.overall_progress ?? 0,
      status: prop.status || 'planning',
      description: prop.description || '',
    })
    setModalOpen(true)
  }

  const openAssignModal = (prop) => {
    setAssignTarget(prop)
    setSelectedClientId(prop.client_id || '')
  }

  const handleAssignSubmit = async (e) => {
    e.preventDefault()
    if (!assignTarget) return
    setAssignSaving(true)
    setFeedback(null)
    try {
      const { error } = await supabase
        .from('properties')
        .update({ client_id: selectedClientId || null })
        .eq('id', assignTarget.id)

      if (error) throw error
      setFeedback({
        type: 'success',
        message: selectedClientId
          ? `Assigned "${assignTarget.title}" to client successfully.`
          : `Unassigned client from "${assignTarget.title}".`,
      })
      setAssignTarget(null)
      await loadData()
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to assign client.' })
    } finally {
      setAssignSaving(false)
    }
  }

  const onSubmit = async (values) => {
    setFeedback(null)
    const payload = {
      title: values.title.trim(),
      property_code: values.property_code?.trim() || null,
      property_type: values.property_type,
      address: values.address.trim(),
      city: values.city?.trim() || null,
      client_id: values.client_id || null,
      area_sqft: values.area_sqft ?? null,
      bedrooms: values.bedrooms ?? null,
      bathrooms: values.bathrooms ?? null,
      floors: values.floors ?? 1,
      budget: values.budget ?? null,
      start_date: values.start_date || null,
      expected_completion_date: values.expected_completion_date || null,
      current_stage: values.current_stage,
      overall_progress: Number(values.overall_progress) || 0,
      status: values.status,
      description: values.description?.trim() || null,
    }

    try {
      if (editingProperty) {
        const { error } = await supabase
          .from('properties')
          .update(payload)
          .eq('id', editingProperty.id)
        if (error) throw error

        const progressChanged =
          editingProperty.current_stage !== payload.current_stage ||
          Number(editingProperty.overall_progress) !== Number(payload.overall_progress) ||
          editingProperty.status !== payload.status

        if (progressChanged && payload.client_id) {
          const isCompleted =
            payload.current_stage === 'Completed' || payload.status === 'completed'
          try {
            await createClientNotification({
              clientId: payload.client_id,
              propertyId: editingProperty.id,
              type: isCompleted ? 'stage_completed' : 'progress',
              title: isCompleted
                ? `Stage Completed: ${payload.title}`
                : `Progress Updated: ${payload.title}`,
              message: `Stage is now "${payload.current_stage}" (${payload.overall_progress}% complete).`,
              linkPath: '/client/house',
              createdBy: user?.id || null,
            })
          } catch {
            // Non-fatal notification failure
          }
        }

        setFeedback({ type: 'success', message: 'Property updated successfully.' })
        showToast({ type: 'success', message: 'Property updated successfully.' })
      } else {
        const { error } = await supabase.from('properties').insert(payload)
        if (error) throw error
        setFeedback({ type: 'success', message: 'Property created successfully.' })
        showToast({ type: 'success', message: 'Property created successfully.' })
      }
      setModalOpen(false)
      await loadData()
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to save property.' })
    }
  }

  const handleDeleteProperty = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const { error } = await supabase.from('properties').delete().eq('id', deleteTarget.id)
      if (error) throw error
      setFeedback({
        type: 'success',
        message: `Property "${deleteTarget.title}" deleted.`,
      })
      setDeleteTarget(null)
      await loadData()
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to delete property.' })
    } finally {
      setDeleting(false)
    }
  }

  const filteredProperties = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()
    return properties.filter((prop) => {
      const matchesStatus = statusFilter === 'all' || prop.status === statusFilter
      const matchesQuery =
        !query ||
        prop.title?.toLowerCase().includes(query) ||
        prop.property_code?.toLowerCase().includes(query) ||
        prop.address?.toLowerCase().includes(query) ||
        prop.city?.toLowerCase().includes(query) ||
        prop.client?.full_name?.toLowerCase().includes(query)
      return matchesStatus && matchesQuery
    })
  }, [properties, searchTerm, statusFilter])

  if (loading) return <LoadingScreen message="Loading properties..." />

  return (
    <div className="space-y-6">
      <PageHeader
        title="Property Management"
        subtitle="Create construction projects, update specifications, and assign houses to clients."
        action={
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 rounded-full bg-[#172B4D] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B1324]"
          >
            <Plus className="h-4 w-4 text-[#F59E0B]" />
            Add Property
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

      {/* Search & Status Filter */}
      <div className="solutionx-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by house title, code, city, or client..."
            className="w-full rounded-full border border-slate-200 bg-[#F5F7FA]/60 py-2 pl-10 pr-4 text-sm outline-none transition focus:border-[#172B4D] focus:bg-white"
          />
        </div>
        <div className="inline-flex flex-wrap items-center gap-1 rounded-full bg-[#F3F4F6] p-1">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              statusFilter === 'all'
                ? 'bg-[#172B4D] text-white shadow-2xs'
                : 'text-slate-600 hover:text-[#172B4D]'
            }`}
          >
            All
          </button>
          {PROPERTY_STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === opt.value
                  ? 'bg-[#172B4D] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-[#172B4D]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {filteredProperties.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No properties found"
          description="Add a residential house or construction project and assign it to a homeowner."
          action={
            properties.length === 0 && (
              <button
                type="button"
                onClick={openAddModal}
                className="rounded-full bg-[#172B4D] px-5 py-2 text-sm font-semibold text-white"
              >
                + Add First Property
              </button>
            )
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filteredProperties.map((prop) => (
            <div
              key={prop.id}
              className="solutionx-card flex flex-col justify-between p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-[#172B4D]">{prop.title}</h3>
                      {prop.property_code && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                          {prop.property_code}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
                      {prop.address}
                      {prop.city ? `, ${prop.city}` : ''}
                    </p>
                  </div>
                  <StatusBadge status={prop.status} />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-[#F5F7FA] p-3.5 text-xs">
                  <div>
                    <span className="text-slate-500">Assigned Client</span>
                    <p className="mt-0.5 font-semibold text-[#172B4D]">
                      {prop.client ? prop.client.full_name : 'Unassigned'}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Current Stage</span>
                    <p className="mt-0.5 font-semibold text-[#172B4D]">{prop.current_stage}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Specs</span>
                    <p className="mt-0.5 font-medium text-slate-700">
                      {prop.area_sqft ? `${prop.area_sqft} sq ft` : prop.property_type}
                      {prop.bedrooms ? ` • ${prop.bedrooms} BHK` : ''}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Target Handover</span>
                    <p className="mt-0.5 flex items-center gap-1 font-medium text-slate-700">
                      <Calendar className="h-3 w-3 text-slate-400" />
                      {formatDate(prop.expected_completion_date)}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <ProgressBar value={prop.overall_progress} label="Overall Construction Progress" />
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                <span className="text-xs font-medium text-slate-500">
                  Budget: {formatCurrency(prop.budget)}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openAssignModal(prop)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    {prop.client ? 'Reassign' : 'Assign Client'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(prop)}
                    className="rounded-full border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 hover:text-[#172B4D]"
                    title="Edit property"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(prop)}
                    className="rounded-full border border-slate-200 p-2 text-rose-600 transition hover:bg-rose-50"
                    title="Delete property"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Property Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProperty ? 'Edit Property' : 'Add Construction Property'}
        subtitle="Enter house specifications, schedule, and optional client assignment."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Property Title *
              </label>
              <input
                type="text"
                placeholder="Plot 14 - Villa Horizon"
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
                Property Code
              </label>
              <input
                type="text"
                placeholder="SGM-2026-014"
                {...form.register('property_code')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Assign to Client
              </label>
              <select
                {...form.register('client_id')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              >
                <option value="">-- Unassigned --</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.email})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Property Type
              </label>
              <select
                {...form.register('property_type')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              >
                {PROPERTY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Site Address *
              </label>
              <input
                type="text"
                placeholder="Plot 14, Palm Meadows Enclave"
                {...form.register('address')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              />
              {form.formState.errors.address && (
                <p className="mt-1 text-xs text-rose-600">
                  {form.formState.errors.address.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">City</label>
              <input
                type="text"
                placeholder="Bengaluru"
                {...form.register('city')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Area (sq ft)</label>
              <input
                type="number"
                placeholder="3200"
                {...form.register('area_sqft')}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#172B4D]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Bedrooms</label>
              <input
                type="number"
                placeholder="4"
                {...form.register('bedrooms')}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#172B4D]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Bathrooms</label>
              <input
                type="number"
                placeholder="4"
                {...form.register('bathrooms')}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#172B4D]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Floors</label>
              <input
                type="number"
                placeholder="2"
                {...form.register('floors')}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#172B4D]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Budget (INR)</label>
              <input
                type="number"
                placeholder="14500000"
                {...form.register('budget')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#172B4D]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Start Date</label>
              <input
                type="date"
                {...form.register('start_date')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#172B4D]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Target Completion
              </label>
              <input
                type="date"
                {...form.register('expected_completion_date')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#172B4D]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Current Stage
              </label>
              <select
                {...form.register('current_stage')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#172B4D]"
              >
                {CONSTRUCTION_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Overall Progress (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                {...form.register('overall_progress')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#172B4D]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
              <select
                {...form.register('status')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#172B4D]"
              >
                {PROPERTY_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Description</label>
            <textarea
              rows={2}
              placeholder="Architectural highlights, materials, or special features..."
              {...form.register('description')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#172B4D]"
            />
          </div>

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
              {form.formState.isSubmitting
                ? 'Saving...'
                : editingProperty
                ? 'Save Property'
                : 'Create Property'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Property to Client Modal */}
      <Modal
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title="Assign Property to Client"
        subtitle={assignTarget ? `Property: ${assignTarget.title}` : ''}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Select Homeowner Client
            </label>
            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
            >
              <option value="">-- Unassigned (No client access) --</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name} — {c.email}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-slate-500">
              Only the assigned client can view this house, its timeline, and its photos when
              signed in.
            </p>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setAssignTarget(null)}
              className="rounded-full border border-slate-200 px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={assignSaving}
              className="rounded-full bg-[#F59E0B] px-6 py-2 text-sm font-semibold text-[#172B4D] hover:bg-[#D97706] disabled:opacity-60"
            >
              {assignSaving ? 'Saving...' : 'Save Assignment'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteProperty}
        loading={deleting}
        title="Delete Property"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? This will permanently remove all construction timeline updates and photo records linked to this house.`}
      />
    </div>
  )
}
