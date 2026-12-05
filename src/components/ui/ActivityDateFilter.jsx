import { Calendar } from 'lucide-react'
import { formatDate, getLast7DaysRange, getLastNDaysRange } from '../../lib/constants'

export function resolveDateFilterRange(preset, customStart = '', customEnd = '') {
  if (preset === 'last7') {
    return getLast7DaysRange()
  }
  if (preset === 'last30') {
    return getLastNDaysRange(30)
  }
  if (preset === 'custom') {
    return {
      startDate: customStart || '',
      endDate: customEnd || '',
    }
  }
  return { startDate: '', endDate: '' }
}

const PRESETS = [
  { id: 'last7', label: 'Last 7 Days' },
  { id: 'last30', label: 'Last 30 Days' },
  { id: 'all', label: 'All History' },
  { id: 'custom', label: 'Custom Range' },
]

export function ActivityDateFilter({
  preset,
  onPresetChange,
  customStart,
  onCustomStartChange,
  customEnd,
  onCustomEndChange,
}) {
  const { startDate, endDate } = resolveDateFilterRange(preset, customStart, customEnd)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-full bg-[#F3F4F6] p-1">
          {PRESETS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onPresetChange(opt.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                preset === opt.id
                  ? 'bg-[#172B4D] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-[#172B4D]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {preset !== 'all' && (startDate || endDate) && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900 border border-amber-200/70">
            <Calendar className="h-3.5 w-3.5 text-[#D97706]" />
            {startDate ? formatDate(startDate) : 'Start'} &ndash;{' '}
            {endDate ? formatDate(endDate) : 'Today'}
          </span>
        )}
      </div>

      {preset === 'custom' && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-[#F5F7FA] px-4 py-3">
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600">From</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => onCustomStartChange(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#172B4D] outline-none focus:border-[#172B4D]"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600">To</label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => onCustomEndChange(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#172B4D] outline-none focus:border-[#172B4D]"
            />
          </div>
        </div>
      )}
    </div>
  )
}
