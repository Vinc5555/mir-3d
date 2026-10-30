// =============================================================================
// Speakers.jsx – Lautsprecher: Surround-Einspielung, Hover und Klick (Abschnitt Soundsystem)
//
// Surround: Beim Betreten (sections.js: surround) wartet die Einspielung, bis Kamera
// und Drehteller in Position sind, dann wandert der Sound im Kreis über die Boxen.
// Ablauf (state.status):
//   'waiting' – Abschnitt betreten, Kamera fährt noch in Position
//   'blocked' – Browser erlaubt noch keinen Ton (bisher nur gescrollt, nie geklickt)
//               → startet automatisch beim ersten Klick/Tastendruck irgendwo
//   'loading' – Sounddatei wird geladen
//   'playing' – Sound wandert im Kreis, Boxen leuchten mit
//   'done'    – fertig, Boxen einzeln anklickbar
// Klick auf eine Box: Beep aus ihrer Richtung + Schallwellen (Auftrag an SoundWaves).
//
// Umschließt das Modell (children), um Hover und Klicks auf seine Teile zu erhalten.
// Braucht: Teile, Raum, Augenpunkt (useModel), Kamera, Drehteller (turntable),
// Store (Abschnitt, Kamera steht).
// Schreibt in den Store: Surround-Status, Anteile der spielenden Boxen
// (surroundWeights), Box unter der Maus (hoveredPart), Klick-Aufträge (speakerPings).
// =============================================================================

import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Box3, Vector3 } from 'three'
import { WALL_MATERIAL } from '../config/model.js'
import { SPEAKER_SOUND, SURROUND_SOUND } from '../config/sounds.js'
import { audioAllowed, onAudioUnlock, playMovingSound, playSpatialSound } from '../spatialSound.js'
import { selectSection, useStore } from '../store/useStore.js'
import { FRAME_ORDER } from './frameOrder.js'
import { soundDirection } from './lib/listener.js'
import { soundError } from './lib/mediaNames.js'
import { directionalSpeakers, surroundWeights } from './lib/surround.js'
import { useModel } from './useModel.js'

const UP = new Vector3(0, 1, 0)

// Surround-Einspielung starten (siehe Ablauf oben).
// token: wird bei jedem Start/Verlassen erhöht – ein verspätet geladener Sound
// eines alten Durchlaufs erkennt so, dass er nicht mehr gebraucht wird.
function startSurround(state, parts, camera, onChange) {
  if (!audioAllowed()) {
    state.status = 'blocked'
    onChange?.('blocked')
    state.unsubscribe = onAudioUnlock(() => {
      if (state.status === 'blocked') startSurround(state, parts, camera, onChange)
    })
    return
  }
  const token = ++state.token
  const speakers = directionalSpeakers(parts, camera) // Positionen bei fester Frontalansicht
  state.speakers = speakers
  state.status = 'loading'
  playMovingSound(SURROUND_SOUND, speakers, (progress) => surroundWeights(speakers, progress))
    .then((handle) => {
      if (token !== state.token) return handle.stop()
      state.handle = handle
      state.status = 'playing'
      onChange?.('playing')
    })
    .catch((error) => {
      if (token !== state.token) return
      // Sound fehlt: melden und Einspielung beenden – die Boxen bleiben einzeln anklickbar
      useStore.getState().reportMediaError(soundError(SURROUND_SOUND), error)
      state.status = 'idle'
      onChange?.('idle')
    })
}

