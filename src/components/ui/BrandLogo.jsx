import { HardHat } from 'lucide-react'

export function BrandLogo({ dark = false, showTagline = false, compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F59E0B] text-[#172B4D] shadow-sm">
        <HardHat className="h-5 w-5 stroke-[2.25]" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div
            className={`font-semibold tracking-tight text-base ${
              dark ? 'text-white' : 'text-[#172B4D]'
            }`}
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Sugam Construction
          </div>
          {showTagline && (
            <p
              className={`text-xs ${
                dark ? 'text-slate-300' : 'text-slate-500'
              }`}
            >
              Building Trust, One Home at a Time.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
