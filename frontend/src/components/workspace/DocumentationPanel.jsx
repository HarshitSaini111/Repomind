import { useState, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  BookOpen,
  Sparkles,
  Copy,
  Check,
  Download,
  RefreshCw,
  Loader2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react'
import { generateDocumentation } from '../../services/api.js'
import { highlightLine } from '../../utils/codeHighlight.jsx'

const DOC_TYPES = [
  { id: 'project_overview', label: '1. Project Overview', desc: 'High-level purpose, stack & stats' },
  { id: 'folder_structure', label: '2. Folder Structure', desc: 'Directory layout & key files' },
  { id: 'architecture_summary', label: '3. Architecture Summary', desc: 'Confirmed patterns & entry points' },
  { id: 'module_documentation', label: '4. Module Documentation', desc: 'Core modules, roles & symbol counts' },
  { id: 'api_documentation', label: '5. API Documentation', desc: 'Endpoints, methods & handler sources' },
  { id: 'dependency_documentation', label: '6. Dependency Docs', desc: 'Manifests, packages & versions' },
  { id: 'developer_onboarding', label: '7. Onboarding Guide', desc: 'Where new contributors start reading' },
  { id: 'application_workflows', label: '8. App Workflows', desc: 'Internal module connections & flows' },
]

export default function DocumentationPanel({ repoId, repoName = 'repository' }) {
  const [selectedType, setSelectedType] = useState('project_overview')
  const [docData, setDocData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [copied, setCopied] = useState(false)

  const handleGenerate = async (docType = selectedType, refresh = false) => {
    setSelectedType(docType)
    setLoading(true)
    setError(null)
    try {
      const res = await generateDocumentation(repoId, docType, refresh)
      setDocData(res.data)
    } catch (err) {
      setError(err.message || 'Failed to generate documentation')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (repoId) {
      setDocData(null)
      handleGenerate('project_overview', false)
    }
  }, [repoId])

  const handleCopy = () => {
    if (!docData?.markdown) return
    navigator.clipboard.writeText(docData.markdown)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const handleDownload = () => {
    if (!docData?.markdown) return
    const blob = new Blob([docData.markdown], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${repoName}-${docData.doc_type}.md`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
      {/* Left Doc Type Selector */}
      <aside className="w-full lg:w-72 min-h-0 max-h-56 lg:max-h-none border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#080208]/90 p-4 overflow-y-auto shrink-0 space-y-3">
        <div className="flex items-center gap-2 text-xs font-jetbrains-mono uppercase tracking-wider text-accent-soft">
          <BookOpen size={14} />
          <span>Documentation Generator</span>
        </div>

        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-200/90 flex items-start gap-2">
          <ShieldCheck size={14} className="shrink-0 mt-0.5 text-emerald-300" />
          <span>Generated separately — never overwrites README.md or repository files.</span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
          {DOC_TYPES.map((dt) => {
            const active = selectedType === dt.id
            return (
              <button
                key={dt.id}
                onClick={() => handleGenerate(dt.id, false)}
                disabled={loading}
                className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                  active
                    ? 'bg-rose-500/15 border-rose-500/35 text-white'
                    : 'bg-white/[0.025] border-white/10 text-text-secondary hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <div className="text-xs font-semibold">{dt.label}</div>
                <div className="text-[10.5px] opacity-75 mt-0.5">{dt.desc}</div>
              </button>
            )
          })}
        </div>
      </aside>

      {/* Right Preview Area */}
      <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-[#050106]/90">
        {/* Toolbar */}
        <div className="px-5 py-3 border-b border-white/[0.08] bg-[#0b030c]/90 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div>
            <h3 className="text-sm font-semibold text-white">
              {docData?.title || DOC_TYPES.find((d) => d.id === selectedType)?.label}
            </h3>
            {docData?.sources?.length > 0 && (
              <p className="text-[10.5px] font-jetbrains-mono text-text-secondary truncate max-w-xl">
                Sources: {docData.sources.join(', ')}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleGenerate(selectedType, true)}
              disabled={loading}
              className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-white/85 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={12} className={loading ? 'animate-spin text-accent' : 'text-accent'} />
              <span>{docData ? 'Regenerate' : 'Generate'}</span>
            </button>
            {docData && (
              <>
                <button
                  onClick={handleCopy}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-white/85 flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  onClick={handleDownload}
                  className="px-3 py-1.5 rounded-lg btn-primary text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download size={12} />
                  <span>Download .md</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Preview Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8">
          {loading ? (
            <div className="h-full flex flex-col items-center justify-center text-text-secondary">
              <Loader2 size={26} className="animate-spin text-accent mb-2" />
              <p className="text-xs font-jetbrains-mono">Generating grounded repository documentation...</p>
            </div>
          ) : error ? (
            <div className="p-4 rounded-2xl bg-danger/10 border border-danger/30 text-xs text-rose-200 max-w-lg mx-auto flex items-center gap-2">
              <AlertCircle size={16} className="text-danger shrink-0" />
              <span>{error}</span>
            </div>
          ) : !docData ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-300 mb-4">
                <Sparkles size={22} />
              </div>
              <h4 className="text-base font-medium text-white">Select or generate a document</h4>
              <p className="text-xs text-text-secondary mt-1.5 leading-relaxed">
                Pick any of the 8 documentation formats on the left to build structured, source-grounded Markdown documentation.
              </p>
              <button
                onClick={() => handleGenerate(selectedType, false)}
                className="mt-5 px-5 py-2.5 rounded-full btn-primary text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Sparkles size={13} />
                <span>Generate {DOC_TYPES.find((d) => d.id === selectedType)?.label}</span>
              </button>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto rounded-3xl glass-card-tier2 border border-white/10 p-6 sm:p-8 prose-dark">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  code({ inline, className, children, ...props }) {
                    const match = /language-(\w+)/.exec(className || '')
                    const text = String(children).replace(/\n$/, '')
                    if (!inline && (match || text.includes('\n'))) {
                      const lang = match ? match[1] : ''
                      return (
                        <code className={className} {...props}>
                          {text.split('\n').map((ln, idx) => (
                            <div key={idx} className="whitespace-pre">
                              {highlightLine(ln, lang)}
                            </div>
                          ))}
                        </code>
                      )
                    }
                    return (
                      <code className={className} {...props}>
                        {children}
                      </code>
                    )
                  },
                }}
              >
                {docData.markdown}
              </ReactMarkdown>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
