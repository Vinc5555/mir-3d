// =============================================================================
// SoundWaves.jsx – Schallwellen beim Klick auf einen Lautsprecher
//
// Drei orange Bögen ")))" pro Klick: Sie gehen vom Lautsprecher aus, wachsen,
// öffnen sich Richtung Raummitte und verblassen – visuelles Feedback zum Beep.
//
// Braucht: Aufträge speakerPings aus dem Store (Lautsprecher- und Raummitte in
// Weltkoordinaten, Zeitpunkt des Klicks), Kamera.
// =============================================================================

import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Vector3 } from 'three'
import { useStore } from '../../store/useStore.js'
import { createWave } from './effectObjects.js'
import { useEffectPool } from './useEffectPool.js'

const WAVE_COUNT = 3 // Bögen pro Klick
const WAVE_GAP = 0.18 // Sekunden zwischen den Bögen
const WAVE_LIFE = 1.1 // Lebensdauer eines Bogens in Sekunden
const WAVE_MAX_RADIUS = 1.4 // Endgröße eines Bogens in Metern

// Hilfsvektoren für die Bildschirm-Projektion (einmal angelegt, pro Bild wiederverwendet)
const a = new Vector3()
const b = new Vector3()

export default function SoundWaves() {
  const camera = useThree((state) => state.camera)
  const pool = useEffectPool(WAVE_LIFE)

  useFrame(() => {
    const now = performance.now() / 1000
    // Neue Klicks abholen: je Klick WAVE_COUNT Bögen, leicht versetzt
    const { speakerPings, takeSpeakerPings } = useStore.getState()
    if (speakerPings.length) {
      for (const ping of speakerPings) {
        const origin = new Vector3().fromArray(ping.origin)
        const target = new Vector3().fromArray(ping.target)
        for (let i = 0; i < WAVE_COUNT; i++) {
          pool.add(createWave(), ping.time + i * WAVE_GAP, { origin, target })
        }
      }
      takeSpeakerPings()
    }

    // Bögen bewegen: Jeder Bogen dreht sich zur Kamera (wirkt aus jedem Winkel wie ")"),
    // zeigt auf dem Bildschirm vom Lautsprecher Richtung Raummitte, wächst und verblasst.
    pool.update(now, (wave, progress) => {
      // Richtung auf dem Bildschirm: Lautsprecher und Raummitte projizieren
      a.copy(wave.origin).project(camera)
      b.copy(wave.target).project(camera)
      const angle = Math.atan2(b.y - a.y, (b.x - a.x) * camera.aspect)

      wave.object.position.copy(wave.origin)
      wave.object.quaternion.copy(camera.quaternion) // flach zur Kamera
      wave.object.rotateZ(angle) // Bogen öffnet sich in Richtung Raummitte
      wave.object.scale.setScalar(MathUtils.lerp(0.12, WAVE_MAX_RADIUS, progress))
      wave.object.material.opacity = (1 - progress) * 0.9
    })
  })

  return <primitive object={pool.group} />
}
