// =============================================================================
// Walls.jsx – halbdurchlässige Wände (Abschnitte mit transparentWalls, z.B. Soundsystem)
//
// Wände weich ein-/ausblenden. Solange sie durchlässig sind, schreiben sie nicht
// in den Tiefenpuffer (depthWrite) – sonst würden sie Teile dahinter verdecken.
// (Das Durchklicken auf Lautsprecher hinter den Wänden regelt die Klick-Auswertung.)
//
// Braucht: Wand-Material (useModel), Store (transparentWalls des Abschnitts).
// =============================================================================

import { useFrame } from '@react-three/fiber'
import { MathUtils } from 'three'
import { selectSection, useStore } from '../store/useStore.js'
import { FRAME_ORDER } from './frameOrder.js'
import { useModel } from './useModel.js'

const WALL_OPACITY = 0.25 // Deckkraft der Wände, wenn sie durchlässig sind (0 = unsichtbar)
const WALL_FADE = 4 // wie schnell die Wände ein-/ausblenden (größer = schneller)

export default function Walls() {
  const { wallMaterial } = useModel()

  useFrame((_, delta) => {
    const transparent = selectSection(useStore.getState()).transparentWalls ?? false
    wallMaterial.opacity = MathUtils.damp(wallMaterial.opacity, transparent ? WALL_OPACITY : 1, WALL_FADE, delta)
    wallMaterial.depthWrite = wallMaterial.opacity > 0.99
  }, FRAME_ORDER.screens)

  return null
}
