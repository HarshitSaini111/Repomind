import { useState, useEffect, useRef } from 'react'
import {
  FileCode2,
  Copy,
  Check,
  Lock,
  MessageSquare,
  Box,
  ArrowUpRight,
  Layers,
  Loader2,
  AlertCircle,
  Code2,
} from 'lucide-react'
import FileTree from '../chat/FileTree.jsx'
import { inspectFile } from '../../services/api.js'
import { highlightLine } from '../../utils/codeHighlight.jsx'

export default function CodeExplorerPanel({
  repoId,
  files = [],
  initialFilePath = null,
  initialLineRange = null,
  onAskAboutFile,
}) {
  const [selectedPath, setSelectedPath] = useState(initialFilePath)
  const [inspection, setInspection] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [copied, setCopied] = useState(false)
  const [highlightRange, setHighlightRange] = useState(initialLineRange)
  const [activeRightTab, setActiveRightTab] = useState('symbols')
  const [showInspector, setShowInspector] = useState(true)
  const lineRef = useRef(null)

  useEffect(() => {
    if (initialFilePath) {
      setSelectedPath(initialFilePath)
    } else if (!selectedPath && files.length > 0) {
      const first = files[0]?.file_path || files[0]
      if (first) setSelectedPath(first)
    }
  }, [initialFilePath, files])

  useEffect(() => {
    if (initialLineRange) {
      setHighlightRange(initialLineRange)
    }
  }, [initialLineRange])

  useEffect(() => {
    if (!repoId || !selectedPath) return
    setLoading(true)
    setError(null)
    if (!initialLineRange || selectedPath !== initialFilePath) {
      setHighlightRange(null)
    }

    inspectFile(repoId, selectedPath)
      .then((res) => {
        setInspection(res.data)
      })
      .catch((err) => {
        setError(err.message || 'Failed to load file inspection')
      })
      .finally(() => setLoading(false))
  }, [repoId, selectedPath])

  useEffect(() => {
    if (!loading && highlightRange && lineRef.current) {
      lineRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
  }, [loading, highlightRange, selectedPath])

  const handleCopy = () => {
    if (!inspection?.content) return
    navigator.clipboard.writeText(inspection.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const lines = inspection?.content ? inspection.content.split('\n') : []

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden">
      {/* Left File Tree */}
      <aside className="w-56 sm:w-64 lg:w-72 min-h-0 border-r border-white/[0.08] bg-[#080208]/90 flex flex-col shrink-0 overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-white/[0.07] flex items-center justify-between text-[11px] font-jetbrains-mono text-white/70 shrink-0">
          <span>Files ({files.length})</span>
          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300">
            <Lock size={10} /> Read-only
          </span>
        </div>
        <div className="flex-1 min-h-0 overflow-hidden">
          <FileTree
            files={files}
            selectedPath={selectedPath}
            onSelectFile={(path) => setSelectedPath(path)}
          />
        </div>
      </aside>

      {/* Center Read-Only Code Viewer */}
      <main className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#050106]/90 overflow-hidden">
        {!selectedPath ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-text-secondary">
            <Code2 size={32} className="text-accent/60 mb-3" />
            <p className="text-sm text-white font-medium">Select a file from the explorer</p>
            <p className="text-xs text-text-secondary mt-1">
              View syntax-highlighted source code, discovered symbols, imports, and chunks.
            </p>
          </div>
        ) : loading ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-text-secondary">
            <Loader2 size={24} className="animate-spin text-accent mb-2" />
            <p className="text-xs font-jetbrains-mono">Loading {selectedPath}...</p>
          </div>
        ) : error ? (
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="p-5 rounded-2xl border border-danger/30 bg-danger/10 text-center max-w-md">
              <AlertCircle size={20} className="text-danger mx-auto mb-2" />
              <p className="text-xs text-rose-200">{error}</p>
            </div>
          </div>
        ) : inspection ? (
          <>
            {/* File Metadata Toolbar */}
            <div className="px-4 py-2.5 border-b border-white/[0.08] bg-[#0b030c]/90 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileCode2 size={15} className="text-accent shrink-0" />
                <span className="text-xs font-jetbrains-mono font-semibold text-white truncate">
                  {inspection.file_path}
                </span>
                {inspection.language && (
                  <span className="text-[10px] font-jetbrains-mono px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/25 text-rose-300 uppercase">
                    {inspection.language}
                  </span>
                )}
                <span className="text-[11px] font-jetbrains-mono text-text-secondary hidden sm:inline">
                  {inspection.total_lines} lines · {(inspection.size_bytes / 1024).toFixed(1)} KB
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setShowInspector(!showInspector)}
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-white/85 flex items-center gap-1.5 cursor-pointer"
                >
                  <Box size={13} className="text-accent" />
                  <span className="hidden sm:inline">{showInspector ? 'Hide Symbols' : 'Show Symbols'}</span>
                </button>
                <button
                  onClick={handleCopy}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-white/85 flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  onClick={() => onAskAboutFile?.(inspection.file_path)}
                  className="px-3 py-1.5 rounded-lg btn-primary text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare size={13} />
                  <span>Ask AI about this file</span>
                </button>
              </div>
            </div>

            {/* Source Lines */}
            <div className="flex-1 min-h-0 overflow-auto p-3 font-jetbrains-mono text-[11.5px] leading-5 select-text">
              <table className="w-full border-collapse">
                <tbody>
                  {lines.map((line, idx) => {
                    const lineNum = idx + 1
                    const isHighlighted =
                      highlightRange &&
                      lineNum >= highlightRange.start &&
                      lineNum <= highlightRange.end
                    return (
                      <tr
                        key={lineNum}
                        ref={highlightRange?.start === lineNum ? lineRef : null}
                        className={
                          isHighlighted
                            ? 'bg-rose-500/20 border-l-2 border-rose-500'
                            : 'hover:bg-white/[0.02]'
                        }
                      >
                        <td
                          className={`w-12 pr-3 text-right select-none ${
                            isHighlighted ? 'text-rose-400 font-semibold' : 'text-white/30'
                          }`}
                        >
                          {lineNum}
                        </td>
                        <td className="pl-2 whitespace-pre text-white/90">
                          {highlightLine(line, inspection.language)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </main>

      {/* Right Discovery Inspector (Symbols / Imports & Exports / Chunks) */}
      {inspection && showInspector && (
        <aside className="hidden md:flex w-72 lg:w-80 min-h-0 border-l border-white/[0.08] bg-[#080208]/90 flex-col shrink-0 overflow-hidden">
          <div className="p-2 border-b border-white/[0.07] grid grid-cols-3 gap-1 shrink-0">
            {[
              { id: 'symbols', label: `Symbols (${inspection.symbols.length})` },
              { id: 'imports', label: `Imports (${inspection.imports.length})` },
              { id: 'chunks', label: `Chunks (${inspection.chunks.length})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveRightTab(t.id)}
                className={`py-1.5 px-2 rounded-lg text-[10.5px] font-jetbrains-mono transition-colors cursor-pointer ${
                  activeRightTab === t.id
                    ? 'bg-rose-500/15 text-rose-200 border border-rose-500/30 font-semibold'
                    : 'text-text-secondary hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
            {activeRightTab === 'symbols' && (
              <>
                {!inspection.parsing_supported && (
                  <p className="text-[11px] text-amber-300/80 p-2 rounded-lg bg-amber-500/10 border border-amber-500/20">
                    AST symbol parsing is not available for this file type.
                  </p>
                )}
                {inspection.symbols.length === 0 ? (
                  <p className="text-xs text-text-secondary text-center py-8">No functions or classes detected.</p>
                ) : (
                  inspection.symbols.map((sym, i) => (
                    <button
                      key={`${sym.name}-${sym.start_line}-${i}`}
                      onClick={() => setHighlightRange({ start: sym.start_line, end: sym.end_line })}
                      className="w-full text-left p-2.5 rounded-xl bg-white/[0.03] hover:bg-rose-500/10 border border-white/10 hover:border-rose-500/30 transition-all cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-jetbrains-mono text-white font-medium truncate flex items-center gap-1.5">
                          <Box size={11} className="text-accent shrink-0" />
                          {sym.parent ? `${sym.parent}.${sym.name}` : sym.name}
                        </span>
                        <span className="text-[10px] font-jetbrains-mono text-rose-300 shrink-0">
                          L{sym.start_line}
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-1 text-[10px] text-text-secondary font-jetbrains-mono">
                        <span>{sym.kind}</span>
                        {sym.signature && <span className="truncate max-w-[170px] opacity-75">{sym.signature}</span>}
                      </div>
                    </button>
                  ))
                )}
              </>
            )}

            {activeRightTab === 'imports' && (
              <div className="space-y-3">
                <div>
                  <h4 className="text-[10px] uppercase tracking-wider text-text-secondary font-jetbrains-mono mb-1.5">
                    Imports ({inspection.imports.length})
                  </h4>
                  {inspection.imports.length === 0 ? (
                    <p className="text-xs text-text-secondary py-2">No imports detected.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {inspection.imports.map((imp, idx) => (
                        <div
                          key={idx}
                          className="p-2 rounded-xl bg-white/[0.03] border border-white/10 text-[11px] font-jetbrains-mono"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-white truncate">{imp.module}</span>
                            <span
                              className={`text-[9px] px-1.5 py-0.5 rounded shrink-0 ${
                                imp.is_internal
                                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                                  : 'bg-white/5 text-text-secondary'
                              }`}
                            >
                              {imp.is_internal ? 'internal' : 'external'}
                            </span>
                          </div>
                          {imp.resolved_path && (
                            <button
                              onClick={() => setSelectedPath(imp.resolved_path)}
                              className="mt-1 text-[10px] text-accent hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <span>Open {imp.resolved_path}</span>
                              <ArrowUpRight size={10} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {inspection.exports.length > 0 && (
                  <div className="pt-2 border-t border-white/10">
                    <h4 className="text-[10px] uppercase tracking-wider text-text-secondary font-jetbrains-mono mb-1.5">
                      Exports ({inspection.exports.length})
                    </h4>
                    <div className="space-y-1">
                      {inspection.exports.map((exp, idx) => (
                        <button
                          key={idx}
                          onClick={() => setHighlightRange({ start: exp.line, end: exp.line })}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white/[0.03] hover:bg-rose-500/10 border border-white/10 text-[11px] font-jetbrains-mono flex items-center justify-between cursor-pointer"
                        >
                          <span className="text-white truncate">{exp.name}</span>
                          <span className="text-[10px] text-rose-300">L{exp.line}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeRightTab === 'chunks' && (
              <div className="space-y-2">
                {inspection.chunks.length === 0 ? (
                  <p className="text-xs text-text-secondary text-center py-8">No indexed chunks.</p>
                ) : (
                  inspection.chunks.map((c, idx) => (
                    <button
                      key={c.chunk_id}
                      onClick={() => setHighlightRange({ start: c.start_line, end: c.end_line })}
                      className="w-full text-left p-2.5 rounded-xl bg-white/[0.03] hover:bg-rose-500/10 border border-white/10 hover:border-rose-500/30 transition-all cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-[11px] font-jetbrains-mono mb-1">
                        <span className="text-rose-300 font-semibold flex items-center gap-1">
                          <Layers size={11} /> Chunk #{idx + 1}
                        </span>
                        <span className="text-text-secondary">
                          L{c.start_line}–L{c.end_line}
                        </span>
                      </div>
                      <p className="text-[10.5px] text-text-secondary line-clamp-2 font-jetbrains-mono">
                        {c.preview}
                      </p>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  )
}
