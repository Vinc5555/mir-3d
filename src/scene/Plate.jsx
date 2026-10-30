// =============================================================================
// Plate.jsx – vibrierende Bodenplatte mit Wellen (taktile Wahrnehmung)
//
// Die Platte zittert mit der Vibrationsstärke (Store: rumble, von VideoAnalyzer).
// Wellen: orange Rahmen, die sich von der Bodenplatte nach außen ausbreiten und
// verblassen; ihre Helligkeit folgt der Vibrationsstärke.
//
// Braucht: Bodenplatte und ihre Ruheposition (useModel), Store (rumble).
// =============================================================================

import { useLayoutEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry, Vector3 } from 'three'
import { HIGHLIGHT_COLOR } from '../config/look.js'
import { useStore } from '../store/useStore.js'
import { shake } from './lib/shake.js'
import { useModel } from './useModel.js'

const PLATE_SHAKE = 0.05 // max. Auslenkung der Bodenplatte in Metern (bewusst übertrieben)
const RIPPLE_COUNT = 3 // gleichzeitig sichtbare Wellen
const RIPPLE_PERIOD = 1.4 // Sekunden, bis sich eine Welle ganz ausgebreitet hat
const RIPPLE_GROWTH = 1.7 // Endgröße relativ zur Platte (1.7 = 70 % größer)

// Wellen um die Bodenplatte: RIPPLE_COUNT quadratische Rahmen, flach knapp über
// dem Boden. Ein Ring mit 4 Segmenten ist ein Quadrat (auf der Spitze) – um 45°
// gedreht liegt er parallel zu den Plattenkanten. Additive Mischung = leuchtet.
// Rückgabe: { group, baseScale } – baseScale = Ringgröße, die genau die Platte umrahmt.
function createRipples(plate) {
  plate.geometry.computeBoundingBox()
  const box = plate.geometry.boundingBox
  const center = box.getCenter(new Vector3()).add(plate.position)
  const halfSide = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2
  const group = new Group()
  group.position.set(center.x, plate.position.y + box.min.y + 0.02, center.z)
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
  return { group, baseScale: halfSide / Math.SQRT1_2 } // Quadrat genau so groß wie die Platte
}

export default function Plate() {
  const { plate, plateRest } = useModel()
  const ripples = useMemo(() => (plate ? createRipples(plate) : null), [plate])

  // Wellen neben (nicht an) die Platte hängen: Sie zittern nicht mit. Beim Abbau
  // wieder entfernen (das Modell wird zwischengespeichert, siehe useModel).
  useLayoutEffect(() => {
    if (!ripples) return
    plate.parent.add(ripples.group)
    return () => ripples.group.removeFromParent()
  }, [plate, ripples])

  useFrame((state) => {
    if (!plate) return
    const { rumble, reducedMotion } = useStore.getState()
    // Zittern nicht bei "weniger Bewegung" – dann zeigen Leuchten und Wellen die Vibration
    shake(plate, plateRest, reducedMotion ? 0 : PLATE_SHAKE * rumble)

    // Wellen: Jede wächst von Plattengröße auf RIPPLE_GROWTH und verblasst dabei;
    // die Wellen sind zeitlich versetzt → ständiger Strom nach außen.
    const { group, baseScale } = ripples
    group.visible = rumble > 0.01
    if (!group.visible) return
    group.children.forEach((ring, i) => {
      const phase = (state.clock.elapsedTime / RIPPLE_PERIOD + i / RIPPLE_COUNT) % 1 // 0 = Start … 1 = ganz außen
      ring.scale.setScalar(baseScale * (1 + phase * (RIPPLE_GROWTH - 1)))
      ring.material.opacity = rumble * (1 - phase) * 0.9
    })
  })

  return null
}
