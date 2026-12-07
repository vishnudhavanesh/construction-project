export const STORAGE_BUCKET = 'construction-photos'

export const CONSTRUCTION_STAGES = [
  'Site Preparation',
  'Foundation',
  'Framing & Structure',
  'Roofing',
  'Plumbing & Electrical',
  'Interior Finishing',
  'Final Inspection',
  'Completed',
]

export const PROPERTY_TYPES = [
  'Residential House',
  'Villa',
  'Duplex',
  'Bungalow',
  'Apartment',
  'Commercial',
]

export const PROPERTY_STATUS_OPTIONS = [
  { value: 'planning', label: 'Planning' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'on_hold', label: 'On Hold' },
  { value: 'completed', label: 'Completed' },
]

export const UPDATE_STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'delayed', label: 'Delayed' },
]

export const STATUS_BADGE_MAP = {
  planning: {
    label: 'Planning',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  in_progress: {
    label: 'In Progress',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  on_hold: {
    label: 'On Hold',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  completed: {
    label: 'Completed',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  pending: {
    label: 'Pending',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  delayed: {
    label: 'Delayed',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  active: {
    label: 'Active',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  inactive: {
    label: 'Inactive',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  Pending: {
    label: 'Pending',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  'In Review': {
    label: 'In Review',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  Responded: {
    label: 'Responded',
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  Resolved: {
    label: 'Resolved',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
}

export const NOTIFICATION_TYPES = [
  { value: 'activity', label: 'New Construction Activity' },
  { value: 'progress', label: 'Progress Updated' },
  { value: 'photo', label: 'New Photos Uploaded' },
  { value: 'stage_completed', label: 'Stage Completed' },
  { value: 'announcement', label: 'Important Announcement' },
  { value: 'feedback_reply', label: 'Feedback Reply' },
]

export const FEEDBACK_CATEGORIES = ['Feedback', 'Question', 'Suggestion', 'Complaint']

export const FEEDBACK_STATUSES = ['Pending', 'In Review', 'Responded', 'Resolved']

export function toLocalDateISO(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Returns { startDate, endDate } covering today and the previous 6 calendar days
 * (7 calendar dates total) in local YYYY-MM-DD format.
 */
export function getLast7DaysRange(referenceDate = new Date()) {
  const end = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  )
  const start = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() - 6
  )
  return {
    startDate: toLocalDateISO(start),
    endDate: toLocalDateISO(end),
  }
}

export function getLastNDaysRange(days, referenceDate = new Date()) {
  const end = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  )
  const start = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() - Math.max(0, days - 1)
  )
  return {
    startDate: toLocalDateISO(start),
    endDate: toLocalDateISO(end),
  }
}

export function parseLocalDate(dateString) {
  if (!dateString) return null
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateString).trim())
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch
    return new Date(Number(y), Number(m) - 1, Number(d))
  }
  const parsed = new Date(dateString)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export function formatDate(dateString) {
  if (!dateString) return 'Not set'
  const parsed = parseLocalDate(dateString)
  if (!parsed) return dateString
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function getRelativeDayLabel(dateString, referenceDate = new Date()) {
  const parsed = parseLocalDate(dateString)
  if (!parsed) return ''
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  )
  const target = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate())
  const diffDays = Math.round((today.getTime() - target.getTime()) / 86400000)

  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays > 1 && diffDays <= 6) return `${diffDays} days ago`
  return ''
}

export function formatCurrency(amount) {
  if (amount === null || amount === undefined || amount === '') return 'Not specified'
  const num = Number(amount)
  if (Number.isNaN(num)) return 'Not specified'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num)
}

export function sanitizeFilename(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]/g, '-')
    .replace(/-+/g, '-')
}
