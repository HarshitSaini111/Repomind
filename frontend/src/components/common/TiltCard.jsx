import { useRef, useState } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'

export default function TiltCard({
  children,
  className = '',
  style = {},
  maxTilt = 8,
  glare = true,
  onClick,
}) {
  const cardRef = useRef(null)
  const [isHovered, setIsHovered] = useState(false)

  const mouseX = useMotionValue(0.5)
  const mouseY = useMotionValue(0.5)

  // Spring physics for buttery-smooth dampening
  const springConfig = { damping: 20, stiffness: 180, mass: 0.5 }
  const smoothMouseX = useSpring(mouseX, springConfig)
  const smoothMouseY = useSpring(mouseY, springConfig)

  // Map mouse position [0, 1] to tilt angle [-maxTilt, maxTilt]
  const rotateX = useTransform(smoothMouseY, [0, 1], [maxTilt, -maxTilt])
  const rotateY = useTransform(smoothMouseX, [0, 1], [-maxTilt, maxTilt])

  // Specular glare position percentage
  const glareX = useTransform(smoothMouseX, [0, 1], [0, 100])
  const glareY = useTransform(smoothMouseY, [0, 1], [0, 100])

  const handleMouseMove = (e) => {
    if (!cardRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width
    const y = (e.clientY - rect.top) / rect.height
    mouseX.set(x)
    mouseY.set(y)
  }

  const handleMouseEnter = () => {
    setIsHovered(true)
  }

  const handleMouseLeave = () => {
    setIsHovered(false)
    mouseX.set(0.5)
    mouseY.set(0.5)
  }

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      style={{
        transformStyle: 'preserve-3d',
        perspective: 1000,
        rotateX: isHovered ? rotateX : 0,
        rotateY: isHovered ? rotateY : 0,
        transition: isHovered ? 'none' : 'transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1)',
        ...style,
      }}
      className={`relative ${className}`}
    >
      {children}

      {/* Holographic specular glare */}
      {glare && isHovered && (
        <motion.div
          aria-hidden="true"
          className="absolute inset-0 rounded-[inherit] pointer-events-none z-30 transition-opacity duration-300"
          style={{
            background: `radial-gradient(circle at ${glareX.get()}% ${glareY.get()}%, rgba(255, 255, 255, 0.12) 0%, rgba(244, 63, 94, 0.08) 30%, transparent 70%)`,
          }}
        />
      )}
    </motion.div>
  )
}
