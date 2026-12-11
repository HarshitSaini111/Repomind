import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useState, useEffect } from 'react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import Home from './pages/Home.jsx'
import Indexing from './pages/Indexing.jsx'
import Chat from './pages/Chat.jsx'
import ConnectRepoModal from './components/landing/ConnectRepoModal.jsx'
import AuthModal from './components/auth/AuthModal.jsx'
import { RepoProvider } from './context/RepoContext.jsx'
import { AuthProvider } from './context/AuthContext.jsx'

export default function App() {
  const [showModal, setShowModal] = useState(false)
  const location = useLocation()

  // Initialize Lenis smooth inertial scrolling (landing page only)
  useEffect(() => {
    if (
      location.pathname.startsWith('/chat') ||
      location.pathname.startsWith('/workspace') ||
      location.pathname.startsWith('/indexing')
    ) {
      return
    }

    const lenis = new Lenis({
      lerp: 0.1,            // Snappy & buttery smooth 60/120fps interpolation
      smoothWheel: true,    // Smooth out discrete mouse wheel ticks
      wheelMultiplier: 1.0, // 1:1 natural wheel distance
      touchMultiplier: 1.0, // 1:1 natural touch response without rubber-banding
      syncTouch: false,     // Allow native smooth Mac trackpad gestures
      orientation: 'vertical',
      gestureOrientation: 'vertical',
    })

    let rafId
    function raf(time) {
      lenis.raf(time)
      rafId = requestAnimationFrame(raf)
    }

    rafId = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(rafId)
      lenis.destroy()
    }
  }, [location.pathname])

  return (
    <AuthProvider>
      <RepoProvider>
        <Routes>
          <Route path="/" element={<Home showModal={showModal} setShowModal={setShowModal} />} />
          <Route path="/indexing/:repoId" element={<Indexing />} />
          <Route path="/workspace/:repoId" element={<Chat defaultModule="overview" />} />
          <Route path="/workspace/:repoId/:module" element={<Chat defaultModule="overview" />} />
          <Route path="/chat/:repoId" element={<Chat defaultModule="chat" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>

        {/* Global Modals */}
        <ConnectRepoModal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
        />
        <AuthModal />
      </RepoProvider>
    </AuthProvider>
  )
}
