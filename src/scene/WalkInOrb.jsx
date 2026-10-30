// =============================================================================
// WalkInOrb.jsx – schwebender Button "im Raum stehen" (Abschnitte mit walkIn)
//
// Ein orangener Kreis mit Lichtring schwebt auf Augenhöhe in der Raummitte.
// Er pulsiert dauerhaft (Größe + Lichtring), wird beim Hovern etwas größer und
// blendet weich ein/aus: sichtbar nur in walkIn-Abschnitten und solange man
// draußen ist. Klick → Maus einfangen (Pointer Lock) und im Store den Raum
// betreten ('free'); den Kameraflug übernimmt die Kamera.
//
// Braucht: Augenpunkt (useModel), Drehstellung des Modells (turntable), Store
// (walkIn des Abschnitts, Im-Raum-Modus).
// =============================================================================

import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Billboard } from '@react-three/drei'
import { Vector3 } from 'three'
import { selectSection, useStore } from '../store/useStore.js'
import { fade } from './lib/pulse.js'
import { useModel } from './useModel.js'

const ORB_COLOR = '#f79a4b' // Orange wie der Titel
const ORB_RADIUS = 0.2 // innerer Kreis (m)
const HALO_RADIUS = 0.36 // Lichtring (m)
const HALO_OPACITY = 0.3 // Grund-Deckkraft des Lichtrings
const PULSE_SPEED = 3 // Puls-Geschwindigkeit (3 ≈ 2 s pro Puls)
const FADE_SPEED = 5 // Ein-/Ausblenden (größer = schneller)
const HOVER_SPEED = 10 // Größerwerden beim Hovern
const UP = new Vector3(0, 1, 0)

// turntable = Ref auf den Drehteller: Der Augenpunkt dreht mit dem Modell mit.
export default function WalkInOrb({ turntable }) {
  const { eye } = useModel()
  const gl = useThree((state) => state.gl) // Renderer – gl.domElement ist das <canvas>
  const walkIn = useStore((s) => selectSection(s).walkIn ?? false)
  const immersive = useStore((s) => s.immersiveMode !== null)
  const enterRoom = useStore((s) => s.enterRoom)

  const orb = useRef()
  const halo = useRef() // Material des Lichtrings
  const hovered = useRef(false)
  // Sichtbarkeit (show) und Hover-Stärke (hover), jeweils 0…1; position wird wiederverwendet
  const anim = useRef({ show: 0, hover: 0, position: new Vector3() })

  // Pro Bild: weich ein-/ausblenden, pulsieren, Position = Augenpunkt in aktueller Drehstellung.
  // Läuft nach ModelView (Priorität dort −1), Drehteller und Kamera sind also schon aktuell.
  useFrame((state, delta) => {
    const a = anim.current
    a.show = fade(a.show, walkIn && !immersive, FADE_SPEED, delta)
    a.hover = fade(a.hover, hovered.current, HOVER_SPEED, delta)
    const pulse = Math.sin(state.clock.elapsedTime * PULSE_SPEED) // −1 … 1, ca. 2 s pro Puls
    // Bei "weniger Bewegung" pulsiert nur der Lichtring, nicht die Größe
    const grow = useStore.getState().reducedMotion ? 0 : pulse
    orb.current.position.copy(a.position.copy(eye).applyAxisAngle(UP, turntable.current.rotation.y))
    orb.current.scale.setScalar(a.show * (1 + 0.08 * grow + 0.15 * a.hover))
    orb.current.visible = a.show > 0.01
    halo.current.opacity = (HALO_OPACITY + 0.15 * pulse) * a.show
  })

  // Klick auf den Button: Maus "einfangen" (muss direkt im Klick passieren, sonst
  // erlaubt der Browser es nicht) und Raum-Ansicht starten.
  // (Three.js prüft bei Klicks nicht, ob ein Objekt sichtbar ist – daher fragen
  // die Handler selbst ab, ob der Button gerade aktiv ist.)
  const onClick = (e) => {
    if (!walkIn || immersive) return
    e.stopPropagation()
    hovered.current = false
    document.body.style.cursor = ''
    gl.domElement.requestPointerLock?.()?.catch?.(() => {}) // falls nicht erlaubt: ohne Lock weiter
    enterRoom('free')
  }
  const onPointerMove = (e) => {
    if (!walkIn || immersive) return
    e.stopPropagation() // Objekte dahinter (Wände) bekommen das Ereignis nicht
    if (!hovered.current) {
      hovered.current = true
      document.body.style.cursor = 'pointer'
    }
  }
  const onPointerOut = () => {
    hovered.current = false
    document.body.style.cursor = ''
  }

  // Billboard: dreht die Scheibe immer zur Kamera → wirkt aus jedem Winkel rund.
  // depthWrite false: halbdurchlässig, verdeckt nichts dahinter.
  return (
    <Billboard ref={orb} visible={false} onClick={onClick} onPointerMove={onPointerMove} onPointerOut={onPointerOut}>
      <mesh renderOrder={10}>
        <circleGeometry args={[HALO_RADIUS, 48]} />
        <meshBasicMaterial ref={halo} color={ORB_COLOR} transparent opacity={HALO_OPACITY} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh renderOrder={11}>
        <circleGeometry args={[ORB_RADIUS, 48]} />
        <meshBasicMaterial color={ORB_COLOR} transparent opacity={0.85} depthWrite={false} toneMapped={false} />
      </mesh>
    </Billboard>
  )
}
