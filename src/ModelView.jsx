// =============================================================================
// ModelView.jsx – 3D-Szene mit dem Modell des Raums
//
// Verwendet React Three Fiber (@react-three/fiber): Damit lässt sich Three.js
// (3D-Bibliothek für den Browser) wie normale React-Komponenten schreiben.
// =============================================================================

import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Vector3 } from 'three'
import { EYE_HEIGHT, FLY_DURATION, IMMERSIVE_FOV, LOOK_SPEED, MAX_PITCH, ROTATION_SPEED, VIEWS, BASE_FOV } from './config/views.js'
import { useModel } from './scene/useModel.js'
import WalkInOrb from './scene/WalkInOrb.jsx'
import Walls from './scene/Walls.jsx'
import Screens from './scene/Screens.jsx'
import { FRAME_ORDER } from './scene/frameOrder.js'
import ScreenVideo from './scene/ScreenVideo.jsx'
import VideoAnalyzer from './scene/VideoAnalyzer.jsx'
import Plate from './scene/Plate.jsx'
import { shake } from './scene/lib/shake.js'
import Speakers from './scene/Speakers.jsx'
import Highlights from './scene/Highlights.jsx'
import HueLights from './scene/HueLights.jsx'
import Climate from './scene/Climate.jsx'
import ScentCloud from './scene/effects/ScentCloud.jsx'
import SoundWaves from './scene/effects/SoundWaves.jsx'
import { fitCamera } from './scene/lib/fitCamera.js'
import { selectSection, useStore } from './store/useStore.js'

// ---------- Im Raum stehen (Button: scene/WalkInOrb.jsx) ----------
// Kamera-Werte für das Im-Raum-Stehen (Augenhöhe, Sichtwinkel, Flugdauer) stehen in config/views.js
// senkrechte Achse und Ruheposition des Drehtellers
const UP = new Vector3(0, 1, 0)
const ORIGIN = new Vector3() // Ruheposition des Drehtellers

// ---------- Vibration beim Video (Messung: scene/VideoAnalyzer.jsx, Platte: scene/Plate.jsx) ----------
const ROOM_SHAKE = 0.012 // leichtes Mitwackeln des ganzen Raums in Metern
const CAMERA_SHAKE = 0.012 // Zittern der Kamera im Raum (Drehwinkel in Radiant)
// Ablauf beim Abspielen: so lange sieht man von außen die Platte wackeln,
// dann fliegt die Kamera in den Raum (Wert in App.jsx: VIDEO_FLY_IN_DELAY)

// Kamera im Raum leicht zittern lassen (kleine zufällige Drehung)
function jitterCamera(camera, amount) {
  if (amount <= 0) return
  camera.rotateX((Math.random() - 0.5) * 2 * amount)
  camera.rotateY((Math.random() - 0.5) * 2 * amount)
}

// Kamera für "im Raum stehen": weicher Flug von der Außenansicht (outside) zur
// Augenhöhe im Raum (eye). k = Fortschritt 0 (außen) … 1 (innen).
// Blickrichtung innen aus yaw (links/rechts) und pitch (hoch/runter); das Blickziel
// wandert dabei von der Raummitte (Außenansicht) zum Punkt vor den Augen.
function applyImmersiveCamera(camera, outside, eye, look, k) {
  // "smootherstep": sehr sanft anfahren und abbremsen (keine Ruck-Kanten am Anfang/Ende)
  const e = k * k * k * (k * (6 * k - 15) + 10)
  const dir = new Vector3(
    Math.sin(look.yaw) * Math.cos(look.pitch),
    Math.sin(look.pitch),
    Math.cos(look.yaw) * Math.cos(look.pitch),
  )
  camera.position.lerpVectors(outside, eye, e)
  camera.lookAt(new Vector3().lerpVectors(new Vector3(), eye.clone().add(dir), e))
  camera.fov = MathUtils.lerp(BASE_FOV, IMMERSIVE_FOV, e)
  camera.near = 0.05
  camera.updateProjectionMatrix()
}

