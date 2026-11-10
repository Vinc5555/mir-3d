// Unit-Tests: Kamera-Einpassung, Wand-Mapping und kleine Rechenhilfen (src/scene/lib)
// (Grundlage: die Prüfskripte aus der Entwicklung – fit_test, uv_test, center_uv_test, …)

import { beforeAll, describe, expect, it } from 'vitest'
import { MathUtils, PerspectiveCamera, Quaternion, Texture, Vector3 } from 'three'
import { BASE_FOV, SCREEN_FILL, VIEWS } from '../../src/config/views.js'
import { FLOOR_MATERIAL, WALL_MATERIAL } from '../../src/config/model.js'
import { PULSE_COUNT, PULSE_PERIOD } from '../../src/config/look.js'
import { fitCamera } from '../../src/scene/lib/fitCamera.js'
import {
  PROJECTION_ALIGN,
  cropToAspect,
  mapCenterVideoUVs,
  splitFloor,
  splitWalls,
} from '../../src/scene/lib/wallMapping.js'
import { pulseLevel } from '../../src/scene/lib/pulse.js'
import { bestShift } from '../../src/scene/lib/motion.js'
import { loadModel } from '../helpers/loadModel.js'

let modelData // echtes 3D-Modell

beforeAll(async () => {
  modelData = await loadModel()
})

// Größter Abstand aller Modellpunkte vom Bildmittelpunkt (in Bildschirm-Koordinaten
// −1 … 1), über alle Drehstellungen des Modells
function maxScreenExtent(camera, vertices, stepDegrees = 10) {
  camera.updateMatrixWorld()
  const axis = new Vector3(0, 1, 0)
  const q = new Quaternion()
  const p = new Vector3()
  let maxX = 0
  let maxY = 0
  for (let deg = 0; deg < 360; deg += stepDegrees) {
    q.setFromAxisAngle(axis, MathUtils.degToRad(deg))
    for (const v of vertices) {
      p.copy(v).applyQuaternion(q).project(camera)
      maxX = Math.max(maxX, Math.abs(p.x))
      maxY = Math.max(maxY, Math.abs(p.y))
    }
  }
  return { maxX, maxY }
}

describe('fitCamera – Modell passt vollständig und möglichst groß ins Bild', () => {
  const aspects = [0.6, 1, 1.6, 2.2]

  for (const viewName of ['default', 'front', 'frontLow', 'frontHigh']) {
    for (const aspect of aspects) {
      it(`Ansicht "${viewName}", Seitenverhältnis ${aspect}: in jeder Drehung im Bild, Rand ausgenutzt`, () => {
        const camera = new PerspectiveCamera(50, aspect)
        fitCamera(camera, aspect, modelData.points, VIEWS[viewName].elevation)
        const { maxX, maxY } = maxScreenExtent(camera, modelData.vertices)
        // nie über den erlaubten Bereich (SCREEN_FILL) hinaus …
        expect(Math.max(maxX, maxY)).toBeLessThanOrEqual(SCREEN_FILL + 1e-3)
        // … aber auch nicht unnötig klein: eine Richtung reicht fast bis an den Rand
        expect(Math.max(maxX, maxY)).toBeGreaterThan(SCREEN_FILL - 0.03)
      })
    }
  }

  it('Zoom rückt die Kamera um den Faktor näher', () => {
    const a = new PerspectiveCamera(50, 1.6)
    const b = new PerspectiveCamera(50, 1.6)
    fitCamera(a, 1.6, modelData.points, VIEWS.default.elevation, 1)
    fitCamera(b, 1.6, modelData.points, VIEWS.default.elevation, 1.3)
    expect(b.position.length()).toBeCloseTo(a.position.length() / 1.3, 6)
  })

  it('setzt den Sichtwinkel wieder auf BASE_FOV zurück', () => {
    const camera = new PerspectiveCamera(75, 1.6)
    fitCamera(camera, 1.6, modelData.points, 0)
    expect(camera.fov).toBe(BASE_FOV)
  })
})

