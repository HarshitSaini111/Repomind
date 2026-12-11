import { useState } from 'react'
import {
  SearchCode,
  Sparkles,
  FileCode,
  GitCommitHorizontal,
  AlertTriangle,
  CheckCircle2,
  Compass,
  Loader2,
  Box,
  ArrowRight,
} from 'lucide-react'
import { investigateRepo } from '../../services/api.js'

const STARTER_INVESTIGATIONS = [
  'Explain the complete authentication and login flow.',
  'How does the frontend communicate with the backend API?',
  'Trace how a request moves from route handler to database persistence.',
  'How does repository indexing and retrieval work?',
]

export default function InvestigatePanel({ repoId, files = [], onOpenCitation }) {
  const [question, setQuestion] = useState('')
  const [focusFile, setFocusFile] = useState('')
  const [loading, setLoading] = useState(false)
  const [report, setReport] = useState(null)
  const [error, setError] = useState(null)

  const runInvestigation = async (qText) => {
    const query = (qText ?? question).trim()
    if (!query || loading) return
    setQuestion(query)
    setLoading(true)
    setError(null)
    try {
      const res = await investigateRepo(repoId, query, focusFile || null)
      setReport(res.data)
    } catch (err) {
      setError(err.message || 'Investigation failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Query Card */}
        <div className="rounded-3xl glass-card-tier1 glass-border border border-white/15 bg-[#10050c]/85 p-6 shadow-xl">
          <div className="flex items-center gap-2 text-xs font-jetbrains-mono text-accent-soft uppercase tracking-wider mb-2">
            <SearchCode size={14} />
            <span>Controlled Multi-File Investigation (Read-Only)</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-light text-white">
            Investigate how features work across the codebase
          </h2>
          <p className="text-xs text-text-secondary mt-1">
            Retrieves relevant code chunks, inspects imports and symbols, and distinguishes confirmed execution links from inferred steps.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              runInvestigation()
            }}
            className="mt-4 space-y-3"
          >
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g. Explain the complete login flow from UI to database..."
                className="flex-1 px-4 py-3 rounded-xl bg-white/[0.04] border border-white/15 focus:border-accent/60 text-xs sm:text-sm text-white placeholder-white/40 outline-none"
              />
              <select
                value={focusFile}
                onChange={(e) => setFocusFile(e.target.value)}
                className="sm:w-60 px-3 py-3 rounded-xl bg-[#150713] border border-white/15 text-xs font-jetbrains-mono text-white/85 outline-none"
              >
                <option value="">All files (auto-discover)</option>
                {files.slice(0, 200).map((f) => {
                  const p = f.file_path || f
                  return (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  )
                })}
              </select>
              <button
                type="submit"
                disabled={loading || !question.trim()}
                className="px-6 py-3 rounded-xl btn-primary text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
              >
                {loading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                <span>{loading ? 'Investigating...' : 'Investigate'}</span>
              </button>
            </div>
          </form>

          {/* Suggested Prompts */}
          <div className="mt-4 flex flex-wrap gap-2">
            {STARTER_INVESTIGATIONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => runInvestigation(item)}
                className="text-[11px] px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 text-text-secondary hover:text-white transition-all cursor-pointer"
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-danger/10 border border-danger/30 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Structured Investigation Report */}
        {report && (
          <div className="space-y-5">
            {/* Feature Summary */}
            <div className="rounded-3xl glass-card-tier2 border border-white/10 p-6">
              <h3 className="text-xs font-jetbrains-mono uppercase tracking-wider text-accent-soft mb-2">
                Feature Summary
              </h3>
              <p className="text-sm text-slate-100 leading-relaxed">{report.feature_summary}</p>
            </div>

            {/* Step-by-step Trace */}
            <div className="rounded-3xl glass-card-tier2 border border-white/10 p-6">
              <h3 className="text-xs font-jetbrains-mono uppercase tracking-wider text-white/80 mb-4">
                Step-by-Step Explanation
              </h3>
              {report.steps.length === 0 ? (
                <p className="text-xs text-text-secondary">No execution steps generated.</p>
              ) : (
                <div className="space-y-3">
                  {report.steps.map((step) => (
                    <div
                      key={step.step_number}
                      className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col gap-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="w-6 h-6 rounded-lg bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-jetbrains-mono font-bold flex items-center justify-center">
                            {step.step_number}
                          </span>
                          <span className="text-sm font-semibold text-white">{step.title}</span>
                        </div>
                        <span
                          className={`text-[10px] font-jetbrains-mono px-2 py-0.5 rounded-full inline-flex items-center gap-1 border ${
                            step.confidence === 'confirmed'
                              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                              : 'bg-amber-500/10 text-amber-300 border-amber-500/25'
                          }`}
                        >
                          {step.confidence === 'confirmed' ? <CheckCircle2 size={10} /> : <Compass size={10} />}
                          {step.confidence}
                        </span>
                      </div>

                      <p className="text-xs text-text-secondary leading-relaxed">{step.description}</p>

                      {step.file_path && (
                        <div>
                          <button
                            onClick={() =>
                              onOpenCitation?.({
                                file_path: step.file_path,
                                start_line: step.start_line,
                                end_line: step.end_line,
                              })
                            }
                            className="inline-flex items-center gap-1.5 text-[11px] font-jetbrains-mono px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 cursor-pointer"
                          >
                            <FileCode size={11} />
                            <span>
                              {step.file_path}
                              {step.start_line ? ` L${step.start_line}–L${step.end_line || step.start_line}` : ''}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Files, Symbols & Relationships */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-3xl glass-card-tier2 border border-white/10 p-6 space-y-4">
                <h3 className="text-xs font-jetbrains-mono uppercase tracking-wider text-white/80">
                  Relevant Files & Symbols
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {report.relevant_files.map((fp) => (
                    <button
                      key={fp}
                      onClick={() => onOpenCitation?.({ file_path: fp })}
                      className="text-[11px] font-jetbrains-mono px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-rose-500/15 border border-white/10 text-white/85 cursor-pointer"
                    >
                      {fp}
                    </button>
                  ))}
                </div>

                {report.functions_and_classes.length > 0 && (
                  <div className="pt-3 border-t border-white/10 space-y-1.5">
                    <span className="text-[10px] font-jetbrains-mono uppercase text-text-secondary">
                      Functions & Classes Involved
                    </span>
                    <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
                      {report.functions_and_classes.map((sym, i) => (
                        <button
                          key={i}
                          onClick={() =>
                            onOpenCitation?.({
                              file_path: sym.file_path,
                              start_line: sym.start_line,
                              end_line: sym.end_line,
                            })
                          }
                          className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white/[0.03] hover:bg-rose-500/10 border border-white/5 text-[11px] font-jetbrains-mono flex items-center justify-between cursor-pointer"
                        >
                          <span className="text-white flex items-center gap-1.5 truncate">
                            <Box size={11} className="text-accent shrink-0" />
                            {sym.name}
                          </span>
                          <span className="text-text-secondary text-[10px] truncate max-w-[160px]">
                            {sym.file_path}:L{sym.start_line}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-3xl glass-card-tier2 border border-white/10 p-6 space-y-4">
                <h3 className="text-xs font-jetbrains-mono uppercase tracking-wider text-white/80">
                  Confirmed Relationships & Citations
                </h3>
                {report.relationships.length === 0 ? (
                  <p className="text-xs text-text-secondary">No direct static import links extracted between these files.</p>
                ) : (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {report.relationships.map((rel, i) => (
                      <div
                        key={i}
                        className="p-2 rounded-xl bg-white/[0.03] border border-white/10 text-[11px] font-jetbrains-mono flex items-center gap-2 flex-wrap"
                      >
                        <GitCommitHorizontal size={12} className="text-emerald-400 shrink-0" />
                        <span className="text-white">{rel.source}</span>
                        <ArrowRight size={11} className="text-accent" />
                        <span className="text-rose-300">{rel.target}</span>
                      </div>
                    ))}
                  </div>
                )}

                {report.citations.length > 0 && (
                  <div className="pt-3 border-t border-white/10">
                    <span className="text-[10px] font-jetbrains-mono uppercase text-text-secondary block mb-2">
                      Source Citations
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {report.citations.map((c) => (
                        <button
                          key={c.chunk_id}
                          onClick={() => onOpenCitation?.(c)}
                          className="text-[11px] font-jetbrains-mono px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-200 cursor-pointer"
                        >
                          {c.file_path} L{c.start_line}–L{c.end_line}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Limitations */}
            {report.limitations.length > 0 && (
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 p-4 flex items-start gap-3">
                <AlertTriangle size={16} className="text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-semibold text-amber-200 mb-1">Limitations & Missing Evidence</h4>
                  <ul className="space-y-1 text-xs text-amber-100/80 list-disc pl-4">
                    {report.limitations.map((lim, i) => (
                      <li key={i}>{lim}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
