import { useState } from 'react'
import { Calendar, Columns2, Maximize2, SlidersHorizontal } from 'lucide-react'
import { formatDate } from '../../lib/constants'

export function BeforeAfterViewer({
  title,
  description,
  stageName,
  beforePhoto,
  afterPhoto,
  onFullscreen,
  actions,
}) {
  const [viewMode, setViewMode] = useState('slider') // slider | side-by-side
  const [sliderPos, setSliderPos] = useState(50)

  const beforeUrl = beforePhoto?.signedUrl || ''
  const afterUrl = afterPhoto?.signedUrl || ''

  return (
    <div className="solutionx-card overflow-hidden p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {stageName && (
              <span className="rounded-full bg-[#172B4D] px-3 py-0.5 text-xs font-semibold text-white">
                {stageName}
              </span>
            )}
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
              Before &amp; After
            </span>
          </div>
          <h3 className="mt-2 text-lg font-bold text-[#172B4D]">{title}</h3>
          {description && (
            <p className="mt-1 text-sm leading-relaxed text-slate-600">{description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full bg-[#F3F4F6] p-1">
            <button
              type="button"
              onClick={() => setViewMode('slider')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'slider'
                  ? 'bg-[#172B4D] text-white'
                  : 'text-slate-600 hover:text-[#172B4D]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Slider
            </button>
            <button
              type="button"
              onClick={() => setViewMode('side-by-side')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'side-by-side'
                  ? 'bg-[#172B4D] text-white'
                  : 'text-slate-600 hover:text-[#172B4D]'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              Side-by-Side
            </button>
          </div>
          {actions}
        </div>
      </div>

      {viewMode === 'slider' ? (
        <div className="space-y-3">
          <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 select-none">
            {/* After Image (Full Base) */}
            {afterUrl ? (
              <img
                src={afterUrl}
                alt={afterPhoto?.caption || 'After construction'}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs text-slate-300">
                After photo unavailable
              </div>
            )}

            {/* Before Image (Clipped Left Layer) */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
            >
              {beforeUrl ? (
                <img
                  src={beforeUrl}
                  alt={beforePhoto?.caption || 'Before construction'}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-slate-800 text-xs text-slate-300">
                  Before photo unavailable
                </div>
              )}
            </div>

            {/* Divider Line & Handle */}
            <div
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.6)]"
              style={{ left: `${sliderPos}%` }}
            >
              <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#172B4D] text-[#F59E0B] shadow-lg">
                <SlidersHorizontal className="h-4 w-4" />
              </div>
            </div>

            {/* Corner Labels */}
            <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-[#172B4D]/85 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
              BEFORE &bull; {formatDate(beforePhoto?.taken_at || beforePhoto?.created_at)}
            </span>
            <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-[#F59E0B] px-3 py-1 text-[11px] font-bold text-[#172B4D] shadow-xs">
              AFTER &bull; {formatDate(afterPhoto?.taken_at || afterPhoto?.created_at)}
            </span>

            {/* Transparent Range Control Overlay */}
            <input
              type="range"
              min="0"
              max="100"
              value={sliderPos}
              onChange={(e) => setSliderPos(Number(e.target.value))}
              aria-label="Slide to compare before and after photos"
              className="absolute inset-0 z-10 h-full w-full cursor-ew-resize opacity-0"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-xl bg-[#F5F7FA] px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <span className="font-bold text-[#172B4D]">Before: </span>
                <span className="truncate text-slate-600">
                  {beforePhoto?.caption || beforePhoto?.stage_name}
                </span>
              </div>
              {onFullscreen && beforeUrl && (
                <button
                  type="button"
                  onClick={() => onFullscreen([beforePhoto, afterPhoto], 0)}
                  className="ml-2 shrink-0 rounded-full p-1 text-slate-500 hover:bg-white hover:text-[#172B4D]"
                  title="Full-screen Before photo"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between rounded-xl bg-amber-50/70 px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <span className="font-bold text-[#B45309]">After: </span>
                <span className="truncate text-slate-700">
                  {afterPhoto?.caption || afterPhoto?.stage_name}
                </span>
              </div>
              {onFullscreen && afterUrl && (
                <button
                  type="button"
                  onClick={() => onFullscreen([beforePhoto, afterPhoto], 1)}
                  className="ml-2 shrink-0 rounded-full p-1 text-slate-500 hover:bg-white hover:text-[#172B4D]"
                  title="Full-screen After photo"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {[
            { label: 'BEFORE', photo: beforePhoto, idx: 0, badge: 'bg-[#172B4D] text-white' },
            { label: 'AFTER', photo: afterPhoto, idx: 1, badge: 'bg-[#F59E0B] text-[#172B4D]' },
          ].map((side) => (
            <div
              key={side.label}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
            >
              <button
                type="button"
                onClick={() =>
                  onFullscreen && onFullscreen([beforePhoto, afterPhoto], side.idx)
                }
                className="group relative block aspect-video w-full overflow-hidden bg-slate-100 text-left"
              >
                {side.photo?.signedUrl ? (
                  <img
                    src={side.photo.signedUrl}
                    alt={side.photo.caption || side.label}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    Photo unavailable
                  </div>
                )}
                <span
                  className={`absolute left-3 top-3 rounded-full px-3 py-1 text-[11px] font-bold ${side.badge}`}
                >
                  {side.label}
                </span>
                <span className="absolute right-3 bottom-3 rounded-full bg-slate-950/60 p-1.5 text-white opacity-0 transition group-hover:opacity-100">
                  <Maximize2 className="h-3.5 w-3.5" />
                </span>
              </button>
              <div className="p-3.5 text-xs">
                <p className="font-semibold text-[#172B4D]">
                  {side.photo?.caption || 'Site photo'}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-slate-500">
                  <Calendar className="h-3.5 w-3.5" />
                  {formatDate(side.photo?.taken_at || side.photo?.created_at)}
                  {side.photo?.stage_name ? ` • ${side.photo.stage_name}` : ''}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
