import { useEffect, useRef, useCallback } from 'react'

export function usePolling(fn, interval = 1500, active = true) {
  const fnRef = useRef(fn)
  const timerRef = useRef(null)

  useEffect(() => {
    fnRef.current = fn
  }, [fn])

  const stop = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!active) {
      stop()
      return
    }

    fnRef.current()
    timerRef.current = setInterval(() => {
      fnRef.current()
    }, interval)

    return stop
  }, [active, interval, stop])

  return { stop }
}

export default usePolling
