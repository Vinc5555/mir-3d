// =============================================================================
// useSequenceTimeline.js – startet und beendet die Abfolge nach dem Video (Phase B)
//
// Startet, sobald der Store eine Abfolge meldet (videoEnded legt sie an), und
// endet von selbst nach dem letzten Schritt (endSequence: Rückflug). Wird sie
// vorher aus dem Store entfernt – z.B. beim Abschnittswechsel (goToSection setzt
// Video und Abfolge zurück) –, wird die Timeline sofort abgebrochen.
// =============================================================================

import { useEffect } from 'react'
import { useStore } from '../store/useStore.js'
import { createAfterSequence } from './videoSequence.js'

export function useSequenceTimeline() {
  const sequence = useStore((s) => s.sequence)

  useEffect(() => {
    if (!sequence) return
    const { showInSequence, endSequence } = useStore.getState()
    const timeline = createAfterSequence(sequence.steps, { show: showInSequence, end: endSequence })
    return () => timeline.kill()
  }, [sequence])
}
