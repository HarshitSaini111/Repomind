import { useEffect, useRef } from 'react'

export default function CosmicBackground({ variant = 'hero' }) {
  const isChat = variant === 'chat'
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animId
    let width = (canvas.width = window.innerWidth)
    let height = (canvas.height = window.innerHeight)

    const handleResize = () => {
      if (!canvas) return
      width = canvas.width = window.innerWidth
      height = canvas.height = window.innerHeight
    }
    window.addEventListener('resize', handleResize)

    // Smooth Interactive Mouse Tracking
    const mouse = {
      x: width * 0.5,
      y: height * 0.35,
      targetX: width * 0.5,
      targetY: height * 0.35,
      active: false,
    }

    const onMouseMove = (e) => {
      mouse.targetX = e.clientX
      mouse.targetY = e.clientY
      mouse.active = true
    }

    const onMouseLeave = () => {
      mouse.active = false
    }

    window.addEventListener('mousemove', onMouseMove, { passive: true })
    window.addEventListener('mouseleave', onMouseLeave)

    // Subtle dark floating micro-stardust
    const PARTICLE_COUNT = isChat ? 18 : 28
    const particles = []
    const particleColors = [
      { r: 244, g: 63, b: 94 },   // Ruby Rose
      { r: 251, g: 113, b: 133 }, // Soft Rose
      { r: 254, g: 205, b: 211 }, // Pale Rose
    ]

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const c = particleColors[Math.floor(Math.random() * particleColors.length)]
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() * 0.2 + 0.08),
        vy: -(Math.random() * 0.18 + 0.05),
        radius: Math.random() * 1.2 + 0.5,
        baseAlpha: Math.random() * 0.25 + 0.12,
        pulse: Math.random() * Math.PI * 2,
        color: c,
      })
    }

    // Soft dark-shade volumetric undulating silk waves
    const silkRibbons = [
      {
        angle: -0.58,
        yOffsetPercent: 0.72,
        amplitude: 28,
        wavelength: 0.0024,
        speed: 0.0012,
        thickness: Math.min(width, height) * 0.38,
        colorStart: 'rgba(244, 63, 94, 0.22)',
        colorMid: 'rgba(190, 18, 60, 0.11)',
        colorEnd: 'rgba(0, 0, 0, 0)',
      },
      {
        angle: -0.62,
        yOffsetPercent: 0.86,
        amplitude: 36,
        wavelength: 0.0018,
        speed: 0.0009,
        thickness: Math.min(width, height) * 0.44,
        colorStart: 'rgba(251, 113, 133, 0.16)',
        colorMid: 'rgba(190, 18, 60, 0.08)',
        colorEnd: 'rgba(0, 0, 0, 0)',
      },
    ]

    let time = 0

    // 60 FPS Render Loop
    const render = () => {
      time += 1

      // Mouse lerping with smooth easing
      mouse.x += (mouse.targetX - mouse.x) * 0.04
      mouse.y += (mouse.targetY - mouse.y) * 0.04

      ctx.clearRect(0, 0, width, height)

      // Use 'screen' blend mode for soft optical light
      ctx.globalCompositeOperation = 'screen'

      // 1. Draw Living Volumetric Undulating Silk Ribbons (Moody & Dark)
      if (!isChat) {
        for (let r = 0; r < silkRibbons.length; r++) {
          const ribbon = silkRibbons[r]
          const centerY = height * ribbon.yOffsetPercent + Math.sin(time * ribbon.speed + r) * 18

          const grad = ctx.createLinearGradient(
            0,
            centerY - ribbon.thickness * 0.5,
            width * 0.8,
            centerY + ribbon.thickness * 0.5
          )
          grad.addColorStop(0, ribbon.colorStart)
          grad.addColorStop(0.5, ribbon.colorMid)
          grad.addColorStop(1, ribbon.colorEnd)

          ctx.fillStyle = grad
          ctx.beginPath()

          const startX = -80
          const startY = centerY + Math.sin(time * ribbon.speed) * ribbon.amplitude
          ctx.moveTo(startX, startY)

          for (let x = startX; x <= width + 80; x += 36) {
            const y =
              centerY +
              Math.sin(x * ribbon.wavelength + time * ribbon.speed + r * 1.5) * ribbon.amplitude +
              (x - width * 0.5) * ribbon.angle
            ctx.lineTo(x, y)
          }

          ctx.lineTo(width + 80, height + 80)
          ctx.lineTo(-80, height + 80)
          ctx.closePath()
          ctx.fill()
        }
      }

      // 2. Subtle Velvet Rose Cursor Light Pool
      if (mouse.active) {
        const mouseRadius = Math.min(width, height) * 0.28
        const mouseGrad = ctx.createRadialGradient(
          mouse.x,
          mouse.y,
          0,
          mouse.x,
          mouse.y,
          mouseRadius
        )
        mouseGrad.addColorStop(0, 'rgba(251, 113, 133, 0.09)')
        mouseGrad.addColorStop(0.4, 'rgba(225, 29, 72, 0.04)')
        mouseGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')

        ctx.fillStyle = mouseGrad
        ctx.beginPath()
        ctx.arc(mouse.x, mouse.y, mouseRadius, 0, Math.PI * 2)
        ctx.fill()
      }

      // 3. Stardust Micro-particles
      ctx.globalCompositeOperation = 'source-over'
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]

        p.x += p.vx
        p.y += p.vy
        p.pulse += 0.02

        if (p.x > width + 20) p.x = -20
        if (p.y < -20) p.y = height + 20

        const alpha = Math.min(
          0.6,
          Math.max(0.08, p.baseAlpha + Math.sin(p.pulse) * 0.12)
        )

        ctx.beginPath()
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${p.color.r}, ${p.color.g}, ${p.color.b}, ${alpha})`
        ctx.fill()
      }

      animId = requestAnimationFrame(render)
    }

    render()

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseleave', onMouseLeave)
    }
  }, [isChat])

  return (
    <div
      aria-hidden="true"
      style={{ transform: 'translate3d(0, 0, 0)', willChange: 'transform' }}
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 select-none bg-[#030104]"
    >
      {/* 1. Base Silk Crimson Waves Photograph in Rich Vibrant Satin Shade */}
      <img
        src="/silk-bg.jpg"
        alt=""
        className={`fixed inset-0 w-full h-full object-cover object-center pointer-events-none select-none transition-all duration-1000 ${
          isChat
            ? 'opacity-40 filter brightness-65 contrast-120 saturate-105'
            : 'opacity-85 filter brightness-85 contrast-115 saturate-110'
        }`}
      />

      {/* 2. Hardware-Accelerated 60 FPS Living Motion & Interactive Lighting Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* 3. Deep Obsidian Vignette - keeping background dark, clean & premium */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: isChat
            ? 'radial-gradient(ellipse 90% 80% at 50% 30%, transparent 25%, rgba(6, 1, 6, 0.65) 65%, rgba(3, 1, 3, 0.94) 100%)'
            : 'radial-gradient(ellipse 95% 85% at 50% 35%, transparent 35%, rgba(14, 3, 12, 0.45) 70%, rgba(6, 1, 5, 0.88) 100%)',
        }}
      />
    </div>
  )
}
