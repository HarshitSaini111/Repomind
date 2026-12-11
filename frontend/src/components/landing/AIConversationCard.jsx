import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Sparkles, FileCode } from 'lucide-react'

const SCENARIOS = [
  {
    question: 'How does authentication work?',
    preview: 'Authentication lives in auth/jwt.service.ts — tokens are signed with HS256 and verified by middleware...',
    file: 'auth/jwt.service.ts',
    lines: 'L48–72',
  },
  {
    question: 'Where are API routes defined?',
    preview: 'REST endpoints are registered in api/router.py across user, auth, and billing controllers...',
    file: 'api/router.py',
    lines: 'L12–45',
  },
  {
    question: 'How is data persisted?',
    preview: 'SQLAlchemy database schemas live in models/ with declarative relations and migrations...',
    file: 'models/user.py',
    lines: 'L20–64',
  },
]

export default function AIConversationCard({ style = {}, className = '' }) {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % SCENARIOS.length)
    }, 4500)
    return () => clearInterval(timer)
  }, [])

  const current = SCENARIOS[index]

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
          <Sparkles size={13} />
        </div>
        <span className="text-[12.5px] font-semibold text-text-primary/90 tracking-wide">
          Live Repository Chat
        </span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={index}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.35 }}
        >
          {/* User bubble */}
          <div className="flex justify-end mb-2.5 select-none">
            <div className="max-w-[90%] px-2.5 py-1.5 rounded-[12px] rounded-br-[2px] bg-accent/15 border border-accent/25 text-[11px] text-text-primary">
              {current.question}
            </div>
          </div>

          {/* AI Preview */}
          <div className="text-[11px] leading-[1.45] text-text-secondary/85 line-clamp-2 mb-2.5 select-none min-h-[32px]">
            {current.preview}
          </div>

          {/* Citation chip + live dots */}
          <div className="flex items-center justify-between select-none">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-accent/25 bg-accent/10 text-accent text-[10px] font-jetbrains-mono">
              <FileCode size={10} />
              <span className="truncate max-w-[100px]">{current.file}</span>
              <span className="text-accent-soft opacity-75">{current.lines}</span>
            </div>

            {/* 3 pulsing dots */}
            <div className="flex items-center gap-1">
              <span className="w-1 h-1 rounded-full bg-accent/60 animate-pulse" />
              <span className="w-1 h-1 rounded-full bg-accent/60 animate-pulse [animation-delay:200ms]" />
              <span className="w-1 h-1 rounded-full bg-accent/60 animate-pulse [animation-delay:400ms]" />
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
