import React, { useEffect, useRef, useState } from 'react'
import {
  Sparkles,
  ArrowRight,
  FileCode2,
  Cpu,
  Github,
  CheckCircle2,
  Terminal,
  ChevronRight,
  Compass,
} from 'lucide-react'
import '../../xero.css'

const PREVIEW_SNIPPETS = {
  readme: {
    label: 'README.md (Lines 1–6)',
    chip: 'README.md L1–L42',
    lang: 'markdown',
    lines: [
      { num: 1, text: '# Nexus API Platform', highlight: true },
      { num: 2, text: 'Production FastAPI + React Analytics Engine' },
      { num: 3, text: 'Hybrid semantic + keyword retrieval core' },
      { num: 4, text: 'Strict JWT & role-based access middleware' },
      { num: 5, text: 'Automated AST chunking with line tracking' },
    ],
  },
  service: {
    label: 'app/services/auth.py (Lines 42–48)',
    chip: 'app/services/auth.py L42–L68',
    lang: 'python',
    lines: [
      { num: 42, text: 'def verify_access_token(token: str) -> dict:', highlight: true },
      { num: 43, text: '    payload = decode_jwt(token, settings.SECRET)' },
      { num: 44, text: '    if payload["exp"] < int(time.time()):' },
      { num: 45, text: '        raise ValueError("Token has expired")' },
      { num: 46, text: '    return payload' },
    ],
  },
}

