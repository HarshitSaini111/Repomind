import { useState, useEffect } from 'react'
import { Asterisk, LogOut, ChevronDown } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import '../../xero.css'

export default function Navbar({ onOpenModal }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [userDropdownOpen, setUserDropdownOpen] = useState(false)
  const { user, isAuthenticated, openLogin, logout } = useAuth()

  // Body overflow locking when mobile drawer opens
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileMenuOpen])

  // Track page scroll to apply floating compact glass style to navbar
  useEffect(() => {
    let lastState = false
    const handleScroll = () => {
      const isScrolled = window.scrollY > 20
      if (isScrolled !== lastState) {
        lastState = isScrolled
        setScrolled(isScrolled)
      }
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const handleScroll = (href) => {
    setMobileMenuOpen(false)
    const el = document.querySelector(href)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <nav className={`xero-nav ${scrolled ? 'scrolled' : ''}`}>
      {/* Brand Logo (Rose Asterisk Badge + RepoMind) */}
      <div className="nav-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
        <div className="nav-logo-badge" title="RepoMind Home">
          <Asterisk size={18} strokeWidth={2.6} />
        </div>
        <span className="nav-logo">
          Repo<span>Mind</span>
        </span>
      </div>

      {/* Mobile Hamburger Toggle Button */}
      <button
        className={`menu-toggle ${mobileMenuOpen ? 'active' : ''}`}
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        aria-label="Toggle Navigation"
      >
        <span></span>
        <span></span>
      </button>

      {/* Nav Menu (Desktop + Mobile Drawer) */}
      <div className={`nav-menu ${mobileMenuOpen ? 'active' : ''}`}>
        <ul className="nav-links">
          <li>
            <a onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Home</a>
          </li>
          <li>
            <a onClick={() => handleScroll('#how-it-works')}>How It Works</a>
          </li>
          <li>
            <a onClick={() => handleScroll('#features')}>Features</a>
          </li>
          <li>
            <a onClick={() => handleScroll('#preview')}>Preview</a>
          </li>
          <li>
            <a onClick={() => handleScroll('#docs')}>Platform</a>
          </li>
        </ul>

        <div className="nav-actions">
          {/* Sign In / User Profile Badge */}
          {isAuthenticated ? (
            <div className="relative">
              <button
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="btn-login"
                title={user?.email}
              >
                <div className="w-4 h-4 rounded-full bg-accent/25 flex items-center justify-center text-accent text-[10px] font-bold">
                  {user?.name ? user.name[0].toUpperCase() : user?.email[0].toUpperCase()}
                </div>
                <span className="max-w-[90px] truncate font-medium">
                  {user?.name || user?.email.split('@')[0]}
                </span>
                <ChevronDown size={11} className="text-white/60" />
              </button>

              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-[#140612]/95 border border-white/15 p-2 shadow-2xl backdrop-blur-xl z-50">
                  <div className="px-3 py-2 border-b border-white/10 text-[11px]">
                    <p className="text-white font-medium truncate">{user?.name || 'User'}</p>
                    <p className="text-white/50 truncate">{user?.email}</p>
                  </div>
                  <button
                    onClick={() => {
                      setUserDropdownOpen(false)
                      logout()
                    }}
                    className="w-full mt-1 px-3 py-2 rounded-xl text-left text-xs text-rose-300 hover:bg-rose-500/15 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <LogOut size={13} />
                    <span>Log Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              className="btn-login"
              onClick={() => {
                setMobileMenuOpen(false)
                openLogin()
              }}
              title="Sign into RepoMind"
            >
              Sign in
            </button>
          )}

          {/* Solid White 'Get now' Style Button */}
          <button
            className="btn-signup"
            onClick={() => {
              setMobileMenuOpen(false)
              if (onOpenModal) onOpenModal()
            }}
          >
            Connect Repo
          </button>
        </div>
      </div>
    </nav>
  )
}
