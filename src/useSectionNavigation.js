// =============================================================================
// useSectionNavigation.js – Steuerung "Scrollen wechselt den Abschnitt"
//
// Das ist ein eigener React-Hook (Funktion, die mit "use" beginnt).
// Er hört auf Mausrad, Tastatur und Touch-Gesten und zählt einen
// Abschnitts-Index hoch oder runter. Die Seite selbst scrollt dabei nicht.
// =============================================================================

import { useCallback, useEffect, useRef, useState } from 'react'

// Sperrzeit nach einem Wechsel (in Millisekunden), damit ein Scroll-Schwung
// (v.a. Touchpad, das viele Events hintereinander schickt) nicht mehrere
// Abschnitte auf einmal überspringt. Passt zur Animationsdauer im CSS (1.2s).
const LOCK_MS = 900
// Minimale Scroll-Stärke, ab der gewechselt wird – filtert minimale
// Bewegungen heraus, z.B. leichtes Berühren des Touchpads.
const WHEEL_THRESHOLD = 20
// Minimale Wischdistanz auf Touch-Geräten (in Pixeln)
const SWIPE_THRESHOLD = 50

// count  = Anzahl der Abschnitte (damit der Index nicht über das Ende hinausläuft)
// paused = true → Navigation gesperrt (z.B. während man im Raum steht)
export function useSectionNavigation(count, paused = false) {
  // useState: Wert, bei dessen Änderung React die Seite neu zeichnet.
  // index = aktueller Abschnitt, setIndex = Funktion zum Ändern.
  const [index, setIndex] = useState(0)

  // useRef: Wert, der sich zwischen den Neuzeichnungen merkt, aber selbst
  // KEIN Neuzeichnen auslöst – ideal für interne Hilfswerte.
  const lockedUntil = useRef(0) // Zeitpunkt, bis zu dem Eingaben ignoriert werden
  const touchStartY = useRef(null) // Y-Position, an der eine Wischgeste begann

  // Direkt zu einem bestimmten Abschnitt springen (z.B. für spätere Buttons).
  // Math.min/Math.max begrenzen den Wert auf 0 … count-1.
  // useCallback: Die Funktion wird nur neu erzeugt, wenn sich count ändert.
  const goTo = useCallback(
    (target) => {
      lockedUntil.current = performance.now() + LOCK_MS
      setIndex(Math.min(count - 1, Math.max(0, target)))
    },
    [count],
  )

  // Einen Schritt vor (direction = 1) oder zurück (direction = -1).
  const step = useCallback(
    (direction) => {
      // Noch in der Sperrzeit? Dann Eingabe ignorieren.
      if (performance.now() < lockedUntil.current) return
      lockedUntil.current = performance.now() + LOCK_MS
      // i => ... : Rechnet mit dem aktuellsten Wert von index weiter
      setIndex((i) => Math.min(count - 1, Math.max(0, i + direction)))
    },
    [count],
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
      // Tasten in Bedienelementen (z.B. Regler im Steuermodul) nicht abfangen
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

  // Nach außen geben wir den aktuellen Index und die Sprung-Funktion zurück
  return { index, goTo }
}