describe('splitWalls / mapWallUVs – Wände als durchgehender Bildstreifen', () => {
  let room
  let wallMaterial

  beforeAll(() => {
    room = modelData.model.getObjectByName('MIR').clone()
    room.geometry = room.geometry.clone()
    wallMaterial = splitWalls(room)
  })

  it('teilt den Raum in Boden/Decke (4 Dreiecke) und Wände (6 Dreiecke)', () => {
    const groups = room.geometry.groups
    expect(groups).toHaveLength(2)
    expect(groups[0]).toMatchObject({ start: 0, count: 12, materialIndex: 0 })
    expect(groups[1]).toMatchObject({ start: 12, count: 18, materialIndex: WALL_MATERIAL })
    expect(room.material).toHaveLength(2)
  })

  it('liefert die Seitenverhältnisse: Streifen 4,8 : 1, eine Wand 1,6 : 1', () => {
    expect(wallMaterial.userData.aspect).toBeCloseTo(4.8, 2)
    expect(wallMaterial.userData.wallAspect).toBeCloseTo(1.6, 2)
  })

  // u-Werte der Ecken auf Bodenhöhe je Wand (wallOf: 0 links, 1 Rückwand, 2 rechts)
  function cornerU(attribute) {
    const pos = room.geometry.attributes.position
    const { wallOf } = room.geometry.userData
    const result = { 0: [], 1: [], 2: [] }
    for (let k = 0; k < pos.count; k++) {
      if (wallOf[k] >= 0 && Math.abs(pos.getY(k)) < 1e-3) result[wallOf[k]].push(attribute.getX(k))
    }
    for (const w of [0, 1, 2]) result[w] = [Math.min(...result[w]), Math.max(...result[w])]
    return result
  }

  it('uv: links 0…⅓, Rückwand ⅓…⅔, rechts ⅔…1 – nahtlos an den Ecken', () => {
    const u = cornerU(room.geometry.attributes.uv)
    expect(u[0][0]).toBeCloseTo(0, 5)
    expect(u[0][1]).toBeCloseTo(1 / 3, 5)
    expect(u[1][0]).toBeCloseTo(1 / 3, 5)
    expect(u[1][1]).toBeCloseTo(2 / 3, 5)
    expect(u[2][0]).toBeCloseTo(2 / 3, 5)
    expect(u[2][1]).toBeCloseTo(1, 5)
  })

  it('uv1: jede Wand einzeln 0…1 (Video auf jeder Wand)', () => {
    const u = cornerU(room.geometry.attributes.uv1)
    for (const w of [0, 1, 2]) {
      expect(u[w][0]).toBeCloseTo(0, 5)
      expect(u[w][1]).toBeCloseTo(1, 5)
    }
  })

  it('mapCenterVideoUVs: 16:9-Video auf der Rückwand, Ränder schließen an den Ecken an', () => {
    const { wallAspect } = wallMaterial.userData // echtes Verhältnis der Wand (≈ 1,6)
    mapCenterVideoUVs(room.geometry, 16 / 9, wallAspect)
    const u = cornerU(room.geometry.attributes.uv2)
    const margin = (1 - wallAspect / (16 / 9)) / 2 // abgeschnittener Anteil je Seite (≈ 5 %)
    expect(u[1][0]).toBeCloseTo(margin, 4) // Rückwand beginnt bei 0,05 …
    expect(u[0][1]).toBeCloseTo(margin, 4) // … genau dort endet die linke Wand
    expect(u[1][1]).toBeCloseTo(1 - margin, 4) // Rückwand endet bei 0,95 …
    expect(u[2][0]).toBeCloseTo(1 - margin, 4) // … dort beginnt die rechte Wand
  })
})

describe('splitFloor – Boden eigenes Material, Decke bleibt', () => {
  let room
  let floorMaterial
  let wallsBefore

  beforeAll(() => {
    room = modelData.model.getObjectByName('MIR').clone()
    room.geometry = room.geometry.clone()
    splitWalls(room)
    wallsBefore = room.geometry.groups.find((g) => g.materialIndex === WALL_MATERIAL)
    floorMaterial = splitFloor(room)
  })

  // Dreiecke eines Material-Bereichs: Höhen aller Ecken
  function heightsOf(materialIndex) {
    const { groups, index, attributes } = room.geometry
    const group = groups.find((g) => g.materialIndex === materialIndex)
    return Array.from(index.array.slice(group.start, group.start + group.count), (k) => attributes.position.getY(k))
  }

  it('drei Bereiche: Decke (2 Dreiecke oben), Boden (2 Dreiecke unten), Wände unverändert', () => {
    expect(room.geometry.groups).toHaveLength(3)
    expect(heightsOf(0)).toHaveLength(6)
    expect(heightsOf(0).every((y) => y > 2)).toBe(true)
    expect(heightsOf(FLOOR_MATERIAL)).toHaveLength(6)
    expect(heightsOf(FLOOR_MATERIAL).every((y) => y < 0.01)).toBe(true)
    expect(room.geometry.groups.find((g) => g.materialIndex === WALL_MATERIAL)).toEqual(wallsBefore)
  })

  it('Boden bekommt eine eigene Kopie, die Decke behält das Material aus dem Modell', () => {
    expect(room.material).toHaveLength(3)
    expect(room.material[FLOOR_MATERIAL]).toBe(floorMaterial)
    expect(floorMaterial).not.toBe(room.material[0])
  })
})

