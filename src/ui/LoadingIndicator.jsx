// -----------------------------------------------------------------------------
// Ladeanzeige im Modellbereich, solange die 3D-Ansicht noch nicht steht:
// zuerst wird das 3D-Programm nachgeladen (ohne Prozentangabe), dann das Modell
// (mit Fortschritt in Prozent). Verschwindet, sobald die Szene bereit ist.
// role="progressbar": Screenreader lesen den Fortschritt vor.
// -----------------------------------------------------------------------------

import { useStore } from '../store/useStore.js'

export default function LoadingIndicator() {
  const ready = useStore((s) => s.sceneReady)
  const progress = useStore((s) => s.loadProgress)
  const failed = useStore((s) => s.sceneFailed)
  if (ready || failed) return null
  const percent = Math.round(progress * 100)
  return (
    <div
      className="loading"
      role="progressbar"
      aria-label="3D-Ansicht wird geladen"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress > 0 ? percent : undefined}
    >
      <p>{progress > 0 ? `3D-Modell wird geladen … ${percent} %` : '3D-Ansicht wird vorbereitet …'}</p>
      <div className="loading-bar">
        <div className="loading-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}
