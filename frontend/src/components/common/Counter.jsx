import { useEffect, useState } from 'react'

export default function Counter({ from = 0, to = 100, duration = 1.8, format = true }) {
  const [count, setCount] = useState(from)

  useEffect(() => {
    let startTime = null
    let animFrame = null

    const step = (timestamp) => {
      if (!startTime) startTime = timestamp
      const progress = Math.min((timestamp - startTime) / (duration * 1000), 1)

      // Out-cubic easing: 1 - Math.pow(1 - progress, 3)
      const ease = 1 - Math.pow(1 - progress, 3)
      const current = Math.floor(from + (to - from) * ease)

      setCount(current)

      if (progress < 1) {
        animFrame = requestAnimationFrame(step)
      } else {
        setCount(to)
      }
    }

    animFrame = requestAnimationFrame(step)

    return () => {
      if (animFrame) cancelAnimationFrame(animFrame)
    }
  }, [from, to, duration])

  return <span>{format ? count.toLocaleString() : count}</span>
}
