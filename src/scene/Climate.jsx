// =============================================================================
// Climate.jsx – Raumgefühl Wärme/Kälte (Abfolge nach dem Raketenvideo)
//
// Zwei Teile, die dem gemeinsamen Fortschritt der Abfolge folgen (sequenceMix) – parallel
// zu Bild und Thermometer: Einblenden und Farbwechsel (rot → blau) laufen über denselben
// Wert. Nur das Ausblenden am Ende (oder beim Abbruch) gleitet von selbst aus:
//  - Farb-Overlay: halbdurchsichtige Farbschicht auf Wänden, Boden und Decke mit
//    Verlauf von oben nach unten – wie eine Wärmebild-Darstellung
//  - Raumlicht: farbiges Licht in der Raummitte unter der Decke; färbt Boden,
//    Decke und Platte
//
// Braucht: Raum (useModel), Drehstellung des Modells (turntable) für die Position
// des Lichts, Store (Raumgefühl der Abfolge, Farben aus CLIMATES in scenes.js).
// =============================================================================

import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, Color, DoubleSide, MathUtils, Mesh, MeshBasicMaterial, Vector3 } from 'three'
import { CLIMATES } from '../config/scenes.js'
import { selectClimateFrom, selectClimateTo, useStore } from '../store/useStore.js'
import { fade } from './lib/pulse.js'
import { useModel } from './useModel.js'

const CLIMATE_OPACITY = 0.45 // Deckkraft des Overlays (0 = unsichtbar, 1 = deckend)
const CLIMATE_FADE = 1.2 // wie schnell es ein-/ausblendet (kleiner = langsamer)
const ROOM_LIGHT_INTENSITY = 5 // Helligkeit des farbigen Raumlichts
const ROOM_LIGHT_HEIGHT = 2.2 // Höhe der Lichtquelle über dem Boden (m)
const ROOM_LIGHT_FADE = 2 // wie schnell das Licht ein-/ausblendet
const UP = new Vector3(0, 1, 0)

// Farben der Raumgefühle als Three.js-Farben (einmal angelegt)
const PALETTE = Object.fromEntries(
  Object.entries(CLIMATES).map(([name, { top, bottom, light }]) => [
    name,
    { top: new Color(top), bottom: new Color(bottom), light: new Color(light) },
  ]),
)

// Farb-Overlay: Kopie der Raumflächen (Wände, Boden, Decke), 2 % nach innen
// versetzt (sonst flimmern Overlay und Wand), mit einer Farbe pro Eckpunkt.
// heights: Höhe jedes Eckpunkts 0 (Boden) … 1 (Decke) → Verlauf unten → oben.
function createClimateOverlay(geometry) {
  const overlayGeometry = geometry.clone()
  overlayGeometry.clearGroups() // eine Farbschicht für alle Flächen
  const { min, max } = geometry.boundingBox
  const pos = overlayGeometry.attributes.position
  const heights = new Float32Array(pos.count)
  for (let k = 0; k < pos.count; k++) heights[k] = (pos.getY(k) - min.y) / (max.y - min.y)
  overlayGeometry.setAttribute('color', new BufferAttribute(new Float32Array(pos.count * 3), 3))

  const material = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  })
  const overlay = new Mesh(overlayGeometry, material)
  const center = geometry.boundingBox.getCenter(new Vector3())
  overlay.scale.setScalar(0.98)
  overlay.position.copy(center).multiplyScalar(0.02) // um die Raummitte herum verkleinern
  overlay.renderOrder = 5 // nach den Wänden zeichnen → liegt als Schleier darüber
  overlay.raycast = () => {} // soll keine Klicks abfangen
  overlay.visible = false
  return { overlay, heights }
}

// turntable = Ref auf den Drehteller: Das Raumlicht dreht mit dem Modell mit.
export default function Climate({ turntable }) {
  const { room, roomBox, roomCenter, center } = useModel()
  const { overlay, heights } = useMemo(() => createClimateOverlay(room.geometry), [room])
  // Position des Raumlichts: Raummitte, ROOM_LIGHT_HEIGHT über dem Boden (Drehteller-Koordinaten)
  const lightPoint = useMemo(
    () => new Vector3(roomCenter.x, roomBox.min.y + ROOM_LIGHT_HEIGHT, roomCenter.z).sub(center),
    [roomBox, roomCenter, center],
  )
  const light = useRef()
  // Overlay: aktuelle Farben oben/unten und Sichtbarkeit; mix wird pro Bild wiederverwendet
  const state = useRef({ top: new Color(), bottom: new Color(), level: 0, mix: new Color() })

  // Overlay als Kind des Raums: bewegt/dreht sich automatisch mit. Beim Abbau
  // wieder entfernen (das Modell wird zwischengespeichert, siehe useModel).
  useLayoutEffect(() => {
    room.add(overlay)
    return () => room.remove(overlay)
  }, [room, overlay])

  useFrame((_, delta) => {
    const store = useStore.getState()
    const to = PALETTE[selectClimateTo(store)]
    const from = PALETTE[selectClimateFrom(store)]
    const mix = store.sequenceMix
    const s = state.current
    const l = light.current

    // Raumlicht an die Raummitte setzen (dreht mit dem Modell)
    l.position.copy(lightPoint).applyAxisAngle(UP, turntable.current.rotation.y)

    if (to) {
      // Abfolge läuft: Farben zwischen Ausgang und Ziel mischen. Ohne Ausgang (erster
      // Schritt) gleich die Zielfarbe und stattdessen die Stärke mit dem Fortschritt einblenden
      s.top.copy(from?.top ?? to.top).lerp(to.top, mix)
      s.bottom.copy(from?.bottom ?? to.bottom).lerp(to.bottom, mix)
      l.color.copy(from?.light ?? to.light).lerp(to.light, mix)
      s.level = from ? 1 : mix
      l.intensity = s.level * ROOM_LIGHT_INTENSITY
    } else {
      // Abfolge vorbei oder abgebrochen: in der letzten Farbe weich ausblenden
      s.level = fade(s.level, false, CLIMATE_FADE, delta)
      l.intensity = MathUtils.damp(l.intensity, 0, ROOM_LIGHT_FADE, delta)
    }
    l.visible = l.intensity > 0.01

    // Overlay: jeder Eckpunkt bekommt die Mischung je nach Höhe
    overlay.material.opacity = s.level * CLIMATE_OPACITY
    overlay.visible = s.level > 0.005
    if (!overlay.visible) return
    const attribute = overlay.geometry.attributes.color
    for (let v = 0; v < attribute.count; v++) {
      s.mix.copy(s.bottom).lerp(s.top, heights[v])
      attribute.setXYZ(v, s.mix.r, s.mix.g, s.mix.b)
    }
    attribute.needsUpdate = true
  })

  // Farbiges Raumlicht: decay 0 = wird mit der Entfernung nicht schwächer
  return <pointLight ref={light} intensity={0} decay={0} visible={false} />
}
