import { useCallback, useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  CheckCircle2,
  Clock,
  Edit2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react'
import {
  createEphemeralAuthClient,
  getAuthRedirectUrl,
  supabase,
} from '../../lib/supabase'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import {
  EmptyState,
  FeedbackBanner,
  LoadingScreen,
  PageHeader,
} from '../../components/ui/FeedbackBanner'
import { Modal } from '../../components/ui/Modal'
import { StatusBadge } from '../../components/ui/StatusBadge'

const clientSchema = z
  .object({
    full_name: z.string().min(2, 'Client full name is required.'),
    email: z.string().email('Enter a valid email address.'),
    phone: z.string().optional(),
    address: z.string().optional(),
    status: z.enum(['active', 'inactive']),
    notes: z.string().optional(),
    createLogin: z.boolean().optional(),
    initialPassword: z.string().optional(),
  })
  .refine(
    (data) =>
      !data.createLogin || (data.initialPassword && data.initialPassword.length >= 6),
    {
      message: 'Initial password must be at least 6 characters when creating login credentials.',
      path: ['initialPassword'],
    }
  )

export function ClientsPage() {
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [feedback, setFeedback] = useState(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingClient, setEditingClient] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const form = useForm({
    resolver: zodResolver(clientSchema),
    defaultValues: {
      full_name: '',
      email: '',
      phone: '',
      address: '',
      status: 'active',
      notes: '',
      createLogin: false,
      initialPassword: '',
    },
  })

  const watchCreateLogin = form.watch('createLogin')

  const loadClients = useCallback(async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('clients')
        .select('*, properties(id, title, property_code)')
        .order('created_at', { ascending: false })

      if (error) throw error
      setClients(data || [])
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to load clients.' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadClients()
  }, [loadClients])

  const openAddModal = () => {
    setEditingClient(null)
    form.reset({
      full_name: '',
      email: '',
      phone: '',
      address: '',
      status: 'active',
      notes: '',
      createLogin: false,
      initialPassword: '',
    })
    setModalOpen(true)
  }

  const openEditModal = (client) => {
    setEditingClient(client)
    form.reset({
      full_name: client.full_name || '',
      email: client.email || '',
      phone: client.phone || '',
      address: client.address || '',
      status: client.status || 'active',
      notes: client.notes || '',
      createLogin: false,
      initialPassword: '',
    })
    setModalOpen(true)
  }

  const onSubmit = async (values) => {
    setFeedback(null)
    try {
      if (editingClient) {
        const { error } = await supabase
          .from('clients')
          .update({
            full_name: values.full_name.trim(),
            email: values.email.trim().toLowerCase(),
            phone: values.phone?.trim() || null,
            address: values.address?.trim() || null,
            status: values.status,
            notes: values.notes?.trim() || null,
          })
          .eq('id', editingClient.id)

        if (error) throw error
        setFeedback({ type: 'success', message: 'Client updated successfully.' })
      } else {
        const { error: insertError } = await supabase.from('clients').insert({
          full_name: values.full_name.trim(),
          email: values.email.trim().toLowerCase(),
          phone: values.phone?.trim() || null,
          address: values.address?.trim() || null,
          status: values.status,
          notes: values.notes?.trim() || null,
        })

        if (insertError) throw insertError

        let authNotice = ''
        if (values.createLogin && values.initialPassword) {
          const tempClient = createEphemeralAuthClient()
          const { error: authErr } = await tempClient.auth.signUp({
            email: values.email.trim().toLowerCase(),
            password: values.initialPassword,
            options: {
              emailRedirectTo: getAuthRedirectUrl('/auth/callback'),
              data: {
                full_name: values.full_name.trim(),
                phone: values.phone?.trim() || '',
              },
            },
          })

          if (authErr) {
            authNotice = ` Client record saved, but auth account creation reported: ${authErr.message}`
          } else {
            authNotice =
              ' Client login account created and linked! (If email confirmation is enabled in Supabase, they must confirm their email first.)'
          }
        }

        setFeedback({
          type: 'success',
          message: `Client "${values.full_name.trim()}" added successfully.${authNotice}`,
        })
      }

      setModalOpen(false)
      await loadClients()
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Unable to save client.' })
    }
  }

  const handleDeleteClient = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const { error } = await supabase.from('clients').delete().eq('id', deleteTarget.id)
      if (error) throw error
      setFeedback({
        type: 'success',
        message: `Client "${deleteTarget.full_name}" was deleted.`,
      })
      setDeleteTarget(null)
      await loadClients()
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to delete client.' })
    } finally {
      setDeleting(false)
    }
  }

  const filteredClients = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()
    return clients.filter((client) => {
      const matchesStatus = statusFilter === 'all' || client.status === statusFilter
      const matchesQuery =
        !query ||
        client.full_name?.toLowerCase().includes(query) ||
        client.email?.toLowerCase().includes(query) ||
        client.phone?.toLowerCase().includes(query)
      return matchesStatus && matchesQuery
    })
  }, [clients, searchTerm, statusFilter])

  if (loading) return <LoadingScreen message="Loading clients..." />

  return (
    <div className="space-y-6">
      <PageHeader
        title="Client Management"
        subtitle="Add, edit, and manage homeowner accounts and their portal access."
        action={
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 rounded-full bg-[#172B4D] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B1324]"
          >
            <Plus className="h-4 w-4 text-[#F59E0B]" />
            Add Client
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

      {/* Search & Filter Bar */}
      <div className="solutionx-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search clients by name, email, or phone..."
            className="w-full rounded-full border border-slate-200 bg-[#F5F7FA]/60 py-2 pl-10 pr-4 text-sm outline-none transition focus:border-[#172B4D] focus:bg-white"
          />
        </div>
        <div className="inline-flex items-center gap-1 rounded-full bg-[#F3F4F6] p-1">
          {['all', 'active', 'inactive'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? 'bg-[#172B4D] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-[#172B4D]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {filteredClients.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No clients found"
          description={
            clients.length === 0
              ? 'Add your first homeowner client so you can assign a construction property to them.'
              : 'No clients match your current search or filter.'
          }
          action={
            clients.length === 0 && (
              <button
                type="button"
                onClick={openAddModal}
                className="rounded-full bg-[#172B4D] px-5 py-2 text-sm font-semibold text-white"
              >
                + Add First Client
              </button>
            )
          }
        />
      ) : (
        <div className="solutionx-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Client</th>
                  <th className="px-5 py-3.5">Contact</th>
                  <th className="px-5 py-3.5">Assigned Houses</th>
                  <th className="px-5 py-3.5">Portal Access</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredClients.map((client) => (
                  <tr key={client.id} className="transition hover:bg-[#F5F7FA]/60">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#172B4D]/10 text-xs font-bold text-[#172B4D]">
                          {(client.full_name || 'C').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-[#172B4D]">{client.full_name}</p>
                          {client.address && (
                            <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {client.address}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <p className="flex items-center gap-1.5 text-slate-700">
                        <Mail className="h-3.5 w-3.5 text-slate-400" />
                        {client.email}
                      </p>
                      {client.phone && (
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {client.phone}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      {client.properties?.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {client.properties.map((p) => (
                            <span
                              key={p.id}
                              className="inline-flex items-center rounded-full bg-[#172B4D]/8 px-2.5 py-0.5 text-xs font-medium text-[#172B4D]"
                            >
                              {p.title}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">No house assigned</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      {client.user_id ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Linked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                          <Clock className="h-3.5 w-3.5" /> Awaiting Signup
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={client.status} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(client)}
                          className="rounded-full border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 hover:text-[#172B4D]"
                          title="Edit client"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(client)}
                          className="rounded-full border border-slate-200 p-2 text-rose-600 transition hover:bg-rose-50"
                          title="Delete client"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Client Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingClient ? 'Edit Client' : 'Add New Client'}
        subtitle={
          editingClient
            ? 'Update client details and portal status.'
            : 'Create a homeowner record and optionally set up their login credentials.'
        }
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Full Name *
              </label>
              <input
                type="text"
                placeholder="Aarav Sharma"
                {...form.register('full_name')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              />
              {form.formState.errors.full_name && (
                <p className="mt-1 text-xs text-rose-600">
                  {form.formState.errors.full_name.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Email Address *
              </label>
              <input
                type="email"
                placeholder="client@example.com"
                {...form.register('email')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              />
              {form.formState.errors.email && (
                <p className="mt-1 text-xs text-rose-600">
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Phone</label>
              <input
                type="tel"
                placeholder="+91 98765 43210"
                {...form.register('phone')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
              <select
                {...form.register('status')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Address</label>
            <input
              type="text"
              placeholder="Current residential address"
              {...form.register('address')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Notes</label>
            <textarea
              rows={2}
              placeholder="Preferences or internal remarks..."
              {...form.register('notes')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
            />
          </div>

          {!editingClient && (
            <div className="rounded-2xl border border-slate-200 bg-[#F5F7FA] p-4">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-[#172B4D]">
                <input
                  type="checkbox"
                  {...form.register('createLogin')}
                  className="h-4 w-4 rounded border-slate-300 text-[#172B4D]"
                />
                Create login account for this client right now
              </label>
              <p className="mt-1 pl-6 text-xs text-slate-500">
                Otherwise, the client can activate their own account later on the Login page using
                this email.
              </p>

              {watchCreateLogin && (
                <div className="mt-3 pl-6">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Temporary Password *
                  </label>
                  <input
                    type="password"
                    placeholder="At least 6 characters"
                    {...form.register('initialPassword')}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#172B4D]"
                  />
                  {form.formState.errors.initialPassword && (
                    <p className="mt-1 text-xs text-rose-600">
                      {form.formState.errors.initialPassword.message}
                    </p>
                  )}
                </div>
              )}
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
              disabled={form.formState.isSubmitting}
              className="rounded-full bg-[#172B4D] px-6 py-2 text-sm font-semibold text-white hover:bg-[#0B1324] disabled:opacity-60"
            >
              {form.formState.isSubmitting
                ? 'Saving...'
                : editingClient
                ? 'Save Changes'
                : 'Create Client'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteClient}
        loading={deleting}
        title="Delete Client"
        message={`Are you sure you want to delete "${deleteTarget?.full_name}"? Any properties assigned to them will become unassigned, and their property data will remain intact.`}
      />
    </div>
  )
}
