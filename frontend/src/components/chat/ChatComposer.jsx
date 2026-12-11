import { useState, useRef, useEffect } from 'react'
import { ArrowUp, Sparkles } from 'lucide-react'

export default function ChatComposer({ onSend, disabled = false, placeholder = 'Ask about this codebase...' }) {
  const [text, setText] = useState('')
  const textareaRef = useRef(null)

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`
    }
  }, [text])

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleSend = () => {
    const trimmed = text.trim()
    if (!trimmed || disabled) return
    onSend(trimmed)
    setText('')
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }

  return (
    <div className="relative p-3.5 sm:p-4 rounded-2xl bg-[#11040f]/90 backdrop-blur-2xl border border-white/12 hover:border-white/20 focus-within:border-rose-500/40 focus-within:ring-2 focus-within:ring-rose-500/20 transition-all duration-200 shadow-[0_12px_40px_rgba(0,0,0,0.6),0_0_24px_rgba(244,63,94,0.08)]">
      <div className="flex items-end gap-3">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          rows={1}
          disabled={disabled}
          style={{ outline: 'none', boxShadow: 'none' }}
          className="flex-1 bg-transparent text-[14px] text-white placeholder-white/40 outline-none focus:outline-none border-none ring-0 focus:ring-0 resize-none max-h-[180px] leading-relaxed py-1 font-sans selection:bg-rose-500/40 selection:text-white"
        />

        <button
          onClick={handleSend}
          disabled={!text.trim() || disabled}
          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all duration-150 ${
            text.trim() && !disabled
              ? 'bg-gradient-to-r from-rose-500 to-rose-600 text-white shadow-md shadow-rose-500/35 hover:brightness-110 active:scale-95 cursor-pointer'
              : 'bg-white/10 text-white/40 border border-white/10 cursor-not-allowed'
          }`}
          aria-label="Send message"
        >
          <ArrowUp size={16} strokeWidth={2.4} />
        </button>
      </div>

      {/* Clear, High-Contrast Helper Text & Badges */}
      <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-white/[0.08] text-[11px] font-jetbrains-mono">
        <div className="flex items-center gap-2 text-white/50">
          <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[10px] text-white/75 font-mono font-medium shadow-xs">
            Enter
          </kbd>
          <span className="font-sans">to send</span>
          <span className="text-white/20 mx-0.5">·</span>
          <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[10px] text-white/75 font-mono font-medium shadow-xs">
            Shift + Enter
          </kbd>
          <span className="font-sans">for newline</span>
        </div>

        <div className="hidden sm:flex items-center gap-1.5 text-white/50">
          <Sparkles size={12} className="text-rose-400/90" />
          <span className="font-sans text-[11.5px]">Grounded in verified source code citations</span>
        </div>
      </div>
    </div>
  )
}
