export default function StatusDot({ status = 'online', pulse = true, size = 'md', className = '' }) {
  const colorMap = {
    online: 'bg-success shadow-[0_0_8px_rgba(123,224,176,0.6)]',
    indexed: 'bg-accent shadow-[0_0_8px_rgba(244,63,94,0.8)]',
    loading: 'bg-accent shadow-[0_0_8px_rgba(244,63,94,0.8)]',
    error: 'bg-danger shadow-[0_0_8px_rgba(255,92,122,0.6)]',
    warning: 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]',
    idle: 'bg-white/40',
  }

  const sizeMap = {
    sm: 'w-1.5 h-1.5',
    md: 'w-2 h-2',
    lg: 'w-2.5 h-2.5',
  }

  const dotColor = colorMap[status] || colorMap.online
  const dotSize = sizeMap[size] || sizeMap.md

  return (
    <span className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      {pulse && (
        <span
          className={`absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping ${dotColor}`}
        />
      )}
      <span className={`relative inline-flex rounded-full ${dotSize} ${dotColor}`} />
    </span>
  )
}
