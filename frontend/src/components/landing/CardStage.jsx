import { motion } from 'framer-motion'
import RepositoryFilesCard from './RepositoryFilesCard.jsx'
import IndexingProgressCard from './IndexingProgressCard.jsx'
import RepositoryOverviewCard from './RepositoryOverviewCard.jsx'
import CodeModulesCard from './CodeModulesCard.jsx'
import AIConversationCard from './AIConversationCard.jsx'
import TiltCard from '../common/TiltCard.jsx'

export default function CardStage() {
  return (
    <div className="relative w-full max-w-[1240px] mx-auto min-h-[460px] flex items-center justify-center select-none py-2">
      {/* 1. Wide glass band (Tier 3) behind center card */}
      <div
        className="absolute hidden md:block w-[720px] max-w-[85vw] h-[250px] rounded-[28px] pointer-events-none -z-10"
        style={{
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          background: 'linear-gradient(160deg, rgba(255, 255, 255, 0.035), rgba(255, 255, 255, 0.01)), rgba(14, 5, 12, 0.55)',
          border: '1px solid rgba(255, 255, 255, 0.06)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          boxShadow: '0 25px 80px rgba(0, 0, 0, 0.55), 0 0 50px rgba(244, 63, 94, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
        }}
      />

      {/* 2. Sleek Floating Depth Indicators */}
      <div
        className="hidden xl:flex absolute left-1/2 -translate-x-[360px] bottom-[10px] items-center gap-2 px-3.5 py-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] text-[11px] font-medium text-text-secondary/70 backdrop-blur-md pointer-events-none -z-10"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
        Deep Code Analysis
      </div>

      <div
        className="hidden xl:flex absolute right-1/2 translate-x-[360px] bottom-[10px] items-center gap-2 px-3.5 py-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] text-[11px] font-medium text-text-secondary/70 backdrop-blur-md pointer-events-none -z-10"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
        Source-Linked Citations
      </div>

      {/* 3. Three-Column Card Layout with 3D Tilt Motion */}
      <div className="w-full relative flex flex-col lg:flex-row items-center justify-between gap-6 lg:gap-8 min-h-[440px]">
        {/* LEFT COLUMN: 2 Stacked Cards (RepositoryFiles + IndexingProgress) */}
        <div className="hidden lg:flex w-[240px] flex-shrink-0 flex-col gap-6 z-10">
          {/* Left Top: RepositoryFilesCard */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.55 }}
          >
            <div
              className="animate-float"
              style={{ animationDuration: '7.5s', animationDelay: '0.2s' }}
            >
              <TiltCard maxTilt={6}>
                <RepositoryFilesCard />
              </TiltCard>
            </div>
          </motion.div>

          {/* Left Bottom: IndexingProgressCard */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.65 }}
          >
            <div
              className="animate-float"
              style={{ animationDuration: '8.8s', animationDelay: '1.8s' }}
            >
              <TiltCard maxTilt={6}>
                <IndexingProgressCard />
              </TiltCard>
            </div>
          </motion.div>
        </div>

        {/* CENTER COLUMN: RepositoryOverviewCard (Brightest Anchor Card) */}
        <div className="w-full max-w-[420px] flex-1 flex items-center justify-center z-20 mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.45 }}
            className="w-full flex justify-center"
          >
            <div
              className="w-full animate-float-sm"
              style={{ animationDuration: '6.8s', animationDelay: '0s' }}
            >
              <TiltCard maxTilt={5}>
                <RepositoryOverviewCard />
              </TiltCard>
            </div>
          </motion.div>
        </div>

        {/* RIGHT COLUMN: 2 Stacked Cards (CodeModules + AIConversation) */}
        <div className="hidden lg:flex w-[240px] flex-shrink-0 flex-col gap-6 z-10">
          {/* Right Top: CodeModulesCard */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.6 }}
          >
            <div
              className="animate-float"
              style={{ animationDuration: '8.2s', animationDelay: '2.5s' }}
            >
              <TiltCard maxTilt={6}>
                <CodeModulesCard />
              </TiltCard>
            </div>
          </motion.div>

          {/* Right Bottom: AIConversationCard */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.7 }}
          >
            <div
              className="animate-float"
              style={{ animationDuration: '7.2s', animationDelay: '1.1s' }}
            >
              <TiltCard maxTilt={6}>
                <AIConversationCard />
              </TiltCard>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
