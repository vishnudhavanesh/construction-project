import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Building2,
  Calendar,
  Download,
  Eye,
  FileText,
  Printer,
  User,
} from 'lucide-react'
import { useToast } from '../../context/ToastContext'
import { supabase } from '../../lib/supabase'
import { formatCurrency, formatDate, toLocalDateISO } from '../../lib/constants'
import { attachSignedPhotoUrls } from '../../lib/storage'
import { generateConstructionPdfReport } from '../../lib/pdfReport'
import {
  EmptyState,
  FeedbackBanner,
  LoadingScreen,
  PageHeader,
} from '../../components/ui/FeedbackBanner'
import { ProgressBar } from '../../components/ui/ProgressBar'
import { StatusBadge } from '../../components/ui/StatusBadge'

const TODAY_DATE_ISO = toLocalDateISO()

function getMonthBounds(monthValue) {
  if (!monthValue || !/^\d{4}-\d{2}$/.test(monthValue)) {
    return { startDate: '', endDate: '' }
  }
  const [y, m] = monthValue.split('-').map(Number)
  const first = new Date(y, m - 1, 1)
  const last = new Date(y, m, 0)
  return {
    startDate: toLocalDateISO(first),
    endDate: toLocalDateISO(last),
  }
}

export function ReportsPage() {
  const { showToast } = useToast()
  const [clients, setClients] = useState([])
  const [properties, setProperties] = useState([])
  const [selectedClientId, setSelectedClientId] = useState('all')
  const [selectedPropertyId, setSelectedPropertyId] = useState('')
  const [periodMode, setPeriodMode] = useState('monthly')
  const [monthValue, setMonthValue] = useState(() => toLocalDateISO().slice(0, 7))
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')

  const [activities, setActivities] = useState([])
  const [photos, setPhotos] = useState([])
  const [loading, setLoading] = useState(true)
  const [reportLoading, setReportLoading] = useState(false)
  const [generatingPdf, setGeneratingPdf] = useState(false)
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let isMounted = true
    const loadBase = async () => {
      setLoading(true)
      try {
        const [clientsRes, propsRes] = await Promise.all([
          supabase.from('clients').select('*').order('full_name'),
          supabase.from('properties').select('*, client:clients(*)').order('title'),
        ])
        if (clientsRes.error) throw clientsRes.error
        if (propsRes.error) throw propsRes.error

        if (isMounted) {
          setClients(clientsRes.data || [])
          const propList = propsRes.data || []
          setProperties(propList)
          setSelectedPropertyId(propList[0]?.id || '')
        }
      } catch (err) {
        if (isMounted) setError(err.message || 'Failed to load clients and properties.')
      } finally {
        if (isMounted) setLoading(false)
      }
    }
    loadBase()
    return () => {
      isMounted = false
    }
  }, [])

  const filteredProperties = useMemo(() => {
    if (selectedClientId === 'all') return properties
    return properties.filter((p) => p.client_id === selectedClientId)
  }, [properties, selectedClientId])

  useEffect(() => {
    if (!filteredProperties.some((p) => p.id === selectedPropertyId)) {
      setSelectedPropertyId(filteredProperties[0]?.id || '')
    }
  }, [filteredProperties, selectedPropertyId])

  const selectedProperty = useMemo(
    () => properties.find((p) => p.id === selectedPropertyId) || null,
    [properties, selectedPropertyId]
  )

  const { startDate, endDate, periodLabel } = useMemo(() => {
    if (periodMode === 'monthly') {
      const bounds = getMonthBounds(monthValue)
      return {
        ...bounds,
        periodLabel: bounds.startDate
          ? `${formatDate(bounds.startDate)} – ${formatDate(bounds.endDate)}`
          : 'Monthly',
      }
    }
    return {
      startDate: customStart,
      endDate: customEnd,
      periodLabel:
        customStart || customEnd
          ? `${customStart ? formatDate(customStart) : 'Start'} – ${
              customEnd ? formatDate(customEnd) : 'Present'
            }`
          : 'All Time',
    }
  }, [periodMode, monthValue, customStart, customEnd])

  const loadReportData = useCallback(async () => {
    if (!selectedPropertyId) {
      setActivities([])
      setPhotos([])
      return
    }
    setReportLoading(true)
    setPdfPreviewUrl('')
    try {
      let actQuery = supabase
        .from('construction_updates')
        .select('*')
        .eq('property_id', selectedPropertyId)
        .order('update_date', { ascending: false })
        .order('created_at', { ascending: false })

      let photoQuery = supabase
        .from('progress_photos')
        .select('*')
        .eq('property_id', selectedPropertyId)
        .order('taken_at', { ascending: false })
        .order('created_at', { ascending: false })

      if (startDate) {
        actQuery = actQuery.gte('update_date', startDate)
        photoQuery = photoQuery.gte('taken_at', startDate)
      }
      if (endDate) {
        actQuery = actQuery.lte('update_date', endDate)
        photoQuery = photoQuery.lte('taken_at', endDate)
      }

      const [actRes, photoRes] = await Promise.all([actQuery, photoQuery])
      if (actRes.error) throw actRes.error
      if (photoRes.error) throw photoRes.error

      const signedPhotos = await attachSignedPhotoUrls(photoRes.data || [])
      setActivities(actRes.data || [])
      setPhotos(signedPhotos)
    } catch (err) {
      setError(err.message || 'Failed to load report data.')
    } finally {
      setReportLoading(false)
    }
  }, [selectedPropertyId, startDate, endDate])

  useEffect(() => {
    loadReportData()
  }, [loadReportData])

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl)
    }
  }, [pdfPreviewUrl])

  const buildPdfDoc = async () => {
    if (!selectedProperty) return null
    return generateConstructionPdfReport({
      property: selectedProperty,
      client: selectedProperty.client || null,
      activities,
      photos,
      periodLabel,
    })
  }

  const handlePreviewPdf = async () => {
    setGeneratingPdf(true)
    try {
      const doc = await buildPdfDoc()
      if (!doc) return
      const blob = doc.output('blob')
      const url = URL.createObjectURL(blob)
      setPdfPreviewUrl(url)
      showToast({ type: 'info', message: 'PDF preview generated below.' })
    } catch (err) {
      showToast({ type: 'error', message: err.message || 'Failed to preview PDF.' })
    } finally {
      setGeneratingPdf(false)
    }
  }

  const handleDownloadPdf = async () => {
    setGeneratingPdf(true)
    try {
      const doc = await buildPdfDoc()
      if (!doc) return
      const safeTitle = (selectedProperty?.title || 'construction-report')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
      doc.save(`${safeTitle}-progress-report.pdf`)
      showToast({ type: 'success', message: 'PDF progress report downloaded.' })
    } catch (err) {
      showToast({ type: 'error', message: err.message || 'Failed to download PDF.' })
    } finally {
      setGeneratingPdf(false)
    }
  }

  if (loading) return <LoadingScreen message="Loading report generator..." />

  return (
    <div className="space-y-6">
      <PageHeader
        title="PDF Progress Reports"
        subtitle="Preview and download branded multi-page construction progress reports for homeowners."
        action={
          selectedProperty && (
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handlePreviewPdf}
                disabled={generatingPdf || reportLoading}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#172B4D] shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
              >
                <Eye className="h-4 w-4 text-[#F59E0B]" />
                {generatingPdf ? 'Preparing...' : 'Preview PDF'}
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={generatingPdf || reportLoading}
                className="inline-flex items-center gap-2 rounded-full bg-[#172B4D] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B1324] disabled:opacity-50"
              >
                <Download className="h-4 w-4 text-[#F59E0B]" />
                {generatingPdf ? 'Generating...' : 'Download PDF'}
              </button>
            </div>
          )
        }
      />

      {error && <FeedbackBanner type="error" message={error} onDismiss={() => setError('')} />}

      {/* Report Configuration Controls */}
      <div className="solutionx-card grid gap-4 p-5 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">Client</label>
          <select
            value={selectedClientId}
            onChange={(e) => setSelectedClientId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm font-medium text-[#172B4D] outline-none"
          >
            <option value="all">All Clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">Property</label>
          <select
            value={selectedPropertyId}
            onChange={(e) => setSelectedPropertyId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm font-medium text-[#172B4D] outline-none"
          >
            {filteredProperties.length === 0 ? (
              <option value="">No properties available</option>
            ) : (
              filteredProperties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">Report Period</label>
          <div className="inline-flex w-full rounded-xl bg-[#F3F4F6] p-1">
            <button
              type="button"
              onClick={() => setPeriodMode('monthly')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                periodMode === 'monthly'
                  ? 'bg-[#172B4D] text-white'
                  : 'text-slate-600 hover:text-[#172B4D]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setPeriodMode('custom')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                periodMode === 'custom'
                  ? 'bg-[#172B4D] text-white'
                  : 'text-slate-600 hover:text-[#172B4D]'
              }`}
            >
              Custom Range
            </button>
          </div>
        </div>

        {periodMode === 'monthly' ? (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Month</label>
            <input
              type="month"
              value={monthValue}
              onChange={(e) => setMonthValue(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-[#172B4D] outline-none"
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">From</label>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-[#172B4D] outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">To</label>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-[#172B4D] outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {!selectedProperty ? (
        <EmptyState
          icon={FileText}
          title="No Property Selected"
          description="Create or assign a property first to generate a construction progress report."
        />
      ) : (
        <div className="space-y-6">
          {/* Embedded PDF Viewer when Preview PDF clicked */}
          {pdfPreviewUrl && (
            <div className="solutionx-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 bg-[#172B4D] px-5 py-3 text-white">
                <span className="inline-flex items-center gap-2 text-sm font-semibold">
                  <Printer className="h-4 w-4 text-[#F59E0B]" />
                  Generated PDF Document Preview
                </span>
                <button
                  type="button"
                  onClick={() => setPdfPreviewUrl('')}
                  className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold hover:bg-white/25"
                >
                  Close PDF Viewer
                </button>
              </div>
              <iframe
                src={pdfPreviewUrl}
                title="Construction Progress Report PDF Preview"
                className="h-[640px] w-full bg-slate-100"
              />
            </div>
          )}

          {/* Live Document Sheet Preview */}
          <div className="solutionx-card overflow-hidden">
            {/* Report Header */}
            <div className="bg-[#172B4D] p-6 text-white border-b-4 border-[#F59E0B] sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white p-1.5 shadow-sm">
                    <img
                      src="/sugam-logo.png"
                      alt="Sugam Construction logo"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">SUGAM CONSTRUCTION</h2>
                    <p className="text-xs font-medium text-[#F59E0B]">
                      Building Trust, One Home at a Time.
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-200">
                      Construction Progress Report
                    </p>
                  </div>
                </div>
                <div className="text-xs text-slate-200 sm:text-right">
                  <p>Generated: {formatDate(TODAY_DATE_ISO)}</p>
                  <p className="mt-1 font-semibold text-[#F59E0B]">Period: {periodLabel}</p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-6 sm:p-8">
              {/* Client & Property Summary */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-slate-200/80 bg-[#F5F7FA] p-4">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#172B4D]">
                    <User className="h-3.5 w-3.5 text-[#F59E0B]" /> Client Details
                  </p>
                  <div className="mt-2.5 space-y-1 text-xs text-slate-700">
                    <p>
                      <span className="font-semibold">Name:</span>{' '}
                      {selectedProperty.client?.full_name || 'Unassigned'}
                    </p>
                    <p>
                      <span className="font-semibold">Email:</span>{' '}
                      {selectedProperty.client?.email || 'N/A'}
                    </p>
                    <p>
                      <span className="font-semibold">Phone:</span>{' '}
                      {selectedProperty.client?.phone || 'N/A'}
                    </p>
                    <p>
                      <span className="font-semibold">Address:</span>{' '}
                      {selectedProperty.client?.address || 'N/A'}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-[#F5F7FA] p-4">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#172B4D]">
                    <Building2 className="h-3.5 w-3.5 text-[#F59E0B]" /> Property &amp; Configuration
                  </p>
                  <div className="mt-2.5 space-y-1 text-xs text-slate-700">
                    <p>
                      <span className="font-semibold">Property:</span> {selectedProperty.title}{' '}
                      {selectedProperty.property_code ? `(${selectedProperty.property_code})` : ''}
                    </p>
                    <p>
                      <span className="font-semibold">Location:</span> {selectedProperty.address}
                      {selectedProperty.city ? `, ${selectedProperty.city}` : ''}
                    </p>
                    <p>
                      <span className="font-semibold">Config:</span>{' '}
                      {selectedProperty.property_type} &bull;{' '}
                      {selectedProperty.area_sqft ? `${selectedProperty.area_sqft} sq ft` : 'Area TBD'}{' '}
                      &bull; {selectedProperty.bedrooms ?? '-'} BHK &bull;{' '}
                      {selectedProperty.floors ?? 1} Floor(s)
                    </p>
                    {selectedProperty.budget !== null &&
                      selectedProperty.budget !== undefined &&
                      selectedProperty.budget !== '' && (
                        <p>
                          <span className="font-semibold">Estimated Budget:</span>{' '}
                          {formatCurrency(selectedProperty.budget)}
                        </p>
                      )}
                  </div>
                </div>
              </div>

              {/* Progress Summary */}
              <div className="rounded-2xl border border-slate-200 p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#172B4D]">
                      Current Stage: {selectedProperty.current_stage}
                    </p>
                    <p className="text-xs text-slate-500">
                      Target Completion: {formatDate(selectedProperty.expected_completion_date)}
                    </p>
                  </div>
                  <StatusBadge status={selectedProperty.status} />
                </div>
                <ProgressBar value={selectedProperty.overall_progress} size="lg" />
              </div>

              {/* Activities Preview */}
              <div>
                <h3 className="mb-3 text-sm font-bold text-[#172B4D]">
                  Activities Completed in Period ({activities.length})
                </h3>
                {reportLoading ? (
                  <p className="text-xs text-slate-500">Loading period activities...</p>
                ) : activities.length === 0 ? (
                  <p className="rounded-2xl bg-[#F5F7FA] p-4 text-xs text-slate-500">
                    No daily construction activities recorded during this period.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {activities.map((act) => (
                      <div
                        key={act.id}
                        className="rounded-2xl border border-slate-200/80 p-4 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#D97706]">
                            {formatDate(act.update_date)}
                          </span>
                          <span className="font-semibold text-[#172B4D]">
                            {act.stage_name} &bull; {act.progress_percentage}%
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-bold text-[#172B4D]">{act.title}</p>
                        {act.description && (
                          <p className="mt-1 leading-relaxed text-slate-600">{act.description}</p>
                        )}
                        {act.inspector_notes && (
                          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-amber-900">
                            <span className="font-semibold">Admin Remarks: </span>
                            {act.inspector_notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Photos Preview */}
              {photos.length > 0 && (
                <div>
                  <h3 className="mb-3 text-sm font-bold text-[#172B4D]">
                    Included Site Photos ({Math.min(photos.length, 12)})
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {photos.slice(0, 12).map((photo) => (
                      <div
                        key={photo.id}
                        className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                      >
                        <div className="aspect-video bg-slate-100">
                          {photo.signedUrl && (
                            <img
                              src={photo.signedUrl}
                              alt={photo.caption || 'Site photo'}
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div className="p-2.5 text-[11px]">
                          <p className="truncate font-semibold text-[#172B4D]">
                            {photo.caption || 'Site photo'}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-slate-500">
                            <Calendar className="h-3 w-3" />
                            {formatDate(photo.taken_at || photo.created_at)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
