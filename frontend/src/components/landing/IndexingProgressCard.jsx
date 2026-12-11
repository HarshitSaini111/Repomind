import { Database } from 'lucide-react'

export default function IndexingProgressCard({ style = {}, className = '' }) {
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
      <div className="flex items-center gap-2 mb-3.5 select-none">
        <div className="w-6 h-6 rounded-md bg-accent/15 border border-accent/20 flex items-center justify-center text-accent">
          <Database size={13} />
        </div>
        <span className="text-[12.5px] font-semibold text-text-primary/90 tracking-wide">
          Indexing Progress
        </span>
      </div>

      {/* Stat rows */}
      <div className="flex flex-col gap-2 mb-3 select-none">
        <div className="flex items-center justify-between text-xs">
          <span className="text-text-secondary/75">Files processed</span>
          <span className="font-jetbrains-mono font-semibold text-text-primary">1,284</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-text-secondary/75">Symbols mapped</span>
          <span className="font-jetbrains-mono font-semibold text-text-primary">4,820</span>
        </div>
      </div>

      <div className="w-full h-px bg-white/10 my-2.5" />

      {/* Status row */}
      <div className="flex items-center justify-between mb-2 select-none">
        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-accent/10 border border-accent/20 text-[10.5px] font-medium text-accent">
          <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
          Indexed
        </div>
        <span className="text-[11px] font-jetbrains-mono text-text-muted">100%</span>
      </div>

      {/* Progress bar */}
      <div className="w-full h-[3px] bg-white/10 rounded-full overflow-hidden">
        <div className="h-full w-full bg-gradient-to-r from-accent to-accent-soft rounded-full" />
      </div>
    </div>
  )
}
