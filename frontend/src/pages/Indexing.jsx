import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { AlertCircle, RefreshCw, ArrowRight, Database, FileText, CheckCircle2, ChevronLeft } from 'lucide-react'
import CosmicBackground from '../components/landing/CosmicBackground.jsx'
import RepoHeaderCard from '../components/repository/RepoHeaderCard.jsx'
import StageList, { getStageNumber } from '../components/repository/StageList.jsx'
import GlassCard from '../components/common/GlassCard.jsx'
import PillButton from '../components/common/PillButton.jsx'
import { getStatus, getRepository } from '../services/api.js'
import { useRepo } from '../context/RepoContext.jsx'

export default function Indexing() {
  const { repoId } = useParams()
  const navigate = useNavigate()
  const { setCurrentRepo } = useRepo()

  const [statusData, setStatusData] = useState(null)
  const [repoData, setRepoData] = useState(null)
  const [error, setError] = useState(null)
  const [pollingActive, setPollingActive] = useState(true)

  const timerRef = useRef(null)
  const navigatedRef = useRef(false)

  // Fetch status function
  const fetchStatus = async () => {
    try {
      const res = await getStatus(repoId)
      setStatusData(res.data)

      if (res.data?.status === 'completed' && !navigatedRef.current) {
        navigatedRef.current = true
        setPollingActive(false)
        // Auto-navigate to /workspace/:repoId on completion with 600ms delay
        setTimeout(() => {
          navigate(`/workspace/${repoId}`)
        }, 600)
      } else if (res.data?.status === 'failed') {
        setPollingActive(false)
        setError(res.data?.error_message || 'Indexing failed. Please check repository availability.')
      }
    } catch (err) {
      setError(err.message || 'Failed to check status')
    }
  }

  // Fetch full repo details
  useEffect(() => {
    getRepository(repoId)
      .then((res) => {
        setRepoData(res.data)
        setCurrentRepo(res.data)
      })
      .catch(() => {
        // Fallback to whatever status endpoint returns
      })
  }, [repoId, setCurrentRepo])

  // Poll status every 1500ms
  useEffect(() => {
    if (!pollingActive) return

    fetchStatus()
    timerRef.current = setInterval(fetchStatus, 1500)

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [repoId, pollingActive])

  // Calculate percentage based on stage or chunks
  const currentStatus = statusData?.status || 'fetching'
  const isFailed = currentStatus === 'failed' || Boolean(error)
  const stageNum = getStageNumber(currentStatus)
  const percent = currentStatus === 'completed' ? 100 : Math.min(Math.round((stageNum / 7) * 100), 95)

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary relative overflow-hidden py-8 sm:py-12 px-4 sm:px-6 lg:px-8 selection:bg-accent selection:text-white">
      {/* Simple Cosmic Background (chat variant - no planet) */}
      <CosmicBackground variant="chat" />

      <div className="relative z-10 max-w-4xl mx-auto space-y-6">
        {/* Back navigation */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 text-xs text-text-secondary hover:text-text-primary bg-white/[0.04] hover:bg-white/[0.08] px-3 py-1.5 rounded-full transition-colors font-medium border border-white/10"
          >
            <ChevronLeft size={14} />
            <span>Back to Home</span>
          </button>

          <span className="text-xs font-jetbrains-mono text-text-secondary/70">
            ID: {repoId?.slice(0, 8)}...
          </span>
        </div>

        {/* Repository Header Card (Tier 1) */}
        <RepoHeaderCard repo={repoData} statusData={statusData} />

        {/* Progress & Stage Section */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Progress Card (Tier 2) */}
          <GlassCard tier={2} className="p-6 md:col-span-1 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider font-jetbrains-mono">
                  Overall Progress
                </span>
                <span className="text-2xl font-bold font-jetbrains-mono text-accent-soft">
                  {percent}%
                </span>
              </div>

              {/* Animated Progress Bar */}
              <div className="h-2 w-full bg-white/[0.08] rounded-full overflow-hidden p-[1px] mb-6">
                <motion.div
                  initial={{ width: '5%' }}
                  animate={{ width: `${percent}%` }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                  className="h-full rounded-full bg-gradient-to-r from-accent to-accent-soft shadow-[0_0_12px_rgba(244,63,94,0.8)]"
                />
              </div>

              {/* Stats Chips */}
              <div className="space-y-3 font-jetbrains-mono">
                <div className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
                  <span className="text-text-secondary flex items-center gap-2">
                    <FileText size={13} className="text-accent-soft" />
                    Files Processed
                  </span>
                  <span className="text-text-primary font-semibold">
                    {statusData?.indexed_files ?? statusData?.total_files ?? '—'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
                  <span className="text-text-secondary flex items-center gap-2">
                    <Database size={13} className="text-accent-soft" />
                    Symbols Mapped
                  </span>
                  <span className="text-text-primary font-semibold">
                    {statusData?.total_chunks ?? '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Status note */}
            <div className="pt-6 border-t border-white/5 mt-6">
              <p className="text-[11px] text-text-secondary/70 leading-relaxed">
                Semantic indexing preserves function scopes, class definitions, and architecture boundaries accurately.
              </p>
            </div>
          </GlassCard>

          {/* Stages List (Tier 2) */}
          <GlassCard tier={2} className="p-6 md:col-span-2">
            <h2 className="text-sm font-semibold text-text-primary mb-6 flex items-center justify-between">
              <span>Pipeline Stages</span>
              <span className="text-xs font-normal text-text-secondary font-jetbrains-mono">
                {currentStatus === 'completed' ? 'All stages completed' : 'Processing sequential pipeline'}
              </span>
            </h2>

            <StageList currentStatus={currentStatus} isFailed={isFailed} />

            {/* Error banner if failed */}
            {isFailed && (
              <div className="mt-6 p-4 rounded-xl bg-danger/10 border border-danger/25 text-danger flex items-start justify-between gap-3 animate-in fade-in">
                <div className="flex items-start gap-2.5">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-semibold">Indexing encountered an issue</h4>
                    <p className="text-xs opacity-90 mt-0.5 leading-relaxed">
                      {error || statusData?.error_message || 'Could not complete repository processing.'}
                    </p>
                  </div>
                </div>

                <PillButton
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setError(null)
                    setPollingActive(true)
                  }}
                  icon={RefreshCw}
                  className="shrink-0 text-danger border-danger/30 hover:border-danger/60"
                >
                  Retry
                </PillButton>
              </div>
            )}

            {/* Completed button fallback if navigation was delayed */}
            {currentStatus === 'completed' && (
              <div className="mt-6 pt-4 border-t border-white/5 flex justify-end">
                <button
                  onClick={() => navigate(`/workspace/${repoId}`)}
                  className="btn-primary text-xs font-semibold px-5 py-2.5 rounded-full flex items-center gap-2 cursor-pointer"
                >
                  <span>Open Workspace</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            )}
          </GlassCard>
        </div>
      </div>
    </div>
  )
}
