// =============================================================================
// effectObjects.js – Bausteine der kurzlebigen Effekte (Schallbogen, Duftschwade)
//
// Eigene Datei, weil sie an zwei Stellen gebraucht werden: von den Effekten
// selbst (SoundWaves, ScentCloud) und vom Shader-Vorwärmen beim Start
// (scene/lib/warmShaders.js) – dort mit genau denselben Material-Einstellungen,
// damit die Grafikkarte beim ersten Klick nichts mehr übersetzen muss.
// =============================================================================

import { AdditiveBlending, CanvasTexture, DoubleSide, MathUtils, Mesh, MeshBasicMaterial, RingGeometry, Sprite, SpriteMaterial } from 'three'
import { HIGHLIGHT_COLOR } from '../../config/look.js'

// ---------- Schallbogen (SoundWaves) ----------
const WAVE_ARC = MathUtils.degToRad(110) // Öffnungswinkel eines Bogens
// Ein Ringstück um die x-Achse herum (wird pro Bogen gedreht und skaliert)
const WAVE_GEOMETRY = new RingGeometry(0.88, 1, 32, 1, -WAVE_ARC / 2, WAVE_ARC)

// Ein oranger Bogen ")" – leuchtet (additiv), wird von SoundWaves bewegt und ausgeblendet
export function createWave() {
  const material = new MeshBasicMaterial({
    color: HIGHLIGHT_COLOR,
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: DoubleSide,
  })
  const mesh = new Mesh(WAVE_GEOMETRY, material)
  mesh.renderOrder = 12
  return mesh
}

// ---------- Duftschwade (ScentCloud) ----------
const SCENT_COLOR = '#9a6ad6' // Lila (Lavendel)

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

// Eine lila Schwade (Sprite = zeigt immer zur Kamera), wird von ScentCloud bewegt
export function createPuff() {
  return new Sprite(
    new SpriteMaterial({
      map: getPuffTexture(),
      color: SCENT_COLOR,
      transparent: true,
      opacity: 0,
      depthWrite: false, // Schwaden verdecken sich nicht gegenseitig hart
    }),
  )
}
