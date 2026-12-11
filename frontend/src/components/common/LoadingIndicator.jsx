import { Loader2 } from 'lucide-react'

export default function LoadingIndicator({ label = 'Loading...', size = 'md', className = '' }) {
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 28 : 20

  return (
    <div className={`flex flex-col items-center justify-center gap-3 text-text-secondary ${className}`}>
      <Loader2
        size={iconSize}
        className="animate-spin text-accent"
      />
      {label && <p className="text-xs font-medium text-text-secondary/80">{label}</p>}
    </div>
  )
}
