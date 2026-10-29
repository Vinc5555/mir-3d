// Unit-Tests: Richtungsberechnung und Verteilung des Klangs auf die Lautsprecher
// (Grundlage: die Prüfskripte phantom_test und surround_test aus der Entwicklung)

import { beforeAll, describe, expect, it } from 'vitest'
import { Group, Vector3 } from 'three'
import { directionFromAngles, speakerWeights } from '../../src/phantomSource.js'
import { VIEWS } from '../../src/config/views.js'
import { HIGHLIGHT_GROUPS } from '../../src/config/model.js'
import { soundDirection } from '../../src/scene/lib/listener.js'
import { surroundWeights } from '../../src/scene/lib/surround.js'
import { loadModel } from '../helpers/loadModel.js'

const deg = (d) => (d * Math.PI) / 180

describe('directionFromAngles – Winkel → Richtung (Hörer-Koordinaten)', () => {
  it.each([
    ['vorne', 0, 0, { x: 0, y: 0, z: -1 }],
    ['rechts', 90, 0, { x: 1, y: 0, z: 0 }],
    ['links', -90, 0, { x: -1, y: 0, z: 0 }],
    ['hinten', 180, 0, { x: 0, y: 0, z: 1 }],
    ['oben', 0, 90, { x: 0, y: 1, z: 0 }],
  ])('%s', (_, azimuth, elevation, expected) => {
    const d = directionFromAngles(deg(azimuth), deg(elevation))
    expect(d.x).toBeCloseTo(expected.x, 6)
    expect(d.y).toBeCloseTo(expected.y, 6)
    expect(d.z).toBeCloseTo(expected.z, 6)
    expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1, 6)
  })
})

describe('speakerWeights – Phantomquelle auf die nächsten Lautsprecher verteilen', () => {
  // vier Lautsprecher im Kreis + einer oben
  const speakers = [
    { key: 'vorne', dir: directionFromAngles(0, 0) },
    { key: 'rechts', dir: directionFromAngles(deg(90), 0) },
    { key: 'hinten', dir: directionFromAngles(deg(180), 0) },
    { key: 'links', dir: directionFromAngles(deg(-90), 0) },
    { key: 'oben', dir: directionFromAngles(0, deg(90)) },
  ]

  it('nutzt höchstens 3 Lautsprecher, Gesamtleistung bleibt gleich (Σ w² = 1)', () => {
    for (let a = 0; a < 360; a += 15) {
      const weights = speakerWeights(directionFromAngles(deg(a), deg(10)), speakers)
      expect(weights.size).toBeLessThanOrEqual(3)
      const power = [...weights.values()].reduce((sum, w) => sum + w * w, 0)
      expect(power).toBeCloseTo(1, 6)
    }
  })

  it('liegt die Quelle genau auf einem Lautsprecher, spielt fast nur dieser', () => {
    const weights = speakerWeights(directionFromAngles(deg(90), 0), speakers)
    expect(weights.get('rechts')).toBeGreaterThan(0.95)
  })

  it('zwischen zwei Lautsprechern spielen beide etwa gleich laut', () => {
    const weights = speakerWeights(directionFromAngles(deg(45), 0), speakers)
    expect(weights.get('vorne')).toBeCloseTo(weights.get('rechts'), 6)
  })
})

describe('Surround-Rundlauf mit dem echten Modell (Frontalansicht)', () => {
  let speakers

  beforeAll(async () => {
    const { model, center } = await loadModel()
    // wie in ModelView: Modell zentriert auf dem Drehteller, Frontalansicht = Drehung VIEWS.front.turn
    model.position.sub(center)
    const turntable = new Group()
    turntable.add(model)
    turntable.rotation.y = VIEWS.front.turn
    turntable.updateMatrixWorld(true)
    // Kamera schaut wie in fitCamera aus Richtung (1, ·, 1)
    const camera = { position: new Vector3(1, 0.2, 1) }
    // Lautsprecher-Liste wie directionalSpeakers (ohne Subwoofer)
    speakers = []
    model.traverse((mesh) => {
      if (!mesh.isMesh || !HIGHLIGHT_GROUPS.speaker.test(mesh.name) || /subwoofer/i.test(mesh.name)) return
      speakers.push({ key: mesh.name, ...soundDirection(mesh, camera) })
    })
  })

  it('findet die 15 richtungsgebenden Lautsprecher', () => {
    expect(speakers).toHaveLength(15)
  })

  // Fortschritt → erwartete führende Box (2 Umrundungen: 0,125 = ¼ Runde = 90°)
  it.each([
    [0, 'links', ['speaker3']],
    [0.125, 'vorne', ['speaker8']],
    [0.25, 'rechts', ['speaker3001']],
    [0.375, 'hinten', ['speaker1', 'speaker1001']],
    [0.5, 'wieder links', ['speaker3']],
  ])('Fortschritt %s (%s): führende Box %j', (progress, _, expected) => {
    const weights = surroundWeights(speakers, progress)
    const leader = [...weights].sort((a, b) => b[1] - a[1])[0][0]
    expect(expected).toContain(leader)
  })
})
