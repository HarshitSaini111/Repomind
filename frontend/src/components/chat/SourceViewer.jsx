import { useState, useEffect, useRef } from 'react'
import { FileCode, ChevronRight, Copy, Check, FileSearch, Loader2, Lock, X } from 'lucide-react'
import { getFileContent } from '../../services/api.js'
import { highlightLine } from '../../utils/codeHighlight.jsx'

export default function SourceViewer({
  repoId,
  selectedSource,
  onClose,
  isCollapsed,
  onToggleCollapse,
  width = 440,
  isResizing = false,
}) {
  const [content, setContent] = useState('')
  const [language, setLanguage] = useState('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState(null)
  const highlightRowRef = useRef(null)

  const filePath = selectedSource?.file_path || selectedSource?.path
  const startLine = selectedSource?.start_line
  const endLine = selectedSource?.end_line
  const excerpt = selectedSource?.content || selectedSource?.excerpt

  useEffect(() => {
    if (!filePath || !repoId) return

    setLoading(true)
    setError(null)

    getFileContent(repoId, filePath)
      .then((res) => {
        setContent(res.data?.content || '')
        setLanguage(res.data?.language || selectedSource?.language || '')
      })
      .catch((err) => {
        if (excerpt) {
          setContent(excerpt)
          setLanguage(selectedSource?.language || '')
        } else {
          setError(err.message || 'Could not load file content')
        }
      })
      .finally(() => setLoading(false))
  }, [repoId, filePath, startLine, endLine])

  useEffect(() => {
    if (!loading && startLine && highlightRowRef.current) {
      highlightRowRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
  }, [loading, startLine, filePath])

  const handleCopy = () => {
    navigator.clipboard.writeText(content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (isCollapsed) {
    return (
      <button
        onClick={onToggleCollapse}
        className="w-10 h-full border-l border-white/5 bg-white/[0.01] hover:bg-white/[0.04] flex flex-col items-center py-4 text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
        title="Open Source References"
      >
        <FileCode size={16} className="text-accent-soft mb-3" />
        <span className="text-[11px] font-jetbrains-mono [writing-mode:vertical-lr] rotate-180 tracking-wider">
          Source References
        </span>
      </button>
    )
  }

  const lines = content ? content.split('\n') : []

  return (
    <div
      style={{ width: `${width}px` }}
      className={`h-full min-h-0 flex flex-col border-l border-white/[0.08] bg-[#070207]/95 backdrop-blur-2xl shrink-0 max-w-[85vw] relative ${
        isResizing ? 'transition-none select-none pointer-events-none' : 'transition-[width] duration-150'
      }`}
    >
      {/* Header */}
      <div className="p-3.5 border-b border-white/[0.07] flex items-center justify-between shrink-0 bg-white/[0.01]">
        <div className="flex items-center gap-2">
          <FileCode size={14} className="text-rose-400" />
          <h3 className="text-[11px] font-semibold text-white/90 tracking-wider uppercase font-jetbrains-mono">
            Source References
          </h3>
        </div>

        <div className="flex items-center gap-1">
          {content && (
            <button
              onClick={handleCopy}
              className="p-1.5 rounded-lg text-text-secondary hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              title="Copy code"
            >
              {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            </button>
          )}

          <button
            onClick={onToggleCollapse}
            className="p-1.5 rounded-lg text-text-secondary hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            title="Collapse panel"
          >
            <ChevronRight size={16} />
          </button>

          {onClose && selectedSource && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-text-secondary hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              title="Clear selection"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {!selectedSource ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center text-text-secondary select-none">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-500/15 to-transparent border border-rose-500/25 flex items-center justify-center text-rose-400 mb-3.5 shadow-md shadow-rose-950/30">
              <FileSearch size={20} />
            </div>
            <h4 className="text-xs font-semibold text-white mb-1.5">No file selected</h4>
            <p className="text-[11.5px] text-white/50 leading-relaxed max-w-[220px]">
              Click any citation chip in the conversation or a file in the explorer tree to inspect source lines.
            </p>
          </div>
        ) : loading ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-text-secondary">
            <Loader2 size={22} className="animate-spin text-rose-400 mb-2" />
            <p className="text-xs font-jetbrains-mono">Loading source...</p>
          </div>
        ) : error ? (
          <div className="p-6 text-center text-xs text-rose-400">
            {error}
          </div>
        ) : (
          <div className="flex flex-col h-full">
            {/* File info banner */}
            <div className="px-4 py-2.5 bg-white/[0.02] border-b border-white/5 flex items-center justify-between gap-2 text-xs font-jetbrains-mono text-text-primary">
              <span className="truncate font-medium text-white">{filePath}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[9px] text-white/45 bg-white/[0.04] px-1.5 py-0.5 rounded border border-white/10 inline-flex items-center gap-1">
                  <Lock size={9} /> Read-only
                </span>
                {startLine && endLine && (
                  <span className="text-[10px] text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/25 font-semibold">
                    L{startLine}–L{endLine}
                  </span>
                )}
              </div>
            </div>

            {/* Code viewer with line numbers */}
            <div className="flex-1 overflow-x-auto p-3 font-jetbrains-mono text-[11px] leading-5 select-text">
              <table className="w-full border-collapse">
                <tbody>
                  {lines.map((line, idx) => {
                    const lineNum = idx + 1
                    const isHighlighted = startLine && endLine && lineNum >= startLine && lineNum <= endLine

                    return (
                      <tr
                        key={idx}
                        ref={lineNum === startLine ? highlightRowRef : null}
                        className={`transition-colors ${
                          isHighlighted ? 'bg-rose-500/15 border-l-2 border-rose-500 text-white font-medium' : 'hover:bg-white/[0.02]'
                        }`}
                      >
                        <td
                          className={`w-10 pr-3 text-right select-none ${
                            isHighlighted ? 'text-rose-400 font-semibold' : 'text-white/30'
                          }`}
                        >
                          {lineNum}
                        </td>
                        <td className="pl-2 whitespace-pre text-white/90">
                          {highlightLine(line, language)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
