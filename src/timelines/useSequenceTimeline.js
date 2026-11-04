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
import { createAfterSequence, sequencePhases } from './videoSequence.js'

export function useSequenceTimeline() {
  const sequence = useStore((s) => s.sequence)

  useEffect(() => {
    if (!sequence) return
    const { showInSequence, setSequenceMix, endSequence } = useStore.getState()
    const phases = sequencePhases(sequence.steps, sequence.fadeOut)
    const timeline = createAfterSequence(phases, { show: showInSequence, setMix: setSequenceMix, end: endSequence })
    return () => timeline.kill()
  }, [sequence])
}
