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
