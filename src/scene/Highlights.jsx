// =============================================================================
// Highlights.jsx – Pulsieren und Leuchten von Modellteilen (Lautsprecher, Beamer, Platte)
//
// Beim Betreten eines Abschnitts pulsiert die markierte Gruppe (sections.js:
// highlight) 3x im Titel-Orange und bleibt dann an; andere Gruppen blenden aus.
// Das Teil unter der Maus wechselt weich zum kräftigeren Hover-Orange.
// Während der Surround-Einspielung leuchten die gerade spielenden Boxen je nach
// Anteil voll im kräftigen Orange, die übrigen sind gedimmt. Beim Video leuchtet
// die Bodenplatte mit der Vibration zusätzlich auf.
//
// Umsetzung: Grundfarbe → schwarz, Eigenleuchten (emissive) → Orange.
// toneMapped = false, damit das Orange exakt wie im CSS-Titel erscheint.
//
// Braucht: markierbare Teile (useModel), Store (highlight des Abschnitts, Teil unter
// der Maus, Surround-Anteile, Vibrationsstärke).
// Schreibt in den Store: highlightStartedAt (Screens blendet das Bild danach ein).
// =============================================================================

import { useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, MathUtils } from 'three'
import { HIGHLIGHT_COLOR, HOVER_COLOR } from '../config/look.js'
import { selectSection, useStore } from '../store/useStore.js'
import { FRAME_ORDER } from './frameOrder.js'
import { pulseLevel } from './lib/pulse.js'
import { useModel } from './useModel.js'

const FOCUS_DIM = 0.25 // Leuchtstärke gerade nicht spielender Lautsprecher (spielende = 1)
const FADE_OUT = 6 // wie schnell nicht markierte Teile ausblenden
const HOVER_SPEED = 12 // wie schnell das Hover-Orange kommt/geht
const FOCUS_SPEED = 10 // wie schnell spielende Boxen (Surround) auf-/abblenden
const BOOST = 0.8 // zusätzliche Helligkeit bei voller Vibration (Bodenplatte)
const BLACK = new Color('black')

export default function Highlights() {
  const { parts } = useModel()
  const highlight = useStore((s) => selectSection(s).highlight ?? null)

  // Abschnitt gewechselt → Puls neu starten (Startzeit setzt das nächste Bild)
  useEffect(() => {
    useStore.setState({ highlightStartedAt: null })
  }, [highlight])

  useFrame((state, delta) => {
    const store = useStore.getState()
    // Startzeit beim ersten Bild nach dem Abschnittswechsel festhalten
    let start = store.highlightStartedAt
    if (highlight && start === null) {
      start = state.clock.elapsedTime
      useStore.setState({ highlightStartedAt: start })
    }
    const pulse = highlight ? pulseLevel(state.clock.elapsedTime - start) : 0
    const weights = store.surroundWeights
    const boost = store.rumble

    let maxWeight = 1
    if (weights) {
      maxWeight = -Infinity
      for (const key in weights) maxWeight = Math.max(maxWeight, weights[key])
    }
    for (const [mesh, part] of parts) {
      const active = part.group === highlight
      const share = active && weights ? (weights[mesh.uuid] ?? 0) / maxWeight : 0 // Anteil 0…1
      part.level = active ? pulse : MathUtils.damp(part.level, 0, FADE_OUT, delta)
      part.hover = MathUtils.damp(part.hover, active && store.hoveredPart === mesh.uuid ? 1 : 0, HOVER_SPEED, delta)
      part.focus = MathUtils.damp(part.focus, share, FOCUS_SPEED, delta)
      const dimTarget = active && weights ? FOCUS_DIM + (1 - FOCUS_DIM) * share : 1
      part.dim = MathUtils.damp(part.dim, dimTarget, FOCUS_SPEED, delta)

      const m = part.material
      m.color.copy(part.baseColor).lerp(BLACK, part.level)
      const kick = active ? boost : 0
      m.emissive.copy(HIGHLIGHT_COLOR).lerp(HOVER_COLOR, Math.max(part.hover, part.focus, kick))
      m.emissiveIntensity = part.level * part.dim * (1 + BOOST * kick)
      const toneMapped = part.level < 0.001 // nur ohne Leuchten normal darstellen
      if (m.toneMapped !== toneMapped) {
        m.toneMapped = toneMapped
        m.needsUpdate = true // Shader muss neu erstellt werden
      }
    }
  }, FRAME_ORDER.highlights)

  return null
}