// turntable = Ref auf den Drehteller: Die Raummitte (Ziel der Schallwellen) dreht mit.
export default function Speakers({ turntable, children }) {
  const { parts, room, eye } = useModel()
  const camera = useThree((state) => state.camera)
  const section = useStore(selectSection)
  const highlight = section.highlight ?? null
  const transparentWalls = section.transparentWalls ?? false
  const surround = section.surround ?? false
  const setSurroundStatus = useStore((s) => s.setSurroundStatus)
  const pingSpeaker = useStore((s) => s.pingSpeaker)
  const surroundState = useRef({ status: 'idle', token: 0, handle: null, speakers: null })
  // Anteile der spielenden Boxen { uuid: 0…1 } – ein Objekt, das jedes Bild neu befüllt wird
  const weights = useRef({})

  // Abschnitt gewechselt → Hover zurücksetzen
  useEffect(() => {
    useStore.setState({ hoveredPart: null })
    document.body.style.cursor = ''
  }, [highlight])

  // Abschnitt mit Surround betreten → warten, bis die Kamera steht (Start im useFrame).
  // Abschnitt verlassen → Sound sanft ausblenden und alles zurücksetzen.
  useEffect(() => {
    if (!surround) return
    const state = surroundState.current
    state.status = 'waiting'
    setSurroundStatus('waiting')
    return () => {
      state.token++
      state.unsubscribe?.() // nicht mehr auf den ersten Klick warten
      state.handle?.stop()
      state.handle = null
      state.status = 'idle'
      setSurroundStatus('idle')
    }
  }, [surround, setSurroundStatus])

  // Pro Bild (nach der Kamera): Surround starten, sobald die Kamera in Position ist;
  // während des Abspielens aus dem Fortschritt berechnen, welche Boxen gerade spielen
  // (gleiche Rechnung wie für den Ton → Leuchten und Klang sind synchron).
  useFrame(() => {
    const store = useStore.getState()
    const surr = surroundState.current
    if (surr.status === 'waiting' && store.viewSettled) {
      startSurround(surr, parts, camera, setSurroundStatus)
    }
    let current = null
    if (surr.status === 'playing') {
      const progress = surr.handle.progress()
      if (progress >= 1) {
        surr.status = 'done'
        setSurroundStatus('done')
      } else {
        current = weights.current
        for (const key in current) delete current[key]
        for (const [mesh, share] of surroundWeights(surr.speakers, progress)) current[mesh.uuid] = share
      }
    }
    if (store.surroundWeights !== current) useStore.setState({ surroundWeights: current })
  }, FRAME_ORDER.speakers)

  // Boxen sind anklickbar, außer während die Surround-Einspielung lädt/läuft
  const clickable = () => !['loading', 'playing'].includes(surroundState.current.status)

  // Vorderstes getroffenes Objekt unter der Maus. Durchlässige Wände werden
  // übersprungen, damit man Lautsprecher dahinter anklicken kann.
  const frontHit = (e) =>
    e.intersections.find(
      (hit) => !(transparentWalls && hit.object === room && hit.face?.materialIndex === WALL_MATERIAL),
    )?.object

  // Hover: Nur das vorderste Objekt zählt (stopPropagation: Ereignis nur einmal
  // auswerten), damit Lautsprecher hinter festen Wänden nicht reagieren.
  const onPointerMove = (e) => {
    e.stopPropagation()
    const object = frontHit(e)
    const part = parts.get(object)
    // Hover-Effekt nur bei anklickbaren Teilen (Lautsprecher) – Beamer leuchten nur
    const hit = part && part.group === highlight && part.group === 'speaker' && clickable() ? object.uuid : null
    if (useStore.getState().hoveredPart !== hit) {
      useStore.setState({ hoveredPart: hit })
      document.body.style.cursor = hit ? 'pointer' : ''
    }
  }
  const onPointerOut = () => {
    useStore.setState({ hoveredPart: null })
    document.body.style.cursor = ''
  }

  // Klick auf einen leuchtenden Lautsprecher: Beep aus dessen Richtung
  // (relativ zur Kameraansicht, siehe soundDirection) abspielen und Schallwellen
  // vom Lautsprecher in Richtung Raummitte (Augenhöhe) aussenden (Auftrag an SoundWaves).
  const onClick = (e) => {
    e.stopPropagation()
    const object = frontHit(e)
    const part = parts.get(object)
    if (part && part.group === highlight && part.group === 'speaker' && clickable()) {
      playSpatialSound(SPEAKER_SOUND, soundDirection(object, camera)).catch((error) =>
        useStore.getState().reportMediaError(soundError(SPEAKER_SOUND), error),
      )
      const origin = new Box3().setFromObject(object).getCenter(new Vector3())
      const target = eye.clone().applyAxisAngle(UP, turntable.current.rotation.y)
      pingSpeaker(origin.toArray(), target.toArray())
    }
  }

  return (
    <group onPointerMove={onPointerMove} onPointerOut={onPointerOut} onClick={onClick}>
      {children}
    </group>
  )
}
