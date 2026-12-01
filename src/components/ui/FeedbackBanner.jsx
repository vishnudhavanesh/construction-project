import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react'

export function FeedbackBanner({ type = 'error', message, onDismiss }) {
  if (!message) return null

  const styles = {
    error: {
      wrapper: 'border-rose-200 bg-rose-50 text-rose-800',
      Icon: AlertCircle,
    },
    success: {
      wrapper: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      Icon: CheckCircle2,
    },
    info: {
      wrapper: 'border-amber-200 bg-amber-50 text-amber-900',
      Icon: Info,
    },
  }[type] || {
    wrapper: 'border-slate-200 bg-slate-50 text-slate-800',
    Icon: Info,
  }

  const Icon = styles.Icon

  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${styles.wrapper}`}
      role="alert"
    >
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-semibold underline opacity-80 hover:opacity-100"
        >
          Dismiss
        </button>
      )}
    </div>
  )
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#172B4D]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-[#172B4D]">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-base font-semibold text-[#172B4D]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function LoadingScreen({ message = 'Loading Sugam Construction Portal...' }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-slate-500">
      <Loader2 className="h-8 w-8 animate-spin text-[#F59E0B]" />
      <p className="text-sm font-medium">{message}</p>
    </div>
  )
}
