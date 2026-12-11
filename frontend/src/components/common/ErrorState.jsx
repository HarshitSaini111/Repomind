import { AlertCircle, RefreshCw } from 'lucide-react'
import PillButton from './PillButton.jsx'

export default function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  className = ''
}) {
  return (
    <div className={`p-6 rounded-2xl glass-card-tier2 border-danger/30 max-w-md mx-auto text-center flex flex-col items-center gap-3 ${className}`}>
      <div className="w-10 h-10 rounded-full bg-danger/10 border border-danger/20 flex items-center justify-center text-danger">
        <AlertCircle size={20} />
      </div>
      <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
      {message && <p className="text-xs text-text-secondary leading-relaxed">{message}</p>}
      {onRetry && (
        <PillButton
          variant="outline"
          size="sm"
          onClick={onRetry}
          icon={RefreshCw}
          className="mt-2 text-danger hover:text-danger/90 border-danger/30 hover:border-danger/50"
        >
          Try Again
        </PillButton>
      )}
    </div>
  )
}
