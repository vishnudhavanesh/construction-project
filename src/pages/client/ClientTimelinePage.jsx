import { useMemo, useState } from 'react'
import { Calendar, CheckCircle2, ClipboardList, FileText } from 'lucide-react'
import { useClientPortalData } from '../../hooks/useClientPortalData'
import { CONSTRUCTION_STAGES, formatDate } from '../../lib/constants'
import {
  EmptyState,
  FeedbackBanner,
  LoadingScreen,
  PageHeader,
} from '../../components/ui/FeedbackBanner'
import { PhotoLightbox } from '../../components/ui/PhotoLightbox'
import { StatusBadge } from '../../components/ui/StatusBadge'

export function ClientTimelinePage() {
  const { loading, error, activeProperty, updates, photos } = useClientPortalData()
  const [stageFilter, setStageFilter] = useState('all')
  const [lightboxPhotos, setLightboxPhotos] = useState([])
  const [lightboxIndex, setLightboxIndex] = useState(null)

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
            : 'View every stage and update in your project history.'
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
          {/* Summary + Stage Filter */}
          <div className="solutionx-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {updates.filter((u) => u.status === 'completed').length} Completed Milestones
              </span>
              <span className="text-xs font-medium text-slate-500">
                {updates.length} Total Log Entries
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

          {filteredUpdates.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No updates for this filter"
              description="Updates posted by Sugam Construction engineers will show up here chronologically."
            />
          ) : (
            <div className="relative space-y-6 pl-6 sm:pl-8">
              {/* Vertical Timeline Rail */}
              <div className="absolute left-2.5 top-2 bottom-2 w-0.5 bg-slate-200 sm:left-3.5" />

              {filteredUpdates.map((upd) => {
                const attachedPhotos = photosByUpdateId.get(upd.id) || []

                return (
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

                    <div className="solutionx-card p-5 transition hover:shadow-md">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-[#172B4D] px-3 py-0.5 text-xs font-semibold text-white">
                            {upd.stage_name}
                          </span>
                          <StatusBadge status={upd.status} />
                          <span className="tabular-nums text-xs font-semibold text-[#D97706]">
                            {upd.progress_percentage}% Complete
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                          <Calendar className="h-3.5 w-3.5" />
                          {formatDate(upd.update_date)}
                        </span>
                      </div>

                      <h3 className="mt-3 text-base font-bold text-[#172B4D]">{upd.title}</h3>

                      {upd.description && (
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                          {upd.description}
                        </p>
                      )}

                      {upd.inspector_notes && (
                        <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-100 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                          <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97706]" />
                          <div>
                            <span className="font-semibold">Engineer Note: </span>
                            {upd.inspector_notes}
                          </div>
                        </div>
                      )}

                      {attachedPhotos.length > 0 && (
                        <div className="mt-4">
                          <p className="mb-2 text-xs font-semibold text-slate-500">
                            Milestone Photos ({attachedPhotos.length})
                          </p>
                          <div className="flex flex-wrap gap-2.5">
                            {attachedPhotos.map((photo, idx) => (
                              <button
                                key={photo.id}
                                type="button"
                                onClick={() => {
                                  setLightboxPhotos(attachedPhotos)
                                  setLightboxIndex(idx)
                                }}
                                className="h-20 w-24 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 transition hover:ring-2 hover:ring-[#F59E0B]"
                              >
                                {photo.signedUrl ? (
                                  <img
                                    src={photo.signedUrl}
                                    alt={photo.caption || 'Milestone photo'}
                                    className="h-full w-full object-cover"
                                  />
                                ) : null}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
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
