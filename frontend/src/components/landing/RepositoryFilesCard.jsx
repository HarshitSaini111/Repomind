import { FolderTree, Folder, FileText, ChevronRight } from 'lucide-react'

const files = [
  { type: 'folder', name: 'src/', depth: 0, open: true },
  { type: 'folder', name: 'components/', depth: 1, open: false },
  { type: 'folder', name: 'backend/', depth: 0, open: true },
  { type: 'folder', name: 'routes/', depth: 1, open: false },
  { type: 'file', name: 'package.json', depth: 0 },
]

export default function RepositoryFilesCard({ style = {}, className = '' }) {
  return (
    <div
      className={`glass-card-tier2 glass-border ${className}`}
      style={{
        borderRadius: '18px',
        padding: '18px 20px',
        width: '240px',
        background: 'linear-gradient(160deg, rgba(255,255,255,0.065), rgba(255,255,255,0.02)), rgba(14, 5, 12, 0.75)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.45), 0 0 30px rgba(244, 63, 94, 0.08)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        ...style,
      }}
    >
      {/* Header */}
      <div className="flex items-center gap-2 mb-3.5 select-none">
        <div className="w-6 h-6 rounded-md bg-accent/15 border border-accent/20 flex items-center justify-center text-accent">
          <FolderTree size={13} />
        </div>
        <span className="text-[12.5px] font-semibold text-text-primary/90 tracking-wide">
          Repository Files
        </span>
      </div>

      {/* File tree */}
      <div className="flex flex-col gap-1 font-jetbrains-mono text-[12px] select-none">
        {files.map((item, i) => (
          <div
            key={i}
            className="flex items-center gap-1.5 py-1 px-1.5 rounded-md hover:bg-white/[0.04] transition-colors cursor-default text-text-secondary/85 hover:text-text-primary"
            style={{ paddingLeft: `${item.depth * 14 + 6}px` }}
          >
            {item.type === 'folder' ? (
              <>
                <ChevronRight
                  size={11}
                  className={`text-accent-pale/70 transition-transform ${item.open ? 'rotate-90' : ''}`}
                />
                <Folder size={12} className="text-accent-pale/80" />
                <span className="text-text-primary/90">{item.name}</span>
              </>
            ) : (
              <>
                <span className="w-3" />
                <FileText size={12} className="text-accent-purple/70" />
                <span className="text-text-secondary">{item.name}</span>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
