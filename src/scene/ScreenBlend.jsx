// =============================================================================
// ScreenBlend.jsx – Überblendung zweier Bilder auf den Wänden (Abfolge nach dem Video)
//
// Die Wände selbst zeigen immer nur ein Bild. Für die Überblendung übernimmt diese
// Schicht das BISHERIGE Bild und liegt zunächst deckend darüber; darunter tauscht
// Screens schon auf das neue. Blendet die Schicht aus, erscheint das neue Bild, und am
// Ende ist alles wie ohne Überblendung – Screens muss dafür nichts weiter wissen.
//
// Braucht: Raum und Wand-Material (useModel), Store (Sichtbarkeit aus dem Fortschritt).
// =============================================================================

import { useLayoutEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { selectSequenceFade, useStore } from '../store/useStore.js'
import { FRAME_ORDER } from './frameOrder.js'
import { fade } from './lib/pulse.js'
import { createScreenLayer } from './lib/screenLayer.js'
import { useModel } from './useModel.js'

const ABORT_FADE = 4 // wie schnell die Schicht bei einem Abbruch der Abfolge ausblendet

export default function ScreenBlend() {
  const { room, wallMaterial } = useModel()
  const layer = useMemo(() => {
    const mesh = createScreenLayer(room.geometry)
    mesh.visible = false
    return mesh
  }, [room])

  // Als Kind des Raums: bewegt/dreht sich automatisch mit. Beim Abbau wieder
  // entfernen (das Modell wird zwischengespeichert, siehe useModel).
  useLayoutEffect(() => {
    room.add(layer)
    return () => room.remove(layer)
  }, [room, layer])

  // Pro Bild, vor Screens (frameOrder.js): So ist auf der Wand noch das bisherige Bild,
  // wenn die Überblendung beginnt.
  useFrame((_, delta) => {
    const level = selectSequenceFade(useStore.getState())
    const material = layer.material
    if (level === null) {
      if (!layer.visible) return
      material.opacity = fade(material.opacity, false, ABORT_FADE, delta)
      layer.visible = material.opacity > 0.005
      return
    }
    if (!layer.visible) {
      if (material.map !== wallMaterial.emissiveMap) {
        if (!material.map) material.needsUpdate = true // erstes Bild: anderer Shader als ohne Bild
        material.map = wallMaterial.emissiveMap
      }
      layer.visible = true
    }
    material.opacity = level
  }, FRAME_ORDER.screenBlend)

  return null
}
