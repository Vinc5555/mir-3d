// =============================================================================
// useSectionNavigation.js – Steuerung "Scrollen wechselt den Abschnitt"
//
// Das ist ein eigener React-Hook (Funktion, die mit "use" beginnt).
// Er hört auf Mausrad, Tastatur und Touch-Gesten und zählt den
// Abschnitts-Index im Store hoch oder runter. Die Seite selbst scrollt dabei nicht.
// =============================================================================

import { useCallback, useEffect, useRef } from 'react'
import { useStore } from './store/useStore.js'

// Sperrzeit nach einem Wechsel (in Millisekunden), damit ein Scroll-Schwung
// (v.a. Touchpad, das viele Events hintereinander schickt) nicht mehrere
// Abschnitte auf einmal überspringt. Passt zur Animationsdauer im CSS (1.2s).
const LOCK_MS = 900
// Minimale Scroll-Stärke, ab der gewechselt wird – filtert minimale
// Bewegungen heraus, z.B. leichtes Berühren des Touchpads.
const WHEEL_THRESHOLD = 20
// Minimale Wischdistanz auf Touch-Geräten (in Pixeln)
const SWIPE_THRESHOLD = 50

// paused = true → Navigation gesperrt (z.B. während man im Raum steht)
export function useSectionNavigation(paused = false) {
  // Abschnitt wechseln – der Index selbst steht im Store (sectionIndex)
  const stepSection = useStore((s) => s.stepSection)

  // useRef: Wert, der sich zwischen den Neuzeichnungen merkt, aber selbst
  // KEIN Neuzeichnen auslöst – ideal für interne Hilfswerte.
  const lockedUntil = useRef(0) // Zeitpunkt, bis zu dem Eingaben ignoriert werden
  const touchStartY = useRef(null) // Y-Position, an der eine Wischgeste begann

  // Einen Schritt vor (direction = 1) oder zurück (direction = -1).
  // Die Begrenzung auf den ersten/letzten Abschnitt übernimmt der Store.
  // useCallback: Die Funktion wird nur einmal erzeugt.
  const step = useCallback(
    (direction) => {
      // Noch in der Sperrzeit? Dann Eingabe ignorieren.
      if (performance.now() < lockedUntil.current) return
      lockedUntil.current = performance.now() + LOCK_MS
      stepSection(direction)
    },
    [stepSection],
  )

  // useEffect: Wird nach dem ersten Zeichnen ausgeführt. Hier melden wir die
  // Event-Listener am Fenster an. Die zurückgegebene Funktion (return) meldet
  // sie wieder ab, wenn die Komponente verschwindet – sonst würden sie sich
  // bei jedem Neuladen (Hot Reload) doppelt anmelden.
  useEffect(() => {
    if (paused) return // gesperrt: keine Listener → Mausrad/Tasten wechseln nichts

    // --- Mausrad / Touchpad ---
    const onWheel = (e) => {
      e.preventDefault() // verhindert das normale Scrollen der Seite
      if (Math.abs(e.deltaY) < WHEEL_THRESHOLD) return
      // deltaY > 0 = nach unten gescrollt → nächster Abschnitt
      step(e.deltaY > 0 ? 1 : -1)
    }

    // --- Tastatur ---
    const onKey = (e) => {
      // Tasten in Bedienelementen (z.B. Schalter und Buttons der Bedienleiste) nicht abfangen
      if (e.target.closest?.('[role="slider"], [role="button"], button, input')) return
      if (['ArrowDown', 'PageDown', ' '].includes(e.key)) {
        e.preventDefault()
        step(1)
      } else if (['ArrowUp', 'PageUp'].includes(e.key)) {
        e.preventDefault()
        step(-1)
      }
    }

    // --- Touch (Handy/Tablet): Start- und Endposition des Fingers vergleichen ---
    const onTouchStart = (e) => {
      touchStartY.current = e.touches[0].clientY
    }
    const onTouchEnd = (e) => {
      if (touchStartY.current === null) return
      // positiv = Finger nach oben gewischt → nächster Abschnitt
      const diff = touchStartY.current - e.changedTouches[0].clientY
      touchStartY.current = null
      if (Math.abs(diff) > SWIPE_THRESHOLD) step(diff > 0 ? 1 : -1)
    }

    // passive: false ist nötig, damit preventDefault() beim Mausrad greift
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKey)
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd)

    // Aufräumen
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
    }
  }, [step, paused]) // Effekt neu ausführen, wenn sich step oder paused ändert
}
