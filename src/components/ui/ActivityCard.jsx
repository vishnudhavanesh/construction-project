import { Calendar, Camera, MessageSquareText } from 'lucide-react'
import { formatDate, getRelativeDayLabel } from '../../lib/constants'
import { StatusBadge } from './StatusBadge'

export function ActivityCard({
  activity,
  photos = [],
  propertyLabel,
  onPhotoClick,
  actions,
}) {
  const relativeDay = getRelativeDayLabel(activity.update_date)
  const hasProgress =
    activity.progress_percentage !== null &&
    activity.progress_percentage !== undefined

  return (
    <article className="solutionx-card p-5 transition hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-0.5 text-xs font-semibold text-[#B45309] border border-amber-200/80">
              <Calendar className="h-3.5 w-3.5 text-[#F59E0B]" />
              {formatDate(activity.update_date)}
              {relativeDay && (
                <span className="ml-0.5 rounded-full bg-[#F59E0B] px-1.5 py-0.2 text-[10px] font-bold text-[#172B4D]">
                  {relativeDay}
                </span>
              )}
            </span>

            <span className="rounded-full bg-[#172B4D] px-3 py-0.5 text-xs font-semibold text-white">
              {activity.stage_name}
            </span>

            <StatusBadge status={activity.status} />

            {hasProgress && (
              <span className="tabular-nums rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-[#172B4D]">
                {activity.progress_percentage}% Overall Progress
              </span>
            )}
          </div>

          <h3 className="pt-1 text-base font-bold text-[#172B4D]">{activity.title}</h3>

          {propertyLabel && (
            <p className="text-xs font-medium text-slate-500">{propertyLabel}</p>
          )}
        </div>

        {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
      </div>

      {activity.description && (
        <p className="mt-3 text-sm leading-relaxed text-slate-600 whitespace-pre-line">
          {activity.description}
        </p>
      )}

      {activity.inspector_notes && (
        <div className="mt-3.5 flex items-start gap-2.5 rounded-2xl border border-amber-100 bg-amber-50/75 px-4 py-3 text-xs text-amber-950">
          <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
          <div>
            <span className="font-semibold text-[#92400E]">Admin / Engineer Remarks: </span>
            <span className="leading-relaxed">{activity.inspector_notes}</span>
          </div>
        </div>
      )}

      {photos.length > 0 && (
        <div className="mt-4 border-t border-slate-100 pt-3.5">
          <p className="mb-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Camera className="h-3.5 w-3.5 text-[#F59E0B]" />
            Work Photos ({photos.length})
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
            {photos.map((photo, idx) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => onPhotoClick && onPhotoClick(photos, idx)}
                className="group relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-left transition hover:ring-2 hover:ring-[#F59E0B]"
              >
                {photo.signedUrl ? (
                  <img
                    src={photo.signedUrl}
                    alt={photo.caption || activity.title}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-[11px] text-slate-400">
                    Unavailable
                  </div>
                )}
                {photo.caption && (
                  <span className="absolute inset-x-0 bottom-0 truncate bg-slate-950/70 px-2 py-1 text-[10px] font-medium text-white">
                    {photo.caption}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </article>
  )
}
