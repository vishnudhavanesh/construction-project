import { useCallback, useEffect, useMemo, useState } from 'react'
import { Calendar, Image as ImageIcon, MessageSquare, Send } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { supabase } from '../../lib/supabase'
import { createClientNotification } from '../../lib/notifications'
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  formatDate,
} from '../../lib/constants'
import { getSignedPhotoUrl } from '../../lib/storage'
import {
  EmptyState,
  FeedbackBanner,
  LoadingScreen,
  PageHeader,
} from '../../components/ui/FeedbackBanner'
import { PhotoLightbox } from '../../components/ui/PhotoLightbox'
import { StatusBadge } from '../../components/ui/StatusBadge'

export function FeedbackManagementPage() {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [feedbackList, setFeedbackList] = useState([])
  const [clients, setClients] = useState([])
  const [properties, setProperties] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [clientFilter, setClientFilter] = useState('all')
  const [propertyFilter, setPropertyFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const [selectedItem, setSelectedItem] = useState(null)
  const [replyText, setReplyText] = useState('')
  const [replySubmitting, setReplySubmitting] = useState(false)
  const [statusUpdating, setStatusUpdating] = useState(false)

  const [lightboxPhotos, setLightboxPhotos] = useState([])
  const [lightboxIndex, setLightboxIndex] = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [fbRes, clientsRes, propsRes] = await Promise.all([
        supabase
          .from('feedback')
          .select(
            '*, client:clients(id, full_name, email), property:properties(id, title), replies:feedback_replies(id, sender_role, message, created_at)'
          )
          .order('created_at', { ascending: false }),
        supabase.from('clients').select('id, full_name').order('full_name'),
        supabase.from('properties').select('id, title').order('title'),
      ])

      if (fbRes.error) throw fbRes.error
      if (clientsRes.error) throw clientsRes.error
      if (propsRes.error) throw propsRes.error

      const enriched = await Promise.all(
        (fbRes.data || []).map(async (item) => ({
          ...item,
          replies: [...(item.replies || [])].sort(
            (a, b) => new Date(a.created_at) - new Date(b.created_at)
          ),
          attachmentUrl: item.attachment_path
            ? await getSignedPhotoUrl(item.attachment_path)
            : null,
        }))
      )

      setFeedbackList(enriched)
      setClients(clientsRes.data || [])
      setProperties(propsRes.data || [])
      setSelectedItem((prev) =>
        prev ? enriched.find((item) => item.id === prev.id) || null : enriched[0] || null
      )
    } catch (err) {
      setError(err.message || 'Failed to load client feedback.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const unansweredCount = useMemo(
    () =>
      feedbackList.filter((f) => f.status === 'Pending' || f.status === 'In Review').length,
    [feedbackList]
  )

  const filteredFeedback = useMemo(() => {
    return feedbackList.filter((item) => {
      if (clientFilter !== 'all' && item.client_id !== clientFilter) return false
      if (propertyFilter !== 'all' && item.property_id !== propertyFilter) return false
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false
      if (statusFilter !== 'all' && item.status !== statusFilter) return false
      return true
    })
  }, [feedbackList, clientFilter, propertyFilter, categoryFilter, statusFilter])

  const handleOpenItem = async (item) => {
    setSelectedItem(item)
    if (!item.admin_last_read_at) {
      const nowIso = new Date().toISOString()
      await supabase
        .from('feedback')
        .update({ admin_last_read_at: nowIso })
        .eq('id', item.id)
      setFeedbackList((prev) =>
        prev.map((f) => (f.id === item.id ? { ...f, admin_last_read_at: nowIso } : f))
      )
    }
  }

  const handleStatusChange = async (newStatus) => {
    if (!selectedItem) return
    setStatusUpdating(true)
    try {
      const { error: updateErr } = await supabase
        .from('feedback')
        .update({ status: newStatus, admin_last_read_at: new Date().toISOString() })
        .eq('id', selectedItem.id)
      if (updateErr) throw updateErr

      showToast({ type: 'success', message: `Feedback marked as ${newStatus}.` })
      await loadData()
    } catch (err) {
      showToast({ type: 'error', message: err.message || 'Failed to update status.' })
    } finally {
      setStatusUpdating(false)
    }
  }

  const handleSendReply = async (e) => {
    e.preventDefault()
    if (!selectedItem || !replyText.trim() || !user?.id) return
    setReplySubmitting(true)
    try {
      const { error: replyErr } = await supabase.from('feedback_replies').insert({
        feedback_id: selectedItem.id,
        sender_id: user.id,
        sender_role: 'admin',
        message: replyText.trim(),
      })
      if (replyErr) throw replyErr

      const nextStatus =
        selectedItem.status === 'Resolved' ? 'Resolved' : 'Responded'
      const { error: statusErr } = await supabase
        .from('feedback')
        .update({
          status: nextStatus,
          admin_last_read_at: new Date().toISOString(),
        })
        .eq('id', selectedItem.id)
      if (statusErr) throw statusErr

      await createClientNotification({
        clientId: selectedItem.client_id,
        propertyId: selectedItem.property_id,
        type: 'feedback_reply',
        title: `Reply to: ${selectedItem.subject}`,
        message: replyText.trim().slice(0, 140),
        linkPath: '/client/feedback',
        createdBy: user.id,
      })

      setReplyText('')
      showToast({ type: 'success', message: 'Reply sent and homeowner notified.' })
      await loadData()
    } catch (err) {
      showToast({ type: 'error', message: err.message || 'Failed to send reply.' })
    } finally {
      setReplySubmitting(false)
    }
  }

  if (loading) return <LoadingScreen message="Loading client feedback..." />

  return (
    <div className="space-y-6">
      <PageHeader
        title="Feedback Management"
        subtitle="Review homeowner questions, complaints, and suggestions and respond in one place."
        action={
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-4 py-2 text-xs font-bold text-[#B45309] border border-amber-200">
            <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
            {unansweredCount} Pending / In Review
          </span>
        }
      />

      {error && <FeedbackBanner type="error" message={error} />}

      {/* Filter Bar */}
      <div className="solutionx-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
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

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-full border border-slate-200 bg-[#F5F7FA] px-4 py-2 text-sm font-medium text-[#172B4D] outline-none"
        >
          <option value="all">All Categories</option>
          {FEEDBACK_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-full border border-slate-200 bg-[#F5F7FA] px-4 py-2 text-sm font-medium text-[#172B4D] outline-none"
        >
          <option value="all">All Statuses</option>
          {FEEDBACK_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {filteredFeedback.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No feedback submissions found"
          description="Homeowner questions, complaints, and feedback will appear here."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Submissions List */}
          <div className="space-y-3 lg:col-span-5">
            {filteredFeedback.map((item) => {
              const isSelected = selectedItem?.id === item.id
              const isUnread = !item.admin_last_read_at
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenItem(item)}
                  className={`solutionx-card w-full p-4 text-left transition hover:shadow-md ${
                    isSelected ? 'ring-2 ring-[#F59E0B]' : ''
                  } ${isUnread ? 'border-l-4 border-l-[#F59E0B]' : ''}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-[#172B4D]/8 px-2.5 py-0.5 text-[11px] font-semibold text-[#172B4D]">
                      {item.category}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-[#172B4D]">{item.subject}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {item.client?.full_name || 'Client'} &bull; {item.property?.title}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDate(item.created_at)}
                    </span>
                    <span className="font-semibold text-[#172B4D]">
                      {item.replies?.length || 0} repl{item.replies?.length === 1 ? 'y' : 'ies'}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Detail & Conversation Panel */}
          <div className="lg:col-span-7">
            {!selectedItem ? (
              <EmptyState
                icon={MessageSquare}
                title="Select a submission"
                description="Choose a client feedback item on the left to inspect details and reply."
              />
            ) : (
              <div className="solutionx-card p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#172B4D] px-3 py-0.5 text-xs font-semibold text-white">
                        {selectedItem.category}
                      </span>
                      <StatusBadge status={selectedItem.status} />
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-[#172B4D]">
                      {selectedItem.subject}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      From <span className="font-semibold">{selectedItem.client?.full_name}</span>{' '}
                      ({selectedItem.client?.email}) &bull; {selectedItem.property?.title}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-slate-500">Status:</label>
                    <select
                      value={selectedItem.status}
                      disabled={statusUpdating}
                      onChange={(e) => handleStatusChange(e.target.value)}
                      className="rounded-full border border-slate-200 bg-[#F5F7FA] px-3.5 py-1.5 text-xs font-semibold text-[#172B4D] outline-none"
                    >
                      {FEEDBACK_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                  {selectedItem.description}
                </p>

                {selectedItem.attachmentUrl && (
                  <div>
                    <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                      <ImageIcon className="h-3.5 w-3.5 text-[#F59E0B]" />
                      Client Attachment
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setLightboxPhotos([
                          {
                            signedUrl: selectedItem.attachmentUrl,
                            caption: selectedItem.subject,
                            taken_at: selectedItem.created_at,
                          },
                        ])
                        setLightboxIndex(0)
                      }}
                      className="block h-40 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 transition hover:ring-2 hover:ring-[#F59E0B]"
                    >
                      <img
                        src={selectedItem.attachmentUrl}
                        alt="Client attachment"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  </div>
                )}

                <div className="space-y-3 border-t border-slate-100 pt-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Conversation History
                  </h3>

                  {selectedItem.replies?.length === 0 ? (
                    <p className="rounded-2xl bg-[#F5F7FA] p-4 text-xs text-slate-500">
                      No replies yet. Send a response below to notify the homeowner.
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {selectedItem.replies.map((rep) => {
                        const isAdmin = rep.sender_role === 'admin'
                        return (
                          <div
                            key={rep.id}
                            className={`rounded-2xl p-3.5 text-sm ${
                              isAdmin
                                ? 'bg-[#172B4D] text-white'
                                : 'bg-[#F5F7FA] text-slate-800 border border-slate-200/70'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[11px] opacity-80">
                              <span className="font-semibold">
                                {isAdmin ? 'Sugam Construction (You)' : selectedItem.client?.full_name}
                              </span>
                              <span>{formatDate(rep.created_at)}</span>
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed whitespace-pre-line">
                              {rep.message}
                            </p>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  <form onSubmit={handleSendReply} className="space-y-2.5 pt-2">
                    <textarea
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write your official response to the homeowner..."
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#172B4D]"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={replySubmitting || !replyText.trim()}
                        className="inline-flex items-center gap-2 rounded-full bg-[#F59E0B] px-5 py-2 text-xs font-semibold text-[#172B4D] transition hover:bg-[#D97706] disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {replySubmitting ? 'Sending...' : 'Send Reply & Notify Client'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <PhotoLightbox
        photos={lightboxPhotos}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onSelectIndex={setLightboxIndex}
      />
    </div>
  )
}
