// =============================================================================
// mediaNames.js – verständliche Bezeichnung einer Mediendatei für Fehlermeldungen
// =============================================================================

// Dateiname aus einem Pfad/einer URL, z.B. ".../scenes/beach.webp" → "beach.webp"
export function fileName(url) {
  return decodeURIComponent(url.split('/').pop())
}

// Meldung für ein Bild/Video der Leinwände (Eintrag aus scenes.js)
export function projectionError(entry) {
  return `${entry.type === 'video' ? 'Video' : 'Bild'} „${fileName(entry.src)}“ konnte nicht geladen werden.`
}

// Meldung für einen Sound
export function soundError(url) {
  return `Ton „${fileName(url)}“ konnte nicht abgespielt werden.`
}
