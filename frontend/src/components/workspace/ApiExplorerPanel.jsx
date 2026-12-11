import { useState, useEffect, useMemo } from 'react'
import {
  Webhook,
  Search,
  FileCode2,
  Info,
  Loader2,
  AlertCircle,
  Lock,
  ArrowUpRight,
} from 'lucide-react'
import { getApiRoutes } from '../../services/api.js'
import { highlightLine } from '../../utils/codeHighlight.jsx'

const METHODS = ['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE']

const METHOD_BADGE = {
  GET: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  POST: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  PUT: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  PATCH: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  DELETE: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
}

export default function ApiExplorerPanel({ repoId, onOpenFile }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [methodFilter, setMethodFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [selectedRoute, setSelectedRoute] = useState(null)

  useEffect(() => {
    if (!repoId) return
    setLoading(true)
    setError(null)
    getApiRoutes(repoId)
      .then((res) => {
        setData(res.data)
        if (res.data?.routes?.length > 0) {
          setSelectedRoute(res.data.routes[0])
        }
      })
      .catch((err) => {
        setError(err.message || 'Failed to discover API routes')
      })
      .finally(() => setLoading(false))
  }, [repoId])

  const filteredRoutes = useMemo(() => {
    if (!data?.routes) return []
    return data.routes.filter((r) => {
      if (methodFilter !== 'ALL' && r.method.toUpperCase() !== methodFilter) return false
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        return (
          r.path.toLowerCase().includes(q) ||
          r.handler.toLowerCase().includes(q) ||
          r.file_path.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [data, methodFilter, search])

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-text-secondary">
        <Loader2 size={26} className="animate-spin text-accent mb-2" />
        <p className="text-xs font-jetbrains-mono">Scanning source files for API routes & handlers...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="p-5 rounded-2xl border border-danger/30 bg-danger/10 text-center max-w-md">
          <AlertCircle size={20} className="text-danger mx-auto mb-2" />
          <p className="text-xs text-rose-200">{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Top Filter & Coverage Header */}
      <div className="p-4 sm:px-6 border-b border-white/[0.08] bg-[#0b030c]/85 space-y-3 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Webhook size={16} className="text-accent" />
            <h2 className="text-sm font-semibold text-white">API Explorer</h2>
            <span className="text-[11px] font-jetbrains-mono px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/10 text-text-secondary">
              {filteredRoutes.length} routes
            </span>
            {data?.frameworks_detected?.map((fw) => (
              <span
                key={fw}
                className="text-[10px] font-jetbrains-mono px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/25 text-rose-200"
              >
                {fw}
              </span>
            ))}
          </div>

          <span className="inline-flex items-center gap-1.5 text-[10px] font-jetbrains-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
            <Lock size={10} /> Read-only inspection (no live requests sent)
          </span>
        </div>

        {/* Search + Method Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by endpoint path, handler, or file..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 focus:border-accent/50 text-xs font-jetbrains-mono text-white placeholder-white/40 outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {METHODS.map((m) => (
              <button
                key={m}
                onClick={() => setMethodFilter(m)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-jetbrains-mono font-semibold border transition-all cursor-pointer ${
                  methodFilter === m
                    ? 'bg-accent text-white border-accent shadow-sm shadow-accent/30'
                    : 'bg-white/[0.03] text-text-secondary border-white/10 hover:text-white'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* Coverage notes */}
        {data?.coverage_notes?.length > 0 && (
          <div className="flex items-start gap-2 text-[11px] text-amber-200/85 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
            <Info size={13} className="shrink-0 mt-0.5 text-amber-300" />
            <span>{data.coverage_notes.join(' ')}</span>
          </div>
        )}
      </div>

      {/* Split List & Selected Route Inspector */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Routes Table / List */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
          {filteredRoutes.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 text-text-secondary">
              <Webhook size={28} className="text-white/25 mb-2" />
              <p className="text-sm text-white font-medium">No matching API routes found</p>
              <p className="text-xs text-text-secondary mt-1 max-w-md">
                Automatic discovery extracts explicit route definitions without fabricating specifications.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredRoutes.map((route, idx) => {
                const isSelected = selectedRoute === route
                const badgeCls =
                  METHOD_BADGE[route.method.toUpperCase()] ||
                  'bg-white/10 text-white border-white/20'

                return (
                  <button
                    key={`${route.method}-${route.path}-${route.file_path}-${route.start_line}-${idx}`}
                    onClick={() => setSelectedRoute(route)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-rose-500/12 border-rose-500/40 shadow-sm'
                        : 'bg-white/[0.025] border-white/10 hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`text-[10px] font-jetbrains-mono font-bold px-2.5 py-1 rounded-md border shrink-0 w-16 text-center ${badgeCls}`}
                      >
                        {route.method}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-jetbrains-mono text-white font-medium truncate">
                          {route.path}
                        </div>
                        <div className="text-[11px] font-jetbrains-mono text-text-secondary truncate">
                          handler: <span className="text-rose-200">{route.handler}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-[10.5px] font-jetbrains-mono text-text-secondary shrink-0">
                      {route.file_path}:L{route.start_line}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Selected Route Details */}
        {selectedRoute && (
          <aside className="flex w-full lg:w-[440px] max-h-[45vh] lg:max-h-none min-h-0 border-t lg:border-t-0 lg:border-l border-white/[0.08] bg-[#080208]/95 flex-col overflow-y-auto shrink-0 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-xs font-jetbrains-mono font-bold px-2.5 py-1 rounded-md border ${
                  METHOD_BADGE[selectedRoute.method.toUpperCase()] || 'bg-white/10 text-white border-white/20'
                }`}
              >
                {selectedRoute.method}
              </span>
              <button
                onClick={() =>
                  onOpenFile?.(selectedRoute.file_path, selectedRoute.start_line, selectedRoute.end_line)
                }
                className="text-xs font-jetbrains-mono text-accent hover:text-accent-soft flex items-center gap-1 cursor-pointer"
              >
                <span>Open in Code Explorer</span>
                <ArrowUpRight size={12} />
              </button>
            </div>

            <div>
              <div className="text-sm font-jetbrains-mono font-semibold text-white break-all">
                {selectedRoute.path}
              </div>
              <div className="text-xs text-text-secondary font-jetbrains-mono mt-1">
                {selectedRoute.file_path} (L{selectedRoute.start_line}–L{selectedRoute.end_line})
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                <span className="text-[10px] text-text-secondary font-jetbrains-mono block">Handler</span>
                <span className="text-white font-jetbrains-mono font-medium break-all">
                  {selectedRoute.handler}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                <span className="text-[10px] text-text-secondary font-jetbrains-mono block">
                  Controller / Router
                </span>
                <span className="text-white font-jetbrains-mono font-medium">
                  {selectedRoute.controller || selectedRoute.framework}
                </span>
              </div>
            </div>

            {selectedRoute.middleware?.length > 0 && (
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                <span className="text-[10px] text-text-secondary font-jetbrains-mono block mb-1.5">
                  Middleware / Dependencies
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedRoute.middleware.map((mw, i) => (
                    <span
                      key={i}
                      className="text-[10.5px] font-jetbrains-mono px-2 py-0.5 rounded bg-white/[0.05] border border-white/10 text-rose-200"
                    >
                      {mw}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {(selectedRoute.parameters?.length > 0 ||
              selectedRoute.request_schema ||
              selectedRoute.response_schema) && (
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-2 text-xs font-jetbrains-mono">
                {selectedRoute.request_schema && (
                  <div>
                    <span className="text-text-secondary text-[10px] block">Request Schema</span>
                    <span className="text-emerald-300">{selectedRoute.request_schema}</span>
                  </div>
                )}
                {selectedRoute.response_schema && (
                  <div>
                    <span className="text-text-secondary text-[10px] block">Response Schema</span>
                    <span className="text-sky-300">{selectedRoute.response_schema}</span>
                  </div>
                )}
                {selectedRoute.parameters?.length > 0 && (
                  <div>
                    <span className="text-text-secondary text-[10px] block">Parameters</span>
                    <span className="text-white/90">{selectedRoute.parameters.join(', ')}</span>
                  </div>
                )}
              </div>
            )}

            {selectedRoute.related_service_files?.length > 0 && (
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                <span className="text-[10px] text-text-secondary font-jetbrains-mono block mb-1.5">
                  Related Service Files
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedRoute.related_service_files.map((sf) => (
                    <button
                      key={sf}
                      onClick={() => onOpenFile?.(sf)}
                      className="text-[10.5px] font-jetbrains-mono px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/25 text-rose-200 hover:bg-rose-500/20 cursor-pointer flex items-center gap-1"
                    >
                      <FileCode2 size={10} />
                      <span>{sf}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Source Excerpt */}
            <div className="rounded-2xl bg-[#050106] border border-white/10 overflow-hidden">
              <div className="px-3 py-2 border-b border-white/10 text-[10px] font-jetbrains-mono text-text-secondary flex items-center justify-between">
                <span>Source Excerpt</span>
                <span>L{selectedRoute.start_line}–L{selectedRoute.end_line}</span>
              </div>
              <div className="p-3 font-jetbrains-mono text-[11px] leading-5 overflow-x-auto">
                {selectedRoute.excerpt.split('\n').map((line, i) => {
                  const extLang = selectedRoute.file_path.endsWith('.py')
                    ? 'python'
                    : selectedRoute.file_path.endsWith('.go')
                    ? 'go'
                    : 'javascript'
                  return (
                    <div key={i} className="whitespace-pre text-white/90">
                      <span className="inline-block w-8 text-white/30 select-none">
                        {selectedRoute.start_line + i}
                      </span>
                      {highlightLine(line, extLang)}
                    </div>
                  )
                })}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}
