// =============================================================================
// TimelineClock.jsx – eine Uhr für alle Abläufe
//
// GSAP hat normalerweise einen eigenen Takt (requestAnimationFrame). Hier wird
// er abgeschaltet und GSAP stattdessen von der Uhr der 3D-Szene weitergestellt –
// als Erstes in jedem Bild (FRAME_ORDER.timelines). Vorteile:
//  - Alle Abläufe (Kameraflug, Abfolge nach dem Video) und die 3D-Szene laufen
//    auf derselben Uhr; die Komponenten sehen im selben Bild den neuen Stand.
//  - Ist der Tab im Hintergrund, steht die 3D-Szene still – und mit ihr die
//    Abläufe (vorher liefen setTimeout-Timer im Hintergrund weiter).
// Muss im <Canvas> stehen (außerhalb von Suspense, damit die Uhr auch läuft,
// während das Modell noch lädt).
// =============================================================================

import { useFrame } from '@react-three/fiber'
import { gsap } from 'gsap'
import { FRAME_ORDER } from '../scene/frameOrder.js'

// GSAP nicht mehr selbst takten lassen (dokumentierter Weg für eigene Uhren)
gsap.ticker.remove(gsap.updateRoot)

export default function TimelineClock() {
  useFrame((state) => gsap.updateRoot(state.clock.elapsedTime), FRAME_ORDER.timelines)
  return null
}
