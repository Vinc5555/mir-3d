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
//
// Schärfe: Die Größe wird auf ganze BILDSCHIRMPIXEL abgerundet (auch bei Windows-
// Skalierung, z.B. 125 %). Sonst wäre die Zeichenfläche z.B. 543,64 Pixel hoch, die
// Grafikkarte zeichnet aber nur 543 – der Browser müsste das fertige 3D-Bild minimal
// strecken, und dabei wird jedes Pixel leicht verwischt. Die Fläche ist dadurch höchstens
// einen Bildschirmpixel kleiner als der Bereich (nicht sichtbar).
// =============================================================================

import { useFrame } from '@react-three/fiber'
import { FRAME_ORDER } from './frameOrder.js'

export default function CanvasSize() {
  useFrame((state) => {
    // Bereich, den die Zeichenfläche ausfüllen soll (Hülle von React Three Fiber)
    const box = state.gl.domElement.parentElement.getBoundingClientRect()
    const dpr = state.gl.getPixelRatio()
    // auf ganze Bildschirmpixel abrunden (+ winziger Zuschlag gegen Rundungsfehler beim
    // Zurückrechnen, damit Three.js wieder genau diese Pixelzahl erhält)
    const snap = (cssPixels) => (Math.floor(cssPixels * dpr) + 1e-6) / dpr
    const width = snap(box.width)
    const height = snap(box.height)
    const { size } = state
    if (size.width !== width || size.height !== height) {
      state.setSize(width, height, size.top, size.left)
    }
  }, FRAME_ORDER.size)

  return null
}
