// =============================================================================
// look.js – Farben und Zeiten, die mehrere Teile der 3D-Szene gemeinsam nutzen:
// Orange der Hervorhebung und das Pulsieren beim Betreten eines Abschnitts
// (danach blenden auch die Bilder auf den Leinwänden ein).
// =============================================================================

import { Color } from 'three'

export const HIGHLIGHT_COLOR = new Color('#f79a4b') // gleiches Orange wie der Titel (--orange)
export const HOVER_COLOR = new Color('#ff6a00') // kräftigeres Orange beim Hovern
// Oberfläche der Lautsprecher (Boxen) – dunkelgrau, damit sie sich vom Raum abheben.
// Gewünscht ist, dass die Boxen im Bild wie #2A3035 aussehen. Das Licht der Szene
// (Grundlicht + Richtungslicht) und die Bildumrechnung (Tone Mapping) dunkeln die
// Oberfläche ab; dieser Wert ist so eingemessen, dass die hellste, beleuchtete Seite
// etwa #2A3035 zeigt (Schattenseiten dunkler). Ändert sich die Beleuchtung, neu einmessen.
// Beim Hervorheben leuchten sie weiterhin orange (Highlights mischt ab dieser Farbe).
export const SPEAKER_COLOR = new Color('#4f555b')
// Leere Leinwand: cremeweiß, fein gelocht (scene/lib/screenSurface.js). Längen in Metern.
// In echt liegen die Löcher nur 2–3 mm auseinander und wären kleiner als ein Bildpunkt,
// daher bewusst gröber. Kleinere dotStrength = dezentere Punkte.
export const SCREEN_SURFACE = {
  color: new Color('#f2f0ef'), // Grundton der Leinwand (Cremeweiß)
  dotSpacing: 0.045, // Abstand der Punkte
  dotRadius: 0.007, // Radius eines Punkts
  dotStrength: 0.12, // wie stark ein Punkt abdunkelt (0 = unsichtbar, 1 = schwarz)
  sideShade: 0.9, // Helligkeit einer ganz schräg gesehenen Wand (1 = gar nicht dunkler)
}
// Boden und Bodenplatte: matte Grundfarbe mit Muster im Shader (scene/lib/floorSurface.js).
// Das Licht der Szene dunkelt waagerechte Flächen stark ab (auf etwa ein Drittel, wie bei
// den Boxen). Die Werte sind so eingemessen, dass im Bild etwa erscheint:
// Linoleum ≈ #909294 (hellgrau), Teppich ≈ #707070 (mittelgrau, hebt sich vom Boden ab).
// Ändert sich die Beleuchtung, neu einmessen. Längen in Metern.
//   cloud – wolkige Marmorierung: Größe der Wolken, Stärke (0 = keine)
//   grain – feine Körnung: Größe eines Korns, Stärke (0 = keine)
// Linoleum: viel Wolke, kaum Körnung. Teppich: leichte Wolken, kräftige Körnung (Fasern).
// Wie bei der Leinwand bewusst gröber als in echt: In der Gesamtansicht ist ein Bildpunkt
// etwa 7 mm groß – echte Teppichfasern wären unsichtbar.
export const FLOOR_SURFACE = {
  color: new Color('#e7e8ea'), // Linoleum, grau
  roughness: 0.55, // leicht glänzend
  cloudSize: 0.25,
  cloudStrength: 0.12,
  grainSize: 0.006,
  grainStrength: 0.04,
}
export const PLATE_SURFACE = {
  color: new Color('#b5b5b5'), // Teppich, mittelgrau
  roughness: 1, // ganz matt
  cloudSize: 0.5,
  cloudStrength: 0.08,
  grainSize: 0.015,
  grainStrength: 0.18,
}
export const PULSE_PERIOD = 0.8 // Dauer eines Pulses in Sekunden
export const PULSE_COUNT = 3 // Anzahl Pulse beim Betreten des Abschnitts
