// =============================================================================
// CanvasSize.jsx – Größe der Zeichenfläche in jedem Bild an den Modellbereich anpassen
//
// Beim Abschnittswechsel wird der Modellbereich per CSS-Übergang (1,2 s) breiter
// oder schmaler. React Three Fiber misst seine Größe von selbst, aber verzögert –
// die Zeichenfläche hinkte dann hinterher, war zu breit oder zu schmal, und das
// Modell rutschte zur Seite und sprang am Ende des Übergangs zurück.
// Hier wird die Größe deshalb als Erstes in jedem Bild ausgelesen und sofort
// übernommen (setSize passt Renderer und Kamera direkt an), bevor die Kamera
// eingepasst und gezeichnet wird.
// =============================================================================

import { useFrame } from '@react-three/fiber'
import { FRAME_ORDER } from './frameOrder.js'

export default function CanvasSize() {
  useFrame((state) => {
    // Bereich, den die Zeichenfläche ausfüllen soll (Hülle von React Three Fiber)
    const box = state.gl.domElement.parentElement.getBoundingClientRect()
    const { width, height, top, left } = state.size
    if (Math.abs(box.width - width) > 0.5 || Math.abs(box.height - height) > 0.5) {
      state.setSize(box.width, box.height, top, left)
    }
  }, FRAME_ORDER.size)

  return null
}
