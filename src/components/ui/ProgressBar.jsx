export function ProgressBar({ value = 0, label, showPercent = true, size = 'md' }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0))
  const heightClass = size === 'sm' ? 'h-2' : size === 'lg' ? 'h-3' : 'h-2.5'
  const barStyle =
    clamped >= 100
      ? 'bg-emerald-500'
      : 'bg-gradient-to-r from-[#172B4D] via-[#2B4C8C] to-[#F59E0B]'

  return (
    <div className="w-full">
      {(label || showPercent) && (
        <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-600">
          <span>{label || 'Progress'}</span>
          {showPercent && (
            <span className="tabular-nums font-semibold text-[#172B4D]">{clamped}%</span>
          )}
        </div>
      )}
      <div className={`w-full overflow-hidden rounded-full bg-slate-100 ${heightClass}`}>
        <div
          className={`${heightClass} rounded-full transition-all duration-500 ${barStyle}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  )
}
