import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Calendar,
  CalendarDays,
  Camera,
  ClipboardList,
  Home,
  MapPin,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useClientPortalData } from '../../hooks/useClientPortalData'
import { formatDate } from '../../lib/constants'
import { ActivityCard } from '../../components/ui/ActivityCard'
import {
  ActivityDateFilter,
  resolveDateFilterRange,
} from '../../components/ui/ActivityDateFilter'
import {
  EmptyState,
  FeedbackBanner,
  LoadingScreen,
  PageHeader,
} from '../../components/ui/FeedbackBanner'
import { PhotoLightbox } from '../../components/ui/PhotoLightbox'
import { ProgressBar } from '../../components/ui/ProgressBar'
import { StageStepper } from '../../components/ui/StageStepper'
import { StatusBadge } from '../../components/ui/StatusBadge'

export function ClientDashboard() {
  const { profile } = useAuth()
  const [datePreset, setDatePreset] = useState('last7')
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')

  const { startDate, endDate } = useMemo(
    () => resolveDateFilterRange(datePreset, customStart, customEnd),
    [datePreset, customStart, customEnd]
  )

  const {
    loading,
    detailsLoading,
    error,
    properties,
    activeProperty,
    activePropertyId,
    setActivePropertyId,
    updates,
    photos,
  } = useClientPortalData({ startDate, endDate })

  const [lightboxPhotos, setLightboxPhotos] = useState([])
  const [lightboxIndex, setLightboxIndex] = useState(null)

  const photosByUpdateId = useMemo(() => {
    const map = new Map()
    photos.forEach((photo) => {
      if (!photo.update_id) return
      const existing = map.get(photo.update_id) || []
      existing.push(photo)
      map.set(photo.update_id, existing)
    })
    return map
  }, [photos])

  if (loading) return <LoadingScreen message="Loading your home progress..." />

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${profile?.full_name || 'Homeowner'}`}
        subtitle="Track your home construction milestones, last 7 days work updates, and verified site photos."
        action={
          properties.length > 1 && (
            <select
              value={activePropertyId}
              onChange={(e) => setActivePropertyId(e.target.value)}
              className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#172B4D] shadow-2xs outline-none"
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          )
        }
      />

      {error && <FeedbackBanner type="error" message={error} />}

      {!activeProperty ? (
        <EmptyState
          icon={Home}
          title="No House Assigned Yet"
          description="Your Sugam Construction portal account is active. Once our team assigns your residential project to your email, your house details, timeline, and progress photos will appear here."
        />
      ) : (
        <>
          {/* Solutionx-inspired Dark Showcase Hero + Embedded White Stage Pipeline Card */}
          <section className="solutionx-showcase-bg relative overflow-hidden rounded-3xl p-6 text-white shadow-lg sm:p-8">
            <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/[0.04]" />
            <div className="pointer-events-none absolute bottom-6 left-10 h-32 w-32 rounded-full bg-white/[0.03]" />

            <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  {activeProperty.property_code && (
                    <span className="rounded-full bg-white/15 px-3 py-0.5 text-xs font-semibold text-[#F59E0B] backdrop-blur-xs">
                      {activeProperty.property_code}
                    </span>
                  )}
                  <StatusBadge status={activeProperty.status} />
                </div>
                <h2 className="text-2xl font-bold text-white sm:text-3xl">
                  {activeProperty.title}
                </h2>
                <p className="flex items-center gap-1.5 text-sm text-slate-200">
                  <MapPin className="h-4 w-4 text-[#F59E0B]" />
                  {activeProperty.address}
                  {activeProperty.city ? `, ${activeProperty.city}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-6 rounded-2xl border border-white/15 bg-white/10 px-6 py-4 backdrop-blur-md">
                <div>
                  <span className="text-[11px] font-medium uppercase tracking-wider text-slate-300">
                    Completion
                  </span>
                  <p className="tabular-nums text-3xl font-bold text-[#F59E0B]">
                    {activeProperty.overall_progress}%
                  </p>
                </div>
                <div className="h-10 w-px bg-white/20" />
                <div>
                  <span className="text-[11px] font-medium uppercase tracking-wider text-slate-300">
                    Target Handover
                  </span>
                  <p className="mt-0.5 text-sm font-semibold text-white">
                    {formatDate(activeProperty.expected_completion_date)}
                  </p>
                </div>
              </div>
            </div>

            <div className="relative z-10 mt-6 rounded-2xl bg-white p-5 text-slate-800 shadow-xl">
              <div className="mb-4">
                <ProgressBar
                  value={activeProperty.overall_progress}
                  label={`Current Stage: ${activeProperty.current_stage}`}
                  size="lg"
                />
              </div>
              <StageStepper
                currentStage={activeProperty.current_stage}
                status={activeProperty.status}
              />
            </div>
          </section>

          {/* Last 7 Days Work Updates + Recent Site Photos Grid */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Last 7 Days Work Updates */}
            <section className="solutionx-card lg:col-span-8 p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#172B4D] text-[#F59E0B]">
                    <CalendarDays className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-[#172B4D]">
                      Last 7 Days Work Updates
                    </h3>
                    <p className="text-xs text-slate-500">
                      Daily site work logs, stage progress, admin remarks, and photos
                    </p>
                  </div>
                </div>
                <Link
                  to="/client/timeline"
                  className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-[#172B4D] transition hover:bg-slate-200"
                >
                  Full Timeline <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <ActivityDateFilter
                preset={datePreset}
                onPresetChange={setDatePreset}
                customStart={customStart}
                onCustomStartChange={setCustomStart}
                customEnd={customEnd}
                onCustomEndChange={setCustomEnd}
              />

              {detailsLoading ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  Loading construction activities...
                </div>
              ) : updates.length === 0 ? (
                <EmptyState
                  icon={ClipboardList}
                  title="No construction updates available for this period"
                  description={
                    datePreset === 'last7'
                      ? 'There have been no construction activity entries logged in the last 7 days. You can browse older history below.'
                      : 'Try selecting a wider date range or viewing all history.'
                  }
                  action={
                    datePreset !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setDatePreset('all')}
                        className="rounded-full bg-[#172B4D] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#0B1324]"
                      >
                        View All History
                      </button>
                    )
                  }
                />
              ) : (
                <div className="space-y-4">
                  {updates.map((upd) => (
                    <ActivityCard
                      key={upd.id}
                      activity={upd}
                      photos={photosByUpdateId.get(upd.id) || []}
                      onPhotoClick={(photoGroup, idx) => {
                        setLightboxPhotos(photoGroup)
                        setLightboxIndex(idx)
                      }}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Recent Site Photos */}
            <section className="solutionx-card lg:col-span-4 p-6 h-fit">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#172B4D]">Recent Site Photos</h3>
                  <p className="text-xs text-slate-500">Visual verification from the site</p>
                </div>
                <Link
                  to="/client/photos"
                  className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-[#172B4D] transition hover:bg-slate-200"
                >
                  All Photos <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {photos.length === 0 ? (
                <EmptyState
                  icon={Camera}
                  title="No photos uploaded yet"
                  description="Progress photos will appear here once uploaded by the Sugam team."
                />
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {photos.slice(0, 4).map((photo, index) => (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => {
                        setLightboxPhotos(photos)
                        setLightboxIndex(index)
                      }}
                      className="group relative aspect-square overflow-hidden rounded-2xl bg-slate-100 text-left shadow-2xs"
                    >
                      {photo.signedUrl ? (
                        <img
                          src={photo.signedUrl}
                          alt={photo.caption || 'Site photo'}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-slate-400">
                          Unavailable
                        </div>
                      )}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 to-transparent p-3 text-white">
                        <p className="truncate text-xs font-medium">
                          {photo.caption || photo.stage_name}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-300">
                          <Calendar className="h-2.5 w-2.5" />
                          {formatDate(photo.taken_at || photo.created_at)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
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
