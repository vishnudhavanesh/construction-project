import { useMemo, useState } from 'react'
import { CheckCircle2, ClipboardList } from 'lucide-react'
import { useClientPortalData } from '../../hooks/useClientPortalData'
import { CONSTRUCTION_STAGES } from '../../lib/constants'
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

export function ClientTimelinePage() {
  const [datePreset, setDatePreset] = useState('all')
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')
  const [stageFilter, setStageFilter] = useState('all')
  const [lightboxPhotos, setLightboxPhotos] = useState([])
  const [lightboxIndex, setLightboxIndex] = useState(null)

  const { startDate, endDate } = useMemo(
    () => resolveDateFilterRange(datePreset, customStart, customEnd),
    [datePreset, customStart, customEnd]
  )

  const { loading, detailsLoading, error, activeProperty, updates, photos } =
    useClientPortalData({ startDate, endDate })

  const filteredUpdates = useMemo(() => {
    if (stageFilter === 'all') return updates
    return updates.filter((u) => u.stage_name === stageFilter)
  }, [updates, stageFilter])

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

  if (loading) return <LoadingScreen message="Loading construction timeline..." />

  return (
    <div className="space-y-6">
      <PageHeader
        title="Construction Timeline & History"
        subtitle={
          activeProperty
            ? `Chronological milestone history for ${activeProperty.title}`
            : 'View every stage and daily activity in your project history.'
        }
      />

      {error && <FeedbackBanner type="error" message={error} />}

      {!activeProperty ? (
        <EmptyState
          icon={ClipboardList}
          title="No Property Assigned"
          description="Once your house is assigned to your account, its full construction timeline will appear here."
        />
      ) : (
        <>
          {/* Summary + Stage + Date Filter */}
          <div className="solutionx-card space-y-4 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {updates.filter((u) => u.status === 'completed').length} Completed Milestones
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {filteredUpdates.length} Activity Entries Shown
                </span>
              </div>

              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                className="rounded-full border border-slate-200 bg-[#F5F7FA] px-4 py-2 text-sm font-medium text-[#172B4D] outline-none focus:border-[#172B4D]"
              >
                <option value="all">All Construction Stages</option>
                {CONSTRUCTION_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
              </select>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <ActivityDateFilter
                preset={datePreset}
                onPresetChange={setDatePreset}
                customStart={customStart}
                onCustomStartChange={setCustomStart}
                customEnd={customEnd}
                onCustomEndChange={setCustomEnd}
              />
            </div>
          </div>

          {detailsLoading ? (
            <LoadingScreen message="Filtering construction timeline..." />
          ) : filteredUpdates.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No construction updates available for this period"
              description="Try switching to All History or choosing a different stage or date range."
            />
          ) : (
            <div className="relative space-y-6 pl-6 sm:pl-8">
              {/* Vertical Timeline Rail */}
              <div className="absolute left-2.5 top-2 bottom-2 w-0.5 bg-slate-200 sm:left-3.5" />

              {filteredUpdates.map((upd) => (
                <div key={upd.id} className="relative">
                  <span
                    className={`absolute -left-[22px] top-6 h-4 w-4 rounded-full border-2 border-white shadow-sm sm:-left-[26px] ${
                      upd.status === 'completed'
                        ? 'bg-emerald-500'
                        : upd.status === 'delayed'
                        ? 'bg-rose-500'
                        : 'bg-[#F59E0B]'
                    }`}
                  />
                  <ActivityCard
                    activity={upd}
                    photos={photosByUpdateId.get(upd.id) || []}
                    onPhotoClick={(photoGroup, idx) => {
                      setLightboxPhotos(photoGroup)
                      setLightboxIndex(idx)
                    }}
                  />
                </div>
              ))}
            </div>
          )}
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
