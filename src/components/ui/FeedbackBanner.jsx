import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react'

export function FeedbackBanner({ type = 'error', message, onDismiss }) {
  if (!message) return null

  const styles = {
    error: {
      wrapper: 'border-rose-200/90 bg-rose-50/90 text-rose-800',
      Icon: AlertCircle,
    },
    success: {
      wrapper: 'border-emerald-200/90 bg-emerald-50/90 text-emerald-800',
      Icon: CheckCircle2,
    },
    info: {
      wrapper: 'border-amber-200/90 bg-amber-50/90 text-amber-900',
      Icon: Info,
    },
  }[type] || {
    wrapper: 'border-slate-200 bg-slate-50 text-slate-800',
    Icon: Info,
  }

  const Icon = styles.Icon

  return (
    <div
      className={`animate-fade-slide flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${styles.wrapper}`}
      role="alert"
    >
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <span className="leading-relaxed">{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 text-xs font-semibold underline opacity-80 hover:opacity-100"
        >
          Dismiss
        </button>
      )}
    </div>
  )
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#172B4D] sm:text-[26px]">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center shadow-2xs">
      {Icon && (
        <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5F7FA] text-[#172B4D]">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-base font-semibold text-[#172B4D]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-sm leading-relaxed text-slate-500">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function LoadingScreen({ message = 'Loading Sugam Construction Portal...' }) {
  return (
    <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 p-6 text-slate-500">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-200/80">
        <Loader2 className="h-6 w-6 animate-spin text-[#F59E0B]" />
      </div>
      <p className="text-sm font-medium text-slate-600">{message}</p>
    </div>
  )
}
