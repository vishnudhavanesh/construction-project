import {
  Bath,
  BedDouble,
  Building,
  Calendar,
  Home,
  IndianRupee,
  Layers,
  MapPin,
  Ruler,
} from 'lucide-react'
import { useClientPortalData } from '../../hooks/useClientPortalData'
import { formatCurrency, formatDate } from '../../lib/constants'
import {
  EmptyState,
  FeedbackBanner,
  LoadingScreen,
  PageHeader,
} from '../../components/ui/FeedbackBanner'
import { ProgressBar } from '../../components/ui/ProgressBar'
import { StageStepper } from '../../components/ui/StageStepper'
import { StatusBadge } from '../../components/ui/StatusBadge'

export function MyHousePage() {
  const { loading, error, activeProperty } = useClientPortalData()

  if (loading) return <LoadingScreen message="Loading your house details..." />

  return (
    <div className="space-y-6">
      <PageHeader
        title="My House"
        subtitle="Complete architectural specifications, schedule, and current build status."
      />

      {error && <FeedbackBanner type="error" message={error} />}

      {!activeProperty ? (
        <EmptyState
          icon={Home}
          title="No House Assigned Yet"
          description="Your house details will appear here as soon as Sugam Construction assigns your property."
        />
      ) : (
        <div className="space-y-6">
          {/* Header Overview Card */}
          <section className="solutionx-card p-6 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-2xl font-bold text-[#172B4D]">{activeProperty.title}</h2>
                  {activeProperty.property_code && (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      {activeProperty.property_code}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-600">
                  <MapPin className="h-4 w-4 text-[#F59E0B]" />
                  {activeProperty.address}
                  {activeProperty.city ? `, ${activeProperty.city}` : ''}
                </p>
              </div>
              <StatusBadge status={activeProperty.status} />
            </div>

            {activeProperty.description && (
              <p className="mt-4 rounded-2xl bg-[#F5F7FA] p-4 text-sm leading-relaxed text-slate-600">
                {activeProperty.description}
              </p>
            )}

            <div className="mt-6 space-y-5">
              <ProgressBar
                value={activeProperty.overall_progress}
                label={`Overall Construction Progress (${activeProperty.current_stage})`}
                size="lg"
              />
              <StageStepper
                currentStage={activeProperty.current_stage}
                status={activeProperty.status}
              />
            </div>
          </section>

          {/* Specifications Grid */}
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: 'Property Type',
                value: activeProperty.property_type || 'Residential House',
                icon: Building,
              },
              {
                label: 'Built-up Area',
                value: activeProperty.area_sqft ? `${activeProperty.area_sqft} sq ft` : 'TBD',
                icon: Ruler,
              },
              {
                label: 'Bedrooms / Bathrooms',
                value:
                  activeProperty.bedrooms || activeProperty.bathrooms
                    ? `${activeProperty.bedrooms ?? '-'} Bed / ${activeProperty.bathrooms ?? '-'} Bath`
                    : 'TBD',
                icon: BedDouble,
              },
              {
                label: 'Floors',
                value: activeProperty.floors ? `${activeProperty.floors} Floor(s)` : 'TBD',
                icon: Layers,
              },
              {
                label: 'Start Date',
                value: formatDate(activeProperty.start_date),
                icon: Calendar,
              },
              {
                label: 'Expected Completion',
                value: formatDate(activeProperty.expected_completion_date),
                icon: Calendar,
              },
              {
                label: 'Estimated Project Budget',
                value: formatCurrency(activeProperty.budget),
                icon: IndianRupee,
              },
              {
                label: 'Bathrooms',
                value: activeProperty.bathrooms ? `${activeProperty.bathrooms} Bathrooms` : 'Standard',
                icon: Bath,
              },
            ].map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.label}
                  className="solutionx-card p-5 transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-[#D97706]">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    {item.label}
                  </div>
                  <p className="mt-2.5 text-base font-bold text-[#172B4D]">{item.value}</p>
                </div>
              )
            })}
          </section>
        </div>
      )}
    </div>
  )
}
