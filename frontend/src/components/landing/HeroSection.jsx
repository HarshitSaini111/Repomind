import { motion } from 'framer-motion'
import { ArrowRight, Sparkles } from 'lucide-react'
import CosmicBackground from './CosmicBackground.jsx'
import Navbar from './Navbar.jsx'
import CardStage from './CardStage.jsx'
import GradientText from '../common/GradientText.jsx'

export default function HeroSection({ onOpenModal }) {
  return (
    <section className="relative min-h-screen flex flex-col justify-between overflow-hidden bg-bg-primary">
      {/* Cosmic Background (11 layers) */}
      <CosmicBackground variant="hero" />

      {/* Top Navigation */}
      <Navbar onOpenModal={onOpenModal} />

      {/* Hero Content */}
      <div className="relative z-20 flex-1 flex flex-col items-center justify-start text-center w-full pt-8 pb-12 sm:pt-12 sm:pb-16">
        {/* Top Text Block - Restricted to 760px for elegant typography */}
        <div className="w-full max-w-[760px] mx-auto px-4 flex flex-col items-center text-center">
          {/* Subtle pill tag */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-accent/30 bg-accent/[0.08] backdrop-blur-md mb-5 shadow-[0_0_20px_rgba(0,216,246,0.15)]"
          >
            <Sparkles size={13} className="text-accent animate-pulse" />
            <span className="text-xs font-semibold text-accent-soft tracking-wide">
              Next-Gen Repository Intelligence
            </span>
          </motion.div>

          {/* Hero Heading */}
          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="font-light tracking-[-0.02em] leading-[1.12] text-text-primary text-[42px] sm:text-[54px] md:text-[68px] lg:text-[76px]"
          >
            Talk to Your{' '}
            <GradientText className="font-normal">
              Entire Codebase.
            </GradientText>
          </motion.h1>

          {/* Subtitle - exactly 2 centered lines */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.3 }}
            className="mt-4 sm:mt-5 text-[15px] sm:text-base leading-[1.55] text-text-secondary/80 max-w-[480px] mx-auto font-normal"
          >
            Understand any GitHub repository through intelligent conversations. Explore files, trace code, and get answers backed by actual source code.
          </motion.p>

          {/* CTA Pill Button */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.45 }}
            className="mt-7 sm:mt-8 flex flex-col items-center gap-2.5"
          >
            <button
              onClick={onOpenModal}
              className="group relative h-[52px] pl-6 pr-2 rounded-full glass-card-tier1 glass-border border border-white/20 bg-white/[0.08] hover:bg-white/[0.12] hover:border-accent/40 transition-all duration-300 flex items-center gap-4 cursor-pointer shadow-[0_10px_35px_rgba(0,216,246,0.2)]"
            >
              <span className="text-sm font-semibold text-text-primary tracking-wide">
                Connect Repository
              </span>
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-accent to-accent-soft flex items-center justify-center text-white shadow-[0_0_15px_rgba(0,216,246,0.4)] group-hover:scale-105 transition-transform duration-200">
                <ArrowRight size={17} />
              </div>
            </button>

            {/* Micro trust line */}
            <div className="flex items-center gap-2 text-[11px] text-text-muted mt-1 select-none">
              <span>Public GitHub repositories</span>
              <span className="opacity-40">•</span>
              <span>Source-linked answers</span>
              <span className="opacity-40">•</span>
              <span>AI-powered code understanding</span>
            </div>
          </motion.div>
        </div>

        {/* Floating Cards Stage - Spans the wide viewport */}
        <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 mt-8 lg:mt-12">
          <CardStage />
        </div>
      </div>
    </section>
  )
}
