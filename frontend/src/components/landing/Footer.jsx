import { Sparkles, ShieldCheck, Cpu, ArrowRight } from 'lucide-react'

export default function Footer({ onOpenModal }) {
  const handleScroll = (href) => {
    const el = document.querySelector(href)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <footer id="docs" className="w-full relative border-t border-white/[0.08] bg-[#020104]/95 backdrop-blur-2xl pt-6 pb-4 sm:pt-7 sm:pb-5 z-10">
      {/* Wide container filling left and right width up to 1600px matching landing layout */}
      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12">
        {/* Main Content Grid - Compact & Wide */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8 pb-5">
          {/* Brand Column */}
          <div className="col-span-2 sm:col-span-1 space-y-2.5">
            <div
              className="flex items-center gap-2 cursor-pointer select-none"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-accent to-accent-dark flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.5)]">
                <Sparkles size={13} className="text-white" />
              </div>
              <span className="text-sm font-bold text-text-primary tracking-tight">
                Repo<span className="text-accent">Mind</span>
              </span>
            </div>

            <p className="text-[11px] text-text-secondary/80 leading-relaxed max-w-[280px]">
              AI-powered codebase intelligence. Converse with any public GitHub repository grounded in line citations.
            </p>

            <div className="flex items-center gap-2 pt-0.5 text-text-secondary">
              <button
                onClick={onOpenModal}
                className="h-7 px-3 rounded-lg bg-white/[0.04] border border-white/10 text-[11px] font-medium text-text-secondary hover:text-white hover:border-accent/40 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>Connect Repository</span>
                <ArrowRight size={11} className="text-accent" />
              </button>
            </div>
          </div>

          {/* Column 2: Navigation */}
          <div className="space-y-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-text-primary/90 font-jetbrains-mono">
              Explore
            </h4>
            <ul className="space-y-1.5 text-xs text-text-secondary">
              <li>
                <a
                  onClick={() => handleScroll('#how-it-works')}
                  className="hover:text-accent-soft transition-colors cursor-pointer"
                >
                  How It Works
                </a>
              </li>
              <li>
                <a
                  onClick={() => handleScroll('#features')}
                  className="hover:text-accent-soft transition-colors cursor-pointer"
                >
                  Features & Tools
                </a>
              </li>
              <li>
                <a
                  onClick={() => handleScroll('#preview')}
                  className="hover:text-accent-soft transition-colors cursor-pointer"
                >
                  Workspace Preview
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Capabilities */}
          <div className="space-y-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-text-primary/90 font-jetbrains-mono">
              Capabilities
            </h4>
            <ul className="space-y-1.5 text-xs text-text-secondary">
              <li className="flex items-center gap-1.5">
                <span className="w-1 h-1 rounded-full bg-accent shrink-0" />
                <span>Cross-File Data Flow Tracing</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1 h-1 rounded-full bg-accent shrink-0" />
                <span>Source Line Citations</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1 h-1 rounded-full bg-accent shrink-0" />
                <span>Split Code Inspector</span>
              </li>
            </ul>
          </div>

          {/* Column 4: Platform & Security */}
          <div className="space-y-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-text-primary/90 font-jetbrains-mono">
              Platform
            </h4>
            <ul className="space-y-1.5 text-xs text-text-secondary">
              <li className="flex items-center gap-1.5">
                <ShieldCheck size={12} className="text-emerald-400 shrink-0" />
                <span>Repo code never executed</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Cpu size={12} className="text-accent shrink-0" />
                <span>FastAPI + ChromaDB Core</span>
              </li>
              <li className="text-[11px] text-text-muted pt-0.5">
                Public GitHub repos · Live 7-stage indexing
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom copyright line - sleek hairline */}
        <div className="pt-3.5 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-text-secondary/60">
          <div>
            © {new Date().getFullYear()} RepoMind. All rights reserved.
          </div>
          <div className="flex items-center gap-5">
            <a onClick={() => handleScroll('#how-it-works')} className="hover:text-text-primary transition-colors cursor-pointer">Architecture</a>
            <a onClick={() => handleScroll('#features')} className="hover:text-text-primary transition-colors cursor-pointer">Security</a>
            <a onClick={() => handleScroll('#preview')} className="hover:text-text-primary transition-colors cursor-pointer">Workspace</a>
            <a onClick={onOpenModal} className="hover:text-text-primary transition-colors cursor-pointer">Connect Repo</a>
          </div>
        </div>
      </div>
    </footer>
  )
}
