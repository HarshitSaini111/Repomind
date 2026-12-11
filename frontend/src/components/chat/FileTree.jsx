import { useState, useMemo } from 'react'
import { Folder, FolderOpen, FileText, ChevronRight, ChevronDown, Search, FileCode, FileJson, FileType } from 'lucide-react'

// Convert flat file path list into nested tree
function buildFileTree(files) {
  const root = { name: '', isFolder: true, children: {} }

  files.forEach((file) => {
    const path = typeof file === 'string' ? file : file.file_path || file.path
    if (!path) return

    const parts = path.split('/')
    let current = root

    parts.forEach((part, index) => {
      const isLast = index === parts.length - 1
      if (isLast) {
        current.children[part] = {
          name: part,
          path,
          isFolder: false,
          fileData: file,
        }
      } else {
        if (!current.children[part]) {
          current.children[part] = {
            name: part,
            path: parts.slice(0, index + 1).join('/'),
            isFolder: true,
            children: {},
          }
        }
        current = current.children[part]
      }
    })
  })

  return root
}

function getFileIcon(filename) {
  const ext = filename.split('.').pop()?.toLowerCase()
  switch (ext) {
    case 'js':
    case 'jsx':
    case 'ts':
    case 'tsx':
      return { icon: FileCode, color: 'text-amber-400' }
    case 'py':
      return { icon: FileCode, color: 'text-sky-400' }
    case 'json':
      return { icon: FileJson, color: 'text-yellow-400' }
    case 'md':
      return { icon: FileType, color: 'text-emerald-400' }
    default:
      return { icon: FileText, color: 'text-text-secondary/70' }
  }
}

function TreeNode({ node, onSelectFile, selectedPath, searchTerm }) {
  const [isOpen, setIsOpen] = useState(true)

  if (!node.isFolder) {
    const { icon: Icon, color } = getFileIcon(node.name)
    const isSelected = selectedPath === node.path

    return (
      <div
        onClick={() => onSelectFile?.(node.path, node.fileData)}
        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors font-jetbrains-mono ${
          isSelected
            ? 'bg-rose-500/15 text-rose-300 font-medium border border-rose-500/30 shadow-xs'
            : 'text-white/60 hover:text-white hover:bg-white/[0.04]'
        }`}
      >
        <Icon size={13} className={`shrink-0 ${color}`} />
        <span className="truncate">{node.name}</span>
      </div>
    )
  }

  const childrenKeys = Object.keys(node.children).sort((a, b) => {
    const aIsFolder = node.children[a].isFolder
    const bIsFolder = node.children[b].isFolder
    if (aIsFolder && !bIsFolder) return -1
    if (!aIsFolder && bIsFolder) return 1
    return a.localeCompare(b)
  })

  return (
    <div>
      {node.name && (
        <div
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium text-text-primary/90 hover:bg-white/[0.04] cursor-pointer select-none transition-colors"
        >
          {isOpen ? (
            <ChevronDown size={13} className="text-text-secondary/60 shrink-0" />
          ) : (
            <ChevronRight size={13} className="text-text-secondary/60 shrink-0" />
          )}
          {isOpen ? (
            <FolderOpen size={14} className="text-accent-soft shrink-0" />
          ) : (
            <Folder size={14} className="text-accent-soft shrink-0" />
          )}
          <span className="truncate">{node.name}</span>
        </div>
      )}

      {(isOpen || !node.name) && (
        <div className={node.name ? 'pl-3.5 space-y-0.5 border-l border-white/5 ml-2 mt-0.5' : 'space-y-0.5'}>
          {childrenKeys.map((key) => (
            <TreeNode
              key={key}
              node={node.children[key]}
              onSelectFile={onSelectFile}
              selectedPath={selectedPath}
              searchTerm={searchTerm}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default function FileTree({ files = [], onSelectFile, selectedPath }) {
  const [searchTerm, setSearchTerm] = useState('')

  const filteredFiles = useMemo(() => {
    if (!searchTerm.trim()) return files
    const term = searchTerm.toLowerCase()
    return files.filter((f) => {
      const p = typeof f === 'string' ? f : f.file_path || f.path || ''
      return p.toLowerCase().includes(term)
    })
  }, [files, searchTerm])

  const tree = useMemo(() => buildFileTree(filteredFiles), [filteredFiles])

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      {/* Search Input */}
      <div className="p-3 border-b border-white/[0.07] shrink-0">
        <div className="relative">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search files..."
            className="w-full pl-8 pr-3 py-1.5 bg-white/[0.03] border border-white/10 hover:border-white/20 focus:border-rose-500/40 rounded-xl text-xs text-white placeholder-white/40 outline-none transition-all font-jetbrains-mono"
          />
        </div>
      </div>

      {/* Tree Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-0.5">
        {files.length === 0 ? (
          <div className="text-center py-8 text-xs text-text-secondary/50">
            No files available
          </div>
        ) : filteredFiles.length === 0 ? (
          <div className="text-center py-8 text-xs text-text-secondary/50">
            No matches found
          </div>
        ) : (
          <TreeNode
            node={tree}
            onSelectFile={onSelectFile}
            selectedPath={selectedPath}
            searchTerm={searchTerm}
          />
        )}
      </div>
    </div>
  )
}