describe('cropToAspect – Bild ohne Verzerrung zuschneiden', () => {
  it('breiteres Ziel: oben/unten abschneiden, mittig (PROJECTION_ALIGN)', () => {
    const texture = new Texture()
    cropToAspect(texture, 3.54, 4.8)
    expect(texture.repeat.x).toBe(1)
    expect(texture.repeat.y).toBeCloseTo(3.54 / 4.8, 6)
    expect(texture.offset.y).toBeCloseTo((1 - 3.54 / 4.8) * PROJECTION_ALIGN, 6)
  })

  it('schmaleres Ziel: links/rechts mittig abschneiden', () => {
    const texture = new Texture()
    cropToAspect(texture, 16 / 9, 1.6)
    expect(texture.repeat.x).toBeCloseTo(1.6 / (16 / 9), 6)
    expect(texture.repeat.y).toBe(1)
    expect(texture.offset.x).toBeCloseTo((1 - 1.6 / (16 / 9)) / 2, 6)
  })
})

describe('pulseLevel – dreimal pulsieren, dann an', () => {
  it('beginnt dunkel, erreicht nach einer halben Periode den Höhepunkt', () => {
    expect(pulseLevel(0)).toBeCloseTo(0, 6)
    expect(pulseLevel(PULSE_PERIOD / 2)).toBeCloseTo(1, 6)
    expect(pulseLevel(PULSE_PERIOD)).toBeCloseTo(0, 6)
  })

  it('bleibt nach dem letzten Puls dauerhaft an', () => {
    const end = (PULSE_COUNT - 0.5) * PULSE_PERIOD
    expect(pulseLevel(end)).toBe(1)
    expect(pulseLevel(end + 10)).toBe(1)
  })

  it('liegt immer zwischen 0 und 1', () => {
    for (let t = 0; t < 3; t += 0.05) {
      expect(pulseLevel(t)).toBeGreaterThanOrEqual(0)
      expect(pulseLevel(t)).toBeLessThanOrEqual(1)
    }
  })
})

describe('bestShift – Verschiebung zwischen zwei Videobildern erkennen', () => {
  // weiches Helligkeitsprofil (wie Zeilensummen eines Bildes)
  const profile = (shift) => Array.from({ length: 108 }, (_, i) => 100 + 60 * Math.sin((i - shift) / 7) + 30 * Math.cos((i - shift) / 3))

  // Toleranz ±0,05 px: die Feinberechnung (Parabel) liefert Bruchteile eines Pixels
  it('erkennt keine Bewegung bei gleichem Bild', () => {
    expect(bestShift(profile(0), profile(0))).toBeCloseTo(0, 1)
  })

  for (const shift of [-5, -2, 3, 6]) {
    it(`erkennt eine Verschiebung um ${shift} Pixel`, () => {
      expect(bestShift(profile(0), profile(shift))).toBeCloseTo(shift, 0)
    })
  }
})

describe('outerPoints – nur die äußere Hülle für fitCamera', () => {
  it('liefert für alle Ansichten und Seitenverhältnisse exakt dieselbe Kamera', async () => {
    const { outerPoints } = await import('../../src/scene/lib/fitCamera.js')
    const hull = outerPoints(modelData.points)
    expect(hull.length).toBeLessThan(modelData.points.length / 100)
    for (const view of Object.values(VIEWS)) {
      for (const aspect of [0.6, 1, 1.6, 2.2]) {
        const all = new PerspectiveCamera()
        const outer = new PerspectiveCamera()
        fitCamera(all, aspect, modelData.points, view.elevation, view.zoom)
        fitCamera(outer, aspect, hull, view.elevation, view.zoom)
        expect(outer.position.distanceTo(all.position)).toBeLessThan(1e-9)
      }
    }
  })
})
