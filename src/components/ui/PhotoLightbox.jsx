import { useEffect } from 'react'
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { formatDate } from '../../lib/constants'

export function PhotoLightbox({ photos = [], activeIndex, onClose, onSelectIndex }) {
  const isOpen = activeIndex !== null && activeIndex >= 0 && activeIndex < photos.length
  const photo = isOpen ? photos[activeIndex] : null

  useEffect(() => {
    if (!isOpen) return undefined
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight' && activeIndex < photos.length - 1) {
        onSelectIndex(activeIndex + 1)
      }
      if (e.key === 'ArrowLeft' && activeIndex > 0) {
        onSelectIndex(activeIndex - 1)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, activeIndex, photos.length, onClose, onSelectIndex])

  if (!isOpen || !photo) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-xs">
      <button
        type="button"
        onClick={onClose}
        className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
        aria-label="Close photo preview"
      >
        <X className="h-6 w-6" />
      </button>

      {activeIndex > 0 && (
        <button
          type="button"
          onClick={() => onSelectIndex(activeIndex - 1)}
          className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2.5 text-white transition hover:bg-white/20"
          aria-label="Previous photo"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
      )}

      {activeIndex < photos.length - 1 && (
        <button
          type="button"
          onClick={() => onSelectIndex(activeIndex + 1)}
          className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2.5 text-white transition hover:bg-white/20"
          aria-label="Next photo"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      )}

      <div className="flex max-h-[90vh] max-w-4xl flex-col items-center">
        {photo.signedUrl ? (
          <img
            src={photo.signedUrl}
            alt={photo.caption || 'Construction progress photo'}
            className="max-h-[75vh] w-auto rounded-xl object-contain shadow-2xl"
          />
        ) : (
          <div className="flex h-64 w-96 items-center justify-center rounded-xl bg-slate-800 text-slate-300">
            Photo unavailable
          </div>
        )}

        <div className="mt-4 text-center text-white">
          <p className="text-base font-medium">
            {photo.caption || 'Site progress update'}
          </p>
          <div className="mt-1 flex items-center justify-center gap-3 text-xs text-slate-300">
            {photo.stage_name && (
              <span className="rounded-full bg-[#F59E0B]/20 px-2.5 py-0.5 font-medium text-[#F59E0B]">
                {photo.stage_name}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {formatDate(photo.taken_at || photo.created_at)}
            </span>
            <span>
              {activeIndex + 1} / {photos.length}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
