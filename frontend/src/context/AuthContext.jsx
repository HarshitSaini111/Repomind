import { createContext, useContext, useState, useEffect } from 'react'
import { authLogin, authSignup, authGetMe } from '../services/api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => localStorage.getItem('repomind_token') || null)
  const [loading, setLoading] = useState(true)

  // Global Auth Modal controls
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authModalTab, setAuthModalTab] = useState('login') // 'login' | 'signup'

  const openLogin = () => {
    setAuthModalTab('login')
    setAuthModalOpen(true)
  }

  const openSignup = () => {
    setAuthModalTab('signup')
    setAuthModalOpen(true)
  }

  const closeAuthModal = () => {
    setAuthModalOpen(false)
  }

  // Restore authenticated session on mount
  useEffect(() => {
    const storedToken = localStorage.getItem('repomind_token')
    if (!storedToken) {
      setLoading(false)
      return
    }

    authGetMe()
      .then((res) => {
        setUser(res.data)
        setToken(storedToken)
      })
      .catch(() => {
        // Expired or invalid token
        localStorage.removeItem('repomind_token')
        setUser(null)
        setToken(null)
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  const handleLogin = async (email, password) => {
    const res = await authLogin(email, password)
    const { access_token, user: userData } = res.data
    localStorage.setItem('repomind_token', access_token)
    setToken(access_token)
    setUser(userData)
    setAuthModalOpen(false)
    return userData
  }

  const handleSignup = async (email, password, name) => {
    const res = await authSignup(email, password, name)
    const { access_token, user: userData } = res.data
    localStorage.setItem('repomind_token', access_token)
    setToken(access_token)
    setUser(userData)
    setAuthModalOpen(false)
    return userData
  }

  const handleLogout = () => {
    localStorage.removeItem('repomind_token')
    setUser(null)
    setToken(null)
  }

  const value = {
    user,
    token,
    loading,
    isAuthenticated: !!user,
    authModalOpen,
    authModalTab,
    setAuthModalTab,
    openLogin,
    openSignup,
    closeAuthModal,
    login: handleLogin,
    signup: handleSignup,
    logout: handleLogout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

export default AuthContext
