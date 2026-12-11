import { motion } from 'framer-motion'
import { Link2, BrainCircuit, MessagesSquare, Sparkles } from 'lucide-react'
import GradientText from '../common/GradientText.jsx'

const steps = [
  {
    step: '01',
    title: 'Connect Repository',
    icon: Link2,
    description: 'Provide any public GitHub repository URL. RepoMind securely reads your project, preserves folder hierarchy, and prepares files for instant inspection.',
  },
  {
    step: '02',
    title: 'Understand & Map',
    icon: BrainCircuit,
    description: 'RepoMind parses your repository structure, indexes symbols, functions, and cross-file dependencies to build an intelligent map of your codebase.',
  },
  {
    step: '03',
    title: 'Converse & Trace',
    icon: MessagesSquare,
    description: 'Ask complex architectural questions, trace data flow, or explore API routes. Receive clear explanations backed by clickable source code line citations.',
  },
]

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="relative pt-6 pb-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto z-10">
      {/* Section Header */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.7 }}
        className="text-center max-w-2xl mx-auto mb-10"
      >
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-accent/20 bg-accent/[0.06] mb-3">
          <Sparkles size={12} className="text-accent" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-accent-soft font-jetbrains-mono">
            Architecture & Pipeline
          </span>
        </div>
        <h2 className="text-3xl sm:text-4xl md:text-5xl font-light text-text-primary tracking-tight">
          How <GradientText className="font-normal">RepoMind</GradientText> Works
        </h2>
        <p className="mt-4 text-sm sm:text-base text-text-secondary leading-relaxed">
          From a raw GitHub URL to deep codebase comprehension in three streamlined steps.
        </p>
      </motion.div>

      {/* Steps Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
        {steps.map((item, idx) => {
          const Icon = item.icon
          return (
            <motion.div
              key={item.step}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.65, delay: idx * 0.15 }}
              whileHover={{ y: -6, transition: { duration: 0.25 } }}
              className="relative flex flex-col group cursor-default"
            >
              {/* Connector line for desktop between cards */}
              {idx < steps.length - 1 && (
                <div
                  className="hidden md:block absolute top-[45px] left-[calc(100%-16px)] w-[32px] h-[1px] -z-0 overflow-hidden"
                  style={{
                    background: 'linear-gradient(90deg, rgba(6,182,212,0.5), rgba(99,102,241,0.2))',
                  }}
                >
                  <div
                    className="w-1.5 h-1.5 rounded-full bg-accent shadow-[0_0_8px_#f43f5e]"
                    style={{
                      position: 'absolute',
                      top: '-2px',
                      animation: 'dot-travel 3s ease-in-out infinite',
                    }}
                  />
                </div>
              )}

              {/* Step Card */}
              <div className="glass-card-tier2 glass-border p-8 rounded-3xl h-full flex flex-col justify-between group-hover:border-accent/40 group-hover:shadow-[0_12px_40px_rgba(6,182,212,0.2)] transition-all duration-300 bg-white/[0.03]">
                <div>
                  {/* Top row: step number + icon */}
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-[32px] font-light text-accent-soft font-jetbrains-mono tracking-tight">
                      {item.step}
                    </span>
                    <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-accent shadow-inner group-hover:scale-110 group-hover:bg-accent/10 transition-all duration-300">
                      <Icon size={22} />
                    </div>
                  </div>

                  <h3 className="text-xl font-semibold text-text-primary mb-3 group-hover:text-accent-pale transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="mt-8 pt-4 border-t border-white/5 flex items-center justify-between text-[11px] text-text-secondary/60 font-jetbrains-mono">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                    <span>Stage {idx + 1} of 3</span>
                  </div>
                  <span className="text-accent/60 opacity-0 group-hover:opacity-100 transition-opacity">
                    Active Pipeline
                  </span>
                </div>
              </div>
            </motion.div>
          )
        })}
      </div>
    </section>
  )
}
