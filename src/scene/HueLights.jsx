// =============================================================================
// HueLights.jsx – Lichtleisten über den Leinwänden (Abschnitte mit hueLights)
//
// Leuchtband unter der Decke entlang der Oberkanten der 3 Wände ("Ambilight"):
// Es wirft die Farben vom oberen Bildrand an die Decke. Ein-/Ausschalten per
// Schalter in der Bedienleiste (Store: hueOn), weiches Ein-/Ausblenden; beim
// Szenenwechsel blendet das Licht mit dem Bild aus und mit neuen Farben wieder ein.
//
// Braucht: Raum und Wand-Material (useModel), Store (Schalter, aktuelles Bild).
// Die Farben berechnet scene/lib/hueColors.js (einmal pro Bild, zwischengespeichert).
// =============================================================================

import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, MathUtils, Mesh, MeshBasicMaterial } from 'three'
import { selectHueLights, selectProjection, useStore } from '../store/useStore.js'
import { HUE_SAMPLES, hueColorsFor } from './lib/hueColors.js'
import { fade } from './lib/pulse.js'
import { useModel } from './useModel.js'

const HUE_GLOW_WIDTH = 1 // wie weit der Lichtschein von der Wand in den Raum reicht (m)
const HUE_FADE = 3 // wie schnell das Licht ein-/ausblendet (größer = schneller)

// Leuchtband anlegen. Pro Wand ein Streifen aus 3 Reihen: an der Wand (voll),
// knapp davor (kräftig) und HUE_GLOW_WIDTH weiter im Raum (ausgeblendet) → weicher
// Lichtschein. Farben pro Eckpunkt (Vertex Colors mit Transparenz), benachbarte
// Farben gehen fließend ineinander über. Additive Mischung: Licht addiert sich wie
// echtes Licht. Die Wände laufen in derselben Reihenfolge wie das Panorama (siehe
// mapWallUVs), jeder Eckpunkt merkt sich, welcher Farbpunkt (0 … HUE_SAMPLES) zu ihm gehört.
// Rückgabe: { glow, alphas, sampleIndex } – alphas/sampleIndex je Eckpunkt.
function createHueGlow(geometry) {
  const { min, max } = geometry.boundingBox
  const side = max.z - min.z
  const back = max.x - min.x
  const total = 2 * side + back
  const y = max.y - 0.01 // knapp unter der Decke (sonst flimmern Decke und Licht)
  const rows = [
    { inset: 0, alpha: 1 },
    { inset: 0.06, alpha: 0.8 },
    { inset: HUE_GLOW_WIDTH, alpha: 0 },
  ]
  // Wände: Start-/Endpunkt an der Oberkante, Richtung in den Raum, Startposition im Panorama
  const walls = [
    { from: [max.x, min.z], to: [max.x, max.z], inward: [-1, 0], start: 0 },
    { from: [max.x, max.z], to: [min.x, max.z], inward: [0, -1], start: side },
    { from: [min.x, max.z], to: [min.x, min.z], inward: [1, 0], start: side + back },
  ]
  const segments = HUE_SAMPLES / walls.length

  const positions = [], alphas = [], sampleIndex = [], indices = []
  for (const wall of walls) {
    const first = positions.length / 3
    const length = Math.hypot(wall.to[0] - wall.from[0], wall.to[1] - wall.from[1])
    for (let s = 0; s <= segments; s++) {
      const t = s / segments
      const ex = MathUtils.lerp(wall.from[0], wall.to[0], t)
      const ez = MathUtils.lerp(wall.from[1], wall.to[1], t)
      const sample = Math.round(((wall.start + t * length) / total) * HUE_SAMPLES)
      for (const row of rows) {
        positions.push(ex + wall.inward[0] * row.inset, y, ez + wall.inward[1] * row.inset)
        alphas.push(row.alpha)
        sampleIndex.push(sample)
      }
    }
    // je zwei Dreiecke zwischen benachbarten Reihen/Segmenten
    for (let s = 0; s < segments; s++) {
      for (let r = 0; r < rows.length - 1; r++) {
        const a = first + s * rows.length + r
        const b = a + rows.length
        indices.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
  }

  const glowGeometry = new BufferGeometry()
  glowGeometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  glowGeometry.setAttribute('color', new BufferAttribute(new Float32Array((positions.length / 3) * 4), 4))
  glowGeometry.setIndex(indices)
  const material = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0, // eingeblendet wird im useFrame
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: DoubleSide,
  })
  const glow = new Mesh(glowGeometry, material)
  glow.raycast = () => {} // Licht soll keine Klicks abfangen
  return { glow, alphas, sampleIndex }
}

// Berechnete Farben in das Leuchtband schreiben (Farbe × Transparenz der Reihe)
function setHueColors({ glow, alphas, sampleIndex }, colors) {
  const attribute = glow.geometry.attributes.color
  for (let v = 0; v < alphas.length; v++) {
    const c = colors[sampleIndex[v]]
    attribute.setXYZW(v, c.r, c.g, c.b, alphas[v])
  }
  attribute.needsUpdate = true
}

export default function HueLights() {
  const { room, wallMaterial } = useModel()
  const hue = useMemo(() => createHueGlow(room.geometry), [room])
  // level = aktuelle Helligkeit 0…1, image = Bild, dessen Farben gerade im Band stehen
  const state = useRef({ level: 0, image: null, hasColors: false })

  // Als Kind des Raums: bewegt/dreht sich automatisch mit. Beim Abbau wieder entfernen
  // (das Modell wird zwischengespeichert, siehe useModel).
  useLayoutEffect(() => {
    room.add(hue.glow)
    return () => room.remove(hue.glow)
  }, [room, hue])

  // Pro Bild (nach ModelView, das die Bilder auf den Wänden tauscht):
  //  - neues Bild auf den Wänden → dessen Farben übernehmen (nur Bilder, nicht Videos)
  //  - weich ein-/ausblenden (nur wenn schon Farben berechnet sind), zusätzlich mit der
  //    Sichtbarkeit des Bildes multipliziert → beim Szenenwechsel blendet das Licht mit
  useFrame((_, delta) => {
    const s = state.current
    const image = wallMaterial.emissiveMap
    if (image !== s.image) {
      s.image = image
      if (image && !image.isVideoTexture) {
        setHueColors(hue, hueColorsFor(image))
        s.hasColors = true
      }
    }
    const store = useStore.getState()
    const on = selectHueLights(store) && Boolean(selectProjection(store))
    s.level = fade(s.level, on && s.hasColors, HUE_FADE, delta)
    // Sichtbarkeit des Bildes steht vorerst noch am Wand-Material (zieht mit Screens um)
    hue.glow.material.opacity = s.level * (wallMaterial.userData.show ?? 0)
    hue.glow.visible = hue.glow.material.opacity > 0.005
  })

  return null
}
