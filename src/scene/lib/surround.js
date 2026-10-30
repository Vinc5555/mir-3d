// =============================================================================
// surround.js – Surround-Einspielung: welche Lautsprecher wann wie laut spielen.
// Reine Rechenfunktionen ohne React (getestet in tests/unit).
// =============================================================================

import { directionFromAngles, speakerWeights } from '../../phantomSource.js'
import { soundDirection } from './listener.js'

// ---------- Surround-Einspielung (Sound wandert im Kreis) ----------
// Start links (−90°), dann über vorne nach rechts, hinten herum zurück nach links.
// Azimut: 0 = vorne, positiv = im Uhrzeigersinn (rechts).
export const SURROUND_START = -Math.PI / 2
export const SURROUND_ROUNDS = 2 // Anzahl Umrundungen während der Sounddatei (11 s)
export const SURROUND_ELEVATION = 0 // Ohrhöhe – hier hängt der untere Lautsprecherring

// Lautsprecher für die Surround-Einspielung: alle Boxen außer dem Subwoofer
// (tiefe Töne lassen sich kaum orten), mit Position relativ zum Hörer.
export function directionalSpeakers(parts, camera) {
  const list = []
  for (const [mesh, part] of parts) {
    if (part.group !== 'speaker' || /subwoofer/i.test(mesh.name)) continue
    list.push({ key: mesh, ...soundDirection(mesh, camera) })
  }
  return list
}

// Surround: Welche Lautsprecher spielen bei Fortschritt progress (0 … 1) wie laut?
// Die Quelle wandert als Phantomquelle (siehe phantomSource.js) SURROUND_ROUNDS-mal im Kreis.
// Rückgabe: Map Mesh → Anteil. Wird für Ton UND Leuchten genutzt → beides synchron.
// Die Richtungen der Lautsprecher (auf Länge 1 gebracht) werden pro Lautsprecher-
// Liste nur einmal berechnet und zwischengespeichert – nicht in jedem Bild neu.
const directionCache = new WeakMap()
export function surroundWeights(speakers, progress) {
  let dirs = directionCache.get(speakers)
  if (!dirs) {
    dirs = speakers.map(({ key, x, y, z }) => {
      const length = Math.hypot(x, y, z)
      return { key, dir: { x: x / length, y: y / length, z: z / length } }
    })
    directionCache.set(speakers, dirs)
  }
  const azimuth = SURROUND_START + progress * 2 * Math.PI * SURROUND_ROUNDS
  return speakerWeights(directionFromAngles(azimuth, SURROUND_ELEVATION), dirs)
}
