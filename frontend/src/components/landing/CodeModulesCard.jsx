import { Boxes, KeyRound, Route, Database, ChevronRight } from 'lucide-react'

function CircleProgress({ percent, size = 26 }) {
  const r = (size - 4) / 2
  const circumference = 2 * Math.PI * r
  const dash = (percent / 100) * circumference
  const gap = circumference - dash

  return (
    <div className="relative inline-flex items-center justify-center flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth={2} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#f43f5e"
          strokeWidth={2}
          strokeDasharray={`${dash} ${gap}`}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute text-[8.5px] font-jetbrains-mono font-semibold text-text-primary/90">
        {percent}
      </span>
    </div>
  )
}

const modules = [
  { icon: KeyRound, label: 'Authentication', files: 18, percent: 92 },
  { icon: Route, label: 'API Routes', files: 32, percent: 88 },
  { icon: Database, label: 'Database', files: 21, percent: 95 },
  { icon: Boxes, label: 'Components', files: 47, percent: 90 },
]

export default function CodeModulesCard({ style = {}, className = '' }) {
  return (
    <div
      className={`glass-card-tier2 glass-border ${className}`}
      style={{
        borderRadius: '18px',
        padding: '18px 20px',
        width: '240px',
        background: 'linear-gradient(160deg, rgba(255,255,255,0.065), rgba(255,255,255,0.02)), rgba(14, 5, 12, 0.75)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.45), 0 0 30px rgba(244, 63, 94, 0.08)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        ...style,
      }}
    >
      {/* Header */}
      <div className="flex items-center gap-2 mb-3 select-none">
        <div className="w-6 h-6 rounded-md bg-accent/15 border border-accent/20 flex items-center justify-center text-accent">
          <Boxes size={13} />
        </div>
        <span className="text-[12.5px] font-semibold text-text-primary/90 tracking-wide">
          Code Modules
        </span>
      </div>

      {/* Rows */}
      <div className="flex flex-col gap-2 select-none">
        {modules.map((m, i) => {
          const Icon = m.icon
          return (
            <div key={i} className="flex items-center justify-between py-1">
              <div className="flex items-center gap-2.5">
                <div className="w-5 h-5 rounded-md bg-white/[0.06] border border-white/[0.08] flex items-center justify-center text-text-secondary/80">
                  <Icon size={11} />
                </div>
                <div>
                  <div className="text-[12px] font-medium text-text-primary leading-none">
                    {m.label}
                  </div>
                  <div className="text-[10px] text-text-muted mt-0.5 font-jetbrains-mono">
                    {m.files} files
                  </div>
                </div>
              </div>
              <CircleProgress percent={m.percent} />
            </div>
          )
        })}
      </div>

      {/* Footer link */}
      <a
        href="#features"
        className="inline-flex items-center gap-1 text-[11px] text-accent-soft hover:text-accent font-medium mt-3.5 transition-colors select-none"
      >
        <span>View all modules</span>
        <ChevronRight size={11} />
      </a>
    </div>
  )
}
