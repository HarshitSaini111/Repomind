import { useState, useEffect } from 'react'
import {
  FileCode2,
  Database,
  Code2,
  Package,
  GitBranch,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  Sparkles,
  FolderOpen,
  Compass,
  Layers,
  MessageSquare,
  ArrowRight,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { getOverview } from '../../services/api.js'

const LANG_COLORS = [
  'bg-rose-500',
  'bg-pink-400',
  'bg-sky-400',
  'bg-emerald-400',
  'bg-amber-400',
  'bg-purple-400',
]

export default function OverviewPanel({ repoId, onOpenFile, onSwitchModule }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(null)

  const loadOverview = async (refresh = false) => {
    if (refresh) setRefreshing(true)
    else setLoading(true)
    setError(null)
    try {
      const res = await getOverview(repoId, refresh)
      setData(res.data)
    } catch (err) {
      setError(err.message || 'Failed to load repository overview')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    if (repoId) loadOverview(false)
  }, [repoId])

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-text-secondary">
        <Loader2 size={28} className="animate-spin text-accent mb-3" />
        <p className="text-xs font-jetbrains-mono">Analyzing repository architecture & metadata...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="max-w-md w-full rounded-2xl glass-card-tier2 border border-danger/30 p-6 text-center">
          <AlertCircle size={24} className="text-danger mx-auto mb-2" />
          <h3 className="text-sm font-semibold text-white mb-1">Could not load overview</h3>
          <p className="text-xs text-text-secondary mb-4">{error}</p>
          <button
            onClick={() => loadOverview(false)}
            className="px-4 py-2 rounded-full btn-primary text-xs font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  if (!data) return null

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Repository Hero Summary */}
        <div className="rounded-3xl glass-card-tier1 glass-border border border-white/15 bg-[#10050c]/85 p-6 sm:p-7 shadow-xl">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-jetbrains-mono px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300">
                  {data.owner} / {data.name}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-jetbrains-mono px-2.5 py-0.5 rounded-full bg-white/[0.05] border border-white/10 text-text-secondary">
                  <GitBranch size={11} className="text-accent" />
                  {data.default_branch || 'main'}
                </span>
                {data.architecture_pattern && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-jetbrains-mono px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300">
                    <Layers size={11} />
                    {data.architecture_pattern}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-light text-white tracking-tight">
                {data.name} <span className="text-text-secondary font-normal text-lg">Overview</span>
              </h1>
              {data.description && (
                <p className="text-xs sm:text-sm text-text-secondary max-w-3xl leading-relaxed">
                  {data.description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                onClick={() => loadOverview(true)}
                disabled={refreshing}
                className="px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-white/85 flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={13} className={refreshing ? 'animate-spin text-accent' : 'text-accent'} />
                <span>Refresh Summary</span>
              </button>
              <a
                href={data.github_url}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-white/85 flex items-center gap-1.5 transition-all"
              >
                <span>GitHub Repo</span>
                <ExternalLink size={12} />
              </a>
              <button
                onClick={() => onSwitchModule('chat')}
                className="px-4 py-2 rounded-xl btn-primary text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <MessageSquare size={13} />
                <span>Ask AI</span>
              </button>
            </div>
          </div>

          {/* 4 KPI Cards */}
          <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10">
              <div className="flex items-center justify-between text-xs text-text-secondary mb-1">
                <span>Indexed Files</span>
                <FileCode2 size={14} className="text-accent" />
              </div>
              <div className="text-2xl font-semibold text-white font-jetbrains-mono">{data.indexed_files}</div>
            </div>
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10">
              <div className="flex items-center justify-between text-xs text-text-secondary mb-1">
                <span>Code Chunks</span>
                <Database size={14} className="text-accent" />
              </div>
              <div className="text-2xl font-semibold text-white font-jetbrains-mono">{data.total_chunks}</div>
            </div>
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10">
              <div className="flex items-center justify-between text-xs text-text-secondary mb-1">
                <span>Languages</span>
                <Code2 size={14} className="text-accent" />
              </div>
              <div className="text-2xl font-semibold text-white font-jetbrains-mono">{data.languages.length}</div>
            </div>
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10">
              <div className="flex items-center justify-between text-xs text-text-secondary mb-1">
                <span>Dependencies</span>
                <Package size={14} className="text-accent" />
              </div>
              <div className="text-2xl font-semibold text-white font-jetbrains-mono">
                {data.dependencies_summary?.total_external ?? 0}
              </div>
            </div>
          </div>
        </div>

        {/* Summary & Confirmed vs Inferred Facts */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-3xl glass-card-tier2 border border-white/10 p-6 space-y-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent-soft font-jetbrains-mono mb-2">
                <Sparkles size={13} />
                <span>Repository Summary</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">{data.repository_summary}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/10">
              <div>
                <h3 className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5 mb-2 font-jetbrains-mono">
                  <CheckCircle2 size={13} />
                  <span>Confirmed in Code</span>
                </h3>
                <ul className="space-y-1.5 text-xs text-text-secondary">
                  {data.confirmed_facts.map((fact, idx) => (
                    <li key={idx} className="flex items-start gap-2 leading-relaxed">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                      <span>{fact}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-amber-300 flex items-center gap-1.5 mb-2 font-jetbrains-mono">
                  <Compass size={13} />
                  <span>Inferred Architecture</span>
                </h3>
                <ul className="space-y-1.5 text-xs text-text-secondary">
                  {data.inferred_architecture.map((inf, idx) => (
                    <li key={idx} className="flex items-start gap-2 leading-relaxed">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                      <span>{inf}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Languages & Frameworks */}
          <div className="lg:col-span-5 rounded-3xl glass-card-tier2 border border-white/10 p-6 space-y-5">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white/80 font-jetbrains-mono mb-3">
                Languages
              </h3>
              {data.languages.length > 0 && (
                <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-white/5 mb-3">
                  {data.languages.slice(0, 6).map((lang, idx) => (
                    <div
                      key={lang.language}
                      style={{ width: `${Math.max(lang.percentage, 2)}%` }}
                      className={LANG_COLORS[idx % LANG_COLORS.length]}
                      title={`${lang.language}: ${lang.percentage}%`}
                    />
                  ))}
                </div>
              )}
              <div className="space-y-1.5">
                {data.languages.slice(0, 6).map((lang, idx) => (
                  <div key={lang.language} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-white/85 capitalize">
                      <span className={`w-2 h-2 rounded-full ${LANG_COLORS[idx % LANG_COLORS.length]}`} />
                      {lang.language}
                    </span>
                    <span className="font-jetbrains-mono text-text-secondary text-[11px]">
                      {lang.files} files · {lang.percentage}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-white/10">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white/80 font-jetbrains-mono mb-2.5">
                Frameworks & Technologies
              </h3>
              {data.frameworks.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {data.frameworks.map((fw) => (
                    <span
                      key={fw}
                      className="text-[11px] font-jetbrains-mono px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-200"
                    >
                      {fw}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-text-secondary">No explicit framework signatures detected.</p>
              )}
            </div>

            <div className="pt-4 border-t border-white/10 flex items-center justify-between">
              <div className="text-xs text-text-secondary">
                <span className="text-white font-semibold font-jetbrains-mono">
                  {data.dependencies_summary?.runtime_count ?? 0}
                </span>{' '}
                runtime ·{' '}
                <span className="text-white font-semibold font-jetbrains-mono">
                  {data.dependencies_summary?.dev_count ?? 0}
                </span>{' '}
                dev packages
              </div>
              <button
                onClick={() => onSwitchModule('dependencies')}
                className="text-xs text-accent hover:text-accent-soft flex items-center gap-1 cursor-pointer font-medium"
              >
                <span>View Dependencies</span>
                <ArrowRight size={12} />
              </button>
            </div>
          </div>
        </div>

        {/* Entry Points & Important Modules */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-3xl glass-card-tier2 border border-white/10 p-6">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white/80 font-jetbrains-mono mb-4">
              Important Entry Points
            </h3>
            {data.entry_points.length === 0 ? (
              <p className="text-xs text-text-secondary">No standard entry point files detected.</p>
            ) : (
              <div className="space-y-2.5">
                {data.entry_points.map((ep) => (
                  <button
                    key={ep.file_path}
                    onClick={() => onOpenFile(ep.file_path)}
                    className="w-full text-left p-3 rounded-xl bg-white/[0.03] hover:bg-rose-500/10 border border-white/10 hover:border-rose-500/30 transition-all cursor-pointer group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-jetbrains-mono text-white group-hover:text-rose-200 truncate">
                        {ep.file_path}
                      </span>
                      <span className="text-[10px] font-jetbrains-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 shrink-0">
                        {ep.kind}
                      </span>
                    </div>
                    <p className="text-[11px] text-text-secondary mt-1">{ep.reason}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 rounded-3xl glass-card-tier2 border border-white/10 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white/80 font-jetbrains-mono">
                Important Modules & Folder Structure
              </h3>
              <button
                onClick={() => onSwitchModule('explorer')}
                className="text-xs text-accent hover:text-accent-soft flex items-center gap-1 cursor-pointer font-medium"
              >
                <span>Open Code Explorer</span>
                <ArrowRight size={12} />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {data.important_modules.map((mod) => (
                <div
                  key={mod.path}
                  className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold text-white font-jetbrains-mono flex items-center gap-1.5 truncate">
                        <FolderOpen size={13} className="text-accent shrink-0" />
                        {mod.path}
                      </span>
                      <span className="text-[10px] font-jetbrains-mono text-text-secondary shrink-0">
                        {mod.file_count} files · {mod.symbol_count} sym
                      </span>
                    </div>
                    <p className="text-[11px] text-text-secondary leading-snug mb-2">{mod.role}</p>
                  </div>
                  <div className="flex flex-wrap gap-1 pt-2 border-t border-white/5">
                    {mod.key_files.slice(0, 3).map((kf) => (
                      <button
                        key={kf}
                        onClick={() => onOpenFile(kf)}
                        className="text-[10px] font-jetbrains-mono px-2 py-0.5 rounded bg-white/[0.04] hover:bg-rose-500/15 text-white/75 hover:text-white border border-white/10 transition-colors cursor-pointer truncate max-w-[160px]"
                      >
                        {kf.split('/').pop()}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
