import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell,
  Camera,
  Check,
  CheckCheck,
  ClipboardList,
  Megaphone,
  MessageSquare,
  TrendingUp,
} from 'lucide-react'
import { useClientNotifications } from '../../hooks/useClientNotifications'
import { useToast } from '../../context/ToastContext'
import { formatDate } from '../../lib/constants'
import {
  EmptyState,
  FeedbackBanner,
  LoadingScreen,
  PageHeader,
} from '../../components/ui/FeedbackBanner'

const TYPE_META = {
  activity: { label: 'Site Activity', icon: ClipboardList, color: 'bg-blue-50 text-[#172B4D]' },
  progress: { label: 'Progress Update', icon: TrendingUp, color: 'bg-amber-50 text-[#D97706]' },
  photo: { label: 'New Photos', icon: Camera, color: 'bg-indigo-50 text-indigo-700' },
  stage_completed: {
    label: 'Stage Completed',
    icon: Check,
    color: 'bg-emerald-50 text-emerald-700',
  },
  announcement: {
    label: 'Announcement',
    icon: Megaphone,
    color: 'bg-amber-50 text-[#B45309]',
  },
  feedback_reply: {
    label: 'Feedback Reply',
    icon: MessageSquare,
    color: 'bg-purple-50 text-purple-700',
  },
}

export function ClientNotificationsPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const {
    notifications,
    unreadCount,
    loading,
    error,
    markAsRead,
    markAllAsRead,
  } = useClientNotifications()

  const [filter, setFilter] = useState('all')

  const filteredNotifications = useMemo(() => {
    if (filter === 'unread') return notifications.filter((n) => !n.is_read)
    return notifications
  }, [notifications, filter])

  const handleNotificationClick = async (notif) => {
    try {
      if (!notif.is_read) {
        await markAsRead(notif.id)
      }
    } catch {
      // Navigate even if read update encounters transient network issue
    }
    navigate(notif.link_path || '/client')
  }

  const handleMarkReadOnly = async (e, notif) => {
    e.stopPropagation()
    try {
      await markAsRead(notif.id)
      showToast({ type: 'success', message: 'Notification marked as read.' })
    } catch (err) {
      showToast({ type: 'error', message: err.message || 'Could not mark as read.' })
    }
  }

  const handleMarkAll = async () => {
    try {
      await markAllAsRead()
      showToast({ type: 'success', message: 'All notifications marked as read.' })
    } catch (err) {
      showToast({ type: 'error', message: err.message || 'Could not update notifications.' })
    }
  }

  if (loading && notifications.length === 0) {
    return <LoadingScreen message="Loading your notifications..." />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Stay informed about construction milestones, site photos, announcements, and replies."
        action={
          unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAll}
              className="inline-flex items-center gap-2 rounded-full bg-[#172B4D] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B1324]"
            >
              <CheckCheck className="h-4 w-4 text-[#F59E0B]" />
              Mark All as Read ({unreadCount})
            </button>
          )
        }
      />

      {error && <FeedbackBanner type="error" message={error} />}

      <div className="solutionx-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="inline-flex items-center gap-1 rounded-full bg-[#F3F4F6] p-1">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              filter === 'all'
                ? 'bg-[#172B4D] text-white'
                : 'text-slate-600 hover:text-[#172B4D]'
            }`}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              filter === 'unread'
                ? 'bg-[#172B4D] text-white'
                : 'text-slate-600 hover:text-[#172B4D]'
            }`}
          >
            Unread ({unreadCount})
          </button>
        </div>
      </div>

      {filteredNotifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={filter === 'unread' ? 'All caught up!' : 'No notifications yet'}
          description={
            filter === 'unread'
              ? 'You have no unread construction notifications.'
              : 'Updates from the Sugam Construction team will appear here.'
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredNotifications.map((notif) => {
            const meta = TYPE_META[notif.type] || TYPE_META.activity
            const Icon = meta.icon

            return (
              <div
                key={notif.id}
                onClick={() => handleNotificationClick(notif)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handleNotificationClick(notif)
                }}
                className={`solutionx-card cursor-pointer p-4 sm:p-5 transition hover:-translate-y-0.5 hover:shadow-md ${
                  !notif.is_read ? 'border-l-4 border-l-[#F59E0B] bg-amber-50/20' : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${meta.color}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          {meta.label}
                        </span>
                        {!notif.is_read ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#B45309]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
                            Unread
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400">Read</span>
                        )}
                        <span className="text-xs text-slate-400">
                          {formatDate(notif.created_at)}
                        </span>
                      </div>

                      <h3 className="mt-1.5 text-sm font-bold text-[#172B4D]">{notif.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600">
                        {notif.message}
                      </p>
                      {notif.property?.title && (
                        <p className="mt-1.5 text-xs font-medium text-slate-500">
                          Property: {notif.property.title}
                        </p>
                      )}
                    </div>
                  </div>

                  {!notif.is_read && (
                    <button
                      type="button"
                      onClick={(e) => handleMarkReadOnly(e, notif)}
                      className="shrink-0 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#172B4D] transition hover:bg-slate-50"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
