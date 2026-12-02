import { useMemo, useState } from 'react'
import { Calendar, Camera } from 'lucide-react'
import { useClientPortalData } from '../../hooks/useClientPortalData'
import { CONSTRUCTION_STAGES, formatDate } from '../../lib/constants'
import {
  EmptyState,
  FeedbackBanner,
  LoadingScreen,
  PageHeader,
} from '../../components/ui/FeedbackBanner'
import { PhotoLightbox } from '../../components/ui/PhotoLightbox'

export function ClientPhotosPage() {
  const { loading, error, activeProperty, photos } = useClientPortalData()
  const [stageFilter, setStageFilter] = useState('all')
  const [lightboxIndex, setLightboxIndex] = useState(null)

  const filteredPhotos = useMemo(() => {
    if (stageFilter === 'all') return photos
    return photos.filter((p) => p.stage_name === stageFilter)
  }, [photos, stageFilter])

  if (loading) return <LoadingScreen message="Loading progress photos..." />

  return (
    <div className="space-y-6">
      <PageHeader
        title="Progress Photos"
        subtitle={
          activeProperty
            ? `Site inspection gallery for ${activeProperty.title}`
            : 'Verified photos from your construction site.'
        }
      />

      {error && <FeedbackBanner type="error" message={error} />}

      {!activeProperty ? (
        <EmptyState
          icon={Camera}
          title="No Property Assigned"
          description="Your site photos will appear here once your property is linked to your account."
        />
      ) : (
        <>
          <div className="solutionx-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="rounded-full border border-slate-200 bg-[#F5F7FA] px-4 py-2 text-sm font-medium text-[#172B4D] outline-none focus:border-[#172B4D]"
            >
              <option value="all">All Stages</option>
              {CONSTRUCTION_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {filteredPhotos.length} photo{filteredPhotos.length === 1 ? '' : 's'}
            </span>
          </div>

          {filteredPhotos.length === 0 ? (
            <EmptyState
              icon={Camera}
              title="No photos found"
              description="No construction photos have been uploaded for this stage yet."
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredPhotos.map((photo, index) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxIndex(index)}
                  className="solutionx-card group overflow-hidden text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
                    {photo.signedUrl ? (
                      <img
                        src={photo.signedUrl}
                        alt={photo.caption || 'Construction progress'}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-slate-400">
                        Photo unavailable
                      </div>
                    )}
                    {photo.stage_name && (
                      <span className="absolute left-3 top-3 rounded-full bg-[#172B4D]/85 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                        {photo.stage_name}
                      </span>
                    )}
                  </div>
                  <div className="p-4">
                    <p className="truncate text-sm font-semibold text-[#172B4D]">
                      {photo.caption || 'Site progress photo'}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDate(photo.taken_at || photo.created_at)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      <PhotoLightbox
        photos={filteredPhotos}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onSelectIndex={setLightboxIndex}
      />
    </div>
  )
}
