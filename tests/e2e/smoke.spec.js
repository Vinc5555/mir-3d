// Smoke-Test im echten Browser: alle 6 Abschnitte nacheinander anfahren und prüfen,
// dass die Seite lädt, das 3D-Canvas da ist und keine Fehler auftreten.
// Bewusst KEINE pixelgenauen Screenshot-Vergleiche – WebGL rendert je nach
// Grafiktreiber leicht unterschiedlich.

import { expect, test } from '@playwright/test'
import { sections } from '../../src/config/sections.js'

// Zeit pro Abschnitt: Kameraflug (~2 s), Pulsieren, Medien laden.
// Muss außerdem länger sein als die Sperrzeit der Navigation (900 ms).
const DWELL_MS = 2500

test('alle Abschnitte laden ohne Fehler, 3D-Canvas ist vorhanden', async ({ page }) => {
  // Alle Fehler sammeln: Konsole, nicht abgefangene Ausnahmen, fehlgeschlagene Downloads
  const errors = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`Konsole: ${message.text()}`)
  })
  page.on('pageerror', (error) => errors.push(`Ausnahme: ${error.message}`))
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`HTTP ${response.status()}: ${response.url()}`)
  })
  page.on('requestfailed', (request) => {
    // Abgebrochene Medien-Vorabladungen (Video) sind normal, kein Fehler
    if (request.failure()?.errorText !== 'net::ERR_ABORTED') {
      errors.push(`Laden fehlgeschlagen: ${request.url()} (${request.failure()?.errorText})`)
    }
  })

  await page.goto('/')

  // 3D-Canvas vorhanden, sichtbar und mit funktionierendem WebGL
  const canvas = page.locator('.model-area canvas')
  // Die 3D-Ansicht wird nachgeladen (eigener Programmteil) – etwas Zeit lassen
  await expect(canvas).toBeVisible({ timeout: 30000 })
  const hasWebGL = await canvas.evaluate((c) => Boolean(c.getContext('webgl2') || c.getContext('webgl')))
  expect(hasWebGL, 'WebGL-Kontext').toBe(true)

  for (let i = 0; i < sections.length; i++) {
    const section = sections[i]
    await test.step(`Abschnitt ${i + 1}: ${section.title ?? section.label ?? section.id}`, async () => {
      // Abschnitt wechseln wie ein Nutzer (Pfeiltaste ↓)
      if (i > 0) await page.keyboard.press('ArrowDown')

      // Abschnitts-Navigation markiert den richtigen Abschnitt als aktuell
      const navItems = page.getByRole('navigation', { name: 'Abschnitte' }).getByRole('button')
      await expect(navItems.nth(i)).toHaveAttribute('aria-current', 'step')

      // Überschrift: eigener Titel oder (Start/Kurzbeschreibung) der MIR-Titel
      if (section.title) {
        await expect(page.locator('.section-title')).toHaveText(section.title)
      } else {
        await expect(page.locator('.brand-title')).toBeVisible()
      }

      // Infobox bzw. Kurzbeschreibung im richtigen Layout
      if (section.layout === 'info') await expect(page.locator('.info-box')).toBeVisible()
      if (section.layout === 'text') await expect(page.locator('.description')).toBeVisible()

      // Canvas bleibt da; Zeit für Animationen und Medien lassen
      await expect(canvas).toBeVisible()
      await page.waitForTimeout(DWELL_MS)
    })
  }

  expect(errors, 'Fehler während des Durchlaufs').toEqual([])
})
