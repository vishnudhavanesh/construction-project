import { Check } from 'lucide-react'
import { CONSTRUCTION_STAGES } from '../../lib/constants'

export function StageStepper({ currentStage, status }) {
  const currentIndex = CONSTRUCTION_STAGES.findIndex(
    (s) => s.toLowerCase() === (currentStage || '').toLowerCase()
  )
  const effectiveIndex = currentIndex === -1 ? 0 : currentIndex
  const isCompletedAll = status === 'completed' || currentStage === 'Completed'

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className="flex min-w-[700px] items-start justify-between gap-2">
        {CONSTRUCTION_STAGES.map((stage, index) => {
          const isDone = isCompletedAll || index < effectiveIndex
          const isCurrent = !isCompletedAll && index === effectiveIndex

          return (
            <div key={stage} className="relative flex flex-1 flex-col items-center text-center">
              {index < CONSTRUCTION_STAGES.length - 1 && (
                <div
                  className={`absolute left-1/2 top-4 h-[3px] w-full rounded-full transition-colors ${
                    isDone ? 'bg-emerald-500' : 'bg-slate-200/80'
                  }`}
                />
              )}
              <div
                className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold transition-all ${
                  isDone
                    ? 'border-emerald-500 bg-emerald-500 text-white shadow-xs'
                    : isCurrent
                    ? 'border-[#F59E0B] bg-[#F59E0B] text-[#172B4D] ring-4 ring-amber-100 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-400'
                }`}
              >
                {isDone ? <Check className="h-4 w-4 stroke-[2.5]" /> : index + 1}
              </div>
              <span
                className={`mt-2 px-1 text-[11px] leading-tight transition-colors ${
                  isCurrent
                    ? 'font-semibold text-[#172B4D]'
                    : isDone
                    ? 'font-medium text-emerald-700'
                    : 'font-normal text-slate-400'
                }`}
              >
                {stage}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
