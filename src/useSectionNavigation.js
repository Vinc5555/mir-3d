import { useCallback, useEffect, useRef, useState } from 'react'

// Sperrzeit nach einem Wechsel, damit ein Scroll-Schwung (v.a. Touchpad)
// nicht mehrere Abschnitte auf einmal überspringt.
const LOCK_MS = 900
// Minimale Scroll-Stärke, ab der gewechselt wird
const WHEEL_THRESHOLD = 20
// Minimale Wischdistanz auf Touch-Geräten (px)
const SWIPE_THRESHOLD = 50

// Wechselt beim Scrollen / Pfeiltasten / Wischen den aktiven Abschnitt,
// statt die Seite tatsächlich zu scrollen.
export function useSectionNavigation(count) {
  const [index, setIndex] = useState(0)
  const lockedUntil = useRef(0)
  const touchStartY = useRef(null)

  const goTo = useCallback(
    (target) => {
      lockedUntil.current = performance.now() + LOCK_MS
      setIndex(Math.min(count - 1, Math.max(0, target)))
    },
    [count],
  )

  const step = useCallback(
    (direction) => {
      if (performance.now() < lockedUntil.current) return
      lockedUntil.current = performance.now() + LOCK_MS
      setIndex((i) => Math.min(count - 1, Math.max(0, i + direction)))
    },
    [count],
  )

  useEffect(() => {
    const onWheel = (e) => {
      e.preventDefault()
      if (Math.abs(e.deltaY) < WHEEL_THRESHOLD) return
      step(e.deltaY > 0 ? 1 : -1)
    }

    const onKey = (e) => {
      if (['ArrowDown', 'PageDown', ' '].includes(e.key)) {
        e.preventDefault()
        step(1)
      } else if (['ArrowUp', 'PageUp'].includes(e.key)) {
        e.preventDefault()
        step(-1)
      }
    }

    const onTouchStart = (e) => {
      touchStartY.current = e.touches[0].clientY
    }
    const onTouchEnd = (e) => {
      if (touchStartY.current === null) return
      const diff = touchStartY.current - e.changedTouches[0].clientY
      touchStartY.current = null
      if (Math.abs(diff) > SWIPE_THRESHOLD) step(diff > 0 ? 1 : -1)
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKey)
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd)
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
    }
  }, [step])

  return { index, goTo }
}
