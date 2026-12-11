export default function PillButton({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  icon: Icon,
  iconRight: IconRight,
  disabled = false,
  onClick,
  ...props
}) {
  const sizeStyles = {
    sm: 'px-3.5 py-1.5 text-xs gap-1.5',
    md: 'px-5 py-2.5 text-sm gap-2',
    lg: 'px-7 py-3 text-base gap-2.5',
  }[size] || 'px-5 py-2.5 text-sm gap-2'

  let variantStyles = ''
  if (variant === 'primary') {
    variantStyles = 'btn-primary'
  } else if (variant === 'outline') {
    variantStyles = 'bg-white/[0.04] text-text-primary border border-white/15 hover:bg-white/[0.08] hover:border-white/25 active:bg-white/[0.03]'
  } else if (variant === 'ghost') {
    variantStyles = 'bg-transparent text-text-secondary hover:text-text-primary hover:bg-white/[0.05]'
  }

  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center font-medium rounded-full cursor-pointer transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed select-none ${sizeStyles} ${variantStyles} ${className}`}
      {...props}
    >
      {Icon && <Icon className="w-4 h-4 shrink-0" />}
      {children}
      {IconRight && <IconRight className="w-4 h-4 shrink-0" />}
    </button>
  )
}
