// =============================================================================
// ModelView.jsx – 3D-Szene mit dem Modell des Raums
//
// Verwendet React Three Fiber (@react-three/fiber): Damit lässt sich Three.js
// (3D-Bibliothek für den Browser) wie normale React-Komponenten schreiben.
//
// Diese Datei setzt nur zusammen: Jede Funktion der Szene ist eine eigene
// Komponente unter src/scene/ mit eigenem useFrame. Sie lesen ihren Zustand aus
// dem Store (src/store/useStore.js), die gemeinsamen Modelldaten aus useModel.
// In welcher Reihenfolge sie pro Bild rechnen, steht in scene/frameOrder.js.
// Aufbau und Begründungen: ARCHITECTURE.md.
// =============================================================================

import { Suspense, useLayoutEffect, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { BASE_FOV } from './config/views.js'
import { useStore } from './store/useStore.js'
import TimelineClock from './timelines/TimelineClock.jsx'
import CanvasSize from './scene/CanvasSize.jsx'
import { useModel } from './scene/useModel.js'
import Turntable from './scene/Turntable.jsx'
import CameraRig from './scene/CameraRig.jsx'
import Speakers from './scene/Speakers.jsx'
import Highlights from './scene/Highlights.jsx'
import Walls from './scene/Walls.jsx'
import Screens from './scene/Screens.jsx'
import ScreenBlend from './scene/ScreenBlend.jsx'
import ScreenVideo from './scene/ScreenVideo.jsx'
import VideoAnalyzer from './scene/VideoAnalyzer.jsx'
import Plate from './scene/Plate.jsx'
import HueLights from './scene/HueLights.jsx'
import Climate from './scene/Climate.jsx'
import WalkInOrb from './scene/WalkInOrb.jsx'
import Preloader from './scene/Preloader.jsx'
import SoundWaves from './scene/effects/SoundWaves.jsx'
import ScentCloud from './scene/effects/ScentCloud.jsx'

function MIR() {
  const { model, offset } = useModel()
  // Drehteller: Mehrere Komponenten lesen die Drehung des Modells, weil ihre
  // Punkte (Augenhöhe, Raummitte, Raumlicht) mit dem Modell mitdrehen.
  const turntable = useRef()
  // Laufendes Video: <video>-Element, Bass-Analyser, Szenen-Sound und aktuelle
  // Vibrationsstärke – geteilt von ScreenVideo (Wiedergabe) und VideoAnalyzer (Messung)
  const videoState = useRef({ video: null, analyser: null, level: 0 })

  // Modell geladen, Szene steht → Ladeanzeige ausblenden
  useLayoutEffect(() => {
    useStore.setState({ sceneReady: true })
    return () => useStore.setState({ sceneReady: false })
  }, [])

  // <primitive> hängt ein fertiges Three.js-Objekt in die Szene. Der Drehteller dreht
  // sich, das Modell darin ist auf die Drehachse zentriert. Speakers umschließt das
  // Modell, um Hover und Klicks auf die Lautsprecher zu erhalten.
  return (
    <>
      <Turntable ref={turntable}>
        <Speakers turntable={turntable}>
          <primitive object={model} position={offset} />
        </Speakers>
      </Turntable>
      <CameraRig turntable={turntable} />
      <Highlights />
      <Walls />
      <Screens />
      <ScreenBlend />
      <ScreenVideo videoState={videoState} />
      <VideoAnalyzer videoState={videoState} />
      <Plate />
      <SoundWaves />
      <ScentCloud turntable={turntable} />
      <HueLights />
      <Climate turntable={turntable} />
      <WalkInOrb turntable={turntable} />
      <Preloader />
    </>
  )
}

// WebGL-Kontextverlust: Der Browser kann der Seite die 3D-Grafik entziehen
// (Grafiktreiber-Neustart, zu viele 3D-Tabs). preventDefault erlaubt, dass er sie
// zurückgibt – Three.js baut dann alles selbst wieder auf. Bis dahin zeigt die App
// eine Meldung (ContextLostMessage) statt eines eingefrorenen Bildes.
// Beim Abbau der Zeichenfläche gibt Three.js den Kontext selbst frei – das löst
// dasselbe Ereignis aus. Gemeldet wird deshalb nur, wenn die Zeichenfläche danach
// noch auf der Seite ist (kurz warten, bis ein Abbau abgeschlossen wäre).
function watchContext({ gl }) {
  const canvas = gl.domElement
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    queueMicrotask(() => {
      if (!canvas.isConnected) return // Zeichenfläche wird gerade abgebaut, kein Fehler
      console.warn('WebGL-Kontext verloren – 3D-Ansicht unterbrochen')
      useStore.setState({ contextLost: true })
    })
  })
  canvas.addEventListener('webglcontextrestored', () => useStore.setState({ contextLost: false }))
}

export default function ModelView() {
  return (
    // Canvas = die Zeichenfläche. Position der Kamera setzt CameraRig (fitCamera);
    // fov = Sichtwinkel in Grad. Der Hintergrund ist durchsichtig.
    <Canvas camera={{ fov: BASE_FOV }} onCreated={watchContext}>
      {/* Licht: ambientLight hellt alles gleichmäßig auf,
          directionalLight wirkt wie Sonnenlicht aus einer Richtung */}
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 5, 5]} intensity={1} />

      {/* Uhr für alle Abläufe (GSAP) und Größe der Zeichenfläche – außerhalb von
          Suspense, laufen immer */}
      <TimelineClock />
      <CanvasSize />

      {/* Suspense: Solange das Modell noch lädt, wird fallback angezeigt
          (hier: nichts). Ist es geladen, erscheint es automatisch. */}
      <Suspense fallback={null}>
        <MIR />
      </Suspense>
    </Canvas>
  )
}
