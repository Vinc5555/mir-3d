// =============================================================================
// ModelView.jsx – 3D-Szene mit dem Modell des Raums
//
// Verwendet React Three Fiber (@react-three/fiber): Damit lässt sich Three.js
// (3D-Bibliothek für den Browser) wie normale React-Komponenten schreiben.
// =============================================================================

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import {
  AdditiveBlending,
  DoubleSide,
  MathUtils,
  Group,
  Mesh,
  RingGeometry,
  MeshBasicMaterial,
  Vector3,
} from 'three'
import { HIGHLIGHT_COLOR } from './config/look.js'
import { EYE_HEIGHT, FLY_DURATION, IMMERSIVE_FOV, LOOK_SPEED, MAX_PITCH, ROTATION_SPEED, VIEWS, BASE_FOV } from './config/views.js'
import { useModel } from './scene/useModel.js'
import WalkInOrb from './scene/WalkInOrb.jsx'
import Walls from './scene/Walls.jsx'
import Screens from './scene/Screens.jsx'
import { FRAME_ORDER } from './scene/frameOrder.js'
import ScreenVideo from './scene/ScreenVideo.jsx'
import Speakers from './scene/Speakers.jsx'
import Highlights from './scene/Highlights.jsx'
import HueLights from './scene/HueLights.jsx'
import Climate from './scene/Climate.jsx'
import ScentCloud from './scene/effects/ScentCloud.jsx'
import SoundWaves from './scene/effects/SoundWaves.jsx'
import { fitCamera } from './scene/lib/fitCamera.js'
import { measureMotion } from './scene/lib/motion.js'
import { selectSection, useStore } from './store/useStore.js'
import { bassLevel } from './spatialSound.js'

// ---------- Im Raum stehen (Button: scene/WalkInOrb.jsx) ----------
// Kamera-Werte für das Im-Raum-Stehen (Augenhöhe, Sichtwinkel, Flugdauer) stehen in config/views.js
// senkrechte Achse und Ruheposition des Drehtellers
const UP = new Vector3(0, 1, 0)
const ORIGIN = new Vector3() // Ruheposition des Drehtellers

// ---------- Video mit vibrierender Bodenplatte (taktile Wahrnehmung) ----------
// Automatische Basserkennung: Die Tonspur wird live ausgewertet (tiefe Frequenzen
// bis ca. 150 Hz). Starker Bass → Bodenplatte wackelt und leuchtet kräftiger –
// wie die Körperschallwandler im echten MIR, die vom Bass angesteuert werden.
const BASS_THRESHOLD = 0.45 // ab diesem Basspegel (0…1) beginnt die Vibration
const PLATE_SHAKE = 0.05 // max. Auslenkung der Bodenplatte in Metern (bewusst übertrieben)
const ROOM_SHAKE = 0.012 // leichtes Mitwackeln des ganzen Raums in Metern
const CAMERA_SHAKE = 0.012 // Zittern der Kamera im Raum (Drehwinkel in Radiant)
const VIDEO_BASE_SHAKE = 0.5 // Grundvibration, solange das Video läuft (0…1); Bass/Ruckeln verstärken
const SHAKE_FADE_OUT = 3.5 // wie schnell die Vibration nach dem Video ausklingt (kleiner = langsamer, 1.2 ≈ 3 s)
// Wellen: orange Rahmen, die sich von der Bodenplatte nach außen ausbreiten und verblassen
const RIPPLE_COUNT = 3 // gleichzeitig sichtbare Wellen
const RIPPLE_PERIOD = 1.4 // Sekunden, bis sich eine Welle ganz ausgebreitet hat
const RIPPLE_GROWTH = 1.7 // Endgröße relativ zur Platte (1.7 = 70 % größer)
// Ablauf beim Abspielen: so lange sieht man von außen die Platte wackeln,
// dann fliegt die Kamera in den Raum (Wert in App.jsx: VIDEO_FLY_IN_DELAY)

