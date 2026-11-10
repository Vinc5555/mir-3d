// =============================================================================
// wallMapping.js – Wände und Boden des Raums aufteilen, Bildkoordinaten (UV) setzen.
// Reine Rechenfunktionen ohne React (getestet in tests/unit).
// =============================================================================

import { BufferAttribute, MathUtils, Vector3 } from 'three'
import { FLOOR_MATERIAL, WALL_MATERIAL } from '../../config/model.js'

// Ist das Bild höher als die Leinwand, wird oben/unten abgeschnitten. Welcher Teil
// bleibt? 0 = unterer Bildrand, 0.5 = Mitte, 1 = oberer Bildrand
export const PROJECTION_ALIGN = 0.5

// Raum-Objekt in zwei Material-Bereiche teilen: Boden/Decke (0) und Wände (1),
// damit nur die Wände durchlässig werden können. Erkannt werden Wände an ihrer
// Ausrichtung: Die Flächennormale zeigt waagerecht (y-Anteil ≈ 0).
// Three.js braucht pro Material einen zusammenhängenden Bereich ("group") –
// daher werden die Dreiecke umsortiert: erst Boden/Decke, dann Wände.
export function splitWalls(mesh) {
  const geometry = mesh.geometry.clone() // Kopie, das Original bleibt unverändert
  const pos = geometry.attributes.position
  const index = geometry.index.array
  const a = new Vector3(), b = new Vector3(), c = new Vector3()
  const solid = [], walls = []
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(pos, index[i])
    b.fromBufferAttribute(pos, index[i + 1])
    c.fromBufferAttribute(pos, index[i + 2])
    const normal = b.sub(a).cross(c.sub(a)).normalize()
    ;(Math.abs(normal.y) < 0.5 ? walls : solid).push(index[i], index[i + 1], index[i + 2])
  }
  geometry.setIndex([...solid, ...walls])
  geometry.clearGroups()
  geometry.addGroup(0, solid.length, 0)
  geometry.addGroup(solid.length, walls.length, WALL_MATERIAL)

  const wallMaterial = mesh.material.clone()
  wallMaterial.transparent = true
  wallMaterial.userData.baseColor = wallMaterial.color.clone() // Wandfarbe ohne Bild
  // Seitenverhältnisse: aspect = 3 Wände zusammen, wallAspect = eine Wand
  Object.assign(wallMaterial.userData, mapWallUVs(geometry))
  wallMaterial.userData.geometry = geometry // für Video-Layouts, die eigene UVs brauchen
  mesh.geometry = geometry
  mesh.material = [mesh.material, wallMaterial]
  return wallMaterial
}

// Nach splitWalls: Den Bereich Boden/Decke (Material 0) weiter teilen, damit der Boden
// ein eigenes Material bekommt und die Decke unverändert bleibt. Erkannt wird der Boden
// an der Höhe: Alle Ecken liegen in der unteren Hälfte des Raums. (Die Flächennormale
// taugt hier nicht – ob sie nach oben oder unten zeigt, hängt von der Modellierung ab.)
// Rückgabe: das neue Boden-Material (Kopie des Modell-Materials) an Index FLOOR_MATERIAL.
export function splitFloor(mesh) {
  const { geometry } = mesh
  geometry.computeBoundingBox()
  const middle = (geometry.boundingBox.min.y + geometry.boundingBox.max.y) / 2
  const solid = geometry.groups.find((group) => group.materialIndex === 0)
  const pos = geometry.attributes.position
  const index = geometry.index.array
  const ceiling = [], floor = []
  for (let i = solid.start; i < solid.start + solid.count; i += 3) {
    const corners = [index[i], index[i + 1], index[i + 2]]
    ;(corners.every((k) => pos.getY(k) < middle) ? floor : ceiling).push(...corners)
  }
  // Bereich in derselben Länge neu belegen: erst Decke, dann Boden
  index.set([...ceiling, ...floor], solid.start)
  geometry.index.needsUpdate = true
  const others = geometry.groups.filter((group) => group !== solid)
  geometry.clearGroups()
  geometry.addGroup(solid.start, ceiling.length, 0)
  geometry.addGroup(solid.start + ceiling.length, floor.length, FLOOR_MATERIAL)
  for (const group of others) geometry.addGroup(group.start, group.count, group.materialIndex)

  const floorMaterial = mesh.material[0].clone()
  mesh.material[FLOOR_MATERIAL] = floorMaterial
  return floorMaterial
}

