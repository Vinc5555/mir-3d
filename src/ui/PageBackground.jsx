// =============================================================================
// PageBackground.jsx – Hintergrundbild der Seite, hinter allen Inhalten
//
// Reines Standbild ohne Zustand: Die 3D-Zeichenfläche ist durchsichtig, das Bild scheint
// also durch, ohne dass die 3D-Szene etwas davon wissen muss.
// =============================================================================

import { backgroundFromSearch } from '../config/backgrounds.js'

// Einmal beim Laden auswerten: Die Adresse ändert sich während des Besuchs nicht
const source = backgroundFromSearch(window.location.search)

export default function PageBackground() {
  if (!source) return null
  return <img className="page-background" src={source} alt="" />
}