//eigene Komponente – Einstellungen aus dem aktiven Abschnitt (sections.js):
// rotate           = true → Modell dreht sich langsam um die eigene (senkrechte) Achse
// view             = Kamera-Ansicht aus VIEWS (default oder front)
// Aus dem Store (useStore) kommt außerdem der Im-Raum-Modus.
// In den Store schreibt ModelView: Verlassen des Raums (Esc) und ob Kamera und
// Drehteller in Position sind (viewSettled).
// Bilder/Video, Lautsprecher, Hervorhebung, Hue Lights, Raumgefühl, Duft usw. sind
// eigene Komponenten unter scene/.
function MIR() {
  // Einstellungen des aktiven Abschnitts (sections.js) – Standardwerte, wenn nichts angegeben ist
  const section = useStore(selectSection)
  const rotate = section.rotate ?? false
  const view = section.view ?? 'default'
  // Im Raum stehen (Store): immersive = Kamera steht im Raum,
  // lookAround = mit der Maus umherschauen (false = Blick fest nach vorne, beim Video)
  const immersiveMode = useStore((s) => s.immersiveMode)
  const immersive = immersiveMode !== null
  const lookAround = immersiveMode === 'free'
  const exitRoom = useStore((s) => s.exitRoom)
  // Modell samt gemeinsamer Daten (Mitte, Eckpunkte, Raum, Teile, …) – siehe scene/useModel.js
  const { model, offset, points, roomBox, roomCenter, eye } = useModel()
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size) // Größe der Zeichenfläche in Pixeln
  const turntable = useRef() // "Drehteller", auf dem das Modell steht
  // Laufendes Video: <video>-Element, Bass-Analyser, Szenen-Sound und aktuelle
  // Vibrationsstärke – geteilt von ScreenVideo (Wiedergabe) und VideoAnalyzer (Messung)
  const videoState = useRef({ video: null, analyser: null, level: 0 })
  // Kamera-Zustand: aktueller Höhenwinkel, wofür zuletzt eingepasst wurde, Außenposition
  const cameraState = useRef({ elevation: VIEWS.default.elevation, fittedFor: null, outside: new Vector3() })
  // Im Raum: Fortschritt des Kameraflugs k (0 = außen … 1 = innen) und Blickrichtung
  const immersion = useRef({ k: 0, yaw: 0, pitch: 0 })
  const gl = useThree((state) => state.gl) // Renderer – gl.domElement ist das <canvas>

  // Blick beim automatischen Einflug (Video): frontal, aber so weit nach unten
  // geneigt, dass die Oberkante der Rückwand (Leinwand) genau am oberen Bildrand liegt.
  // Winkel zur Oberkante (über Augenhöhe) minus halber Sichtwinkel = Neigung.
  const screenPitch = useMemo(() => {
    const toTop = Math.atan2(roomBox.max.y - (roomBox.min.y + EYE_HEIGHT), roomBox.max.z - roomCenter.z)
    return toTop - MathUtils.degToRad(IMMERSIVE_FOV / 2)
  }, [roomBox, roomCenter])

  // Im Raum: Mausbewegung dreht den Blick (nur bei lookAround). Esc (bzw. Verlust
  // des Pointer Locks, den der Browser bei Esc selbst aufhebt) beendet die Ansicht.
  // Pointer Lock = Mauszeiger verschwindet, Bewegungen werden unbegrenzt gemeldet
  // → man kann sich komplett umdrehen. Ohne Lock funktioniert es eingeschränkt auch.
  // Ohne lookAround (automatischer Einflug beim Video) bleibt der Blick nach vorne.
  // Wird lookAround eingeschaltet, während man schon drin ist (z.B. Temperatur-Abfolge
  // nach dem Video), bleibt der aktuelle Blick erhalten. Ein Klick fängt dann die Maus
  // ein (Pointer Lock) – nötig, weil der Browser das nur direkt nach einem Klick erlaubt.
  useEffect(() => {
    if (!immersive) return
    const canvas = gl.domElement
    const look = immersion.current
    if (look.k < 0.01) {
      // Start-Blickrichtung (nur beim Hineinfliegen): von der Außenkamera in den Raum
      const outside = cameraState.current.outside
      look.yaw = Math.atan2(-outside.x, -outside.z)
      // frei umschauen: geradeaus; automatischer Einflug: Leinwand-Oberkante = oberer Bildrand
      look.pitch = lookAround ? 0 : screenPitch
    }

    const exit = exitRoom
    const onMove = (e) => {
      look.yaw -= e.movementX * LOOK_SPEED
      look.pitch = MathUtils.clamp(look.pitch - e.movementY * LOOK_SPEED, -MAX_PITCH, MAX_PITCH)
    }
    const onKey = (e) => e.key === 'Escape' && exit()
    const onLockChange = () => document.pointerLockElement !== canvas && exit()
    const onClickLock = () => {
      if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.()?.catch?.(() => {})
    }

    window.addEventListener('keydown', onKey)
    if (lookAround) {
      window.addEventListener('mousemove', onMove)
      document.addEventListener('pointerlockchange', onLockChange)
      canvas.addEventListener('click', onClickLock)
    }
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousemove', onMove)
      document.removeEventListener('pointerlockchange', onLockChange)
      canvas.removeEventListener('click', onClickLock)
      if (document.pointerLockElement === canvas) document.exitPointerLock()
    }
  }, [immersive, lookAround, gl, exitRoom, screenPitch])

  // useFrame läuft bei jedem Bild (~60x pro Sekunde); delta = Sekunden seit dem letzten Bild.
  // Läuft VOR den Feature-Komponenten (siehe scene/frameOrder.js), damit diese
  // Drehteller und Kamera schon in der Stellung dieses Bildes vorfinden.
  useFrame((state, delta) => {
    const target = VIEWS[view] ?? VIEWS.default

    // Drehung: automatisch → Winkel stetig erhöhen. Sonst weich zur Ansicht
    // (target.turn) gleiten – über den kürzesten Weg, ganze Umdrehungen
    // werden dabei ignoriert (damp = gedämpfte Annäherung).
    const t = turntable.current
    let turnSettled = false
    if (rotate) {
      t.rotation.y += delta * ROTATION_SPEED
    } else {
      const fullTurn = Math.PI * 2
      const goal = target.turn + Math.round((t.rotation.y - target.turn) / fullTurn) * fullTurn
      t.rotation.y = MathUtils.damp(t.rotation.y, goal, 2, delta)
      turnSettled = Math.abs(t.rotation.y - goal) < 0.01
    }

    // Höhenwinkel und Zoom weich zur Ansicht führen (Zoom: 1 = ganzes Modell, wenn
    // in der Ansicht nichts angegeben ist)
    const cam = cameraState.current
    cam.elevation = MathUtils.damp(cam.elevation, target.elevation, 2, delta)
    if (Math.abs(cam.elevation - target.elevation) < 1e-4) cam.elevation = target.elevation
    const targetZoom = target.zoom ?? 1
    cam.zoom = MathUtils.damp(cam.zoom ?? 1, targetZoom, 2, delta)
    if (Math.abs(cam.zoom - targetZoom) < 1e-4) cam.zoom = targetZoom

    // Kamera nur neu einpassen, wenn sich Höhenwinkel, Zoom oder Fenstergröße geändert haben
    const aspect = size.width / size.height
    const key = `${cam.elevation}|${cam.zoom}|${aspect}`
    if (cam.fittedFor !== key) {
      fitCamera(camera, aspect, points, cam.elevation, cam.zoom)
      cam.outside.copy(camera.position) // Außenposition merken (Start/Ziel des Raum-Flugs)
      cam.fittedFor = key
    }
    // Kamera und Drehteller in Position? (Surround startet erst dann, siehe Speakers)
    const viewSettled = turnSettled && cam.elevation === target.elevation
    if (useStore.getState().viewSettled !== viewSettled) useStore.setState({ viewSettled })

    // Vibration beim Video (Stärke misst VideoAnalyzer, das in jedem Bild vorher läuft):
    // der ganze Raum wackelt leicht mit, im Raum auch die Kamera. Ohne Video: Ruheposition.
    const rumble = useStore.getState().rumble
    shake(t, ORIGIN, ROOM_SHAKE * rumble)

    // Im Raum stehen: Kamera weich zwischen Außenansicht und Augenhöhe bewegen.
    // Der Augenpunkt dreht mit dem Modell (Drehteller) mit.
    // k läuft gleichmäßig in FLY_DURATION Sekunden von 0 nach 1 (bzw. zurück);
    // die sanfte Beschleunigung/Bremsung macht applyImmersiveCamera.
    const eyeWorld = eye.clone().applyAxisAngle(UP, t.rotation.y)
    const imm = immersion.current
    const step = delta / FLY_DURATION
    imm.k = immersive ? Math.min(1, imm.k + step) : Math.max(0, imm.k - step)
    if (imm.k > 0.001) {
      applyImmersiveCamera(camera, cam.outside, eyeWorld, imm, imm.k)
      jitterCamera(camera, CAMERA_SHAKE * rumble * imm.k) // Ruckler auch im Blick
      imm.active = true
    } else if (imm.active) {
      imm.active = false // wieder ganz draußen → normale Kamera wiederherstellen
      imm.k = 0
      cam.fittedFor = null
    }

  }, FRAME_ORDER.camera)

  //Ausgabe als 3DObjekt – <primitive> hängt ein fertiges Three.js-Objekt in die Szene.
  //Die äußere group dreht sich, das Modell darin ist auf die Drehachse zentriert.
  //Der schwebende Button (WalkInOrb) liegt außerhalb und liest die Drehung selbst.
  return (
    <>
      <group ref={turntable}>
        <Speakers turntable={turntable}>
          <primitive object={model} position={offset} />
        </Speakers>
      </group>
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

// Alle Einstellungen (Abschnitt, Szene, Video, …) liest MIR selbst aus dem Store.
export default function ModelView() {
  return (
    // Canvas = die Zeichenfläche. Position der Kamera setzt fitCamera;
    // fov = Sichtwinkel in Grad. Der Hintergrund ist durchsichtig.
    <Canvas camera={{ fov: BASE_FOV }}>
      {/* Licht: ambientLight hellt alles gleichmäßig auf,
          directionalLight wirkt wie Sonnenlicht aus einer Richtung */}
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 5, 5]} intensity={1} />

      {/* Suspense: Solange das Modell noch lädt, wird fallback angezeigt
          (hier: nichts). Ist es geladen, erscheint es automatisch. */}
      <Suspense fallback={null}>
        <MIR />
      </Suspense>
    </Canvas>
  )
}
