// =============================================================================
// Screens.jsx – Bilder und Videos auf den Leinwänden (den drei Wänden)
//
// Lädt das Bild/Video der aktuellen Szene, sobald ein Abschnitt eines anzeigt
// (erst bei Bedarf → die Seite startet schneller), und lädt die Bilder einer
// Abfolge nach dem Video schon vor. Es wird als Eigenleuchten (emissiveMap) auf
// den Wänden dargestellt – wie eine Projektion, unabhängig vom Licht.
//
// Ablauf beim Szenenwechsel ("aus – tauschen – ein"): Ein neu geladenes Bild wartet
// (pending), bis das alte ausgeblendet ist; dann wird getauscht und das neue blendet
// ein. In Abschnitten mit Hervorhebung erscheint das Bild erst, wenn das 3x
// Pulsieren vorbei ist – erst die Platte/Beamer, dann die Leinwand.
//
// In der Abfolge nach dem Video gibt stattdessen deren Timeline die Sichtbarkeit vor
// (selectSequenceScreen): Getauscht wird sofort, und die Wände bleiben ohne Bild dunkel,
// statt zur hellen Wandfarbe zurückzukehren – Video und Wüste blenden über Schwarz.
//
// Braucht: Wand-Material (useModel), Store (aktuelle Szene, Beginn der Hervorhebung).
// Schreibt in den Store: imageShow (Sichtbarkeit des Bildes, für die Hue Lights).
// =============================================================================

import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color } from 'three'
import { sceneEntry } from '../config/scenes.js'
import { PULSE_COUNT, PULSE_PERIOD } from '../config/look.js'
import { selectProjection, selectSection, selectSequenceScreen, useStore } from '../store/useStore.js'
import { FRAME_ORDER } from './frameOrder.js'
import { hueColorsFor } from './lib/hueColors.js'
import { projectionError } from './lib/mediaNames.js'
import { loadProjection } from './lib/projections.js'
import { fade } from './lib/pulse.js'
import { useModel } from './useModel.js'

const IMAGE_FADE_IN = 1.5 // wie schnell Bilder einblenden (kleiner = langsamer)
const IMAGE_FADE_OUT = 4 // ausblenden zügig
const BLACK = new Color('black')

// Bild auf das Wand-Material legen (Ein-/Ausblenden im useFrame)
function setProjection(wallMaterial, texture) {
  if (wallMaterial.emissiveMap === texture) return
  wallMaterial.emissiveMap = texture
  wallMaterial.emissive.set('white')
  wallMaterial.needsUpdate = true
}

export default function Screens() {
  const { wallMaterial } = useModel()
  const projection = useStore(selectProjection)
  // show = Sichtbarkeit des Bildes 0…1, pending = geladenes Bild, das auf den Tausch wartet
  const screen = useRef({ show: 0, pending: null })

  // Bild/Video laden, sobald ein Abschnitt eines anzeigt, und zum Tausch vormerken.
  // Die Hue-Farben werden schon jetzt berechnet, damit der Tausch selbst nicht ruckelt.
  useEffect(() => {
    const entry = sceneEntry(projection)
    if (!entry) return
    let cancelled = false
    const { reportMediaError } = useStore.getState()
    loadProjection(entry, wallMaterial.userData)
      .then((texture) => {
        if (cancelled) return
        if (!texture.isVideoTexture) hueColorsFor(texture) // Hue Lights gibt es nur zu Bildern
        screen.current.pending = texture
      })
      // Fehlschlag sichtbar machen; die Leinwand bleibt dann leer
      .catch((error) => !cancelled && reportMediaError(projectionError(entry), error))
    // Bilder einer Abfolge nach dem Video (after) schon jetzt vorladen → später ohne Pause
    for (const step of entry.after ?? []) {
      const next = sceneEntry(step.scene)
      if (next) loadProjection(next, wallMaterial.userData).catch((error) => reportMediaError(projectionError(next), error))
    }
    return () => {
      cancelled = true
    }
  }, [projection, wallMaterial])

  useFrame((state, delta) => {
    const store = useStore.getState()
    const s = screen.current
    const sequenceScreen = selectSequenceScreen(store) // null = keine Vorgabe der Abfolge

    // Tauschen, sobald das alte Bild ausgeblendet ist (oder noch keins da war)
    const swapping = s.pending && s.pending !== wallMaterial.emissiveMap
    if (swapping && (sequenceScreen !== null || s.show < 0.02 || !wallMaterial.emissiveMap)) {
      setProjection(wallMaterial, s.pending)
      s.pending = null
    } else if (!swapping) {
      s.pending = null
    }

    // Erst einblenden, wenn das Hervorheben (3x Pulsieren) vorbei ist
    const highlight = selectSection(store).highlight ?? null
    const sinceHighlight = highlight ? state.clock.elapsedTime - store.highlightStartedAt : Infinity
    const highlightDone = sinceHighlight >= (PULSE_COUNT - 0.5) * PULSE_PERIOD
    const showImage = Boolean(selectProjection(store)) && highlightDone

    // Grundfarbe → schwarz, damit nur das Bild zu sehen ist; toneMapped = false für
    // unverfälschte Farben (nur solange das Bild sichtbar ist)
    const visible = showImage && wallMaterial.emissiveMap && !s.pending
    s.show = sequenceScreen ?? fade(s.show, visible, visible ? IMAGE_FADE_IN : IMAGE_FADE_OUT, delta)
    wallMaterial.color.copy(wallMaterial.userData.baseColor).lerp(BLACK, sequenceScreen === null ? s.show : 1)
    wallMaterial.emissiveIntensity = s.show
    const toneMapped = s.show < 0.001
    if (wallMaterial.toneMapped !== toneMapped) {
      wallMaterial.toneMapped = toneMapped
      wallMaterial.needsUpdate = true // Shader muss neu erstellt werden
    }
    // Sichtbarkeit für die Hue Lights (nur schreiben, wenn sie sich ändert)
    if (store.imageShow !== s.show) useStore.setState({ imageShow: s.show })
  }, FRAME_ORDER.screens)

  return null
}
