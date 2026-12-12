import { useState } from 'react'
import { motion } from 'framer-motion'
import { Search, Database, FileCode, FolderTree, Zap, ShieldCheck, Sparkles } from 'lucide-react'
import GradientText from '../common/GradientText.jsx'

const features = [
  {
    icon: Search,
    title: 'Semantic Code Search',
    description: 'Query your codebase in natural English. Find functions, logic, and design patterns even if you do not know the exact variable names or method signatures.',
  },
  {
    icon: Database,
    title: 'Precision Code Retrieval',
    description: 'Combines conceptual semantic search with exact symbol lookup so you can find anything from high-level architecture down to specific variable definitions.',
  },
  {
    icon: FileCode,
    title: 'Precise Line Citations',
    description: 'Every answer is grounded in actual source files with clickable citation chips pointing to the exact line ranges where the logic lives.',
  },
  {
    icon: FolderTree,
    title: 'Live File Tree & Inspector',
    description: 'Browse the repository tree alongside the conversation. Click any file or citation to review syntax-highlighted code in an integrated split-view inspector.',
  },
  {
    icon: Zap,
    title: 'Deep Context Intelligence',
    description: 'State-of-the-art AI engineered specifically for complex software systems, delivering rapid multi-file comprehension and instant answers.',
  },
  {
    icon: ShieldCheck,
    title: 'Read-Only by Design',
    description: 'Repositories are downloaded as archives, read and parsed — never built, installed or run. The archive is deleted as soon as indexing finishes.',
  },
]

function FeatureCard({ feat, idx }) {
  const Icon = feat.icon
  const [mousePos, setMousePos] = useState({ x: 50, y: 50 })
  const [isHovered, setIsHovered] = useState(false)

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const y = ((e.clientY - rect.top) / rect.height) * 100
    setMousePos({ x, y })
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 35 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.6, delay: idx * 0.1 }}
      whileHover={{ y: -5, transition: { duration: 0.25 } }}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="relative glass-card-tier2 glass-border p-7 rounded-3xl transition-all duration-300 group flex flex-col justify-between overflow-hidden bg-white/[0.025] hover:border-accent/40 hover:shadow-[0_16px_50px_rgba(244,63,94,0.2)]"
    >
      {/* Interactive cursor spotlight inside card */}
      {isHovered && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-300"
          style={{
            background: `radial-gradient(280px circle at ${mousePos.x}% ${mousePos.y}%, rgba(244, 63, 94, 0.18) 0%, transparent 80%)`,
          }}
        />
      )}

      <div className="relative z-10">
        <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-accent mb-6 group-hover:scale-110 group-hover:bg-accent/10 transition-all duration-300">
          <Icon size={22} className="text-accent-soft" />
        </div>
        <h3 className="text-base font-semibold text-text-primary mb-2.5 group-hover:text-accent-pale transition-colors">
          {feat.title}
        </h3>
        <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
          {feat.description}
        </p>
      </div>

      <div className="relative z-10 mt-6 pt-4 border-t border-white/5 flex items-center justify-between text-[11px] text-accent/80 font-medium">
        <span>Source-grounded accuracy</span>
        <span className="group-hover:translate-x-1 transition-transform text-accent">→</span>
      </div>
    </motion.div>
  )
}

export default function FeaturesSection() {
  return (
    <section id="features" className="relative py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto z-10">
      {/* Header */}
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
            Engineered for Developers
          </span>
        </div>
        <h2 className="text-3xl sm:text-4xl md:text-5xl font-light text-text-primary tracking-tight">
          Everything You Need to <GradientText className="font-normal">Navigate Code</GradientText>
        </h2>
        <p className="mt-4 text-sm sm:text-base text-text-secondary leading-relaxed">
          Built with cutting-edge LLMs and retrieval infrastructure designed specifically for complex codebases.
        </p>
      </motion.div>

      {/* 3x2 Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {features.map((feat, idx) => (
          <FeatureCard key={feat.title} feat={feat} idx={idx} />
        ))}
      </div>
    </section>
  )
}
