import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Sparkles, X, Mail, Lock, User, ArrowRight, Loader2, AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'

export default function AuthModal() {
  const { authModalOpen, authModalTab, setAuthModalTab, closeAuthModal, login, signup } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [successMsg, setSuccessMsg] = useState(null)

  const emailInputRef = useRef(null)

  useEffect(() => {
    if (authModalOpen) {
      setError(null)
      setSuccessMsg(null)
      setShowPassword(false)
      setTimeout(() => emailInputRef.current?.focus(), 100)
    }
  }, [authModalOpen, authModalTab])

  // ESC key to dismiss
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && authModalOpen && !loading) {
        closeAuthModal()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [authModalOpen, loading, closeAuthModal])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    if (!email.trim() || !password.trim()) {
      setError('Please provide both email and password.')
      return
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }

    setLoading(true)

    try {
      if (authModalTab === 'login') {
        await login(email.trim(), password)
      } else {
        await signup(email.trim(), password, name.trim())
      }
      setSuccessMsg(authModalTab === 'login' ? 'Successfully logged in!' : 'Account created successfully!')
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  if (!authModalOpen) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => !loading && closeAuthModal()}
          className="fixed inset-0 bg-black/85 backdrop-blur-md"
        />

        {/* Modal Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-md rounded-3xl bg-[#140612]/95 border border-white/20 shadow-[0_25px_80px_rgba(0,0,0,0.9),0_0_35px_rgba(244,63,94,0.18)] p-6 sm:p-8 overflow-hidden z-10"
        >
          {/* Subtle Ambient Radial Glow */}
          <div
            className="absolute -top-20 -right-20 w-52 h-52 rounded-full pointer-events-none opacity-30 blur-[60px]"
            style={{ background: 'radial-gradient(circle, #f43f5e 0%, #be123c 60%, transparent 80%)' }}
          />

          {/* Close Button */}
          <button
            onClick={closeAuthModal}
            disabled={loading}
            className="absolute top-5 right-5 p-2 rounded-full text-text-secondary hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>

          {/* Modal Header */}
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-accent to-accent-crimson flex items-center justify-center text-white shadow-md shadow-accent/30">
              <Sparkles size={16} />
            </div>
            <span className="text-sm font-jetbrains-mono tracking-wider text-accent uppercase font-semibold">
              RepoMind Access
            </span>
          </div>

          <h2 className="text-2xl font-bold text-white tracking-tight">
            {authModalTab === 'login' ? 'Welcome back' : 'Create an account'}
          </h2>
          <p className="text-xs text-text-secondary mt-1">
            {authModalTab === 'login'
              ? 'Sign in to access your indexed repositories and chat histories.'
              : 'Sign up to index custom codebases with grounded AI verification.'}
          </p>

          {/* Mode Switcher Tabs */}
          <div className="mt-5 p-1 rounded-xl bg-white/[0.04] border border-white/10 flex items-center">
            <button
              type="button"
              onClick={() => {
                setAuthModalTab('login')
                setError(null)
              }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                authModalTab === 'login'
                  ? 'bg-accent text-white shadow-sm shadow-accent/40'
                  : 'text-text-secondary hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthModalTab('signup')
                setError(null)
              }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                authModalTab === 'signup'
                  ? 'bg-accent text-white shadow-sm shadow-accent/40'
                  : 'text-text-secondary hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-start gap-2.5 text-xs text-rose-300 animate-in fade-in">
              <AlertCircle size={15} className="text-rose-400 shrink-0 mt-0.5" />
              <span className="leading-snug">{error}</span>
            </div>
          )}

          {/* Success Banner */}
          {successMsg && (
            <div className="mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2.5 text-xs text-emerald-300 animate-in fade-in">
              <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {authModalTab === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-white/80 mb-1.5 font-jetbrains-mono">
                  Full Name (Optional)
                </label>
                <div className="relative flex items-center">
                  <User size={15} className="absolute left-3.5 text-white/40 pointer-events-none" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Chen"
                    disabled={loading}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#1b0a19] border border-white/20 hover:border-white/30 focus:border-accent focus:ring-1 focus:ring-accent text-sm text-white placeholder-white/40 outline-none transition-all font-inter"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-white/80 mb-1.5 font-jetbrains-mono">
                Email Address
              </label>
              <div className="relative flex items-center">
                <Mail size={15} className="absolute left-3.5 text-white/40 pointer-events-none" />
                <input
                  ref={emailInputRef}
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="developer@company.com"
                  disabled={loading}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#1b0a19] border border-white/20 hover:border-white/30 focus:border-accent focus:ring-1 focus:ring-accent text-sm text-white placeholder-white/40 outline-none transition-all font-inter"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-white/80 mb-1.5 font-jetbrains-mono">
                Password
              </label>
              <div className="relative flex items-center">
                <Lock size={15} className="absolute left-3.5 text-white/40 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  disabled={loading}
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#1b0a19] border border-white/20 hover:border-white/30 focus:border-accent focus:ring-1 focus:ring-accent text-sm text-white placeholder-white/40 outline-none transition-all font-inter"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 text-white/40 hover:text-white/80 transition-colors cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 rounded-xl bg-gradient-to-r from-rose-500 to-accent text-white font-semibold text-sm shadow-lg shadow-accent/30 hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <span>{authModalTab === 'login' ? 'Sign In' : 'Create Account'}</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}
