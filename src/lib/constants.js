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
}

export function formatDate(dateString) {
  if (!dateString) return 'Not set'
  const parsed = new Date(dateString)
  if (Number.isNaN(parsed.getTime())) return dateString
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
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
