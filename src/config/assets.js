// =============================================================================
// assets.js – Pfade zu Dateien im Ordner public/
//
// Alle Medien (Modell, Bilder, Sounds, Videos) werden über asset() adressiert,
// nie mit absolutem Pfad wie '/scenes/…'. So funktioniert die Seite auch, wenn
// sie nicht im Wurzelverzeichnis einer Domain liegt (z.B. GitHub Pages unter
// https://name.github.io/mir-3d/ oder ein Unterordner auf dem HTW-Server).
//
// import.meta.env.BASE_URL ist der in vite.config.js eingestellte "base"-Pfad
// (endet immer mit "/").
// =============================================================================

// asset('scenes/forest.webp') → z.B. '/scenes/forest.webp' oder '/mir-3d/scenes/forest.webp'
export function asset(path) {
  return import.meta.env.BASE_URL + path.replace(/^\//, '')
}
