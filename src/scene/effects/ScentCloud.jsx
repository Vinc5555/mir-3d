// =============================================================================
// ScentCloud.jsx – Duftwolke (Geruchsausgabe, Duft-Button in der Bedienleiste)
//
// Viele weiche, halbdurchlässige lila "Schwaden" (Sprites = Bilder, die immer zur
// Kamera zeigen) quellen aus der Raummitte, dehnen sich aus und verblassen.
//
// Braucht: Aufträge scentBursts aus dem Store (Zeitpunkt des Klicks), Raum aus
// useModel, Drehstellung des Modells (turntable) – die Raummitte dreht mit.
// =============================================================================

import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, MathUtils, Sprite, SpriteMaterial, Vector3 } from 'three'
import { useStore } from '../../store/useStore.js'
import { useModel } from '../useModel.js'
import { useEffectPool } from './useEffectPool.js'

const SCENT_COLOR = '#9a6ad6' // Lila (Lavendel)
const SCENT_PUFFS = 26 // Anzahl Schwaden pro Klick
const SCENT_LIFE = 5 // Sekunden, bis eine Wolke verblasst ist
const SCENT_HEIGHT = 1.3 // Höhe der Wolkenmitte über dem Boden (m)
const SCENT_START_RADIUS = 0.3 // anfängliche Ausdehnung der Wolke (m)
const SCENT_END_RADIUS = 1.6 // Ausdehnung am Ende (m) – Raum ist 4 m breit
const SCENT_OPACITY = 0.4 // Deckkraft einer Schwade auf dem Höhepunkt
const UP = new Vector3(0, 1, 0)

// Weicher runder Fleck (innen deckend, nach außen durchsichtig) als Bild für die
// Schwaden – einmal per Canvas gemalt und für alle wiederverwendet
let puffTexture = null
function getPuffTexture() {
  if (!puffTexture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const context = canvas.getContext('2d')
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(0.4, 'rgba(255,255,255,0.6)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 128, 128)
    puffTexture = new CanvasTexture(canvas)
  }
  return puffTexture
}

// turntable = Ref auf den Drehteller: Die Raummitte dreht mit dem Modell mit.
export default function ScentCloud({ turntable }) {
  const { roomBox, roomCenter, center } = useModel()
  // Mitte der Duftwolke: Raummitte, SCENT_HEIGHT über dem Boden (Drehteller-Koordinaten)
  const scentCenter = useMemo(
    () => new Vector3(roomCenter.x, roomBox.min.y + SCENT_HEIGHT, roomCenter.z).sub(center),
    [roomBox, roomCenter, center],
  )
  const pool = useEffectPool(SCENT_LIFE)

  useFrame(() => {
    // Neue Klicks abholen: je Klick eine Wolke in der Raummitte (Startzeit = Klick).
    // Eine Wolke = SCENT_PUFFS Schwaden mit zufälliger Richtung (eher waagerecht als
    // senkrecht), Größe, Drehung und leicht versetztem Start.
    const { scentBursts, takeScentBursts } = useStore.getState()
    if (scentBursts.length) {
      const cloudCenter = scentCenter.clone().applyAxisAngle(UP, turntable.current.rotation.y)
      for (const burst of scentBursts) {
        for (let i = 0; i < SCENT_PUFFS; i++) {
          const direction = new Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.6, Math.random() - 0.5).normalize()
          const sprite = new Sprite(
            new SpriteMaterial({
              map: getPuffTexture(),
              color: SCENT_COLOR,
              transparent: true,
              opacity: 0,
              depthWrite: false, // Schwaden verdecken sich nicht gegenseitig hart
            }),
          )
          pool.add(sprite, burst.time + Math.random() * 0.5, {
            center: cloudCenter,
            direction,
            size: 0.6 + Math.random() * 0.6,
            spin: (Math.random() - 0.5) * 1.5,
            distance: 0.5 + Math.random() * 0.5, // wie weit diese Schwade nach außen wandert (Anteil)
          })
        }
      }
      takeScentBursts()
    }

    // Wolke bewegen: Schwaden quellen schnell auf und werden dann langsamer (ease-out),
    // steigen leicht auf, blenden kurz ein und lange aus.
    pool.update(performance.now() / 1000, (puff, progress) => {
      const spread = 1 - Math.pow(1 - progress, 3) // ease-out: erst schnell, dann langsam
      const radius = MathUtils.lerp(SCENT_START_RADIUS, SCENT_END_RADIUS, spread) * puff.distance
      puff.object.position.copy(puff.center).addScaledVector(puff.direction, radius)
      puff.object.position.y += progress * 0.4 // Duft steigt leicht auf
      puff.object.scale.setScalar(puff.size * (1 + spread * 2.2))
      const fade = progress < 0.15 ? progress / 0.15 : (1 - progress) / 0.85 // ein- und ausblenden
      puff.object.material.opacity = SCENT_OPACITY * fade
      puff.object.material.rotation = puff.spin * progress
    })
  })

  return <primitive object={pool.group} />
}
