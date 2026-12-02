export function BrandLogo({ dark = false, showTagline = false, compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <div
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl transition-transform ${
          dark
            ? 'h-10 w-10 bg-white p-1 shadow-sm'
            : 'h-10 w-10 bg-white border border-slate-200/80 p-1 shadow-xs'
        }`}
      >
        <img
          src="/sugam-logo.png"
          alt="Sugam Construction logo"
          className="h-full w-full object-contain"
        />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div
            className={`text-[15px] font-semibold tracking-tight ${
              dark ? 'text-white' : 'text-[#172B4D]'
            }`}
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Sugam Construction
          </div>
          {showTagline && (
            <p
              className={`mt-0.5 text-[11px] font-medium ${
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
