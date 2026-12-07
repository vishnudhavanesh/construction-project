import { useCallback, useEffect, useMemo, useState } from 'react'
import { Columns2, Layers } from 'lucide-react'
import { useClientPortalData } from '../../hooks/useClientPortalData'
import { supabase } from '../../lib/supabase'
import { CONSTRUCTION_STAGES, formatDate } from '../../lib/constants'
import { BeforeAfterViewer } from '../../components/ui/BeforeAfterViewer'
import {
  EmptyState,
  FeedbackBanner,
  LoadingScreen,
  PageHeader,
} from '../../components/ui/FeedbackBanner'
import { PhotoLightbox } from '../../components/ui/PhotoLightbox'

export function ClientComparisonsPage() {
  const { loading, error, activeProperty, photos } = useClientPortalData()
  const [comparisons, setComparisons] = useState([])
  const [compLoading, setCompLoading] = useState(false)
  const [compError, setCompError] = useState('')
  const [stageFilter, setStageFilter] = useState('all')

  // Interactive custom explorer for homeowner's own photos
  const [customBeforeId, setCustomBeforeId] = useState('')
  const [customAfterId, setCustomAfterId] = useState('')

  const [lightboxPhotos, setLightboxPhotos] = useState([])
  const [lightboxIndex, setLightboxIndex] = useState(null)

  const loadComparisons = useCallback(async () => {
    if (!activeProperty?.id) {
      setComparisons([])
      return
    }
    setCompLoading(true)
    setCompError('')
    try {
      const { data, error: fetchErr } = await supabase
        .from('photo_comparisons')
        .select('*')
        .eq('property_id', activeProperty.id)
        .order('created_at', { ascending: false })

      if (fetchErr) throw fetchErr
      setComparisons(data || [])
    } catch (err) {
      setCompError(err.message || 'Failed to load before & after comparisons.')
    } finally {
      setCompLoading(false)
    }
  }, [activeProperty?.id])

  useEffect(() => {
    loadComparisons()
  }, [loadComparisons])

  // Chronological sorted photos (oldest -> newest) for explorer defaults
  const sortedOldestFirst = useMemo(() => {
    return [...photos].sort((a, b) => {
      const da = new Date(a.taken_at || a.created_at).getTime()
      const db = new Date(b.taken_at || b.created_at).getTime()
      return da - db
    })
  }, [photos])

  useEffect(() => {
    if (sortedOldestFirst.length >= 2) {
      setCustomBeforeId((prev) =>
        prev && sortedOldestFirst.some((p) => p.id === prev)
          ? prev
          : sortedOldestFirst[0].id
      )
      setCustomAfterId((prev) =>
        prev && sortedOldestFirst.some((p) => p.id === prev)
          ? prev
          : sortedOldestFirst[sortedOldestFirst.length - 1].id
      )
    }
  }, [sortedOldestFirst])

  const photoMap = useMemo(() => {
    const map = new Map()
    photos.forEach((p) => map.set(p.id, p))
    return map
  }, [photos])

  const filteredComparisons = useMemo(() => {
    if (stageFilter === 'all') return comparisons
    return comparisons.filter((c) => c.stage_name === stageFilter)
  }, [comparisons, stageFilter])

  const customBefore = photoMap.get(customBeforeId) || null
  const customAfter = photoMap.get(customAfterId) || null

  if (loading) return <LoadingScreen message="Loading Before & After gallery..." />

  return (
    <div className="space-y-6">
      <PageHeader
        title="Before & After Construction Gallery"
        subtitle={
          activeProperty
            ? `Visual progress comparisons for ${activeProperty.title}`
            : 'Compare earlier and recent construction stages side-by-side or with the interactive slider.'
        }
      />

      {(error || compError) && <FeedbackBanner type="error" message={error || compError} />}

      {!activeProperty ? (
        <EmptyState
          icon={Columns2}
          title="No Property Assigned"
          description="Your before and after comparison gallery will appear here once your property is assigned."
        />
      ) : (
        <>
          {/* Stage Filter */}
          <div className="solutionx-card flex flex-wrap items-center justify-between gap-3 p-4">
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="rounded-full border border-slate-200 bg-[#F5F7FA] px-4 py-2 text-sm font-medium text-[#172B4D] outline-none"
            >
              <option value="all">All Construction Stages</option>
              {CONSTRUCTION_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {filteredComparisons.length} curated comparison
              {filteredComparisons.length === 1 ? '' : 's'}
            </span>
          </div>

          {compLoading ? (
            <LoadingScreen message="Loading comparisons..." />
          ) : filteredComparisons.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="No curated comparisons for this stage yet"
              description={
                sortedOldestFirst.length >= 2
                  ? 'Use the interactive photo comparator below to compare any two photos from your site.'
                  : 'Once your construction team uploads multiple site photos and creates comparisons, they will appear here.'
              }
            />
          ) : (
            <div className="space-y-6">
              {filteredComparisons.map((comp) => (
                <BeforeAfterViewer
                  key={comp.id}
                  title={comp.title}
                  description={comp.description}
                  stageName={comp.stage_name}
                  beforePhoto={photoMap.get(comp.before_photo_id)}
                  afterPhoto={photoMap.get(comp.after_photo_id)}
                  onFullscreen={(group, idx) => {
                    setLightboxPhotos(group.filter(Boolean))
                    setLightboxIndex(idx)
                  }}
                />
              ))}
            </div>
          )}

          {/* Homeowner Interactive Comparison Explorer */}
          {sortedOldestFirst.length >= 2 && (
            <section className="space-y-4 pt-2">
              <div className="solutionx-card p-5">
                <h2 className="text-base font-bold text-[#172B4D]">
                  Compare Any Two Photos of Your Home
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Pick an earlier and a recent site photo to compare progress dynamically.
                </p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Earlier Photo (Before)
                    </label>
                    <select
                      value={customBeforeId}
                      onChange={(e) => setCustomBeforeId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F5F7FA] px-3.5 py-2 text-sm text-[#172B4D] outline-none"
                    >
                      {sortedOldestFirst.map((p) => (
                        <option key={p.id} value={p.id}>
                          {formatDate(p.taken_at || p.created_at)} — {p.caption || p.stage_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Recent Photo (After)
                    </label>
                    <select
                      value={customAfterId}
                      onChange={(e) => setCustomAfterId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F5F7FA] px-3.5 py-2 text-sm text-[#172B4D] outline-none"
                    >
                      {sortedOldestFirst.map((p) => (
                        <option key={p.id} value={p.id}>
                          {formatDate(p.taken_at || p.created_at)} — {p.caption || p.stage_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {customBefore && customAfter && (
                <BeforeAfterViewer
                  title="Custom Progress Comparison"
                  description="Interactive comparison between your selected earlier and recent photos."
                  stageName={customAfter.stage_name}
                  beforePhoto={customBefore}
                  afterPhoto={customAfter}
                  onFullscreen={(group, idx) => {
                    setLightboxPhotos(group.filter(Boolean))
                    setLightboxIndex(idx)
                  }}
                />
              )}
            </section>
          )}
        </>
      )}

      <PhotoLightbox
        photos={lightboxPhotos}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onSelectIndex={setLightboxIndex}
      />
    </div>
  )
}
