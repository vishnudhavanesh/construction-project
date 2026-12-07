import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Bell,
  Building2,
  Camera,
  CheckCheck,
  ClipboardList,
  Columns2,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  UserCircle2,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useClientNotifications } from '../../hooks/useClientNotifications'
import { supabase } from '../../lib/supabase'
import { formatDate } from '../../lib/constants'
import { BrandLogo } from '../ui/BrandLogo'

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/clients', label: 'Clients', icon: Users },
  { to: '/admin/properties', label: 'Properties', icon: Building2 },
  { to: '/admin/progress', label: 'Progress Updates', icon: ClipboardList },
  { to: '/admin/photos', label: 'Site Photos', icon: Camera },
  { to: '/admin/comparisons', label: 'Before & After', icon: Columns2 },
  { to: '/admin/reports', label: 'PDF Reports', icon: FileText },
  { to: '/admin/feedback', label: 'Feedback', icon: MessageSquare },
  { to: '/admin/notifications', label: 'Notifications', icon: Bell },
  { to: '/admin/settings', label: 'Profile & Settings', icon: Settings },
]

const CLIENT_NAV = [
  { to: '/client', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/client/house', label: 'My House', icon: Home },
  { to: '/client/timeline', label: 'Progress Timeline', icon: ClipboardList },
  { to: '/client/photos', label: 'Progress Photos', icon: Camera },
  { to: '/client/comparisons', label: 'Before & After', icon: Columns2 },
  { to: '/client/feedback', label: 'Feedback & Support', icon: MessageSquare },
  { to: '/client/notifications', label: 'Notifications', icon: Bell },
  { to: '/client/profile', label: 'Account & Profile', icon: UserCircle2 },
]

export function DashboardLayout({ role }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [bellOpen, setBellOpen] = useState(false)
  const [pendingFeedbackCount, setPendingFeedbackCount] = useState(0)
  const bellRef = useRef(null)

  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useClientNotifications()

  const navItems = role === 'admin' ? ADMIN_NAV : CLIENT_NAV
  const portalLabel = role === 'admin' ? 'Admin Workspace' : 'Homeowner Portal'

  // Close bell dropdown on outside click
  useEffect(() => {
    if (!bellOpen) return undefined
    const onClickOutside = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setBellOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [bellOpen])

  // Load unanswered feedback count for admin badge
  useEffect(() => {
    if (role !== 'admin' || !supabase) return undefined
    let isMounted = true
    const loadFeedbackCount = async () => {
      const { count } = await supabase
        .from('feedback')
        .select('id', { count: 'exact', head: true })
        .in('status', ['Pending', 'In Review'])

      if (isMounted && typeof count === 'number') {
        setPendingFeedbackCount(count)
      }
    }
    loadFeedbackCount()
    return () => {
      isMounted = false
    }
  }, [role])

  const handleLogout = async () => {
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch {
      navigate('/login', { replace: true })
    }
  }

  const handleBellNotificationClick = async (notif) => {
    setBellOpen(false)
    if (!notif.is_read) {
      try {
        await markAsRead(notif.id)
      } catch {
        // Ignore transient read error on navigation
      }
    }
    navigate(notif.link_path || '/client')
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#172B4D] text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <BrandLogo dark showTagline={false} />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-full p-1.5 text-slate-300 hover:bg-white/10 lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-5 pt-5 pb-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#F59E0B]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
          {portalLabel}
        </span>
      </div>

      <nav className="flex-1 space-y-1 px-3.5 py-3 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon
          const badgeCount =
            role === 'client' && item.to === '/client/notifications'
              ? unreadCount
              : role === 'admin' && item.to === '/admin/feedback'
              ? pendingFeedbackCount
              : 0

          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between gap-2 rounded-full px-4 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-[#F59E0B] text-[#172B4D] font-semibold shadow-sm'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {badgeCount > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isActive
                          ? 'bg-[#172B4D] text-[#F59E0B]'
                          : 'bg-[#F59E0B] text-[#172B4D]'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          )
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3 rounded-2xl border border-white/10 bg-white/[0.06] px-3.5 py-3">
          <p className="truncate text-sm font-semibold text-white">
            {profile?.full_name || 'Sugam User'}
          </p>
          <p className="truncate text-xs text-slate-300">{profile?.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F5F7FA] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#0B1324]/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-full border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-2 sm:flex">
              <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
              <span className="text-xs font-medium text-slate-500">
                Sugam Construction &bull; Building Trust, One Home at a Time.
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Client Notification Bell */}
            {role === 'client' && (
              <div className="relative" ref={bellRef}>
                <button
                  type="button"
                  onClick={() => setBellOpen((prev) => !prev)}
                  className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-[#172B4D] transition hover:bg-slate-50"
                  aria-label="Open notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F59E0B] px-1 text-[10px] font-bold text-[#172B4D] shadow-xs">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl z-40">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 px-1">
                      <span className="text-xs font-bold text-[#172B4D]">
                        Notifications ({unreadCount} unread)
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => markAllAsRead()}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D97706] hover:text-[#172B4D]"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>

                    <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="py-6 text-center text-xs text-slate-500">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.slice(0, 5).map((notif) => (
                          <button
                            key={notif.id}
                            type="button"
                            onClick={() => handleBellNotificationClick(notif)}
                            className={`w-full rounded-xl p-2.5 text-left transition hover:bg-slate-50 ${
                              !notif.is_read ? 'bg-amber-50/60' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-xs font-bold text-[#172B4D]">
                                {notif.title}
                              </span>
                              {!notif.is_read && (
                                <span className="h-2 w-2 shrink-0 rounded-full bg-[#F59E0B]" />
                              )}
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                              {notif.message}
                            </p>
                            <p className="mt-1 text-[10px] text-slate-400">
                              {formatDate(notif.created_at)}
                            </p>
                          </button>
                        ))
                      )}
                    </div>

                    <div className="mt-2 border-t border-slate-100 pt-2">
                      <Link
                        to="/client/notifications"
                        onClick={() => setBellOpen(false)}
                        className="block rounded-full bg-[#F5F7FA] py-2 text-center text-xs font-semibold text-[#172B4D] hover:bg-slate-200/70"
                      >
                        View All Notifications
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-[#172B4D]">
                {profile?.full_name || 'User'}
              </p>
              <p className="text-[11px] font-medium capitalize text-slate-500">
                {profile?.role} account
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#172B4D] text-sm font-semibold text-[#F59E0B] shadow-xs">
              {(profile?.full_name || 'S').charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl animate-fade-slide">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
