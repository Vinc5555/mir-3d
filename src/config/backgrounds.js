// =============================================================================
// backgrounds.js – Varianten des Seitenhintergrunds (zum Vergleichen im Browser)
//
// Gewählt wird über die Adresse, z.B. localhost:5173/?bg=netz – ohne Zusatz bleibt die
// Seite wie bisher weiß. Bewusst nur über die Adresse und nicht im Store: Die Wahl gilt
// für den ganzen Besuch, und nichts in der Seite reagiert darauf.
// Ist eine Variante entschieden, kann dieser Schalter wieder entfallen.
// =============================================================================

import { asset } from './assets.js'

export const BACKGROUNDS = {
  netz: asset('assets/backgrounds/netz.svg'),
  flaechen: asset('assets/backgrounds/flaechen.svg'),
}

// Bildpfad zur Adresse (window.location.search), null = kein Hintergrundbild
export function backgroundFromSearch(search) {
  const name = new URLSearchParams(search).get('bg')
  return Object.hasOwn(BACKGROUNDS, name ?? '') ? BACKGROUNDS[name] : null
}
