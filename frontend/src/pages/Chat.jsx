import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  Sparkles,
  ChevronLeft,
  Plus,
  FileCode,
  FolderTree,
  PanelLeftClose,
  PanelLeftOpen,
  MessageSquare,
  User,
  Menu,
  Pencil,
  Trash2,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  LayoutDashboard,
  Code2,
  SearchCode,
  Webhook,
  Package,
  BookOpen,
  Lock,
} from 'lucide-react'
import CosmicBackground from '../components/landing/CosmicBackground.jsx'
import FileTree from '../components/chat/FileTree.jsx'
import ChatComposer from '../components/chat/ChatComposer.jsx'
import SourceViewer from '../components/chat/SourceViewer.jsx'
import OverviewPanel from '../components/workspace/OverviewPanel.jsx'
import CodeExplorerPanel from '../components/workspace/CodeExplorerPanel.jsx'
import InvestigatePanel from '../components/workspace/InvestigatePanel.jsx'
import ApiExplorerPanel from '../components/workspace/ApiExplorerPanel.jsx'
import DependenciesPanel from '../components/workspace/DependenciesPanel.jsx'
import DocumentationPanel from '../components/workspace/DocumentationPanel.jsx'
import { highlightLine } from '../utils/codeHighlight.jsx'
import {
  getRepository,
  getFiles,
  sendMessage,
  getConversations,
  getMessages,
  renameConversation,
  deleteConversation,
} from '../services/api.js'
import { useRepo } from '../context/RepoContext.jsx'

const WORKSPACE_MODULES = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'explorer', label: 'Code Explorer', icon: Code2 },
  { id: 'investigate', label: 'Investigate', icon: SearchCode },
  { id: 'api', label: 'API Explorer', icon: Webhook },
  { id: 'dependencies', label: 'Dependencies', icon: Package },
  { id: 'docs', label: 'Documentation', icon: BookOpen },
]

const SUGGESTIONS = [
  'Explain this project from scratch.',
  'How does authentication and token verification work?',
  'Where are the primary API routes and endpoints defined?',
  'Where is the database connection configured?',
  'What are the important modules and how do they connect?',
]

