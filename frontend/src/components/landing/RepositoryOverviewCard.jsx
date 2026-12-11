import { GitBranch, Eye, Code2 } from 'lucide-react'
import Counter from '../common/Counter.jsx'

export default function RepositoryOverviewCard({ style = {}, className = '' }) {
  return (
    <div
      className={`glass-card-tier1 glass-border ${className}`}
      style={{
        borderRadius: '22px',
        padding: '24px 26px',
        width: '100%',
        maxWidth: '420px',
        background: 'linear-gradient(160deg, rgba(255,255,255,0.12), rgba(255,255,255,0.04)), rgba(18, 6, 15, 0.85)',
        border: '1px solid rgba(255, 255, 255, 0.26)',
        boxShadow: '0 25px 70px rgba(0, 0, 0, 0.6), 0 0 50px rgba(244, 63, 94, 0.15), inset 0 1px 0 rgba(255, 255, 255, 0.3)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        ...style,
      }}
    >
      {/* Row 1: Avatar + Name + Branch + Status */}
      <div className="flex items-center justify-between mb-5 select-none">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-accent to-accent-soft flex items-center justify-center text-white font-bold text-sm shadow-[0_0_12px_rgba(244,63,94,0.4)]">
            a
          </div>
          <div>
            <div className="text-[15px] font-semibold text-text-primary tracking-tight">
              acme / atlas
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-jetbrains-mono text-[#A78BFA] bg-[#A78BFA]/10 px-2 py-0.5 rounded-full border border-[#A78BFA]/20">
                <GitBranch size={10} />
                main
              </span>
            </div>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#7BE0B0]/10 border border-[#7BE0B0]/20 text-[11px] font-medium text-[#7BE0B0]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#7BE0B0] animate-pulse" />
          Indexed
        </div>
      </div>

      {/* Row 2: Big Metric with animated countup */}
      <div className="text-center my-5 select-none">
        <div className="inline-flex items-center justify-center gap-2">
          <span className="text-[44px] font-normal text-text-primary tracking-tight leading-none font-jetbrains-mono">
            <Counter from={0} to={1284} duration={1.6} />
          </span>
          <Eye size={18} className="text-text-muted mt-1" />
        </div>
        <div className="text-xs text-text-secondary/80 mt-1.5 tracking-wide">
          files indexed & mapped
        </div>
      </div>

      <div className="w-full h-px bg-white/10 my-4" />

      {/* Row 3: Two Columns */}
      <div className="grid grid-cols-2 gap-3 mb-4 select-none">
        <div className="bg-white/[0.035] rounded-xl p-3 border border-white/[0.07] text-left">
          <div className="text-xs text-text-secondary/75 mb-1 font-medium">
            Indexed Symbols
          </div>
          <div className="text-xl font-semibold text-text-primary font-jetbrains-mono">
            <Counter from={0} to={4820} duration={1.8} />
          </div>
        </div>
        <div className="bg-white/[0.035] rounded-xl p-3 border border-white/[0.07] text-left">
          <div className="text-xs text-text-secondary/75 mb-1 font-medium">
            Languages
          </div>
          <div className="text-xl font-semibold text-text-primary font-jetbrains-mono">
            <Counter from={0} to={12} duration={1.2} />
          </div>
        </div>
      </div>

      {/* Footer disclaimer */}
      <div className="text-[10.5px] text-text-muted/60 text-center select-none">
        Sample data for illustration
      </div>
    </div>
  )
}