// Wellen um die Bodenplatte: RIPPLE_COUNT quadratische Rahmen, flach knapp über
// dem Boden. Ein Ring mit 4 Segmenten ist ein Quadrat (auf der Spitze) – um 45°
// gedreht liegt er parallel zu den Plattenkanten. Additive Mischung = leuchtet.
function createRipples(plate) {
  plate.geometry.computeBoundingBox()
  const box = plate.geometry.boundingBox
  const center = box.getCenter(new Vector3()).add(plate.position)
  const halfSide = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2
  const group = new Group()
  group.position.set(center.x, plate.position.y + box.min.y + 0.02, center.z)
  group.userData.baseScale = halfSide / Math.SQRT1_2 // Quadrat genau so groß wie die Platte
  for (let i = 0; i < RIPPLE_COUNT; i++) {
    const geometry = new RingGeometry(0.96, 1, 4, 1).rotateZ(Math.PI / 4).rotateX(-Math.PI / 2)
    const material = new MeshBasicMaterial({
      color: HIGHLIGHT_COLOR,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: DoubleSide,
    })
    const ring = new Mesh(geometry, material)
    ring.raycast = () => {} // Wellen sollen keine Klicks abfangen
    group.add(ring)
  }
  group.visible = false
  return group
}

// Wellen bewegen: Jede Welle wächst von Plattengröße auf RIPPLE_GROWTH und verblasst
// dabei; die Wellen sind zeitlich versetzt → ständiger Strom nach außen.
// Helligkeit folgt der Vibrationsstärke (level).
function animateRipples(group, level, time) {
  group.visible = level > 0.01
  if (!group.visible) return
  group.children.forEach((ring, i) => {
    const phase = (time / RIPPLE_PERIOD + i / RIPPLE_COUNT) % 1 // 0 = Start … 1 = ganz außen
    ring.scale.setScalar(group.userData.baseScale * (1 + phase * (RIPPLE_GROWTH - 1)))
    ring.material.opacity = level * (1 - phase) * 0.9
  })
}

// Kamera im Raum leicht zittern lassen (kleine zufällige Drehung)
function jitterCamera(camera, amount) {
  if (amount <= 0) return
  camera.rotateX((Math.random() - 0.5) * 2 * amount)
  camera.rotateY((Math.random() - 0.5) * 2 * amount)
}

// Vibrationsstärke: Solange das Video läuft, mindestens VIDEO_BASE_SHAKE (Dauer-
// vibration); Basspegel (über BASS_THRESHOLD) und Ruckeln im Videobild (motion)
// verstärken – der stärkste Wert gewinnt. Ohne Video: Ruhe.
// Schnell ansteigen, langsamer abklingen – wirkt wie ein nachschwingender Boden.
function updateShake(state, playing, bass, motion, delta) {
  const fromBass = MathUtils.clamp((bass - BASS_THRESHOLD) / (1 - BASS_THRESHOLD), 0, 1)
  const target = playing ? Math.max(VIDEO_BASE_SHAKE, fromBass, motion) : 0
  const fadeRate = playing ? 5 : SHAKE_FADE_OUT // nach dem Video langsam ausklingen
  state.level = target > state.level ? MathUtils.lerp(state.level, target, 0.6) : MathUtils.damp(state.level, target, fadeRate, delta)
  return state.level
}

