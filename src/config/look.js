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
export const PULSE_PERIOD = 0.8 // Dauer eines Pulses in Sekunden
export const PULSE_COUNT = 3 // Anzahl Pulse beim Betreten des Abschnitts
