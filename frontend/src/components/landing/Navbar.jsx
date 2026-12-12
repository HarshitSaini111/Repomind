import { useState, useEffect } from 'react'
import { Asterisk } from 'lucide-react'
import '../../xero.css'

export default function Navbar({ onOpenModal }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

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
