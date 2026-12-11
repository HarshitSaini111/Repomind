import { useState, useEffect, useMemo } from 'react'
import {
  Package,
  Search,
  GitBranch,
  ArrowRight,
  Lock,
  Loader2,
  AlertCircle,
  FileCode2,
} from 'lucide-react'
import { getDependencies } from '../../services/api.js'

const DEP_TYPES = ['all', 'runtime', 'dev', 'peer', 'optional']

export default function DependenciesPanel({ repoId, onOpenFile }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')
  const [depType, setDepType] = useState('all')
  const [viewMode, setViewMode] = useState('external') // external | internal

  useEffect(() => {
    if (!repoId) return
    setLoading(true)
    setError(null)
    getDependencies(repoId)
      .then((res) => setData(res.data))
      .catch((err) => setError(err.message || 'Failed to analyze dependencies'))
      .finally(() => setLoading(false))
  }, [repoId])

  const filteredExternal = useMemo(() => {
    if (!data?.dependencies) return []
    return data.dependencies.filter((d) => {
      if (depType !== 'all' && d.dependency_type.toLowerCase() !== depType) return false
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        return (
          d.name.toLowerCase().includes(q) ||
          d.manifest_file.toLowerCase().includes(q) ||
          d.used_in_files.some((f) => f.toLowerCase().includes(q))
        )
      }
      return true
    })
  }, [data, depType, search])

  const filteredInternal = useMemo(() => {
    if (!data?.internal_imports) return []
    if (!search.trim()) return data.internal_imports
    const q = search.trim().toLowerCase()
    return data.internal_imports.filter(
      (imp) =>
        imp.source_file.toLowerCase().includes(q) ||
        imp.imported_target.toLowerCase().includes(q) ||
        (imp.resolved_file && imp.resolved_file.toLowerCase().includes(q))
    )
  }, [data, search])

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-text-secondary">
        <Loader2 size={26} className="animate-spin text-accent mb-2" />
        <p className="text-xs font-jetbrains-mono">Parsing dependency manifests and internal imports...</p>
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
      {/* Header & Controls */}
      <div className="p-4 sm:px-6 border-b border-white/[0.08] bg-[#0b030c]/85 space-y-3 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <Package size={16} className="text-accent" />
            <h2 className="text-sm font-semibold text-white">Dependencies & Imports</h2>
            <span className="text-[11px] font-jetbrains-mono px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/10 text-text-secondary">
              {data?.total_external ?? 0} external · {data?.total_internal_links ?? 0} internal links
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-jetbrains-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
            <Lock size={10} /> Read-only manifest analysis
          </span>
        </div>

        {/* Manifests & Frameworks badges */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-jetbrains-mono">
          {data?.manifests_found?.map((m) => (
            <span
              key={m}
              className="px-2.5 py-0.5 rounded-lg bg-white/[0.04] border border-white/10 text-white/85"
            >
              {m}
            </span>
          ))}
          {data?.frameworks?.map((fw) => (
            <span
              key={fw}
              className="px-2.5 py-0.5 rounded-lg bg-rose-500/15 border border-rose-500/25 text-rose-200"
            >
              {fw}
            </span>
          ))}
        </div>

        {/* Search + View Switcher + Type Filter */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search package, manifest, or file path..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 focus:border-accent/50 text-xs font-jetbrains-mono text-white placeholder-white/40 outline-none"
              />
            </div>

            {viewMode === 'external' && (
              <div className="flex flex-wrap gap-1">
                {DEP_TYPES.map((t) => (
                  <button
                    key={t}
                    onClick={() => setDepType(t)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-jetbrains-mono capitalize border cursor-pointer ${
                      depType === t
                        ? 'bg-accent text-white border-accent'
                        : 'bg-white/[0.03] text-text-secondary border-white/10 hover:text-white'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="p-1 rounded-xl bg-white/[0.04] border border-white/10 inline-flex shrink-0">
            <button
              onClick={() => setViewMode('external')}
              className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                viewMode === 'external' ? 'bg-accent text-white' : 'text-text-secondary hover:text-white'
              }`}
            >
              External Packages ({filteredExternal.length})
            </button>
            <button
              onClick={() => setViewMode('internal')}
              className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                viewMode === 'internal' ? 'bg-accent text-white' : 'text-text-secondary hover:text-white'
              }`}
            >
              Internal Imports ({filteredInternal.length})
            </button>
          </div>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
        {viewMode === 'external' ? (
          filteredExternal.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 text-text-secondary">
              <Package size={28} className="text-white/25 mb-2" />
              <p className="text-sm text-white font-medium">No external dependencies matched</p>
              <p className="text-xs text-text-secondary mt-1">
                Supported manifests: package.json, requirements.txt, pyproject.toml, pom.xml, composer.json, go.mod, Cargo.toml.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 overflow-x-auto bg-white/[0.02]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.03] text-[10.5px] font-jetbrains-mono uppercase tracking-wider text-text-secondary">
                    <th className="py-3 px-4">Package</th>
                    <th className="py-3 px-4">Version</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Manifest</th>
                    <th className="py-3 px-4">Observed Usage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-xs">
                  {filteredExternal.map((dep, idx) => (
                    <tr key={`${dep.manifest_file}-${dep.name}-${idx}`} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 font-jetbrains-mono font-semibold text-white">
                        {dep.name}
                      </td>
                      <td className="py-3 px-4 font-jetbrains-mono text-rose-200">
                        {dep.version || <span className="text-text-secondary">unspecified</span>}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-[10px] font-jetbrains-mono px-2 py-0.5 rounded-full border ${
                            dep.dependency_type === 'runtime'
                              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                              : 'bg-white/[0.05] text-text-secondary border-white/10'
                          }`}
                        >
                          {dep.dependency_type}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-jetbrains-mono text-text-secondary text-[11px]">
                        {dep.manifest_file}
                      </td>
                      <td className="py-3 px-4">
                        {dep.used_in_files.length === 0 ? (
                          <span className="text-[11px] text-text-muted">Not directly matched in imports</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {dep.used_in_files.slice(0, 3).map((fp) => (
                              <button
                                key={fp}
                                onClick={() => onOpenFile?.(fp)}
                                className="text-[10px] font-jetbrains-mono px-2 py-0.5 rounded bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-200 cursor-pointer inline-flex items-center gap-1"
                              >
                                <FileCode2 size={10} />
                                {fp.split('/').pop()}
                              </button>
                            ))}
                            {dep.usage_count > 3 && (
                              <span className="text-[10px] font-jetbrains-mono text-text-secondary self-center">
                                +{dep.usage_count - 3} more
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filteredInternal.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 text-text-secondary">
            <GitBranch size={28} className="text-white/25 mb-2" />
            <p className="text-sm text-white font-medium">No internal imports found</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredInternal.map((imp, idx) => (
              <div
                key={`${imp.source_file}-${imp.line}-${idx}`}
                className="p-3 rounded-xl bg-white/[0.025] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-jetbrains-mono"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => onOpenFile?.(imp.source_file, imp.line, imp.line)}
                    className="text-white hover:text-rose-200 cursor-pointer"
                  >
                    {imp.source_file}
                  </button>
                  <ArrowRight size={12} className="text-accent" />
                  {imp.resolved_file ? (
                    <button
                      onClick={() => onOpenFile?.(imp.resolved_file)}
                      className="text-emerald-300 hover:underline cursor-pointer"
                    >
                      {imp.resolved_file}
                    </button>
                  ) : (
                    <span className="text-rose-200">{imp.imported_target}</span>
                  )}
                </div>
                <span className="text-[10.5px] text-text-secondary">
                  L{imp.line} {imp.names?.length ? `· ${imp.names.slice(0, 3).join(', ')}` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
