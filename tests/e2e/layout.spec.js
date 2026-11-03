// Browser-Test: Beim Abschnittswechsel gleitet der Modellbereich in eine neue Breite.
// Die 3D-Zeichenfläche muss in JEDEM Bild genau so groß sein wie der Bereich –
// sonst rutscht das Modell zur Seite und springt am Ende zurück (siehe scene/CanvasSize.jsx).

import { test, expect } from '@playwright/test'

test('Zeichenfläche folgt dem Modellbereich in jedem Bild (kein seitliches Springen)', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.loading')).toHaveCount(0, { timeout: 30000 })
  await page.waitForTimeout(2000)

  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp']) {
    // Abschnitt wechseln und 1,6 s lang (Übergang dauert 1,2 s) jedes Bild vermessen
    const wrongFrames = await page.evaluate(
      (k) =>
        new Promise((resolve) => {
          window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }))
          const start = performance.now()
          let wrong = 0
          const tick = () => {
            const area = document.querySelector('.model-area').getBoundingClientRect()
            const canvas = document.querySelector('.model-area canvas').getBoundingClientRect()
            if (Math.abs(area.width - canvas.width) > 2 || Math.abs(area.height - canvas.height) > 2) wrong++
            if (performance.now() - start < 1600) requestAnimationFrame(tick)
            else resolve(wrong)
          }
          requestAnimationFrame(tick)
        }),
      key,
    )
    expect(wrongFrames, `Bilder mit falscher Größe nach ${key}`).toBe(0)
    await page.waitForTimeout(1200) // Sperrzeit der Navigation abwarten
  }
})

// Schärfe: Die Grafikkarte zeichnet ganze Pixel. Ist die Zeichenfläche auf dem Bildschirm
// nicht genau so groß (z.B. 543,64 statt 543 Pixel), streckt der Browser das 3D-Bild und es
// wird unscharf. Geprüft bei üblichen Windows-Skalierungen und ungeraden Fensterbreiten.
// Toleranz: Der Browser rechnet Maße in 1/64-Pixel-Schritten – kleinere Abweichungen sind
// Rechengenauigkeit, kein Strecken (vor der Korrektur waren es z.B. 0,64 Pixel).
const LAYOUT_PRECISION = 1 / 64 + 1e-6
for (const [scale, width] of [[1, 1283], [1.25, 1366], [1.5, 1537]]) {
  test.describe(`Skalierung ${scale * 100} %, Fensterbreite ${width}`, () => {
    test.use({ deviceScaleFactor: scale, viewport: { width, height: 761 } })

    test('3D-Bild wird ohne Strecken angezeigt (scharf)', async ({ page }) => {
      await page.goto('/')
      await expect(page.locator('.loading')).toHaveCount(0, { timeout: 60000 })
      const canvas = await page.evaluate(() => {
        const c = document.querySelector('.model-area canvas')
        const rect = c.getBoundingClientRect()
        return {
          bufferWidth: c.width,
          bufferHeight: c.height,
          shownWidth: rect.width * devicePixelRatio,
          shownHeight: rect.height * devicePixelRatio,
          transform: getComputedStyle(c).transform,
        }
      })
      expect(Math.abs(canvas.bufferWidth - canvas.shownWidth), 'Breite: gezeichnete vs. angezeigte Pixel').toBeLessThanOrEqual(LAYOUT_PRECISION * 1.5)
      expect(Math.abs(canvas.bufferHeight - canvas.shownHeight), 'Höhe: gezeichnete vs. angezeigte Pixel').toBeLessThanOrEqual(LAYOUT_PRECISION * 1.5)
      expect(canvas.transform, 'keine Verschiebung um Bruchteile von Pixeln').toBe('none')
    })
  })
}
