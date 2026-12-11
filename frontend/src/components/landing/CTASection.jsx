import { motion } from 'framer-motion'
import { ArrowRight, Sparkles } from 'lucide-react'
import GradientText from '../common/GradientText.jsx'

export default function CTASection({ onOpenModal }) {
  return (
    <section className="relative py-14 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto z-10">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 30 }}
        whileInView={{ opacity: 1, scale: 1, y: 0 }}
        viewport={{ once: true, margin: '-50px' }}
        transition={{ duration: 0.7 }}
        className="relative rounded-3xl glass-card-tier1 glass-border p-6 sm:p-10 text-center overflow-hidden border border-white/20 shadow-[0_25px_90px_rgba(0,0,0,0.85)] bg-white/[0.04]"
      >
        {/* Glow ambient background inside card */}
        <div
          className="absolute -top-24 left-1/2 -translate-x-1/2 w-[500px] h-[240px] rounded-full pointer-events-none opacity-40 blur-[90px]"
          style={{ background: 'radial-gradient(circle, #f43f5e 0%, #be123c 40%, transparent 70%)' }}
        />

        <div className="relative z-10 max-w-2xl mx-auto flex flex-col items-center">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-accent/20 to-accent-soft/10 border border-accent/30 flex items-center justify-center text-accent mb-6 shadow-[0_0_24px_rgba(244,63,94,0.35)]">
            <Sparkles size={24} />
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-light text-text-primary tracking-tight leading-tight">
            Ready to explore your <br className="hidden sm:inline" />
            <GradientText className="font-normal">codebase with AI?</GradientText>
          </h2>

          <p className="mt-4 text-sm sm:text-base text-text-secondary max-w-lg mx-auto leading-relaxed">
            Connect any public repository in seconds. Trace files, analyze dependencies, and converse with source-grounded precision.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center gap-4">
            <button
              onClick={onOpenModal}
              className="h-[52px] px-8 rounded-full btn-primary flex items-center justify-center gap-2.5 text-sm font-semibold shadow-[0_4px_30px_rgba(244,63,94,0.45)] cursor-pointer hover:scale-[1.03] transition-transform"
            >
              <span>Connect Repository</span>
              <ArrowRight size={16} />
            </button>
          </div>

          <p className="mt-5 text-[11px] text-text-muted font-medium">
            Zero configuration required · Instant repository analysis · Source-grounded accuracy
          </p>
        </div>
      </motion.div>
    </section>
  )
}