// Bildkoordinaten (UV) der Wände so setzen, als wären die drei Wände zu einem
// langen Streifen aufgeklappt – wie man sie von innen sieht (Blick zur Rückwand):
//
//   | linke Wand (x max) | Rückwand (z max) | rechte Wand (x min) |
//   u = 0 ──────────────────────────────────────────────────── u = 1
//
// u = Position entlang des Streifens, v = Höhe (0 = Boden, 1 = Decke).
// An den Ecken stoßen die Bildteile genau aneinander → durchgehendes Panorama.
// Jede Wand hat eigene Eckpunkte, daher bekommt jede Wand ihren eigenen Ausschnitt.
//
// Zweiter UV-Satz "uv1": läuft auf JEDER Wand einzeln von 0 bis 1 – damit kann
// ein Video auf allen drei Wänden gleichzeitig vollständig gezeigt werden
// (Textur mit channel = 1 nutzt uv1 statt uv).
// Rückgabe: { aspect: Seitenverhältnis des Streifens, wallAspect: einer Wand,
//            stripWidth/stripHeight: Größe des Streifens in Modell-Einheiten (Meter) }
export function mapWallUVs(geometry) {
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox
  const side = max.z - min.z // Länge einer Seitenwand
  const back = max.x - min.x // Länge der Rückwand
  const height = max.y - min.y
  const total = 2 * side + back
  const pos = geometry.attributes.position
  const index = geometry.index.array
  const uv = new Float32Array(pos.count * 2)
  const uv1 = new Float32Array(pos.count * 2)
  const wallOf = new Int8Array(pos.count).fill(-1) // je Eckpunkt: 0 links, 1 Rückwand, 2 rechts
  const eps = 0.01

  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i], index[i + 1], index[i + 2]]
    // Zu welcher Wand gehört das Dreieck? Alle Ecken liegen auf derselben Wandebene.
    const on = (axis, value) => corners.every((k) => Math.abs(pos[`get${axis}`](k) - value) < eps)
    const wall = on('X', max.x) ? 'left' : on('Z', max.z) ? 'back' : on('X', min.x) ? 'right' : null
    if (!wall) continue // Boden/Decke

    for (const k of corners) {
      const x = pos.getX(k), z = pos.getZ(k)
      const along =
        wall === 'left' ? z - min.z // von der offenen Seite nach hinten
        : wall === 'back' ? side + (max.x - x) // von links nach rechts
        : side + back + (max.z - z) // von hinten zur offenen Seite
      const v = (pos.getY(k) - min.y) / height
      const wallLength = wall === 'back' ? back : side
      const wallStart = wall === 'left' ? 0 : wall === 'back' ? side : side + back
      uv[2 * k] = along / total
      uv[2 * k + 1] = v
      uv1[2 * k] = (along - wallStart) / wallLength
      uv1[2 * k + 1] = v
      wallOf[k] = wall === 'left' ? 0 : wall === 'back' ? 1 : 2
    }
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  geometry.setAttribute('uv1', new BufferAttribute(uv1, 2))
  geometry.setAttribute('uv2', new BufferAttribute(new Float32Array(pos.count * 2), 2)) // für Video-Layout 'center'
  geometry.userData.wallOf = wallOf
  return { aspect: total / height, wallAspect: side / height, stripWidth: total, stripHeight: height }
}

// Ausschnitt so wählen, dass die Textur eine Fläche mit Seitenverhältnis target
// ohne Verzerrung füllt: Ist sie "höher", wird oben/unten abgeschnitten
// (PROJECTION_ALIGN), sonst links/rechts (mittig).
export function cropToAspect(texture, sourceAspect, target) {
  if (sourceAspect < target) {
    const part = sourceAspect / target // sichtbarer Anteil der Höhe
    texture.repeat.set(1, part)
    texture.offset.set(0, (1 - part) * PROJECTION_ALIGN)
  } else {
    const part = target / sourceAspect // sichtbarer Anteil der Breite
    texture.repeat.set(part, 1)
    texture.offset.set((1 - part) / 2, 0)
  }
}

const MIN_EDGE = 0.04 // Mindestbreite des Randstreifens (Anteil der Videobreite)
// Layout 'center': Video auf der Rückwand, Seitenwände zeigen den Randstreifen.
// Eigener UV-Satz "uv2" (Textur mit channel = 2):
//   Rückwand    – das Video, links/rechts so weit beschnitten, dass es ohne
//                 Verzerrung passt (margin = abgeschnittener Anteil je Seite)
//   Seitenwände – genau dieser abgeschnittene Rand (mind. MIN_EDGE breit), in die
//                 Breite gezogen. An der Ecke schließt er nahtlos an die Rückwand an.
export function mapCenterVideoUVs(geometry, videoAspect, wallAspect) {
  const { wallOf } = geometry.userData // je Eckpunkt: 0 = links, 1 = Rückwand, 2 = rechts
  const uv1 = geometry.attributes.uv1 // läuft auf jeder Wand von 0 bis 1
  const margin = Math.max(0, (1 - wallAspect / videoAspect) / 2)
  const edge = Math.max(margin, MIN_EDGE)
  // Ist das Video "höher" als die Wand, oben/unten gleichmäßig beschneiden
  const vPart = Math.min(1, videoAspect / wallAspect)
  const uv2 = new Float32Array(uv1.count * 2)
  for (let k = 0; k < uv1.count; k++) {
    const local = uv1.getX(k)
    const u =
      wallOf[k] === 0 ? margin - edge + local * edge // links: Rand bis zur Ecke
      : wallOf[k] === 1 ? margin + local * (1 - 2 * margin) // Rückwand: das Video
      : wallOf[k] === 2 ? 1 - margin + local * edge // rechts: von der Ecke weg
      : 0
    uv2[2 * k] = MathUtils.clamp(u, 0, 1)
    uv2[2 * k + 1] = (1 - vPart) / 2 + uv1.getY(k) * vPart
  }
  geometry.setAttribute('uv2', new BufferAttribute(uv2, 2))
}
