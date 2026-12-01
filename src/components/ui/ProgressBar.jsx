export function ProgressBar({ value = 0, label, showPercent = true, size = 'md' }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0))
  const heightClass = size === 'sm' ? 'h-2' : size === 'lg' ? 'h-3.5' : 'h-2.5'
  const barColor =
    clamped >= 100
      ? 'bg-emerald-500'
      : clamped >= 50
      ? 'bg-[#F59E0B]'
      : 'bg-[#172B4D]'

  return (
    <div className="w-full">
      {(label || showPercent) && (
        <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600">
          <span>{label || 'Progress'}</span>
          {showPercent && (
            <span className="font-semibold text-[#172B4D]">{clamped}%</span>
          )}
        </div>
      )}
      <div className={`w-full overflow-hidden rounded-full bg-slate-100 ${heightClass}`}>
        <div
          className={`${heightClass} rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  )
}