export default function RepoMindHero({ onOpenModal }) {
  const [activeSnippet, setActiveSnippet] = useState('readme')

  // References for the animated icon pipeline
  const pipelineRef = useRef(null)
  const nodeStackRef = useRef(null)
  const nodeXRef = useRef(null)
  const nodeShieldRef = useRef(null)
  const glowPathRef = useRef(null)
  const corePathRef = useRef(null)
  const gradientRef = useRef(null)
  const splashRef = useRef(null)

  // SVG Path calculation and Beam Animation State Machine (p1 -> splash -> p2 -> idle)
  useEffect(() => {
    let animId

    const updatePath = () => {
      if (
        !pipelineRef.current ||
        !nodeStackRef.current ||
        !nodeXRef.current ||
        !nodeShieldRef.current
      )
        return

      const pRect = pipelineRef.current.getBoundingClientRect()
      const sRect = nodeStackRef.current.getBoundingClientRect()
      const xRect = nodeXRef.current.getBoundingClientRect()
      const shRect = nodeShieldRef.current.getBoundingClientRect()

      const startX = sRect.left + sRect.width / 2 - pRect.left
      const startY = sRect.top + sRect.height / 2 - pRect.top
      const midX = xRect.left + xRect.width / 2 - pRect.left
      const midY = xRect.top + xRect.height / 2 - pRect.top
      const endX = shRect.left + shRect.width / 2 - pRect.left
      const endY = shRect.top + shRect.height / 2 - pRect.top

      const d = `M ${startX},${startY} L ${midX},${midY} L ${endX},${endY}`

      if (glowPathRef.current) glowPathRef.current.setAttribute('d', d)
      if (corePathRef.current) corePathRef.current.setAttribute('d', d)
    }

    updatePath()
    window.addEventListener('resize', updatePath)

    // State machine: p1 (800ms) -> splash (800ms) -> p2 (800ms) -> idle (1000ms)
    let state = 'p1'
    let lastStateChange = performance.now()

    const loop = (now) => {
      const elapsed = now - lastStateChange

      if (state === 'p1') {
        const percentage = Math.min(elapsed / 800, 1) * 0.5 // 0 -> 0.5
        const center = percentage * 100

        if (gradientRef.current) {
          gradientRef.current.setAttribute('x1', `${center - 5}%`)
          gradientRef.current.setAttribute('x2', `${center + 5}%`)
          gradientRef.current.setAttribute('y1', '0%')
          gradientRef.current.setAttribute('y2', '0%')
        }

        if (glowPathRef.current) glowPathRef.current.style.opacity = '0.7'
        if (corePathRef.current) corePathRef.current.style.opacity = '1'

        if (percentage < 0.4) {
          nodeStackRef.current?.classList.add('active')
        } else {
          nodeStackRef.current?.classList.remove('active')
        }

        if (elapsed >= 800) {
          nodeStackRef.current?.classList.remove('active')
          state = 'splash'
          lastStateChange = now
          if (glowPathRef.current) glowPathRef.current.style.opacity = '0'
          if (corePathRef.current) corePathRef.current.style.opacity = '0'
          splashRef.current?.classList.add('animate')
        }
      } else if (state === 'splash') {
        if (elapsed >= 800) {
          splashRef.current?.classList.remove('animate')
          state = 'p2'
          lastStateChange = now
          if (glowPathRef.current) glowPathRef.current.style.opacity = '0.7'
          if (corePathRef.current) corePathRef.current.style.opacity = '1'
        }
      } else if (state === 'p2') {
        const percentage = 0.5 + Math.min(elapsed / 800, 1) * 0.5 // 0.5 -> 1.0
        const center = percentage * 100

        if (gradientRef.current) {
          gradientRef.current.setAttribute('x1', `${center - 5}%`)
          gradientRef.current.setAttribute('x2', `${center + 5}%`)
          gradientRef.current.setAttribute('y1', '0%')
          gradientRef.current.setAttribute('y2', '0%')
        }

        if (percentage > 0.6) {
          nodeShieldRef.current?.classList.add('active')
        } else {
          nodeShieldRef.current?.classList.remove('active')
        }

        if (elapsed >= 800) {
          nodeShieldRef.current?.classList.remove('active')
          state = 'idle'
          lastStateChange = now
          if (glowPathRef.current) glowPathRef.current.style.opacity = '0'
          if (corePathRef.current) corePathRef.current.style.opacity = '0'
        }
      } else if (state === 'idle') {
        if (elapsed >= 1000) {
          state = 'p1'
          lastStateChange = now
          if (glowPathRef.current) glowPathRef.current.style.opacity = '0.7'
          if (corePathRef.current) corePathRef.current.style.opacity = '1'
        }
      }

      animId = requestAnimationFrame(loop)
    }

    animId = requestAnimationFrame(loop)

    return () => {
      window.removeEventListener('resize', updatePath)
      cancelAnimationFrame(animId)
    }
  }, [])

  const handleOpenModal = () => {
    if (onOpenModal) {
      onOpenModal()
    }
  }

  const handleScrollToPipeline = () => {
    const el = document.querySelector('#how-it-works')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' })
    }
  }

  const snippet = PREVIEW_SNIPPETS[activeSnippet]

  return (
    <div className="repomind-landing">
      {/* HERO CARD */}
      <section className="hero-card">
        {/* .hero-grid Overlay */}
        <div className="hero-grid" aria-hidden="true"></div>

        {/* ICON PIPELINE (GitHub Code -> RepoMind Engine -> Verified Citations) */}
        <div className="icon-pipeline" ref={pipelineRef}>
          {/* SVG Beam */}
          <svg className="beam-svg" aria-hidden="true">
            <defs>
              <filter id="glow">
                <feGaussianBlur stdDeviation="2.5" result="blurOut" />
                <feComposite in="SourceGraphic" in2="blurOut" operator="over" />
              </filter>
              <linearGradient id="beam-gradient" gradientUnits="userSpaceOnUse" ref={gradientRef}>
                <stop offset="0%" stopColor="#881337" stopOpacity="0" />
                <stop offset="25%" stopColor="#f43f5e" stopOpacity="0.95" />
                <stop offset="50%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="75%" stopColor="#fb7185" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#e11d48" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              ref={glowPathRef}
              stroke="url(#beam-gradient)"
              strokeWidth="2.5"
              filter="url(#glow)"
              fill="none"
              opacity="0.7"
            />
            <path
              ref={corePathRef}
              stroke="url(#beam-gradient)"
              strokeWidth="1.2"
              fill="none"
              opacity="1"
            />
          </svg>

          {/* Left Node (GitHub Repository) */}
          <div
            className="icon-node node-light-right"
            id="node-stack"
            ref={nodeStackRef}
            onClick={handleOpenModal}
            title="Click to Connect GitHub Codebase"
          >
            <Github size={20} />
            <span className="node-tooltip">GitHub Codebase</span>
          </div>

          {/* Left Line */}
          <div className="pipeline-line"></div>

          {/* Center Wrapper (Splash Shockwave + RepoMind Neural Core) */}
          <div className="center-wrapper">
            <div className="splash" ref={splashRef}></div>
            <div
              className="icon-node-center"
              id="node-x"
              ref={nodeXRef}
              onClick={handleOpenModal}
              title="Click to Connect a Repository"
            >
              <Cpu size={30} />
              <span className="node-tooltip">RepoMind Neural Core</span>
            </div>
          </div>

          {/* Right Line */}
          <div className="pipeline-line right"></div>

          {/* Right Node (Verified Citations) */}
          <div
            className="icon-node node-light-left"
            id="node-shield"
            ref={nodeShieldRef}
            onClick={handleScrollToPipeline}
            title="View Architecture & Citations"
          >
            <FileCode2 size={20} />
            <span className="node-tooltip">Exact Code Citations</span>
          </div>
        </div>

        {/* HERO TEXT */}
        <div className="hero-content">
          <div className="hero-tag">
            <Sparkles size={12} />
            <span>Next-Gen Codebase Intelligence</span>
          </div>

          <h1 className="hero-heading">
            Talk to your
            <strong>entire codebase.</strong>
          </h1>

          <p className="hero-sub">
            Paste any public GitHub repository URL. Ask architectural questions, trace complex data flows across files, and converse with verified, line-by-line source citations.
          </p>

          <div className="hero-buttons">
            <button className="btn-cta" onClick={handleOpenModal}>
              <span>Connect Repository</span>
              <ArrowRight size={16} />
            </button>

            <button className="btn-secondary" onClick={handleScrollToPipeline} title="See how RepoMind indexes and answers">
              <Compass size={15} />
              <span>How It Works</span>
            </button>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5 text-xs font-medium">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-white/10 hover:border-accent/40 hover:bg-accent/[0.06] transition-all duration-200 select-none cursor-default shadow-sm">
              <CheckCircle2 size={14} className="text-accent shrink-0" />
              <span className="text-text-primary/95">Source-Grounded Answers</span>
            </div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-white/10 hover:border-accent/40 hover:bg-accent/[0.06] transition-all duration-200 select-none cursor-default shadow-sm">
              <CheckCircle2 size={14} className="text-accent shrink-0" />
              <span className="text-text-primary/95">Deep Cross-File Tracing</span>
            </div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-white/10 hover:border-accent/40 hover:bg-accent/[0.06] transition-all duration-200 select-none cursor-default shadow-sm">
              <CheckCircle2 size={14} className="text-accent shrink-0" />
              <span className="text-text-primary/95">Interactive Line Inspector</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. INTERACTIVE CODEBASE WORKSPACE PREVIEW */}
      <div id="preview" className="w-full max-w-5xl mt-8 mb-3">
        <div className="rounded-3xl glass-card-tier1 glass-border p-5 sm:p-7 border border-rose-500/15 bg-[#10050c]/85 shadow-[0_20px_70px_rgba(0,0,0,0.8)] backdrop-blur-xl">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/5">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-accent">
                <Terminal size={16} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-text-primary">acme / nexus-api</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  <span className="text-[10px] text-emerald-400 font-mono">Workspace Preview</span>
                </div>
                <p className="text-[11px] text-text-secondary">Interactive citation chips & split-view code inspector</p>
              </div>
            </div>

            <button
              onClick={handleOpenModal}
              className="px-4 py-2 rounded-full text-xs font-semibold bg-accent/15 border border-accent/30 text-accent hover:bg-accent/25 transition-all flex items-center gap-1.5 cursor-pointer ml-auto sm:ml-0"
            >
              <span>Connect Your Repo</span>
              <ChevronRight size={14} />
            </button>
          </div>

          {/* Interactive Chat Sample Preview */}
          <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Left: Chat Bubble Sample */}
            <div className="md:col-span-7 space-y-3">
              <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/5 text-xs text-text-secondary">
                <span className="text-[10px] text-text-muted block mb-1 font-mono uppercase">User Question</span>
                <span className="text-text-primary font-medium">Explain the high-level architecture and token verification flow.</span>
              </div>

              <div className="p-4 rounded-2xl bg-accent/[0.04] border border-accent/20 text-xs text-text-secondary leading-relaxed">
                <div className="flex items-center gap-2 mb-2 text-accent">
                  <Cpu size={14} />
                  <span className="text-[11px] font-semibold">RepoMind Engine</span>
                </div>
                <p className="text-text-primary/90 text-xs">
                  The <code className="text-accent font-mono">Nexus API</code> service separates retrieval indexing from stateless request verification:
                </p>
                <ul className="list-disc pl-4 mt-2 space-y-1 text-text-secondary text-[11px]">
                  <li><strong className="text-white">Architecture:</strong> FastAPI + React split workspace with hybrid vector/FTS5 search.</li>
                  <li><strong className="text-white">Auth Flow:</strong> Bearer JWT verification enforces expiration checks in <code className="text-accent/90">verify_access_token</code>.</li>
                </ul>

                {/* Interactive Citations Preview */}
                <div className="mt-3 pt-2.5 border-t border-white/5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] text-text-muted font-mono">Sources:</span>
                  <button
                    type="button"
                    onClick={() => setActiveSnippet('readme')}
                    className={`text-[10px] font-mono px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                      activeSnippet === 'readme'
                        ? 'bg-accent/25 text-white border-accent/50'
                        : 'bg-accent/10 text-accent border-accent/25 hover:bg-accent/20'
                    }`}
                  >
                    {PREVIEW_SNIPPETS.readme.chip}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSnippet('service')}
                    className={`text-[10px] font-mono px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                      activeSnippet === 'service'
                        ? 'bg-accent/25 text-white border-accent/50'
                        : 'bg-accent/10 text-accent border-accent/25 hover:bg-accent/20'
                    }`}
                  >
                    {PREVIEW_SNIPPETS.service.chip}
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Code Inspector Snippet */}
            <div className="md:col-span-5 bg-[#080206] rounded-2xl border border-white/5 p-4 font-mono text-[11px] overflow-hidden flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/5 text-[10px] text-text-muted">
                  <span className="text-accent truncate">{snippet.label}</span>
                  <span>{snippet.lang}</span>
                </div>
                <div className="space-y-1 text-text-secondary/80">
                  {snippet.lines.map((line) => (
                    <div key={line.num} className="flex">
                      <span className="w-6 text-text-muted/40 select-none shrink-0">{line.num}</span>
                      <span className={line.highlight ? 'text-text-primary font-semibold' : ''}>{line.text}</span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={handleOpenModal}
                className="mt-4 w-full py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-[11px] text-text-secondary hover:text-white transition-all text-center border border-white/5 cursor-pointer"
              >
                Analyze your repository →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4. BRANDS ROW - Developer Ecosystem */}
      <div className="brands-container">
        <span className="brands-title">Deep syntax comprehension across modern tech stacks</span>
        <div className="brands">
          {/* GitHub */}
          <div className="brand-item">
            <Github size={20} />
            <span>GitHub</span>
          </div>

          {/* TypeScript */}
          <div className="brand-item">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M3 3h18v18H3V3zm10.7 13.5c.6.9 1.5 1.5 2.8 1.5 1.5 0 2.5-.8 2.5-2.1 0-1.3-.8-1.9-2.2-2.5l-.8-.3c-1.8-.7-3-1.6-3-3.6 0-2.2 1.8-3.7 4.2-3.7 1.8 0 3 .7 3.8 2l-1.8 1.2c-.5-.7-1.1-1.1-2-1.1-1.2 0-2 .7-2 1.6 0 1 .7 1.5 2.1 2.1l.8.3c2.1.9 3.2 1.8 3.2 3.9 0 2.4-1.9 4-4.6 4-2.3 0-3.8-1-4.7-2.6l1.8-1.4zM6 7.8h6.2v2.2H9.3v8H7v-8H6V7.8z" />
            </svg>
            <span>TypeScript</span>
          </div>

          {/* Python */}
          <div className="brand-item">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M11.9 2C8.6 2 6.8 3.5 6.8 5.7V7h5.3v.7H4.3c-2.3 0-4.3 1.4-4.3 4.4 0 2.9 1.8 4.4 4.3 4.4h1.7v-2.3c0-2.6 2.2-4.7 4.8-4.7h5.1V7.1C15.9 3.5 14.1 2 11.9 2zm-1.5 1.5c.5 0 .9.4.9.9s-.4.9-.9.9-.9-.4-.9-.9.4-.9.9-.9zm1.7 18.5c3.3 0 5.1-1.5 5.1-3.7V17h-5.3v-.7h7.8c2.3 0 4.3-1.4 4.3-4.4 0-2.9-1.8-4.4-4.3-4.4h-1.7v2.3c0 2.6-2.2 4.7-4.8 4.7H8.2v2.4c0 3.6 1.8 5.1 3.9 5.1zm1.5-1.5c-.5 0-.9-.4-.9-.9s.4-.9.9-.9.9.4.9.9-.4.9-.9.9z" />
            </svg>
            <span>Python</span>
          </div>

          {/* FastAPI */}
          <div className="brand-item">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15v-4H8l5-7v4h3l-5 7z" />
            </svg>
            <span>FastAPI</span>
          </div>

          {/* Docker */}
          <div className="brand-item">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M13.9 11.4h1.8v1.8h-1.8v-1.8zm-2.4 0h1.8v1.8h-1.8v-1.8zm-2.4 0h1.8v1.8H9.1v-1.8zm-2.4 0h1.8v1.8H6.7v-1.8zm7.2-2.4h1.8v1.8h-1.8V9zm-2.4 0h1.8v1.8h-1.8V9zm-2.4 0h1.8v1.8H9.1V9zm4.8-2.4h1.8v1.8h-1.8V6.6zm7.8 7.3c-.6-.4-1.8-.6-2.9-.1-.2-.8-.8-1.5-1.4-1.9-.3-.2-.7-.4-1.1-.5l-.3-.1-.2.3c-.4.5-.6 1.1-.6 1.7 0 .3 0 .6.1.9-.9.5-2.2.4-3 .1H1.5C.7 15 0 15.8 0 16.7c0 3.5 2.7 6.3 6.1 6.3 4.8 0 8.8-3.3 9.7-7.7 1.1-.1 3.3.1 4.7 1.8.3-.7.2-1.8-.7-2.6z" />
            </svg>
            <span>Docker</span>
          </div>

          {/* React */}
          <div className="brand-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(30 12 12)" />
              <ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(90 12 12)" />
              <ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(150 12 12)" />
              <circle cx="12" cy="12" r="1.5" fill="currentColor" />
            </svg>
            <span>React</span>
          </div>
        </div>
      </div>
    </div>
  )
}
