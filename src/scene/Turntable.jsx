// =============================================================================
// Turntable.jsx – "Drehteller", auf dem das Modell steht
//
// Die Kamera schaut immer aus derselben Richtung (1, ·, 1); welche Seite des
// Raums zu sehen ist, entscheidet die Drehung des Modells (siehe config/views.js,
// turn). Auf der Startseite (sections.js: rotate) dreht es sich langsam, sonst
// gleitet es weich zur Ausrichtung der Ansicht. Beim Video wackelt der ganze
// Raum leicht mit.
//
// ref = Ref auf die Gruppe: Andere Komponenten (Kamera, Orb, Duft, Licht, …)
// lesen daraus die aktuelle Drehung, weil ihre Punkte mit dem Modell mitdrehen.
// Braucht: Store (rotate/view des Abschnitts, Vibrationsstärke).
// Schreibt in den Store: turnSettled (Ausrichtung erreicht).
// =============================================================================

import { useFrame } from '@react-three/fiber'
import { MathUtils, Vector3 } from 'three'
import { REDUCED_VIEW_SPEED, ROTATION_SPEED, VIEWS } from '../config/views.js'
import { selectSection, useStore } from '../store/useStore.js'
import { FRAME_ORDER } from './frameOrder.js'
import { shake } from './lib/shake.js'

const TURN_SPEED = 2 // wie schnell das Modell zur Ausrichtung der Ansicht gleitet
const ROOM_SHAKE = 0.012 // leichtes Mitwackeln des ganzen Raums beim Video in Metern
const ORIGIN = new Vector3() // Ruheposition des Drehtellers

export default function Turntable({ ref, children }) {
  useFrame((_, delta) => {
    const store = useStore.getState()
    const section = selectSection(store)
    const target = VIEWS[section.view ?? 'default'] ?? VIEWS.default

    // Drehung: automatisch → Winkel stetig erhöhen. Sonst weich zur Ansicht
    // (target.turn) gleiten – über den kürzesten Weg, ganze Umdrehungen
    // werden dabei ignoriert (damp = gedämpfte Annäherung).
    const t = ref.current
    let turnSettled = false
    // Bei "weniger Bewegung" dreht sich das Modell nicht von selbst (bleibt in der Ansicht)
    if ((section.rotate ?? false) && !store.reducedMotion) {
      t.rotation.y += delta * ROTATION_SPEED
    } else {
      const fullTurn = Math.PI * 2
      const goal = target.turn + Math.round((t.rotation.y - target.turn) / fullTurn) * fullTurn
      t.rotation.y = MathUtils.damp(t.rotation.y, goal, store.reducedMotion ? REDUCED_VIEW_SPEED : TURN_SPEED, delta)
      turnSettled = Math.abs(t.rotation.y - goal) < 0.01
    }
    if (store.turnSettled !== turnSettled) useStore.setState({ turnSettled })

    // Vibration beim Video (Stärke misst VideoAnalyzer): der ganze Raum wackelt leicht mit
    shake(t, ORIGIN, store.reducedMotion ? 0 : ROOM_SHAKE * store.rumble)
  }, FRAME_ORDER.turntable)

  return <group ref={ref}>{children}</group>
}
