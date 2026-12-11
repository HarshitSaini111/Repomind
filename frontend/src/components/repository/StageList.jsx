import { Check, Loader2, Circle } from 'lucide-react'

export const STAGES = [
  { id: 1, key: 'fetching', label: 'Fetching repository' },
  { id: 2, key: 'extracting', label: 'Extracting files' },
  { id: 3, key: 'filtering', label: 'Filtering source code' },
  { id: 4, key: 'processing', label: 'Processing source files' },
  { id: 5, key: 'embedding', label: 'Analyzing code semantics' },
  { id: 6, key: 'building_index', label: 'Building knowledge index' },
  { id: 7, key: 'completed', label: 'Indexing completed' },
]

export function getStageNumber(status) {
  switch (status) {
    case 'fetching':
      return 1
    case 'extracting':
      return 2
    case 'filtering':
      return 3
    case 'processing':
      return 4
    case 'embedding':
      return 5
    case 'building_index':
      return 6
    case 'completed':
      return 7
    default:
      return 1
  }
}

export default function StageList({ currentStatus, isFailed }) {
  const currentStageNum = isFailed ? -1 : getStageNumber(currentStatus)

  return (
    <div className="relative space-y-4">
      {/* Connecting vertical line behind stage markers */}
      <div
        className="absolute left-[17px] top-4 bottom-4 w-[2px] bg-white/10 -z-0"
        aria-hidden="true"
      />

      {STAGES.map((stage) => {
        const isDone = !isFailed && (stage.id < currentStageNum || currentStatus === 'completed')
        const isActive = !isFailed && stage.id === currentStageNum && currentStatus !== 'completed'
        const isPending = !isFailed && stage.id > currentStageNum

        return (
          <div key={stage.id} className="relative z-10 flex items-center gap-4 group">
            {/* Stage Icon Marker */}
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-300 shrink-0 font-jetbrains-mono text-xs font-semibold ${
                isDone
                  ? 'bg-success/20 border border-success/40 text-success'
                  : isActive
                  ? 'bg-accent/25 border-2 border-accent text-white shadow-[0_0_16px_rgba(244,63,94,0.4)]'
                  : isFailed && stage.id === currentStageNum
                  ? 'bg-danger/20 border border-danger/40 text-danger'
                  : 'bg-white/[0.04] border border-white/10 text-text-secondary/50'
              }`}
            >
              {isDone ? (
                <Check size={16} strokeWidth={2.5} />
              ) : isActive ? (
                <Loader2 size={16} className="animate-spin text-accent" />
              ) : (
                <span>{stage.id}</span>
              )}
            </div>

            {/* Stage Label & Details */}
            <div className="flex-1 min-w-0">
              <div
                className={`text-sm font-medium transition-colors ${
                  isDone
                    ? 'text-text-primary'
                    : isActive
                    ? 'text-accent-pale font-semibold'
                    : 'text-text-secondary/50'
                }`}
              >
                {stage.label}
              </div>
            </div>

            {/* Status indicator on right */}
            <div>
              {isDone && (
                <span className="text-[11px] font-jetbrains-mono text-success/80 bg-success/10 px-2 py-0.5 rounded">
                  Done
                </span>
              )}
              {isActive && (
                <span className="text-[11px] font-jetbrains-mono text-accent bg-accent/15 px-2 py-0.5 rounded animate-pulse">
                  In progress...
                </span>
              )}
              {isPending && (
                <span className="text-[11px] font-jetbrains-mono text-text-secondary/40">
                  Pending
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
