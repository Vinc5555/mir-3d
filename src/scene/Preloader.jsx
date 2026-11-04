// =============================================================================
// Preloader.jsx – alle Bilder, das Video und die Sounds schon beim Start vorbereiten
//
// Sonst passiert das beim ersten Betreten eines Abschnitts im laufenden Bild:
// Herunterladen, Entpacken und Hochladen auf die Grafikkarte eines 8192-px-Panoramas
// ließ die Seite dort bis zu 3 Sekunden stehen (Messung: PERFORMANCE.md).
// Jetzt läuft das während der Ladeanzeige; erst danach erscheint das Modell
// (mediaReady im Store). Je Datei:
//   Bild  – laden, im Hintergrund entpacken (decode), Hue-Farben vorberechnen und
//           auf die Grafikkarte hochladen (initTexture, inkl. Bildstufen)
//   Video – laden bis zum Standbild und hochladen
//   Sound – laden und dekodieren (geht auch, solange noch kein Ton erlaubt ist)
// Zum Schluss werden die Shader vorgewärmt (scene/lib/warmShaders.js), damit beim
// ersten Leuchten, Bild, Video oder Raumlicht nichts mehr übersetzt werden muss.
// Alles nutzt dieselben Zwischenspeicher wie später die Anzeige – nichts wird doppelt
// geladen. Schlägt eine Datei fehl, geht es mit den anderen weiter; sichtbar gemeldet
// wird der Fehler, wenn die Datei gebraucht wird (wie bisher).
// Obergrenze: Ist nach PRELOAD_TIMEOUT nicht alles fertig (sehr langsames Netz),
// erscheint das Modell trotzdem und der Rest lädt dahinter weiter.
// =============================================================================

import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { PROJECTIONS, sceneEntry } from '../config/scenes.js'
import { SPEAKER_SOUND, SURROUND_SOUND } from '../config/sounds.js'
import { prefetchSound } from '../spatialSound.js'
import { useStore } from '../store/useStore.js'
import { hueColorsFor } from './lib/hueColors.js'
import { warmShaders } from './lib/warmShaders.js'
import { loadProjection } from './lib/projections.js'
import { useModel } from './useModel.js'

const PRELOAD_TIMEOUT = 15000 // ms – spätestens dann erscheint das Modell

export default function Preloader() {
  const { wallMaterial, parts } = useModel()
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const camera = useThree((state) => state.camera)

  useEffect(() => {
    let cancelled = false
    const entries = Object.keys(PROJECTIONS).map(sceneEntry)
    const sounds = [...new Set([SURROUND_SOUND, SPEAKER_SOUND, ...entries.filter((e) => e.sound).map((e) => e.sound.src)])]
    useStore.setState({ preloadTotal: entries.length + sounds.length, preloadDone: 0 })

    const done = () => !cancelled && useStore.setState((s) => ({ preloadDone: s.preloadDone + 1 }))
    const warn = (error) => console.warn('Vorladen fehlgeschlagen (wird beim Anzeigen erneut versucht):', error)

    const textures = { images: [], video: null } // fertige Texturen fürs Vorwärmen
    const prepare = async (entry) => {
      const texture = await loadProjection(entry, wallMaterial.userData)
      if (texture.isVideoTexture) textures.video ??= texture
      else textures.images.push(texture)
      if (!texture.isVideoTexture) {
        await texture.image.decode?.() // im Hintergrund entpacken statt beim ersten Zeichnen
        hueColorsFor(texture) // Hue-Farben vorberechnen (zwischengespeichert)
      }
      if (!cancelled) gl.initTexture(texture) // jetzt auf die Grafikkarte, nicht beim ersten Anzeigen
    }

    const all = Promise.all([
      ...entries.map((entry) => prepare(entry).catch(warn).finally(done)),
      ...sounds.map((url) => prefetchSound(url).catch(warn).finally(done)),
    ]).then(() => !cancelled && warmShaders(gl, scene, camera, { parts, wallMaterial, ...textures }))
    const timeout = new Promise((resolve) => setTimeout(resolve, PRELOAD_TIMEOUT))
    Promise.race([all, timeout]).then(() => !cancelled && useStore.setState({ mediaReady: true }))

    return () => {
      cancelled = true
    }
  }, [gl, scene, camera, wallMaterial, parts])

  return null
}
