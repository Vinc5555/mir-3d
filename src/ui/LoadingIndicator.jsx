// -----------------------------------------------------------------------------
// Ladeanzeige im Modellbereich, solange die 3D-Ansicht noch nicht bereit ist:
//   1. das 3D-Programm wird nachgeladen (ohne Prozentangabe)
//   2. das Modell (Fortschritt in Prozent)
//   3. Bilder, Video und Sounds werden vorbereitet (x von y) – siehe scene/Preloader.jsx
// Verschwindet, sobald alles bereit ist; dann blendet das Modell ein.
// role="progressbar": Screenreader lesen den Fortschritt vor.
// -----------------------------------------------------------------------------

import { useStore } from '../store/useStore.js'

export default function LoadingIndicator() {
  const sceneReady = useStore((s) => s.sceneReady)
  const mediaReady = useStore((s) => s.mediaReady)
  const progress = useStore((s) => s.loadProgress)
  const done = useStore((s) => s.preloadDone)
  const total = useStore((s) => s.preloadTotal)
  const failed = useStore((s) => s.sceneFailed)
  if ((sceneReady && mediaReady) || failed) return null

  // Fortschritt: Modell zählt bis 50 %, das Vorbereiten der Medien die zweite Hälfte
  const share = sceneReady ? 0.5 + 0.5 * (total ? done / total : 0) : 0.5 * progress
  const percent = Math.round(share * 100)
  const text = sceneReady
    ? `Bilder und Medien werden vorbereitet … ${done} von ${total}`
    : progress > 0
      ? `3D-Modell wird geladen … ${Math.round(progress * 100)} %`
      : '3D-Ansicht wird vorbereitet …'
  return (
    <div
      className="loading"
      role="progressbar"
      aria-label="3D-Ansicht wird geladen"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={share > 0 ? percent : undefined}
    >
      <p>{text}</p>
      <div className="loading-bar">
        <div className="loading-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}
