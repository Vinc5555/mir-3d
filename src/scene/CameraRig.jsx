// =============================================================================
// CameraRig.jsx – Kamera: Einpassen, Ansichten, im Raum stehen, Umschauen
//
// Außen: Höhenwinkel und Zoom gleiten weich zur Ansicht des Abschnitts
// (config/views.js); fitCamera rechnet die Entfernung so, dass das Modell in
// jeder Drehstellung ganz zu sehen ist.
// Im Raum (Store: immersiveMode): Die Kamera fliegt in FLY_DURATION Sekunden von
// außen auf Augenhöhe in den Raum und zurück (Ablauf: timelines/cameraFlight.js). 'free' = mit der Maus umschauen
// (Pointer Lock), 'cinematic' = Blick fest auf die Leinwand (automatischer Einflug
// beim Video). Esc bzw. Verlust des Pointer Locks beendet die Ansicht. Beim Video
// ruckelt die Kamera im Raum leicht mit.
//
// Braucht: Eckpunkte, Raum, Augenpunkt (useModel), Drehteller (turntable) –
// der Augenpunkt dreht mit dem Modell mit –, Store (Ansicht, Im-Raum-Modus,
// Vibrationsstärke, Ausrichtung des Drehtellers).
// Schreibt in den Store: Verlassen des Raums (exitRoom), viewSettled.
// =============================================================================

import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Vector3 } from 'three'
import { BASE_FOV, EYE_HEIGHT, IMMERSIVE_FOV, LOOK_SPEED, MAX_PITCH, REDUCED_VIEW_SPEED, VIEWS } from '../config/views.js'
import { selectSection, useStore } from '../store/useStore.js'
import { flyCamera } from '../timelines/cameraFlight.js'
import { FRAME_ORDER } from './frameOrder.js'
import { fitCamera } from './lib/fitCamera.js'
import { useModel } from './useModel.js'

const VIEW_SPEED = 2 // wie schnell Höhenwinkel und Zoom zur neuen Ansicht gleiten
const CAMERA_SHAKE = 0.012 // Zittern der Kamera im Raum beim Video (Drehwinkel in Radiant)
const UP = new Vector3(0, 1, 0)

// Wiederverwendete Hilfsvektoren (pro Bild keine neuen Objekte)
const eyeWorld = new Vector3()
const lookDir = new Vector3()
const lookTarget = new Vector3()
const lookFrom = new Vector3() // Blickziel außen: Raummitte (0, 0, 0)

// Kamera für "im Raum stehen": weicher Flug von der Außenansicht (outside) zur
// Augenhöhe im Raum (eye). k = Fortschritt 0 (außen) … 1 (innen).
// Blickrichtung innen aus yaw (links/rechts) und pitch (hoch/runter); das Blickziel
// wandert dabei von der Raummitte (Außenansicht) zum Punkt vor den Augen.
function applyImmersiveCamera(camera, outside, eye, look, k) {
  // "smootherstep": sehr sanft anfahren und abbremsen (keine Ruck-Kanten am Anfang/Ende)
  const e = k * k * k * (k * (6 * k - 15) + 10)
  lookDir.set(
    Math.sin(look.yaw) * Math.cos(look.pitch),
    Math.sin(look.pitch),
    Math.cos(look.yaw) * Math.cos(look.pitch),
  )
  camera.position.lerpVectors(outside, eye, e)
  camera.lookAt(lookTarget.lerpVectors(lookFrom, lookDir.add(eye), e))
  camera.fov = MathUtils.lerp(BASE_FOV, IMMERSIVE_FOV, e)
  camera.near = 0.05
  camera.updateProjectionMatrix()
}

// Kamera im Raum leicht zittern lassen (kleine zufällige Drehung)
function jitterCamera(camera, amount) {
  if (amount <= 0) return
  camera.rotateX((Math.random() - 0.5) * 2 * amount)
  camera.rotateY((Math.random() - 0.5) * 2 * amount)
}

