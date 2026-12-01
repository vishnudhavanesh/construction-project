import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  ClipboardList,
  Hammer,
  TrendingUp,
  Users,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { formatDate } from '../../lib/constants'
import {
  EmptyState,
  FeedbackBanner,
  LoadingScreen,
  PageHeader,
} from '../../components/ui/FeedbackBanner'
import { ProgressBar } from '../../components/ui/ProgressBar'
import { StatusBadge } from '../../components/ui/StatusBadge'

export function AdminDashboard() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [stats, setStats] = useState({
    clients: 0,
    properties: 0,
    activeProjects: 0,
    completedProjects: 0,
    photos: 0,
    avgProgress: 0,
  })
  const [properties, setProperties] = useState([])
  const [recentUpdates, setRecentUpdates] = useState([])

  useEffect(() => {
    let isMounted = true

    const loadDashboard = async () => {
      setLoading(true)
      setError('')
      try {
        const [clientsRes, propsRes, updatesRes, photosRes] = await Promise.all([
          supabase.from('clients').select('id', { count: 'exact', head: true }),
          supabase
            .from('properties')
            .select('*, client:clients(id, full_name, email)')
            .order('updated_at', { ascending: false }),
          supabase
            .from('construction_updates')
            .select('*, property:properties(id, title, property_code)')
            .order('update_date', { ascending: false })
            .order('created_at', { ascending: false })
            .limit(6),
          supabase.from('progress_photos').select('id', { count: 'exact', head: true }),
        ])

        if (clientsRes.error) throw clientsRes.error
        if (propsRes.error) throw propsRes.error
        if (updatesRes.error) throw updatesRes.error
        if (photosRes.error) throw photosRes.error

        const allProps = propsRes.data || []
        const activeCount = allProps.filter((p) => p.status === 'in_progress').length
        const completedCount = allProps.filter((p) => p.status === 'completed').length
        const avg =
          allProps.length > 0
            ? Math.round(
                allProps.reduce((sum, p) => sum + (Number(p.overall_progress) || 0), 0) /
                  allProps.length
              )
            : 0

        if (isMounted) {
          setStats({
            clients: clientsRes.count || 0,
            properties: allProps.length,
            activeProjects: activeCount,
            completedProjects: completedCount,
            photos: photosRes.count || 0,
            avgProgress: avg,
          })
          setProperties(allProps)
          setRecentUpdates(updatesRes.data || [])
        }
      } catch (err) {
        if (isMounted) {
          setError(err.message || 'Failed to load dashboard data.')
        }
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    loadDashboard()
    return () => {
      isMounted = false
    }
  }, [])

  if (loading) return <LoadingScreen message="Loading admin dashboard..." />

  const statCards = [
    {
      label: 'Total Clients',
      value: stats.clients,
      icon: Users,
      accent: 'bg-blue-50 text-[#172B4D]',
      to: '/admin/clients',
    },
    {
      label: 'Total Properties',
      value: stats.properties,
      icon: Building2,
      accent: 'bg-amber-50 text-[#D97706]',
      to: '/admin/properties',
    },
    {
      label: 'Active Constructions',
      value: stats.activeProjects,
      icon: Hammer,
      accent: 'bg-indigo-50 text-indigo-700',
      to: '/admin/progress',
    },
    {
      label: 'Completed Homes',
      value: stats.completedProjects,
      icon: CheckCircle2,
      accent: 'bg-emerald-50 text-emerald-700',
      to: '/admin/properties',
    },
    {
      label: 'Avg. Completion',
      value: `${stats.avgProgress}%`,
      icon: TrendingUp,
      accent: 'bg-amber-50 text-[#D97706]',
      to: '/admin/progress',
    },
    {
      label: 'Progress Photos',
      value: stats.photos,
      icon: Camera,
      accent: 'bg-slate-100 text-[#172B4D]',
      to: '/admin/photos',
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Overview"
        subtitle="Monitor all clients, residential projects, construction stages, and site uploads."
        action={
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/admin/clients"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#172B4D] transition hover:bg-slate-50"
            >
              Manage Clients
            </Link>
            <Link
              to="/admin/properties"
              className="rounded-xl bg-[#F59E0B] px-4 py-2 text-sm font-semibold text-[#172B4D] shadow-xs transition hover:bg-[#D97706]"
            >
              + Add Property
            </Link>
          </div>
        }
      />

      {error && <FeedbackBanner type="error" message={error} />}

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {statCards.map((card) => {
          const Icon = card.icon
          return (
            <Link
              key={card.label}
              to={card.to}
              className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-[#F59E0B]/60 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{card.label}</span>
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-[#172B4D]">{card.value}</p>
            </Link>
          )
        })}
      </div>

      {/* Main Two-Column Section */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Properties & Progress */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#172B4D]">Active Properties</h2>
              <p className="text-xs text-slate-500">Current stage and client assignment</p>
            </div>
            <Link
              to="/admin/properties"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#172B4D] hover:text-[#D97706]"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {properties.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No properties yet"
              description="Create your first construction property and assign it to a client."
              action={
                <Link
                  to="/admin/properties"
                  className="rounded-xl bg-[#172B4D] px-4 py-2 text-sm font-semibold text-white"
                >
                  Add Property
                </Link>
              }
            />
          ) : (
            <div className="space-y-4">
              {properties.slice(0, 5).map((prop) => (
                <div
                  key={prop.id}
                  className="rounded-xl border border-slate-100 bg-[#F5F7FA]/60 p-4 transition hover:border-slate-200"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#172B4D]">{prop.title}</h3>
                        {prop.property_code && (
                          <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            {prop.property_code}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Client:{' '}
                        <span className="font-medium text-slate-700">
                          {prop.client?.full_name || 'Unassigned'}
                        </span>{' '}
                        &bull; Stage: <span className="font-medium">{prop.current_stage}</span>
                      </p>
                    </div>
                    <StatusBadge status={prop.status} />
                  </div>
                  <div className="mt-3">
                    <ProgressBar value={prop.overall_progress} size="sm" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Construction Updates */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#172B4D]">Recent Progress Updates</h2>
              <p className="text-xs text-slate-500">Latest site milestone entries</p>
            </div>
            <Link
              to="/admin/progress"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#172B4D] hover:text-[#D97706]"
            >
              Manage <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentUpdates.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No progress updates yet"
              description="Log construction milestones to keep your clients informed."
              action={
                <Link
                  to="/admin/progress"
                  className="rounded-xl bg-[#F59E0B] px-4 py-2 text-sm font-semibold text-[#172B4D]"
                >
                  Post Update
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {recentUpdates.map((upd) => (
                <div
                  key={upd.id}
                  className="rounded-xl border border-slate-100 p-3.5 transition hover:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#172B4D]">
                        {upd.title}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {upd.property?.title || 'Property'} &bull; {upd.stage_name}
                      </p>
                    </div>
                    <StatusBadge status={upd.status} className="shrink-0" />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                    <span>{formatDate(upd.update_date)}</span>
                    <span className="font-semibold text-[#172B4D]">
                      {upd.progress_percentage}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
