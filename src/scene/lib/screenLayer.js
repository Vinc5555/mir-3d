// =============================================================================
// screenLayer.js – zweite Bildschicht auf den Wänden (für Überblendungen)
//
// Eigene Datei, weil sie an zwei Stellen gebraucht wird: von ScreenBlend und vom
// Shader-Vorwärmen beim Start (warmShaders.js) – dort mit genau demselben Material,
// damit die Grafikkarte bei der ersten Überblendung nichts mehr übersetzen muss.
// =============================================================================

import { BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial } from 'three'
import { WALL_MATERIAL } from '../../config/model.js'

const LAYER_RENDER_ORDER = 4 // nach den Wänden, vor dem Raumgefühl (Climate: 5)

// Fläche genau auf den Wänden: nutzt deren Eckpunkte und Bildkoordinaten mit (keine
// Kopie), zeichnet aber nur den Bereich der Wände. Liegt nicht versetzt davor, sonst
// würde das Bild beim Einblenden der Schicht sichtbar springen; polygonOffset genügt,
// damit sie sich mit der Wand nicht um den Vordergrund streitet (Flimmern).
// Gleiches Ergebnis wie die Wand: unbeleuchtet, ohne Farbumrechnung (toneMapped).
export function createScreenLayer(wallGeometry, map = null) {
  const geometry = new BufferGeometry()
  geometry.setIndex(wallGeometry.index)
  for (const name in wallGeometry.attributes) geometry.setAttribute(name, wallGeometry.attributes[name])
  const walls = wallGeometry.groups.find((group) => group.materialIndex === WALL_MATERIAL)
  geometry.setDrawRange(walls.start, walls.count)
  geometry.boundingSphere = wallGeometry.boundingSphere

  const material = new MeshBasicMaterial({
    map,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  const layer = new Mesh(geometry, material)
  layer.renderOrder = LAYER_RENDER_ORDER
  layer.raycast = () => {} // soll keine Klicks abfangen
  return layer
}