export default function Chat({ defaultModule = 'chat' }) {
  const { repoId, module: routeModule } = useParams()
  const navigate = useNavigate()
  const { currentRepo, setCurrentRepo } = useRepo()

  const resolvedDefault = WORKSPACE_MODULES.some((m) => m.id === routeModule)
    ? routeModule
    : defaultModule
  const [activeModule, setActiveModule] = useState(resolvedDefault)
  const [explorerFilePath, setExplorerFilePath] = useState(null)
  const [explorerLineRange, setExplorerLineRange] = useState(null)

  const [repo, setRepo] = useState(currentRepo)
  const [repoError, setRepoError] = useState(null)
  const [files, setFiles] = useState([])
  const [conversations, setConversations] = useState([
    { id: 'default', title: 'Codebase Overview', active: true },
  ])
  const [activeConvId, setActiveConvId] = useState('default')
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedSource, setSelectedSource] = useState(null)

  // Conversation Management states
  const [editingConvId, setEditingConvId] = useState(null)
  const [editTitle, setEditTitle] = useState('')
  const [deleteConfirmId, setDeleteConfirmId] = useState(null)
  const [chatsCollapsed, setChatsCollapsed] = useState(false)

  // Resizable Panes Dimensions
  const [rightPanelWidth, setRightPanelWidth] = useState(() => {
    const saved = localStorage.getItem('repomind_right_panel_width')
    return saved ? Math.max(280, Math.min(parseInt(saved, 10), 900)) : 440
  })
  const [chatsSectionHeight, setChatsSectionHeight] = useState(() => {
    const saved = localStorage.getItem('repomind_chats_section_height')
    return saved ? Math.max(80, Math.min(parseInt(saved, 10), 500)) : 210
  })

  // Dragging active states (for 60 FPS zero-lag resizing)
  const [isDraggingRight, setIsDraggingRight] = useState(false)
  const [isDraggingSidebar, setIsDraggingSidebar] = useState(false)

  // Sidebar visibility states
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(true)
  const [rightPanelOpen, setRightPanelOpen] = useState(true)
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)

  const messagesEndRef = useRef(null)

  // Fetch repository metadata and file list
  useEffect(() => {
    if (!repoId) return
    setRepoError(null)

    getRepository(repoId)
      .then((res) => {
        const data = res.data
        setRepo(data)
        setCurrentRepo(data)
        if (data?.status === 'failed') {
          setRepoError(data.error_message || 'Repository indexing failed. Please resubmit from the home page.')
        } else if (data?.status && data.status !== 'completed') {
          navigate(`/indexing/${repoId}`, { replace: true })
        }
      })
      .catch((err) => {
        setRepoError(err.message || 'Repository not found or unavailable.')
      })

    getFiles(repoId)
      .then((res) => {
        const list = res.data?.files || res.data || []
        setFiles(list)
      })
      .catch((err) => {
        console.error('Failed to load files', err)
      })

    // Fetch existing conversations for this repo
    getConversations(repoId)
      .then((res) => {
        const convList = res.data || []
        if (convList.length > 0) {
          setConversations(convList)
          const latestConv = convList[0]
          setActiveConvId(latestConv.id)
          // Load messages for latest conversation
          getMessages(latestConv.id).then((msgRes) => {
            setMessages(msgRes.data || [])
          }).catch((err) => console.error('Failed to load messages', err))
        }
      })
      .catch((err) => {
        console.error('Failed to load conversations', err)
      })
  }, [repoId, setCurrentRepo, navigate])

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  // Select a conversation
  const handleSelectConversation = (convId) => {
    setActiveConvId(convId)
    if (convId === 'default') {
      setMessages([])
      return
    }
    setLoading(true)
    getMessages(convId)
      .then((res) => {
        setMessages(res.data || [])
      })
      .catch((err) => {
        console.error('Failed to load messages', err)
      })
      .finally(() => setLoading(false))
  }

  // Send message
  const handleSendMessage = async (text) => {
    if (!text.trim() || loading) return

    const userMsg = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, userMsg])
    setLoading(true)

    try {
      const convToSend = activeConvId === 'default' ? null : activeConvId
      const res = await sendMessage(repoId, convToSend, text)
      const data = res.data

      const aiMsg = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.answer || data.message || data.content || data.response || 'No response returned.',
        citations: data.citations || [],
        created_at: new Date().toISOString(),
      }

      setMessages((prev) => [...prev, aiMsg])

      // If a new conversation was created on the backend
      if (data.conversation_id) {
        const newConvId = data.conversation_id
        setActiveConvId(newConvId)
        setConversations((prev) => {
          const exists = prev.some((c) => c.id === newConvId)
          if (exists) return prev
          const shortTitle = text.slice(0, 30) + (text.length > 30 ? '...' : '')
          // Filter out temporary default if it was empty
          const filtered = prev.filter((c) => c.id !== 'default')
          return [{ id: newConvId, title: shortTitle }, ...filtered]
        })
      }

      // If citations exist and right panel is closed or no source selected, open first citation
      if (data.citations && data.citations.length > 0 && !selectedSource) {
        setSelectedSource(data.citations[0])
      }
    } catch (err) {
      const errorMsg = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `**Error:** ${err.message || 'Failed to generate response. Please try again.'}`,
        isError: true,
      }
      setMessages((prev) => [...prev, errorMsg])
    } finally {
      setLoading(false)
    }
  }

  // Handle citation click
  const handleCitationClick = (citation) => {
    setSelectedSource(citation)
    setRightPanelOpen(true)
  }

  // Handle file select from file tree
  const handleFileSelect = (filePath, fileData) => {
    setSelectedSource({
      file_path: filePath,
      content: fileData?.content,
      fetchFull: true,
    })
    setRightPanelOpen(true)
    setMobileDrawerOpen(false)
  }

  // Start new chat
  const handleNewChat = () => {
    const newId = 'default'
    setConversations((prev) => {
      const hasDefault = prev.some((c) => c.id === 'default')
      if (hasDefault) return prev
      return [{ id: 'default', title: 'New Conversation' }, ...prev]
    })
    setActiveConvId(newId)
    setMessages([])
    setSelectedSource(null)
    setEditingConvId(null)
    setDeleteConfirmId(null)
  }

  // Start rename
  const handleStartRename = (conv) => {
    setEditingConvId(conv.id)
    setEditTitle(conv.title || '')
    setDeleteConfirmId(null)
  }

  // Save rename
  const handleSaveRename = async (convId) => {
    const trimmed = editTitle.trim()
    if (!trimmed) {
      setEditingConvId(null)
      return
    }

    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, title: trimmed } : c))
    )
    setEditingConvId(null)

    if (convId !== 'default') {
      try {
        await renameConversation(convId, trimmed)
      } catch (err) {
        console.error('Failed to rename conversation', err)
      }
    }
  }

  // Cancel rename
  const handleCancelRename = () => {
    setEditingConvId(null)
    setEditTitle('')
  }

  // Delete chat
  const handleDeleteChat = async (convId) => {
    if (deleteConfirmId !== convId) {
      setDeleteConfirmId(convId)
      return
    }

    setDeleteConfirmId(null)
    const remaining = conversations.filter((c) => c.id !== convId)
    setConversations(remaining)

    if (activeConvId === convId) {
      if (remaining.length > 0 && remaining[0].id !== 'default') {
        handleSelectConversation(remaining[0].id)
      } else {
        handleNewChat()
      }
    }

    if (convId !== 'default') {
      try {
        await deleteConversation(convId)
      } catch (err) {
        console.error('Failed to delete conversation', err)
      }
    }
  }

  // Persist Resized Dimensions
  useEffect(() => {
    try {
      localStorage.setItem('repomind_right_panel_width', rightPanelWidth.toString())
    } catch (_) {}
  }, [rightPanelWidth])

  useEffect(() => {
    try {
      localStorage.setItem('repomind_chats_section_height', chatsSectionHeight.toString())
    } catch (_) {}
  }, [chatsSectionHeight])

  // Drag handler for Right Code Panel (Horizontal expand/shrink with 60 FPS RAF)
  const handleRightPanelResizeStart = (e) => {
    e.preventDefault()
    setIsDraggingRight(true)
    const clientX = e.type === 'touchstart' ? e.touches[0].clientX : e.clientX
    const startX = clientX
    const startWidth = rightPanelWidth

    let rafId = null
    const handleMove = (moveEvent) => {
      const curX = moveEvent.type === 'touchmove' ? moveEvent.touches[0].clientX : moveEvent.clientX
      if (rafId) cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => {
        const delta = startX - curX
        const maxWidth = Math.floor(window.innerWidth * 0.72)
        const newWidth = Math.min(Math.max(260, startWidth + delta), maxWidth)
        setRightPanelWidth(newWidth)
      })
    }

    const handleEnd = () => {
      if (rafId) cancelAnimationFrame(rafId)
      setIsDraggingRight(false)
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseup', handleEnd)
      window.removeEventListener('touchmove', handleMove)
      window.removeEventListener('touchend', handleEnd)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    window.addEventListener('mousemove', handleMove, { passive: true })
    window.addEventListener('mouseup', handleEnd)
    window.addEventListener('touchmove', handleMove, { passive: true })
    window.addEventListener('touchend', handleEnd)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  // Drag handler for Left Sidebar Recent Chats & Files (Vertical expand/shrink with 60 FPS RAF)
  const handleSidebarResizeStart = (e) => {
    e.preventDefault()
    setIsDraggingSidebar(true)
    const clientY = e.type === 'touchstart' ? e.touches[0].clientY : e.clientY
    const startY = clientY
    const startHeight = chatsSectionHeight

    let rafId = null
    const handleMove = (moveEvent) => {
      const curY = moveEvent.type === 'touchmove' ? moveEvent.touches[0].clientY : moveEvent.clientY
      if (rafId) cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => {
        const delta = curY - startY
        const maxHeight = Math.floor(window.innerHeight * 0.65)
        const newHeight = Math.min(Math.max(75, startHeight + delta), maxHeight)
        setChatsSectionHeight(newHeight)
      })
    }

    const handleEnd = () => {
      if (rafId) cancelAnimationFrame(rafId)
      setIsDraggingSidebar(false)
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseup', handleEnd)
      window.removeEventListener('touchmove', handleMove)
      window.removeEventListener('touchend', handleEnd)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    window.addEventListener('mousemove', handleMove, { passive: true })
    window.addEventListener('mouseup', handleEnd)
    window.addEventListener('touchmove', handleMove, { passive: true })
    window.addEventListener('touchend', handleEnd)
    document.body.style.cursor = 'row-resize'
    document.body.style.userSelect = 'none'
  }

  const owner = repo?.owner || 'Repository'
  const name = repo?.name || 'Explorer'

  useEffect(() => {
    setExplorerFilePath(null)
    setExplorerLineRange(null)
    setSelectedSource(null)
  }, [repoId])

  useEffect(() => {
    if (routeModule && WORKSPACE_MODULES.some((m) => m.id === routeModule)) {
      setActiveModule(routeModule)
    } else if (!routeModule) {
      setActiveModule(defaultModule)
    }
  }, [routeModule, defaultModule])

  const switchModule = (modId) => {
    setActiveModule(modId)
    if (repoId) {
      navigate(`/workspace/${repoId}/${modId}`, { replace: true })
    }
  }

  const handleOpenInExplorer = (filePath, startLine = null, endLine = null) => {
    if (!filePath) return
    setExplorerFilePath(filePath)
    setExplorerLineRange(startLine ? { start: startLine, end: endLine || startLine } : null)
    switchModule('explorer')
  }

  const handleAskAboutFile = (filePath) => {
    if (!filePath) return
    setSelectedSource({ file_path: filePath, fetchFull: true })
    setRightPanelOpen(true)
    switchModule('chat')
    handleSendMessage(`Explain \`${filePath}\`: its responsibilities, key functions/classes, and how it connects to the rest of the repository.`)
  }

  const handleOpenCitationInPanel = (citation) => {
    setSelectedSource(citation)
    setRightPanelOpen(true)
  }

  if (repoError) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-bg-primary text-text-primary p-6 relative overflow-hidden">
        <CosmicBackground variant="chat" />
        <div className="relative z-10 max-w-md w-full rounded-3xl glass-card-tier1 glass-border border border-white/15 bg-[#10050c]/90 p-8 text-center shadow-2xl">
          <h2 className="text-lg font-semibold text-white mb-2">Repository Unavailable</h2>
          <p className="text-xs text-text-secondary leading-relaxed mb-6">{repoError}</p>
          <button
            onClick={() => navigate('/')}
            className="px-6 py-2.5 rounded-full btn-primary text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <ChevronLeft size={14} />
            <span>Back to Home</span>
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-bg-primary text-text-primary overflow-hidden selection:bg-accent selection:text-white">
      {/* Background (variant: chat) */}
      <CosmicBackground variant="chat" />

      {/* Global Top 7-Module Workspace Navigation Bar */}
      <header className="relative z-20 border-b border-white/[0.08] bg-[#070207]/90 backdrop-blur-2xl px-3 sm:px-5 py-2 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <button
            onClick={() => navigate('/')}
            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-white/70 hover:text-white transition-colors cursor-pointer"
            title="Back to Home"
          >
            <ChevronLeft size={15} />
          </button>
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-rose-500/30 to-rose-950/50 border border-rose-500/40 flex items-center justify-center text-rose-300 shrink-0">
            <Sparkles size={12} />
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-xs font-jetbrains-mono truncate">
            <span className="text-white/45">{owner}</span>
            <span className="text-white/30">/</span>
            <span className="font-semibold text-white truncate max-w-[160px]">{name}</span>
          </div>
        </div>

        {/* 7 Workspace Module Tabs */}
        <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
          {WORKSPACE_MODULES.map((mod) => {
            const Icon = mod.icon
            const isActive = activeModule === mod.id
            return (
              <button
                key={mod.id}
                onClick={() => switchModule(mod.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-rose-500/18 text-white border-rose-500/40 shadow-[0_0_16px_rgba(244,63,94,0.2)]'
                    : 'text-white/60 hover:text-white hover:bg-white/[0.05] border-transparent'
                }`}
              >
                <Icon size={13} className={isActive ? 'text-rose-400' : 'text-white/50'} />
                <span>{mod.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-jetbrains-mono text-emerald-300 shrink-0">
          <Lock size={10} />
          <span>Read-Only</span>
        </div>
      </header>

      {/* Main Container */}
      <div className="relative z-10 flex-1 flex min-h-0 overflow-hidden">
        {activeModule === 'overview' && (
          <OverviewPanel
            repoId={repoId}
            onOpenFile={handleOpenInExplorer}
            onSwitchModule={switchModule}
          />
        )}

        {activeModule === 'explorer' && (
          <CodeExplorerPanel
            repoId={repoId}
            files={files}
            initialFilePath={explorerFilePath}
            initialLineRange={explorerLineRange}
            onAskAboutFile={handleAskAboutFile}
          />
        )}

        {activeModule === 'investigate' && (
          <>
            <InvestigatePanel
              repoId={repoId}
              files={files}
              onOpenCitation={handleOpenCitationInPanel}
            />
            {selectedSource && rightPanelOpen && (
              <SourceViewer
                repoId={repoId}
                selectedSource={selectedSource}
                isCollapsed={false}
                onToggleCollapse={() => setRightPanelOpen(false)}
                onClose={() => setSelectedSource(null)}
                width={rightPanelWidth}
              />
            )}
          </>
        )}

        {activeModule === 'api' && (
          <ApiExplorerPanel repoId={repoId} onOpenFile={handleOpenInExplorer} />
        )}

        {activeModule === 'dependencies' && (
          <DependenciesPanel repoId={repoId} onOpenFile={handleOpenInExplorer} />
        )}

        {activeModule === 'docs' && (
          <DocumentationPanel repoId={repoId} repoName={name} />
        )}

        {activeModule === 'chat' && (
          <>
        {/* ========================================================= */}
        {/* LEFT SIDEBAR (Desktop & Mobile Drawer) */}
        {/* ========================================================= */}
        <aside
          className={`
            fixed lg:static inset-y-0 left-0 z-40 min-h-0
            w-64 sm:w-72 bg-[#080208]/92 backdrop-blur-2xl
            border-r border-white/[0.08] flex flex-col transition-transform duration-300
            ${mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
            ${!leftSidebarOpen && 'lg:hidden'}
          `}
        >
          {/* Top Brand / Repo Header */}
          <div className="p-3.5 border-b border-white/[0.07] flex items-center justify-between shrink-0 bg-white/[0.01]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-rose-500/25 to-rose-950/40 border border-rose-500/35 flex items-center justify-center text-rose-400 shrink-0 shadow-sm">
                <Sparkles size={13} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate font-jetbrains-mono tracking-tight">
                  <span className="text-white/45 font-normal">{owner}/</span>
                  <span className="text-white ml-0.5">{name}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-jetbrains-mono mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span>Indexed</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => setMobileDrawerOpen(false)}
              className="lg:hidden p-1 rounded-lg text-white/50 hover:text-white"
            >
              <ChevronLeft size={18} />
            </button>
          </div>

          {/* New Chat Button */}
          <div className="p-3 pb-2 shrink-0">
            <button
              onClick={handleNewChat}
              className="w-full py-2 px-3 rounded-xl bg-white/[0.04] hover:bg-rose-500/10 border border-white/10 hover:border-rose-500/30 text-xs font-medium text-white/90 hover:text-white flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer shadow-sm group"
            >
              <Plus size={13} className="text-rose-400 group-hover:rotate-90 transition-transform duration-200" />
              <span>New Conversation</span>
            </button>
          </div>

          {/* Conversations Section (Scrollable, with Rename & Delete) */}
          <div className="px-3 py-1 flex flex-col shrink-0">
            <div className="flex items-center justify-between px-1.5 mb-1.5 select-none">
              <span className="text-[10px] font-semibold text-white/45 uppercase tracking-wider font-jetbrains-mono flex items-center gap-1.5">
                <MessageSquare size={11} className="text-rose-400" />
                Recent Chats ({conversations.length})
              </span>
              <button
                onClick={() => setChatsCollapsed(!chatsCollapsed)}
                className="text-white/40 hover:text-white transition-colors p-0.5 rounded hover:bg-white/5"
                title={chatsCollapsed ? 'Expand chats' : 'Collapse chats'}
              >
                {chatsCollapsed ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
              </button>
            </div>

            {!chatsCollapsed && (
              <div
                style={{ height: `${chatsSectionHeight}px` }}
                className="overflow-y-auto pr-1 space-y-1 custom-scrollbar"
              >
                {conversations.map((c) => (
                  <div
                    key={c.id}
                    className={`group relative flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl text-xs cursor-pointer transition-all duration-150 ${
                      activeConvId === c.id
                        ? 'bg-rose-500/15 text-white font-medium border border-rose-500/30 shadow-[0_2px_12px_rgba(244,63,94,0.15)]'
                        : 'text-white/60 hover:text-white hover:bg-white/[0.04]'
                    }`}
                    onClick={() => {
                      if (editingConvId !== c.id && deleteConfirmId !== c.id) {
                        handleSelectConversation(c.id)
                      }
                    }}
                  >
                    {editingConvId === c.id ? (
                      <div className="flex items-center gap-1 w-full" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveRename(c.id)
                            if (e.key === 'Escape') handleCancelRename()
                          }}
                          autoFocus
                          className="flex-1 bg-black/60 border border-accent/60 rounded px-1.5 py-0.5 text-xs text-text-primary focus:outline-none"
                        />
                        <button
                          onClick={() => handleSaveRename(c.id)}
                          className="p-1 hover:text-accent text-emerald-400"
                          title="Save title"
                        >
                          <Check size={12} />
                        </button>
                        <button
                          onClick={handleCancelRename}
                          className="p-1 hover:text-danger text-text-secondary"
                          title="Cancel"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ) : deleteConfirmId === c.id ? (
                      <div className="flex items-center justify-between w-full py-0.5" onClick={(e) => e.stopPropagation()}>
                        <span className="text-[11px] text-danger font-medium">Delete chat?</span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleDeleteChat(c.id)}
                            className="px-2 py-0.5 rounded bg-danger/20 hover:bg-danger/30 text-danger text-[10px] font-semibold"
                            title="Confirm delete"
                          >
                            Yes
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(null)}
                            className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-text-secondary text-[10px]"
                            title="Cancel"
                          >
                            No
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <MessageSquare size={13} className="shrink-0 text-accent/60 group-hover:text-accent" />
                          <span className="truncate">{c.title}</span>
                        </div>

                        {/* Hover Actions: Rename & Delete */}
                        <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 shrink-0 transition-opacity">
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              handleStartRename(c)
                            }}
                            className="p-1 rounded hover:bg-white/10 text-text-secondary/70 hover:text-accent transition-colors"
                            title="Rename chat"
                          >
                            <Pencil size={11} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDeleteChat(c.id)
                            }}
                            className="p-1 rounded hover:bg-white/10 text-text-secondary/70 hover:text-danger transition-colors"
                            title="Delete chat"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Draggable Divider between Recent Chats & Files */}
          {!chatsCollapsed && (
            <div
              onMouseDown={handleSidebarResizeStart}
              onTouchStart={handleSidebarResizeStart}
              className={`w-full h-3 -my-0.5 z-20 cursor-row-resize flex items-center justify-center group select-none transition-colors shrink-0 ${
                isDraggingSidebar ? 'bg-accent/20' : 'hover:bg-white/[0.04]'
              }`}
              title="Drag up or down to adjust chats and files height"
            >
              <div
                className={`h-0.5 rounded-full transition-all duration-150 ${
                  isDraggingSidebar
                    ? 'w-24 bg-accent shadow-[0_0_8px_rgba(244,63,94,0.6)]'
                    : 'w-12 bg-white/20 group-hover:bg-accent group-hover:w-20'
                }`}
              />
            </div>
          )}

          {/* Repository File Tree */}
          <div className="flex-1 flex flex-col min-h-0 mt-1 border-t border-white/[0.07]">
            <div className="px-3 pt-2.5 pb-1 flex items-center justify-between text-[10px] font-semibold text-white/45 uppercase tracking-wider font-jetbrains-mono shrink-0">
              <span className="flex items-center gap-1.5">
                <FolderTree size={12} className="text-rose-400" />
                Files ({files.length})
              </span>
            </div>
            <div className="flex-1 overflow-hidden min-h-0">
              <FileTree
                files={files}
                onSelectFile={handleFileSelect}
                selectedPath={selectedSource?.file_path || selectedSource?.path}
              />
            </div>
          </div>

          {/* Bottom Back to Home */}
          <div className="p-3 border-t border-white/[0.07] bg-white/[0.01]">
            <button
              onClick={() => navigate('/')}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-white/55 hover:text-white transition-colors rounded-xl hover:bg-white/[0.04] cursor-pointer"
            >
              <ChevronLeft size={14} className="text-white/40" />
              <span>Back to Landing</span>
            </button>
          </div>
        </aside>

        {/* Backdrop for mobile drawer */}
        {mobileDrawerOpen && (
          <div
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 bg-black/60 z-30 lg:hidden backdrop-blur-sm"
          />
        )}

        {/* ========================================================= */}
        {/* CENTER CHAT MAIN VIEW */}
        {/* ========================================================= */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden bg-gradient-to-b from-[#090309]/60 via-[#040104]/80 to-[#020103]">
          {/* Top Navbar / Header */}
          <header className="h-14 px-5 border-b border-white/[0.08] flex items-center justify-between shrink-0 bg-[#070207]/80 backdrop-blur-xl">
            <div className="flex items-center gap-3">
              {/* Mobile menu button */}
              <button
                onClick={() => setMobileDrawerOpen(true)}
                className="lg:hidden p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/5 cursor-pointer"
                aria-label="Open sidebar"
              >
                <Menu size={18} />
              </button>

              {/* Toggle Left Sidebar on desktop */}
              <button
                onClick={() => setLeftSidebarOpen(!leftSidebarOpen)}
                className="hidden lg:flex p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                title={leftSidebarOpen ? 'Hide files sidebar' : 'Show files sidebar'}
              >
                {leftSidebarOpen ? <PanelLeftClose size={17} /> : <PanelLeftOpen size={17} />}
              </button>

              {/* Repo info breadcrumb */}
              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-jetbrains-mono">
                  <span className="text-white/45">{owner}</span>
                  <span className="text-white/30">/</span>
                  <span className="font-semibold text-white">{name}</span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 font-jetbrains-mono shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  Ready
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleNewChat}
                className="px-3.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-rose-500/10 border border-white/10 hover:border-rose-500/30 text-xs font-medium text-white flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
              >
                <Plus size={13} className="text-rose-400" />
                <span>New Chat</span>
              </button>
            </div>
          </header>

          {/* Messages Scroll Area */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-6">
            {messages.length === 0 ? (
              /* Welcome State */
              <div className="max-w-2xl mx-auto py-8 sm:py-14 text-center">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-500/20 to-pink-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mx-auto mb-5 shadow-[0_0_30px_rgba(244,63,94,0.35)]">
                  <Sparkles size={26} />
                </div>

                <h2 className="text-2xl font-light text-white tracking-tight">
                  What would you like to know about <br />
                  <span className="font-semibold text-rose-200">{name}</span>?
                </h2>

                <p className="mt-3 text-xs sm:text-sm text-white/60 max-w-md mx-auto leading-relaxed">
                  RepoMind has indexed this repository. Ask any question to inspect code patterns, APIs, and business logic.
                </p>

                {/* 5 Suggestion Cards */}
                <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                  {SUGGESTIONS.map((suggestion, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSendMessage(suggestion)}
                      className="p-3.5 rounded-xl bg-white/[0.03] hover:bg-rose-500/10 border border-white/10 hover:border-rose-500/30 text-xs text-white/70 hover:text-white transition-all duration-200 group text-left cursor-pointer flex items-start gap-2.5 shadow-sm"
                    >
                      <Sparkles size={14} className="text-rose-400/60 group-hover:text-rose-400 shrink-0 mt-0.5 transition-colors" />
                      <span className="leading-snug">{suggestion}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              /* Message Thread */
              <div className="max-w-3xl mx-auto space-y-6">
                {messages.map((msg) => {
                  const isUser = msg.role === 'user'

                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-3.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isUser && (
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500/25 via-pink-600/10 to-transparent border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0 shadow-md shadow-rose-950/40 mt-1">
                          <Sparkles size={14} className="text-rose-400" />
                        </div>
                      )}

                      <div className={`max-w-[85%] sm:max-w-[82%] ${isUser ? 'order-1' : ''}`}>
                        {/* Bubble */}
                        <div
                          className={`text-xs sm:text-[13.5px] leading-relaxed ${
                            isUser
                              ? 'rounded-2xl rounded-tr-md px-4.5 py-3.5 bg-[#1e0a1c]/90 border border-rose-500/25 text-white shadow-[0_4px_20px_rgba(0,0,0,0.4)]'
                              : 'rounded-2xl rounded-tl-md p-5 bg-[#0e040c]/80 backdrop-blur-md border border-white/[0.09] text-slate-100 shadow-[0_8px_32px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.06)]'
                          }`}
                        >
                          {isUser ? (
                            <p className="whitespace-pre-wrap font-sans text-white/95 leading-relaxed text-[13.5px]">{msg.content}</p>
                          ) : (
                            <div className="prose-dark text-xs sm:text-[13.5px]">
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
                                {msg.content}
                              </ReactMarkdown>
                            </div>
                          )}
                        </div>

                        {/* Citations Chips for AI Responses */}
                        {!isUser && msg.citations && msg.citations.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5 items-center pl-1">
                            <span className="text-[10px] uppercase tracking-wider text-white/40 font-jetbrains-mono mr-1">
                              Sources:
                            </span>
                            {msg.citations.map((cite, cIdx) => (
                              <button
                                key={cIdx}
                                onClick={() => handleCitationClick(cite)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.03] hover:bg-rose-500/10 border border-white/10 hover:border-rose-500/30 text-[11px] font-jetbrains-mono text-white/75 hover:text-white transition-all cursor-pointer shadow-xs group"
                              >
                                <FileCode size={11} className="text-rose-400 group-hover:scale-110 transition-transform" />
                                <span className="truncate max-w-[150px] sm:max-w-[220px]">
                                  {cite.file_path || cite.path}
                                </span>
                                {cite.start_line && (
                                  <span className="text-rose-400 text-[10px] bg-rose-500/10 border border-rose-500/20 px-1.5 py-0.2 rounded font-medium">
                                    L{cite.start_line}
                                    {cite.end_line ? `–${cite.end_line}` : ''}
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {isUser && (
                        <div className="w-8 h-8 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-white/70 shrink-0 mt-1 shadow-xs">
                          <User size={14} />
                        </div>
                      )}
                    </div>
                  )
                })}

                {/* Typing Indicator */}
                {loading && (
                  <div className="flex gap-3.5 justify-start items-center">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500/25 to-rose-950/40 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0 shadow-md">
                      <Sparkles size={14} className="text-rose-400" />
                    </div>
                    <div className="bg-[#0e040c]/80 border border-white/[0.09] px-4 py-3 rounded-2xl rounded-tl-sm flex items-center gap-1.5 shadow-sm">
                      <div className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                      <div className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse delay-150" />
                      <div className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse delay-300" />
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Bottom Chat Composer */}
          <div className="p-4 sm:p-5 border-t border-white/[0.08] bg-[#070207]/85 backdrop-blur-xl">
            <div className="max-w-3xl mx-auto">
              <ChatComposer
                onSend={handleSendMessage}
                disabled={loading}
                placeholder="Ask about this codebase..."
              />
            </div>
          </div>
        </main>

        {/* Horizontal Resizer between Center Chat & Right Source Panel */}
        {rightPanelOpen && (
          <div
            onMouseDown={handleRightPanelResizeStart}
            onTouchStart={handleRightPanelResizeStart}
            className={`w-2.5 -ml-1 z-30 cursor-col-resize h-full flex items-center justify-center group select-none transition-colors shrink-0 ${
              isDraggingRight ? 'bg-accent/20' : 'hover:bg-white/[0.04]'
            }`}
            title="Drag left or right to expand/shrink code inspector"
          >
            <div
              className={`w-[2px] rounded-full transition-all duration-150 ${
                isDraggingRight
                  ? 'h-24 bg-accent shadow-[0_0_8px_rgba(244,63,94,0.6)]'
                  : 'h-10 bg-white/20 group-hover:bg-accent group-hover:h-16'
              }`}
            />
          </div>
        )}

        {/* ========================================================= */}
        {/* RIGHT SOURCE VIEWER PANEL */}
        {/* ========================================================= */}
        <SourceViewer
          repoId={repoId}
          selectedSource={selectedSource}
          isCollapsed={!rightPanelOpen}
          onToggleCollapse={() => setRightPanelOpen(!rightPanelOpen)}
          onClose={() => setSelectedSource(null)}
          width={rightPanelWidth}
          isResizing={isDraggingRight}
        />
          </>
        )}
      </div>
    </div>
  )
}
