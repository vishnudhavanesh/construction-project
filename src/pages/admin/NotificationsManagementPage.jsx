import { useCallback, useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Bell, CheckCircle2, Clock, Megaphone, Send, Trash2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { supabase } from '../../lib/supabase'
import { NOTIFICATION_TYPES, formatDate } from '../../lib/constants'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import {
  EmptyState,
  FeedbackBanner,
  LoadingScreen,
  PageHeader,
} from '../../components/ui/FeedbackBanner'
import { Modal } from '../../components/ui/Modal'

const announcementSchema = z.object({
  client_id: z.string().min(1, 'Please select a client.'),
  property_id: z.string().optional(),
  type: z.enum([
    'activity',
    'progress',
    'photo',
    'stage_completed',
    'announcement',
    'feedback_reply',
  ]),
  title: z.string().min(3, 'Notification title is required.'),
  message: z.string().min(5, 'Notification message is required.'),
  link_path: z.string().min(1),
})

export function NotificationsManagementPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [notifications, setNotifications] = useState([])
  const [clients, setClients] = useState([])
  const [properties, setProperties] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [clientFilter, setClientFilter] = useState('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const form = useForm({
    resolver: zodResolver(announcementSchema),
    defaultValues: {
      client_id: '',
      property_id: '',
      type: 'announcement',
      title: '',
      message: '',
      link_path: '/client',
    },
  })

  const selectedClientId = form.watch('client_id')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [notifRes, clientsRes, propsRes] = await Promise.all([
        supabase
          .from('notifications')
          .select('*, client:clients(id, full_name, email), property:properties(id, title)')
          .order('created_at', { ascending: false })
          .limit(200),
        supabase.from('clients').select('id, full_name, email').order('full_name'),
        supabase.from('properties').select('id, title, client_id').order('title'),
      ])

      if (notifRes.error) throw notifRes.error
      if (clientsRes.error) throw clientsRes.error
      if (propsRes.error) throw propsRes.error

      setNotifications(notifRes.data || [])
      setClients(clientsRes.data || [])
      setProperties(propsRes.data || [])
    } catch (err) {
      setError(err.message || 'Failed to load notifications.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const clientProperties = useMemo(
    () => properties.filter((p) => p.client_id === selectedClientId),
    [properties, selectedClientId]
  )

  const filteredNotifications = useMemo(() => {
    if (clientFilter === 'all') return notifications
    return notifications.filter((n) => n.client_id === clientFilter)
  }, [notifications, clientFilter])

  const openModal = () => {
    const firstClient = clients[0]?.id || ''
    const firstProp = properties.find((p) => p.client_id === firstClient)?.id || ''
    form.reset({
      client_id: firstClient,
      property_id: firstProp,
      type: 'announcement',
      title: '',
      message: '',
      link_path: '/client',
    })
    setModalOpen(true)
  }

  const onSubmit = async (values) => {
    try {
      const { error: insertErr } = await supabase.from('notifications').insert({
        client_id: values.client_id,
        property_id: values.property_id || null,
        type: values.type,
        title: values.title.trim(),
        message: values.message.trim(),
        link_path: values.link_path || '/client',
        created_by: user?.id || null,
      })

      if (insertErr) throw insertErr

      showToast({ type: 'success', message: 'Notification sent to homeowner.' })
      setModalOpen(false)
      await loadData()
    } catch (err) {
      showToast({ type: 'error', message: err.message || 'Failed to send notification.' })
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const { error: delErr } = await supabase
        .from('notifications')
        .delete()
        .eq('id', deleteTarget.id)
      if (delErr) throw delErr
      showToast({ type: 'success', message: 'Notification removed.' })
      setDeleteTarget(null)
      await loadData()
    } catch (err) {
      showToast({ type: 'error', message: err.message || 'Failed to delete notification.' })
    } finally {
      setDeleting(false)
    }
  }

  if (loading) return <LoadingScreen message="Loading sent notifications..." />

  return (
    <div className="space-y-6">
      <PageHeader
        title="Client Notifications"
        subtitle="Publish announcements or construction alerts and review notifications sent to homeowners."
        action={
          <button
            type="button"
            onClick={openModal}
            disabled={clients.length === 0}
            className="inline-flex items-center gap-2 rounded-full bg-[#172B4D] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B1324] disabled:opacity-50"
          >
            <Megaphone className="h-4 w-4 text-[#F59E0B]" />
            Send Announcement
          </button>
        }
      />

      {error && <FeedbackBanner type="error" message={error} />}

      <div className="solutionx-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Client
          </label>
          <select
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            className="rounded-full border border-slate-200 bg-[#F5F7FA] px-4 py-2 text-sm font-medium text-[#172B4D] outline-none"
          >
            <option value="all">All Clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name}
              </option>
            ))}
          </select>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
          {filteredNotifications.length} notification{filteredNotifications.length === 1 ? '' : 's'}
        </span>
      </div>

      {filteredNotifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications sent yet"
          description="Notifications are automatically created when you add site activities or photos, or you can publish a custom announcement."
        />
      ) : (
        <div className="solutionx-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Client &amp; Property</th>
                  <th className="px-5 py-3.5">Notification</th>
                  <th className="px-5 py-3.5">Type</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredNotifications.map((notif) => (
                  <tr key={notif.id} className="hover:bg-[#F5F7FA]/60">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-[#172B4D]">
                        {notif.client?.full_name || 'Client'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {notif.property?.title || 'General Notice'}
                      </p>
                    </td>
                    <td className="px-5 py-4 max-w-md">
                      <p className="font-semibold text-[#172B4D]">{notif.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{notif.message}</p>
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                        {notif.type.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      {notif.is_read ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Read
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                          <Clock className="h-3.5 w-3.5" /> Unread
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-500">
                      {formatDate(notif.created_at)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(notif)}
                        className="rounded-full border border-slate-200 p-2 text-rose-600 hover:bg-rose-50"
                        title="Delete notification"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Send Client Notification"
        subtitle="Publish an in-app announcement or project alert for a homeowner."
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Client *</label>
              <select
                {...form.register('client_id')}
                onChange={(e) => {
                  const cid = e.target.value
                  form.setValue('client_id', cid)
                  const match = properties.find((p) => p.client_id === cid)
                  form.setValue('property_id', match?.id || '')
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Property (Optional)
              </label>
              <select
                {...form.register('property_id')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              >
                <option value="">-- General Account Notice --</option>
                {clientProperties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Type</label>
              <select
                {...form.register('type')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              >
                {NOTIFICATION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Target Page
              </label>
              <select
                {...form.register('link_path')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              >
                <option value="/client">Client Dashboard</option>
                <option value="/client/house">My House</option>
                <option value="/client/timeline">Progress Timeline</option>
                <option value="/client/photos">Progress Photos</option>
                <option value="/client/comparisons">Before &amp; After Gallery</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Title *</label>
            <input
              type="text"
              placeholder="e.g., Site Inspection Scheduled for Friday"
              {...form.register('title')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
            />
            {form.formState.errors.title && (
              <p className="mt-1 text-xs text-rose-600">{form.formState.errors.title.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Message *</label>
            <textarea
              rows={3}
              placeholder="Write a clear update or announcement for the homeowner..."
              {...form.register('message')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
            />
            {form.formState.errors.message && (
              <p className="mt-1 text-xs text-rose-600">{form.formState.errors.message.message}</p>
            )}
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
              className="inline-flex items-center gap-2 rounded-full bg-[#172B4D] px-6 py-2 text-sm font-semibold text-white hover:bg-[#0B1324] disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5 text-[#F59E0B]" />
              {form.formState.isSubmitting ? 'Sending...' : 'Send Notification'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Notification"
        message={`Remove "${deleteTarget?.title}" from notification history?`}
      />
    </div>
  )
}
