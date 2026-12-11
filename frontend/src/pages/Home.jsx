import { useState } from 'react'
import Navbar from '../components/landing/Navbar.jsx'
import RepoMindHero from '../components/landing/RepoMindHero.jsx'
import HowItWorks from '../components/landing/HowItWorks.jsx'
import FeaturesSection from '../components/landing/FeaturesSection.jsx'
import CTASection from '../components/landing/CTASection.jsx'
import Footer from '../components/landing/Footer.jsx'
import CosmicBackground from '../components/landing/CosmicBackground.jsx'

export default function Home({ showModal, setShowModal }) {
  return (
    <div className="relative min-h-screen w-full bg-[#030104] text-[#f8fafc] overflow-x-clip selection:bg-[#f43f5e] selection:text-white">
      {/* Background ambient canvas / stars / nebulae */}
      <CosmicBackground />

      {/* Floating Global Navbar - ALWAYS on top across entire page */}
      <Navbar onOpenModal={() => setShowModal(true)} />

      {/* Radiant Top Light Shade matching backgrounds.supply strength */}
      <div
        style={{ transform: 'translate3d(0, 0, 0)', willChange: 'transform' }}
        className="absolute top-0 left-0 right-0 h-[680px] pointer-events-none z-0 overflow-hidden"
      >
        {/* Sweeping top-left vibrant rose-magenta silk light flare */}
        <div className="absolute -top-[120px] -left-[100px] w-[950px] h-[550px] rounded-[100%] bg-gradient-to-br from-rose-500/35 via-pink-600/18 to-transparent blur-[90px]" />

        {/* Center overhead radiant spotlight */}
        <div className="absolute -top-[140px] left-1/2 -translate-x-1/2 w-[1150px] h-[480px] rounded-[100%] bg-gradient-to-b from-rose-400/28 via-rose-600/15 to-transparent blur-[80px]" />

        {/* Delicate horizon light beam */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[980px] max-w-[92vw] h-[1.5px] bg-gradient-to-r from-transparent via-rose-300/50 to-transparent shadow-[0_0_25px_rgba(244,63,94,0.5)]" />
      </div>

      {/* Top subtle fade mask so scrolling content smoothly tucks underneath */}
      <div className="fixed top-0 left-0 right-0 h-24 bg-gradient-to-b from-[#030104]/80 via-[#030104]/35 to-transparent pointer-events-none z-40" />

      {/* Main Container */}
      <div className="relative z-10 w-full flex flex-col items-center">
        {/* Hero Section */}
        <RepoMindHero onOpenModal={() => setShowModal(true)} />

        {/* How It Works Section */}
        <HowItWorks />

        {/* Features Capabilities Grid */}
        <FeaturesSection />

        {/* Final High-Converting CTA */}
        <CTASection onOpenModal={() => setShowModal(true)} />

        {/* Comprehensive Footer */}
        <Footer onOpenModal={() => setShowModal(true)} />
      </div>
    </div>
  )
}
