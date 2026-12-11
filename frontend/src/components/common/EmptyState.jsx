export default function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className = ''
}) {
  return (
    <div className={`flex flex-col items-center justify-center text-center p-8 max-w-sm mx-auto ${className}`}>
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-text-secondary/70 mb-4 shadow-inner">
          <Icon size={22} className="text-accent/80" />
        </div>
      )}
      {title && <h3 className="text-sm font-semibold text-text-primary mb-1.5">{title}</h3>}
      {description && <p className="text-xs text-text-secondary/80 leading-relaxed mb-4">{description}</p>}
      {action && <div>{action}</div>}
    </div>
  )
}
