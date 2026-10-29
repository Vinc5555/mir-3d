// -----------------------------------------------------------------------------
// Senkrechte Fortschrittsleiste am rechten Rand.
// Die Füllhöhe wird in Prozent berechnet:
// erster Abschnitt = 0 %, letzter Abschnitt = 100 %.
// role/aria-*: teilt Screenreadern mit, dass das ein Fortschrittsbalken ist.
// -----------------------------------------------------------------------------

import { sections } from '../config/sections.js'
import { useStore } from '../store/useStore.js'

export default function ProgressBar() {
  const index = useStore((s) => s.sectionIndex)
  return (
    <div
      className="progress"
      role="progressbar"
      aria-label="Fortschritt"
      aria-valuemin={1}
      aria-valuemax={sections.length}
      aria-valuenow={index + 1}
    >
      <div className="progress-fill" style={{ height: `${(index / (sections.length - 1)) * 100}%` }} />
    </div>
  )
}
