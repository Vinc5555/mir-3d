// =============================================================================
// phantomSource.js – Virtuelle Schallquelle auf mehrere Lautsprecher verteilen
//
// Prinzip "Phantomquelle": Spielen mehrere Lautsprecher denselben Ton mit
// passend abgestimmter Lautstärke, hört man ihn aus einer Richtung ZWISCHEN
// ihnen. So erzeugt auch das echte MIR Klänge aus beliebigen Richtungen.
//
// Vereinfachtes Verfahren (angelehnt an VBAP/DBAP):
//   1. Winkel zwischen Quellrichtung und jedem Lautsprecher bestimmen
//   2. Die PHANTOM_SPEAKERS nächstgelegenen Lautsprecher auswählen
//   3. Gewicht ~ 1 / Winkel^SHARPNESS  (näher = lauter)
//   4. Normieren, sodass die Gesamtleistung gleich bleibt (Summe der Quadrate = 1)
//
// Richtungen im Hörer-Koordinatensystem (wie in spatialSound.js):
//   x = rechts, y = oben, z = hinten (−z = vorne)
// =============================================================================

const PHANTOM_SPEAKERS = 3 // Anzahl beteiligter Lautsprecher
const SHARPNESS = 2 // wie stark der nächste Lautsprecher dominiert

// Richtung aus Winkeln: azimuth 0 = vorne, positiv = im Uhrzeigersinn (nach rechts),
// elevation 0 = Ohrhöhe, π/2 = direkt oben (beides in Radiant)
export function directionFromAngles(azimuth, elevation) {
  return {
    x: Math.sin(azimuth) * Math.cos(elevation),
    y: Math.sin(elevation),
    z: -Math.cos(azimuth) * Math.cos(elevation),
  }
}

// speakers: Liste von { key, dir } mit dir = Einheitsvektor zum Lautsprecher
// Rückgabe: Map key → Gewicht (0…1), nur für die beteiligten Lautsprecher
export function speakerWeights(sourceDir, speakers) {
  const ranked = speakers
    .map(({ key, dir }) => {
      const cos = sourceDir.x * dir.x + sourceDir.y * dir.y + sourceDir.z * dir.z
      return { key, angle: Math.acos(Math.min(1, Math.max(-1, cos))) }
    })
    .sort((a, b) => a.angle - b.angle)
    .slice(0, PHANTOM_SPEAKERS)

  // + 0.05: verhindert Division durch 0, wenn die Quelle genau auf einer Box liegt
  const raw = ranked.map(({ angle }) => 1 / Math.pow(angle + 0.05, SHARPNESS))
  const norm = Math.hypot(...raw)
  return new Map(ranked.map(({ key }, i) => [key, raw[i] / norm]))
}
