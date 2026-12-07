import { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Calendar,
  Image as ImageIcon,
  MessageSquare,
  Plus,
  Send,
  UploadCloud,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useClientPortalData } from '../../hooks/useClientPortalData'
import { supabase } from '../../lib/supabase'
import { FEEDBACK_CATEGORIES, formatDate } from '../../lib/constants'
import {
  getSignedPhotoUrl,
  uploadFeedbackAttachment,
  validatePhotoFile,
} from '../../lib/storage'
import {
  EmptyState,
  FeedbackBanner,
  LoadingScreen,
  PageHeader,
} from '../../components/ui/FeedbackBanner'
import { Modal } from '../../components/ui/Modal'
import { PhotoLightbox } from '../../components/ui/PhotoLightbox'
import { StatusBadge } from '../../components/ui/StatusBadge'

const feedbackSchema = z.object({
  subject: z.string().min(3, 'Please enter a short subject.'),
  category: z.enum(['Feedback', 'Question', 'Suggestion', 'Complaint']),
  description: z.string().min(8, 'Please describe your feedback or question in detail.'),
})

export function ClientFeedbackPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const { loading: propLoading, activeProperty } = useClientPortalData()

  const [clientRecord, setClientRecord] = useState(null)
  const [feedbackList, setFeedbackList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [attachmentFile, setAttachmentFile] = useState(null)
  const [attachmentError, setAttachmentError] = useState('')

  const [activeThread, setActiveThread] = useState(null)
  const [replyText, setReplyText] = useState('')
  const [replySending, setReplySending] = useState(false)

  const [lightboxPhotos, setLightboxPhotos] = useState([])
  const [lightboxIndex, setLightboxIndex] = useState(null)

  const form = useForm({
    resolver: zodResolver(feedbackSchema),
    defaultValues: {
      subject: '',
      category: 'Feedback',
      description: '',
    },
  })

  const loadFeedback = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [clientRes, fbRes] = await Promise.all([
        supabase.from('clients').select('id, full_name').maybeSingle(),
        supabase
          .from('feedback')
          .select(
            '*, property:properties(id, title), replies:feedback_replies(id, sender_role, message, created_at)'
          )
          .order('created_at', { ascending: false }),
      ])

      if (clientRes.error) throw clientRes.error
      if (fbRes.error) throw fbRes.error

      setClientRecord(clientRes.data || null)

      const rows = fbRes.data || []
      const enriched = await Promise.all(
        rows.map(async (item) => ({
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
      setActiveThread((prev) =>
        prev ? enriched.find((item) => item.id === prev.id) || null : null
      )
    } catch (err) {
      setError(err.message || 'Failed to load your feedback submissions.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadFeedback()
  }, [loadFeedback])

  const handleFileChange = (e) => {
    setAttachmentError('')
    const file = e.target.files?.[0]
    if (!file) return
    const err = validatePhotoFile(file)
    if (err) {
      setAttachmentError(err)
      return
    }
    setAttachmentFile(file)
    e.target.value = ''
  }

  const onSubmit = async (values) => {
    if (!activeProperty?.id || !clientRecord?.id) {
      showToast({
        type: 'error',
        message: 'An assigned property is required before submitting feedback.',
      })
      return
    }

    try {
      let attachmentPath = null
      if (attachmentFile) {
        attachmentPath = await uploadFeedbackAttachment({
          propertyId: activeProperty.id,
          file: attachmentFile,
        })
      }

      const { error: insertErr } = await supabase.from('feedback').insert({
        client_id: clientRecord.id,
        property_id: activeProperty.id,
        subject: values.subject.trim(),
        category: values.category,
        description: values.description.trim(),
        status: 'Pending',
        attachment_path: attachmentPath,
      })

      if (insertErr) throw insertErr

      showToast({
        type: 'success',
        message: 'Your feedback has been submitted to Sugam Construction.',
      })
      form.reset()
      setAttachmentFile(null)
      setModalOpen(false)
      await loadFeedback()
    } catch (err) {
      showToast({ type: 'error', message: err.message || 'Failed to submit feedback.' })
    }
  }

  const handleSendFollowUp = async (e) => {
    e.preventDefault()
    if (!activeThread || !replyText.trim() || !user?.id) return
    setReplySending(true)
    try {
      const { error: replyErr } = await supabase.from('feedback_replies').insert({
        feedback_id: activeThread.id,
        sender_id: user.id,
        sender_role: 'client',
        message: replyText.trim(),
      })
      if (replyErr) throw replyErr
      setReplyText('')
      showToast({ type: 'success', message: 'Reply added to thread.' })
      await loadFeedback()
    } catch (err) {
      showToast({ type: 'error', message: err.message || 'Failed to send reply.' })
    } finally {
      setReplySending(false)
    }
  }

  if (propLoading || loading) {
    return <LoadingScreen message="Loading feedback portal..." />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Feedback & Support"
        subtitle="Share questions, suggestions, or concerns directly with the Sugam Construction team."
        action={
          activeProperty && (
            <button
              type="button"
              onClick={() => {
                form.reset({ subject: '', category: 'Feedback', description: '' })
                setAttachmentFile(null)
                setAttachmentError('')
                setModalOpen(true)
              }}
              className="inline-flex items-center gap-2 rounded-full bg-[#172B4D] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B1324]"
            >
              <Plus className="h-4 w-4 text-[#F59E0B]" />
              Submit Feedback
            </button>
          )
        }
      />

      {error && <FeedbackBanner type="error" message={error} />}

      {!activeProperty ? (
        <EmptyState
          icon={MessageSquare}
          title="No House Assigned Yet"
          description="Once your property is assigned to your account, you can submit questions and feedback here."
        />
      ) : feedbackList.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No feedback submitted yet"
          description="Have a question about materials, schedule, or site work? Submit a message to our engineers."
          action={
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="rounded-full bg-[#172B4D] px-5 py-2 text-sm font-semibold text-white"
            >
              + Submit First Feedback
            </button>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Submitted Feedback List */}
          <div className="space-y-3 lg:col-span-6">
            {feedbackList.map((item) => {
              const isSelected = activeThread?.id === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveThread(item)}
                  className={`solutionx-card w-full p-5 text-left transition hover:shadow-md ${
                    isSelected ? 'ring-2 ring-[#F59E0B]' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-[#172B4D]/8 px-3 py-0.5 text-xs font-semibold text-[#172B4D]">
                      {item.category}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-[#172B4D]">{item.subject}</h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                  <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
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

          {/* Conversation Detail Panel */}
          <div className="lg:col-span-6">
            {!activeThread ? (
              <EmptyState
                icon={MessageSquare}
                title="Select a feedback item"
                description="Click any submission on the left to view admin responses and conversation history."
              />
            ) : (
              <div className="solutionx-card p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#172B4D] px-3 py-0.5 text-xs font-semibold text-white">
                        {activeThread.category}
                      </span>
                      <StatusBadge status={activeThread.status} />
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-[#172B4D]">
                      {activeThread.subject}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Submitted {formatDate(activeThread.created_at)} &bull;{' '}
                      {activeThread.property?.title}
                    </p>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                  {activeThread.description}
                </p>

                {activeThread.attachmentUrl && (
                  <div>
                    <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                      <ImageIcon className="h-3.5 w-3.5 text-[#F59E0B]" />
                      Attached Photo
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setLightboxPhotos([
                          {
                            signedUrl: activeThread.attachmentUrl,
                            caption: activeThread.subject,
                            taken_at: activeThread.created_at,
                          },
                        ])
                        setLightboxIndex(0)
                      }}
                      className="block h-36 w-48 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 transition hover:ring-2 hover:ring-[#F59E0B]"
                    >
                      <img
                        src={activeThread.attachmentUrl}
                        alt="Feedback attachment"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  </div>
                )}

                {/* Conversation Thread */}
                <div className="space-y-3 border-t border-slate-100 pt-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Conversation History
                  </h3>

                  {activeThread.replies?.length === 0 ? (
                    <p className="rounded-2xl bg-[#F5F7FA] p-4 text-xs text-slate-500">
                      Awaiting response from Sugam Construction team.
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {activeThread.replies.map((rep) => {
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
                                {isAdmin ? 'Sugam Construction Admin' : 'You'}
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

                  {activeThread.status !== 'Resolved' && (
                    <form onSubmit={handleSendFollowUp} className="flex gap-2 pt-2">
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Write a follow-up message..."
                        className="flex-1 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:border-[#172B4D]"
                      />
                      <button
                        type="submit"
                        disabled={replySending || !replyText.trim()}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#F59E0B] px-4 py-2 text-xs font-semibold text-[#172B4D] transition hover:bg-[#D97706] disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Send
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* New Feedback Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Submit Feedback or Question"
        subtitle={activeProperty ? `Property: ${activeProperty.title}` : ''}
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Category *
              </label>
              <select
                {...form.register('category')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              >
                {FEEDBACK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Subject *
              </label>
              <input
                type="text"
                placeholder="e.g., Living room electrical socket placement"
                {...form.register('subject')}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
              />
              {form.formState.errors.subject && (
                <p className="mt-1 text-xs text-rose-600">
                  {form.formState.errors.subject.message}
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Description *
            </label>
            <textarea
              rows={4}
              placeholder="Describe your question, feedback, or concern clearly..."
              {...form.register('description')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D]"
            />
            {form.formState.errors.description && (
              <p className="mt-1 text-xs text-rose-600">
                {form.formState.errors.description.message}
              </p>
            )}
          </div>

          <div className="space-y-2 rounded-2xl border border-slate-200 bg-[#F5F7FA] p-4">
            <label className="block text-xs font-semibold text-[#172B4D]">
              Optional Photo Attachment (JPG, PNG, WEBP &le; 5 MB)
            </label>
            {attachmentError && <FeedbackBanner type="error" message={attachmentError} />}
            {attachmentFile ? (
              <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs text-slate-700 border border-slate-200">
                <span className="truncate">{attachmentFile.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachmentFile(null)}
                  className="text-rose-600 hover:text-rose-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white py-3.5 text-xs font-semibold text-[#172B4D] hover:border-[#F59E0B]">
                <UploadCloud className="h-4 w-4 text-[#F59E0B]" />
                Attach a Photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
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
              className="rounded-full bg-[#172B4D] px-6 py-2 text-sm font-semibold text-white hover:bg-[#0B1324] disabled:opacity-60"
            >
              {form.formState.isSubmitting ? 'Submitting...' : 'Submit Feedback'}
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
    </div>
  )
}