// Objekt um seine Ruheposition zufällig zittern lassen (amount in Metern)
function shake(object, rest, amount) {
  object.position.set(
    rest.x + (Math.random() - 0.5) * 2 * amount,
    rest.y + (Math.random() - 0.5) * amount, // vertikal etwas weniger
    rest.z + (Math.random() - 0.5) * 2 * amount,
  )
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
// In den Store schreibt ModelView: Verlassen des Raums (Esc), Vibrationsstärke (rumble)
// und ob Kamera und Drehteller in Position sind (viewSettled).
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
  const { model, offset, points, roomBox, roomCenter, eye, plate, plateRest } = useModel()
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size) // Größe der Zeichenfläche in Pixeln
  const turntable = useRef() // "Drehteller", auf dem das Modell steht
  // Laufendes Video: <video>-Element, Bass-Analyser, Szenen-Sound und aktuelle
  // Vibrationsstärke – geteilt mit ScreenVideo (Wiedergabe) und der Vibration hier
  const videoState = useRef({ video: null, analyser: null, level: 0 })
  // Kamera-Zustand: aktueller Höhenwinkel, wofür zuletzt eingepasst wurde, Außenposition
  const cameraState = useRef({ elevation: VIEWS.default.elevation, fittedFor: null, outside: new Vector3() })
  // Im Raum: Fortschritt des Kameraflugs k (0 = außen … 1 = innen) und Blickrichtung
  const immersion = useRef({ k: 0, yaw: 0, pitch: 0 })
  const gl = useThree((state) => state.gl) // Renderer – gl.domElement ist das <canvas>

  // Zusatzobjekte am Modell, die zu einzelnen Funktionen gehören (werden mit diesen
  // später eigene Komponenten): Wellen um die Bodenplatte und Blickwinkel beim Einflug.
  const { ripples, screenPitch } = useMemo(() => {
    // Blick beim automatischen Einflug (Video): frontal, aber so weit nach unten
    // geneigt, dass die Oberkante der Rückwand (Leinwand) genau am oberen Bildrand liegt.
    // Winkel zur Oberkante (über Augenhöhe) minus halber Sichtwinkel = Neigung.
    const toTop = Math.atan2(roomBox.max.y - (roomBox.min.y + EYE_HEIGHT), roomBox.max.z - roomCenter.z)
    return {
      // Wellen um die Bodenplatte
      ripples: plate ? createRipples(plate) : null,
      screenPitch: toTop - MathUtils.degToRad(IMMERSIVE_FOV / 2),
    }
  }, [plate, roomBox, roomCenter])

  // Zusatzobjekte anhängen und beim Abbau wieder entfernen. Das Modell selbst wird
  // zwischengespeichert (useModel) – ohne Entfernen hinge es nach einem Neuaufbau
  // (z.B. Hot Reload) doppelt daran.
  useLayoutEffect(() => {
    if (ripples) plate.parent.add(ripples) // neben (nicht an) die Platte: Wellen zittern nicht mit
    return () => ripples?.removeFromParent()
  }, [plate, ripples])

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

    // Video läuft: Ruckeln messen – aus dem Ton (Bass) und aus dem Bild (Verwacklung).
    // Bodenplatte zittert kräftig, der ganze Raum leicht mit, im Raum auch die Kamera.
    // Ohne Video stehen alle still in Ruheposition.
    // Vibriert wird nur im Zeitfenster vibrateFrom … stopAt (running setzt ScreenVideo,
    // das in jedem Bild vorher läuft, siehe scene/frameOrder.js)
    const vid = videoState.current
    const running = vid.running ?? false
    // Bass aus dem Videoton und aus dem Szenen-Sound – der lautere zählt
    const bass = running
      ? Math.max(vid.analyser ? bassLevel(vid.analyser) : 0, vid.sound ? bassLevel(vid.sound.analyser) : 0)
      : 0
    const motion = running ? measureMotion((vid.probe ??= {}), vid.video) : 0
    const rumble = updateShake(vid, running, bass, motion, delta)
    if (useStore.getState().rumble !== rumble) useStore.setState({ rumble }) // Bodenplatte leuchtet mit (Highlights)
    if (plate) shake(plate, plateRest, PLATE_SHAKE * rumble)
    shake(t, ORIGIN, ROOM_SHAKE * rumble)
    if (ripples) animateRipples(ripples, rumble, state.clock.elapsedTime)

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
