// =============================================================================
// motion.js – Ruckeln im Videobild messen (für die Vibration der Bodenplatte).
// Reine Rechenfunktionen ohne React (getestet in tests/unit).
// =============================================================================

import { MathUtils } from 'three'

// Ruckeln im Bild: Das Video wird pro Bild verkleinert mit dem vorherigen verglichen.
// Verschiebt sich das Bild ruckartig um MOTION_FULL Pixel (bei 192 px Breite),
// wackelt die Platte voll. Ruhige Kameraschwenks werden herausgerechnet.
export const MOTION_FULL = 2.5
export const PROBE_WIDTH = 192 // Auflösung der Bewegungsmessung (Höhe passend zum Video)
export const PROBE_MAX_SHIFT = 8 // größte gesuchte Verschiebung in Pixeln

// Ruckeln im Videobild messen (0 … 1). Pro neuem Videobild:
//   1. Bild stark verkleinert in Graustufen auslesen
//   2. Helligkeit je Zeile und je Spalte aufsummieren ("Profile")
//   3. Profil mit dem des vorigen Bildes vergleichen: Bei welcher Verschiebung
//      passen sie am besten zusammen? → Verschiebung in x und y
//   4. Gleichmäßige Bewegung (Kameraschwenk) herausrechnen – nur das Zittern zählt
export function measureMotion(probe, video) {
  if (video.currentTime === probe.lastTime) return probe.value // kein neues Bild
  probe.lastTime = video.currentTime
  const width = PROBE_WIDTH
  const height = Math.round((PROBE_WIDTH * video.videoHeight) / video.videoWidth)
  if (!probe.context) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    probe.context = canvas.getContext('2d', { willReadFrequently: true })
  }
  probe.context.drawImage(video, 0, 0, width, height)
  const data = probe.context.getImageData(0, 0, width, height).data
  // Zwei Profil-Puffer abwechselnd nutzen (aktuelles und voriges Bild) statt pro
  // Videobild neue anzulegen
  if (!probe.spare || probe.spare.rows.length !== height) {
    probe.spare = { rows: new Float32Array(height), cols: new Float32Array(width) }
  }
  const { rows, cols } = probe.spare
  rows.fill(0)
  cols.fill(0)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const k = (y * width + x) * 4
      const light = data[k] + data[k + 1] + data[k + 2]
      rows[y] += light / width
      cols[x] += light / height
    }
  }
  if (probe.rows) {
    const dx = bestShift(probe.cols, cols)
    const dy = bestShift(probe.rows, rows)
    probe.panX = MathUtils.lerp(probe.panX ?? 0, dx, 0.15) // gleitender Durchschnitt = Schwenk
    probe.panY = MathUtils.lerp(probe.panY ?? 0, dy, 0.15)
    const jitter = Math.hypot(dx - probe.panX, dy - probe.panY)
    probe.value = MathUtils.clamp(jitter / MOTION_FULL, 0, 1)
  }
  probe.spare = probe.rows ? { rows: probe.rows, cols: probe.cols } : null // voriges Bild wird zum Puffer
  probe.rows = rows
  probe.cols = cols
  return probe.value ?? 0
}

// Verschiebung (in Pixeln, mit Nachkommastellen), bei der Profil b am besten auf a passt
export function bestShift(a, b) {
  const errors = []
  for (let s = -PROBE_MAX_SHIFT; s <= PROBE_MAX_SHIFT; s++) {
    let sum = 0, count = 0
    for (let i = PROBE_MAX_SHIFT; i < a.length - PROBE_MAX_SHIFT; i++) {
      sum += Math.abs(a[i] - b[i + s])
      count++
    }
    errors.push(sum / count)
  }
  const best = errors.indexOf(Math.min(...errors))
  // Feiner als ganze Pixel: Parabel durch den besten Wert und seine Nachbarn legen
  const [l, m, r] = [errors[best - 1], errors[best], errors[best + 1]]
  const fine = l !== undefined && r !== undefined && l + r - 2 * m > 0 ? (l - r) / (2 * (l + r - 2 * m)) : 0
  return best - PROBE_MAX_SHIFT + fine
}
