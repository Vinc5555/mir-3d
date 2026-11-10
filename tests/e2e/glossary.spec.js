// Browser-Test: Fachbegriff im Text ([[Reaper]]) öffnet beim Hovern ein Erklär-Popup

import { expect, test } from '@playwright/test'
import { waitUntilReady } from './ready.js'

const nav = (page) => page.getByRole('navigation', { name: 'Abschnitte' })
const popup = (page) => page.getByRole('tooltip')

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await waitUntilReady(page)
  await nav(page).getByRole('button', { name: 'Zu Abschnitt Das Soundsystem springen' }).click()
})

test('Hovern zeigt die Erklärung, Verlassen schließt sie', async ({ page }) => {
  const term = page.locator('.info-box').getByRole('button', { name: 'Reaper' })
  await term.hover()
  await expect(popup(page)).toBeVisible()
  await expect(popup(page)).toContainText('Digital Audio Workstation')
  await expect(term).toHaveAttribute('aria-expanded', 'true')

  await page.mouse.move(5, 5)
  await expect(popup(page)).toHaveCount(0)
})

test('per Tastatur: Tab öffnet, Esc schließt', async ({ page }) => {
  const term = page.locator('.info-box').getByRole('button', { name: 'Reaper' })
  await page.mouse.move(5, 5)
  await term.focus() // Fokus wie per Tab: Playwright setzt ihn als Tastaturfokus
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(popup(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(popup(page)).toHaveCount(0)
})

// Mausrad über dem Wort: Die Maus verlässt das Wort nicht, geschlossen wird also
// wirklich durch den Abschnittswechsel (Store)
test('Abschnittswechsel schließt das Popup', async ({ page }) => {
  await page.locator('.info-box').getByRole('button', { name: 'Reaper' }).hover()
  await expect(popup(page)).toBeVisible()
  await page.mouse.wheel(0, 600)
  await expect(page.locator('.section-title')).toHaveText('Visuelle Möglichkeiten')
  await expect(popup(page)).toHaveCount(0)
})
