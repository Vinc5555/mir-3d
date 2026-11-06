// =============================================================================
// backgrounds.js – Seitenhintergrund
//
// Standard ist der eigene Entwurf (hintergrund.svg). Die früheren Testvarianten bleiben
// als Backup erhalten und lassen sich über die Adresse aufrufen, z.B.
// localhost:5173/?bg=netz – ?bg=weiss zeigt die Seite ohne Bild (wie früher).
// Bewusst nur über die Adresse und nicht im Store: Die Wahl gilt für den ganzen Besuch,
// und nichts in der Seite reagiert darauf.
// =============================================================================

import { asset } from './assets.js'

export const DEFAULT_BACKGROUND = asset('assets/backgrounds/hintergrund.svg')

// Backup-Varianten, null = kein Bild
export const BACKGROUNDS = {
  netz: asset('assets/backgrounds/netz.svg'),
  flaechen: asset('assets/backgrounds/flaechen.svg'),
  weiss: null,
}

// Bildpfad zur Adresse (window.location.search), null = kein Hintergrundbild.
// Ohne oder mit unbekannter Angabe gilt der Standard.
export function backgroundFromSearch(search) {
  const name = new URLSearchParams(search).get('bg')
  return Object.hasOwn(BACKGROUNDS, name ?? '') ? BACKGROUNDS[name] : DEFAULT_BACKGROUND
}
