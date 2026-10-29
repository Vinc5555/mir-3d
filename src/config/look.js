// =============================================================================
// look.js – Farben und Zeiten, die mehrere Teile der 3D-Szene gemeinsam nutzen:
// Orange der Hervorhebung und das Pulsieren beim Betreten eines Abschnitts
// (danach blenden auch die Bilder auf den Leinwänden ein).
// =============================================================================

import { Color } from 'three'

export const HIGHLIGHT_COLOR = new Color('#f79a4b') // gleiches Orange wie der Titel (--orange)
export const HOVER_COLOR = new Color('#ff6a00') // kräftigeres Orange beim Hovern
export const PULSE_PERIOD = 0.8 // Dauer eines Pulses in Sekunden
export const PULSE_COUNT = 3 // Anzahl Pulse beim Betreten des Abschnitts
