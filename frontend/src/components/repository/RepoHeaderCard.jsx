import { GitBranch, FolderGit2, Calendar, FileText, Database } from 'lucide-react'
import GlassCard from '../common/GlassCard.jsx'
import StatusDot from '../common/StatusDot.jsx'

export default function RepoHeaderCard({ repo, statusData }) {
  const owner = repo?.owner || statusData?.owner || 'Repository'
  const name = repo?.name || statusData?.name || 'Loading...'
  const description = repo?.description || statusData?.description || 'Public GitHub repository'
  const branch = repo?.default_branch || statusData?.default_branch || 'main'
  const status = statusData?.status || repo?.status || 'fetching'

  const isCompleted = status === 'completed'
  const isFailed = status === 'failed'

  const initial = (owner[0] || 'R').toUpperCase()

  return (
    <GlassCard tier={1} className="p-6 sm:p-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        {/* Left: Avatar & Info */}
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-accent to-accent-soft flex items-center justify-center text-white text-2xl font-bold shadow-[0_0_20px_rgba(244,63,94,0.35)] shrink-0">
            {initial}
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-semibold text-text-primary tracking-tight">
                {owner} <span className="text-text-secondary/60">/</span> {name}
              </h1>

              {/* Status pill */}
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider ${
                  isCompleted
                    ? 'bg-success/10 text-success border border-success/30'
                    : isFailed
                    ? 'bg-danger/10 text-danger border border-danger/30'
                    : 'bg-accent/15 text-accent-soft border border-accent/30'
                }`}
              >
                <StatusDot
                  status={isCompleted ? 'online' : isFailed ? 'error' : 'indexed'}
                  pulse={!isCompleted && !isFailed}
                  size="sm"
                />
                <span>{isCompleted ? 'Ready' : isFailed ? 'Failed' : 'Indexing'}</span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-text-secondary mt-1 max-w-2xl line-clamp-2">
              {description}
            </p>

            {/* Chips */}
            <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-text-secondary/80 font-jetbrains-mono">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/[0.04] border border-white/10">
                <GitBranch size={12} className="text-accent-soft" />
                <span>{branch}</span>
              </div>

              {(statusData?.total_files || repo?.total_files) && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/[0.04] border border-white/10">
                  <FileText size={12} className="text-accent-soft" />
                  <span>{statusData?.total_files || repo?.total_files} files</span>
                </div>
              )}

              {(statusData?.total_chunks || repo?.total_chunks) && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/[0.04] border border-white/10">
                  <Database size={12} className="text-accent-soft" />
                  <span>{statusData?.total_chunks || repo?.total_chunks} symbols</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </GlassCard>
  )
}
