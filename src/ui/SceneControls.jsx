// -----------------------------------------------------------------------------
// Bedienleiste unter dem Modell: Hue Lights, nächste Szene, Duft, Video.
// Jeder Knopf erscheint nur, wenn der Abschnitt ihn braucht; im Raum
// (Im-Raum-Modus) ist die ganze Leiste ausgeblendet.
// Liest und ändert den Zustand direkt im Store.
// -----------------------------------------------------------------------------

import NextSceneIcon from '../icons/NextSceneIcon.jsx'
import PlayPauseIcon from '../icons/PlayPauseIcon.jsx'
import ScentIcon from '../icons/ScentIcon.jsx'
import { selectHasVideo, selectScenes, selectSection, selectVideoPlaying, useStore } from '../store/useStore.js'

export default function SceneControls() {
  const section = useStore(selectSection)
  const immersive = useStore((s) => s.immersiveMode !== null)
  // Schalter "Hue Lights" (Lichtleisten über den Leinwänden) – nur in Abschnitten mit hueLights
  const hueOn = useStore((s) => s.hueOn)
  const toggleHue = useStore((s) => s.toggleHue)
  // Szenen des Abschnitts (z.B. ['forest', 'beach']) und Nummer der angezeigten
  const scenes = useStore(selectScenes)
  const sceneIndex = useStore((s) => s.sceneIndex)
  const nextScene = useStore((s) => s.nextScene)
  // Duft-Button: Jeder Klick legt im Store einen Auftrag an → Duftwolke im Raum
  const releaseScent = useStore((s) => s.releaseScent)
  // Video der aktuellen Szene
  const hasVideo = useStore(selectHasVideo)
  const videoPlaying = useStore(selectVideoPlaying)
  const toggleVideo = useStore((s) => s.toggleVideo)

  // Leiste nur in der Außenansicht und nur, wenn es etwas zu bedienen gibt
  const show = !immersive && (section.hueLights || scenes.length > 1 || hasVideo || section.scent)
  if (!show) return null

  return (
    <div className="scene-controls">
      {/* Schalter Hue Lights.
          role="switch" + aria-checked: Screenreader erkennen ihn als An/Aus-Schalter */}
      {section.hueLights && (
        <div className="control">
          <span id="hue-label">Hue Lights</span>
          <button
            className="switch"
            role="switch"
            aria-checked={hueOn}
            aria-labelledby="hue-label"
            onClick={toggleHue}
          >
            <span className="switch-knob" />
          </button>
        </div>
      )}

      {/* Nächste Szene (nur wenn der Abschnitt mehr als eine hat) */}
      {scenes.length > 1 && (
        <button
          className="control scene-button"
          onClick={nextScene}
          aria-label={`Nächste Szene (aktuell ${(sceneIndex % scenes.length) + 1} von ${scenes.length})`}
        >
          Szene
          <NextSceneIcon />
        </button>
      )}

      {/* Duft ausgeben (orange) → Duftwolke im Raum */}
      {section.scent && (
        <button className="scent-button" onClick={releaseScent} aria-label="Duft ausgeben">
          <ScentIcon />
        </button>
      )}

      {/* Video abspielen / anhalten (nur wenn die aktuelle Szene ein Video ist).
          Ein Klick ist nötig: Browser spielen Video mit Ton erst nach einer Nutzeraktion. */}
      {hasVideo && (
        <button
          className="control scene-button"
          onClick={toggleVideo}
          aria-label={videoPlaying ? 'Video anhalten' : 'Video abspielen'}
        >
          Video
          <PlayPauseIcon playing={videoPlaying} />
        </button>
      )}
    </div>
  )
}
