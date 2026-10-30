// Browser-Tests: Robustheit – die Seite bleibt bedienbar, wenn etwas schiefgeht.
// Fehler werden hier absichtlich ausgelöst (Datei nicht erreichbar, WebGL-Kontext weg).
// Geprüft wird nur, was Besucher sehen: Meldung, Texte, Navigation.

import { test, expect } from '@playwright/test'

test('fehlt das 3D-Modell, erscheint eine Meldung – Texte und Navigation bleiben', async ({ page }) => {
  await page.route('**/3D_MIR.glb', (route) => route.abort())
  page.on('console', () => {}) // erwartete Fehlermeldungen in der Konsole nicht ausgeben
  await page.goto('/')

  await expect(page.getByRole('alert')).toContainText('Die 3D-Ansicht konnte nicht geladen werden')
  await expect(page.locator('.loading')).toHaveCount(0) // keine endlose Ladeanzeige
  await expect(page.locator('.brand-title')).toBeVisible()

  // Navigation funktioniert weiter
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('.description')).toBeVisible()
})

test('WebGL-Kontextverlust: Meldung, die beim Wiederherstellen verschwindet', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('canvas')).toBeVisible()
  await expect(page.locator('.loading')).toHaveCount(0, { timeout: 30000 })

  // Kontext absichtlich verlieren (Erweiterung WEBGL_lose_context)
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    window.loseContext = gl.getExtension('WEBGL_lose_context')
    window.loseContext.loseContext()
  })
  await expect(page.getByRole('alert')).toContainText('Die 3D-Ansicht wurde unterbrochen')

  // Browser gibt den Kontext zurück → Meldung verschwindet von selbst
  await page.evaluate(() => window.loseContext.restoreContext())
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('WebGL-Kontextverlust: „3D-Ansicht neu starten“ baut die Zeichenfläche neu auf', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.loading')).toHaveCount(0, { timeout: 30000 })
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    gl.getExtension('WEBGL_lose_context').loseContext()
  })
  await page.getByRole('button', { name: '3D-Ansicht neu starten' }).click()

  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('canvas')).toHaveCount(1)
  await expect(page.locator('.loading')).toHaveCount(0, { timeout: 30000 })
})
