import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Github, CheckCircle2, AlertCircle, ArrowRight, Loader2, X, Sparkles } from 'lucide-react'
import { validateGithubUrl } from '../../utils/githubUrl.js'
import { analyzeRepository } from '../../services/api.js'

export default function ConnectRepoModal({ isOpen, onClose }) {
  const [url, setUrl] = useState('')
  const [touched, setTouched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [apiError, setApiError] = useState(null)
  const inputRef = useRef(null)
  const navigate = useNavigate()

  const validation = validateGithubUrl(url)
  const isInputValid = touched && url.length > 0 && validation.valid
  const hasInputError = touched && url.length > 0 && !validation.valid

  useEffect(() => {
    if (isOpen) {
      setUrl('')
      setTouched(false)
      setApiError(null)
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [isOpen])

  // ESC to close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && !loading) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, loading, onClose])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setTouched(true)

    if (!validation.valid) return

    setLoading(true)
    setApiError(null)

    try {
      const response = await analyzeRepository(url.trim())
      const repoData = response.data
      const repositoryId = repoData.id || repoData.repository_id
      onClose()
      if (repoData.status === 'completed') {
        navigate(`/workspace/${repositoryId}`)
      } else {
        navigate(`/indexing/${repositoryId}`)
      }
    } catch (err) {
      let msg = err.message || 'Failed to connect to repository. Please verify the URL.'
      if (err.status === 404) {
        msg = 'Repository not found on GitHub. Make sure it is public and the URL is correct.'
      } else if (err.status === 429) {
        // Could be RepoMind's own limiter or GitHub throttling; the server says which.
        msg = err.message || 'Too many requests. Please wait a minute and try again.'
      } else if (err.status === 422) {
        msg = 'Invalid GitHub repository specification.'
      } else if (err.status === 0) {
        msg = 'Cannot reach backend server. Please check your network connection.'
      }
      setApiError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={!loading ? onClose : undefined}
            className="fixed inset-0 bg-[#040206]/75 backdrop-blur-md"
          />

          {/* Panel */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="relative w-full max-w-[460px] rounded-3xl glass-card-tier1 glass-border p-7 shadow-2xl z-10 border border-white/20"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button
              onClick={onClose}
              disabled={loading}
              className="absolute top-5 right-5 w-8 h-8 rounded-full flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-white/10 transition-colors disabled:opacity-50"
              aria-label="Close modal"
            >
              <X size={18} />
            </button>

            {/* Header */}
            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-accent/20 to-accent-soft/10 border border-accent/30 flex items-center justify-center text-accent shadow-[0_0_20px_rgba(244,63,94,0.3)]">
                <Github size={22} />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-text-primary tracking-tight">Connect a Repository</h2>
                <p className="text-xs text-text-secondary mt-0.5">Index code to start intelligent conversation</p>
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-2">
                  Public GitHub Repository URL
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-text-secondary/60">
                    <Github size={16} />
                  </div>
                  <input
                    ref={inputRef}
                    type="text"
                    value={url}
                    onChange={(e) => {
                      setUrl(e.target.value)
                      setTouched(true)
                      setApiError(null)
                    }}
                    placeholder="https://github.com/owner/repository"
                    disabled={loading}
                    className={`w-full pl-10 pr-10 py-3 bg-white/[0.04] text-text-primary placeholder-text-secondary/40 text-xs sm:text-sm rounded-xl border transition-all duration-200 outline-none focus:ring-2 focus:ring-accent/30 font-jetbrains-mono ${
                      hasInputError || apiError
                        ? 'border-danger/60 focus:border-danger'
                        : isInputValid
                        ? 'border-success/60 focus:border-success'
                        : 'border-white/10 focus:border-accent/50'
                    }`}
                  />
                  <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none">
                    {isInputValid && <CheckCircle2 size={16} className="text-success" />}
                    {(hasInputError || apiError) && <AlertCircle size={16} className="text-danger" />}
                  </div>
                </div>

                {/* Validation error message */}
                {hasInputError && (
                  <p className="text-[11px] text-danger mt-1.5 flex items-center gap-1 font-manrope">
                    {validation.error}
                  </p>
                )}

                {/* API error */}
                {apiError && (
                  <div className="p-3 mt-2 rounded-xl bg-danger/10 border border-danger/20 text-danger text-xs leading-relaxed flex items-start gap-2">
                    <AlertCircle size={15} className="shrink-0 mt-0.5" />
                    <span>{apiError}</span>
                  </div>
                )}
              </div>

              {/* Submit Button */}
              <div className="pt-3">
                <button
                  type="submit"
                  disabled={loading || (touched && !validation.valid)}
                  className="w-full h-[48px] rounded-xl btn-primary flex items-center justify-center gap-2 text-sm font-semibold transition-all shadow-[0_4px_24px_rgba(244,63,94,0.35)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 size={18} className="animate-spin text-white" />
                      <span>Analyzing Repository...</span>
                    </>
                  ) : (
                    <>
                      <span>Analyze Repository</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </div>

              {/* Footer notice */}
              <p className="text-center text-[10px] text-text-secondary/60 pt-1">
                Public GitHub repos only · Max ~100MB download limit · Real-time indexing
              </p>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
