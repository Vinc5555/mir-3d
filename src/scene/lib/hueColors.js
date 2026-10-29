// =============================================================================
// hueColors.js – Farben der Hue Lights aus dem oberen Bildrand berechnen.
// Reine Rechenfunktionen ohne React (getestet in tests/unit).
// =============================================================================

import { Color, SRGBColorSpace } from 'three'

export const HUE_SAMPLES = 24 // Farbpunkte entlang aller 3 Wände (8 pro Wand)
export const HUE_BAND = 0.15 // oberster Anteil des sichtbaren Bildes, aus dem die Farben stammen
export const HUE_SATURATION = 1.3 // Farben etwas satter als im Bild – wirkt wie LED-Licht

// Zwischenspeicher: Bild → berechnete Farben (WeakMap: wird ein Bild nicht mehr
// gebraucht, verschwindet auch sein Eintrag)
const hueCache = new WeakMap()

// Farben der Hue Lights aus dem Panoramabild berechnen: Für jeden Farbpunkt die
// Durchschnittsfarbe im obersten Streifen (HUE_BAND) des SICHTBAREN Bildausschnitts
// (Zuschnitt aus loadProjection beachtet). Danach auf LED-Helligkeit bringen:
// Farbton bleibt, Sättigung etwas höher, Helligkeit einheitlich.
// Ergebnis wird je Bild zwischengespeichert → jede Szene wird nur einmal ausgewertet.
export function hueColorsFor(texture) {
  if (hueCache.has(texture)) return hueCache.get(texture)
  const image = texture.image
  const width = 512 // verkleinert auswerten – reicht für Durchschnittsfarben
  const height = Math.round((image.height * width) / image.width)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.drawImage(image, 0, 0, width, height)
  const data = context.getImageData(0, 0, width, height).data

  const { offset, repeat } = texture
  const top = Math.floor((1 - (offset.y + repeat.y)) * height) // Oberkante des sichtbaren Bereichs
  const bandHeight = Math.max(1, Math.round(repeat.y * height * HUE_BAND))
  const colors = []
  for (let i = 0; i <= HUE_SAMPLES; i++) {
    const half = 0.5 / HUE_SAMPLES
    const x0 = Math.floor((offset.x + Math.max(0, i / HUE_SAMPLES - half) * repeat.x) * width)
    const x1 = Math.max(x0 + 1, Math.ceil((offset.x + Math.min(1, i / HUE_SAMPLES + half) * repeat.x) * width))
    let r = 0, g = 0, b = 0, n = 0
    for (let y = top; y < top + bandHeight; y++) {
      for (let x = x0; x < x1; x++) {
        const k = (y * width + x) * 4
        r += data[k]
        g += data[k + 1]
        b += data[k + 2]
        n++
      }
    }
    const color = new Color().setRGB(r / n / 255, g / n / 255, b / n / 255, SRGBColorSpace)
    const hsl = {}
    color.getHSL(hsl)
    colors.push(color.setHSL(hsl.h, Math.min(1, hsl.s * HUE_SATURATION), 0.5))
  }
  hueCache.set(texture, colors)
  return colors
}