// turntable = Ref auf den Drehteller: Der Augenpunkt dreht mit dem Modell mit.
export default function CameraRig({ turntable }) {
  const { points, roomBox, roomCenter, eye } = useModel()
  const camera = useThree((state) => state.camera)
  const gl = useThree((state) => state.gl) // Renderer – gl.domElement ist das <canvas>
  // Im Raum stehen (Store): immersive = Kamera steht im Raum,
  // lookAround = mit der Maus umherschauen (false = Blick fest nach vorne, beim Video)
  const immersiveMode = useStore((s) => s.immersiveMode)
  const immersive = immersiveMode !== null
  const lookAround = immersiveMode === 'free'
  const exitRoom = useStore((s) => s.exitRoom)

  // Kamera-Zustand: aktueller Höhenwinkel, wofür zuletzt eingepasst wurde, Außenposition
  const cameraState = useRef({ elevation: VIEWS.default.elevation, fittedFor: null, outside: new Vector3() })
  // Im Raum: Fortschritt des Kameraflugs k (0 = außen … 1 = innen) und Blickrichtung
  const immersion = useRef({ k: 0, yaw: 0, pitch: 0 })

  // Blick beim automatischen Einflug (Video): frontal, aber so weit nach unten
  // geneigt, dass die Oberkante der Rückwand (Leinwand) genau am oberen Bildrand liegt.
  // Winkel zur Oberkante (über Augenhöhe) minus halber Sichtwinkel = Neigung.
  const screenPitch = useMemo(() => {
    const toTop = Math.atan2(roomBox.max.y - (roomBox.min.y + EYE_HEIGHT), roomBox.max.z - roomCenter.z)
    return toTop - MathUtils.degToRad(IMMERSIVE_FOV / 2)
  }, [roomBox, roomCenter])

  // Raum betreten/verlassen → Kameraflug (GSAP-Tween auf k). Ein neuer Flug ersetzt
  // den laufenden (z.B. Esc mitten im Einflug → ab hier zurück).
  // Direkt beim Ändern im Store gestartet (subscribe), nicht erst nach dem Neuzeichnen
  // durch React – sonst begänne der Flug je nach Bildrate spürbar später als vorher.
  // Im selben Moment wird die Start-Blickrichtung festgelegt (nur beim Hineinfliegen
  // von außen): von der Außenkamera in den Raum; frei umschauen: geradeaus,
  // automatischer Einflug: Leinwand-Oberkante = oberer Bildrand.
  useEffect(() => {
    const look = immersion.current
    let inside = useStore.getState().immersiveMode !== null
    let flight = null
    const unsubscribe = useStore.subscribe(({ immersiveMode }) => {
      if ((immersiveMode !== null) === inside) return
      inside = immersiveMode !== null
      if (inside && look.k < 0.01) {
        const outside = cameraState.current.outside
        look.yaw = Math.atan2(-outside.x, -outside.z)
        look.pitch = immersiveMode === 'free' ? 0 : screenPitch
      }
      flight?.kill()
      flight = flyCamera(look, inside, useStore.getState().reducedMotion)
    })
    return () => {
      unsubscribe()
      flight?.kill()
    }
  }, [screenPitch])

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
  }, [immersive, lookAround, gl, exitRoom])

  // Pro Bild, nach dem Drehteller (frameOrder.js)
  useFrame((state, delta) => {
    const store = useStore.getState()
    const target = VIEWS[selectSection(store).view ?? 'default'] ?? VIEWS.default

    // Höhenwinkel und Zoom weich zur Ansicht führen (Zoom: 1 = ganzes Modell, wenn
    // in der Ansicht nichts angegeben ist)
    const cam = cameraState.current
    const viewSpeed = store.reducedMotion ? REDUCED_VIEW_SPEED : VIEW_SPEED // weniger Bewegung: schneller da
    cam.elevation = MathUtils.damp(cam.elevation, target.elevation, viewSpeed, delta)
    if (Math.abs(cam.elevation - target.elevation) < 1e-4) cam.elevation = target.elevation
    const targetZoom = target.zoom ?? 1
    cam.zoom = MathUtils.damp(cam.zoom ?? 1, targetZoom, viewSpeed, delta)
    if (Math.abs(cam.zoom - targetZoom) < 1e-4) cam.zoom = targetZoom

    // Kamera nur neu einpassen, wenn sich Höhenwinkel, Zoom oder Fenstergröße geändert haben
    // Größe der Zeichenfläche in diesem Bild (CanvasSize hat sie gerade angepasst)
    const aspect = state.size.width / state.size.height
    const key = `${cam.elevation}|${cam.zoom}|${aspect}`
    if (cam.fittedFor !== key) {
      fitCamera(camera, aspect, points, cam.elevation, cam.zoom)
      cam.outside.copy(camera.position) // Außenposition merken (Start/Ziel des Raum-Flugs)
      cam.fittedFor = key
    }
    // Kamera und Drehteller in Position? (Surround startet erst dann, siehe Speakers)
    const viewSettled = store.turnSettled && cam.elevation === target.elevation
    if (store.viewSettled !== viewSettled) useStore.setState({ viewSettled })

    // Im Raum stehen: Kamera weich zwischen Außenansicht und Augenhöhe bewegen.
    // Der Augenpunkt dreht mit dem Modell (Drehteller) mit.
    // k (0 = außen … 1 = innen) stellt der Kameraflug (GSAP) gleichmäßig weiter;
    // die sanfte Beschleunigung/Bremsung macht applyImmersiveCamera.
    eyeWorld.copy(eye).applyAxisAngle(UP, turntable.current.rotation.y)
    const imm = immersion.current
    if (imm.k > 0.001) {
      applyImmersiveCamera(camera, cam.outside, eyeWorld, imm, imm.k)
      // Ruckler auch im Blick – nicht bei "weniger Bewegung"
      if (!store.reducedMotion) jitterCamera(camera, CAMERA_SHAKE * store.rumble * imm.k)
      imm.active = true
    } else if (imm.active) {
      imm.active = false // wieder ganz draußen → normale Kamera wiederherstellen
      imm.k = 0
      cam.fittedFor = null
    }
  }, FRAME_ORDER.camera)

  return null
}
