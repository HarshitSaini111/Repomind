export default function GlassCard({ tier = 2, className = '', children, hover = false, ...props }) {
  const tierClass = tier === 1 ? 'glass-card-tier1' : tier === 3 ? 'glass-card-tier3' : 'glass-card-tier2'
  const hoverClass = hover ? 'transition-all duration-300 hover:border-accent/40 hover:shadow-[0_8px_32px_rgba(244,63,94,0.2)]' : ''

  return (
    <div className={`${tierClass} glass-border rounded-2xl ${hoverClass} ${className}`} {...props}>
      {children}
    </div>
  )
}
