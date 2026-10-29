// =============================================================================
// pulse.js – Pulsieren der Hervorhebung beim Betreten eines Abschnitts.
// Reine Rechenfunktionen ohne React (getestet in tests/unit).
// =============================================================================

import { PULSE_COUNT, PULSE_PERIOD } from '../../config/look.js'

// Helligkeit der Markierung (0 = aus, 1 = voll) für die Zeit t seit Betreten
// des Abschnitts: Kosinus-Welle 0→1→0 …, nach dem letzten Hochpulsen bleibt sie bei 1.
export function pulseLevel(t) {
  const end = (PULSE_COUNT - 0.5) * PULSE_PERIOD // Zeitpunkt des letzten Maximums
  if (t >= end) return 1
  return 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / PULSE_PERIOD)
}
