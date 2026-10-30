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
import { useModel } from './scene/useModel.js'
import Turntable from './scene/Turntable.jsx'
import CameraRig from './scene/CameraRig.jsx'
import Speakers from './scene/Speakers.jsx'
import Highlights from './scene/Highlights.jsx'
import Walls from './scene/Walls.jsx'
import Screens from './scene/Screens.jsx'
import ScreenVideo from './scene/ScreenVideo.jsx'
import VideoAnalyzer from './scene/VideoAnalyzer.jsx'
import Plate from './scene/Plate.jsx'
import HueLights from './scene/HueLights.jsx'
import Climate from './scene/Climate.jsx'
import WalkInOrb from './scene/WalkInOrb.jsx'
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
      <ScreenVideo videoState={videoState} />
      <VideoAnalyzer videoState={videoState} />
      <Plate />
      <SoundWaves />
      <ScentCloud turntable={turntable} />
      <HueLights />
      <Climate turntable={turntable} />
      <WalkInOrb turntable={turntable} />
    </>
  )
}

export default function ModelView() {
  return (
    // Canvas = die Zeichenfläche. Position der Kamera setzt CameraRig (fitCamera);
    // fov = Sichtwinkel in Grad. Der Hintergrund ist durchsichtig.
    <Canvas camera={{ fov: BASE_FOV }}>
      {/* Licht: ambientLight hellt alles gleichmäßig auf,
          directionalLight wirkt wie Sonnenlicht aus einer Richtung */}
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 5, 5]} intensity={1} />

      {/* Uhr für alle Abläufe (GSAP) – außerhalb von Suspense, läuft immer */}
      <TimelineClock />

      {/* Suspense: Solange das Modell noch lädt, wird fallback angezeigt
          (hier: nichts). Ist es geladen, erscheint es automatisch. */}
      <Suspense fallback={null}>
        <MIR />
      </Suspense>
    </Canvas>
  )
}
