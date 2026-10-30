// Browser-Tests: Barrierefreiheit – Betriebssystem-Einstellung "Bewegung reduzieren"
// (prefers-reduced-motion) gilt auch für die 3D-Szene. Geprüft wird die Drehung auf der
// Startseite (Bild nach einer Sekunde unverändert). Kurze Flüge und fehlendes Zittern sind
// nur im Bild zu sehen – Einblendungen verändern einzelne Pixel, ein Bildvergleich wäre unzuverlässig.

import { test, expect } from '@playwright/test'

// Zwei Bilder der Zeichenfläche im Abstand von einer Sekunde
async function twoFrames(page) {
  await page.goto('/')
  await expect(page.locator('.loading')).toHaveCount(0, { timeout: 30000 })
  await page.waitForTimeout(1500)
  const canvas = page.locator('canvas')
  const first = await canvas.screenshot()
  await page.waitForTimeout(1000)
  const second = await canvas.screenshot()
  return [first, second]
}

test.describe('ohne Einstellung', () => {
  test('dreht sich das Modell auf der Startseite', async ({ page }) => {
    const [first, second] = await twoFrames(page)
    expect(first.equals(second)).toBe(false)
  })
})

test.describe('mit "Bewegung reduzieren"', () => {
  test.use({ reducedMotion: 'reduce' })

  test('steht das Modell auf der Startseite still', async ({ page }) => {
    const [first, second] = await twoFrames(page)
    expect(first.equals(second)).toBe(true)
  })

})
