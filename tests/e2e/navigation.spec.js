// Browser-Tests: Abschnitts-Navigation am rechten Rand (ui/SectionNav.jsx) –
// direkt in einen Abschnitt springen, Name beim Hover, Bedienung per Tastatur.

import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.loading')).toHaveCount(0, { timeout: 30000 })
})

const nav = (page) => page.getByRole('navigation', { name: 'Abschnitte' })

test('Klick auf ein Segment springt direkt in den Abschnitt', async ({ page }) => {
  await nav(page).getByRole('button', { name: 'Zu Abschnitt Geruchsausgabe springen' }).click()

  await expect(page.locator('.section-title')).toHaveText('Geruchsausgabe')
  await expect(page.getByRole('button', { name: 'Duft ausgeben' })).toBeVisible()
  // nur das letzte Segment ist "aktuell", alle davor gelten als besucht
  const items = nav(page).getByRole('button')
  await expect(items.last()).toHaveAttribute('aria-current', 'step')
  await expect(nav(page).locator('.section-nav-item.visited')).toHaveCount(5)

  // und zurück zur Startseite
  await nav(page).getByRole('button', { name: 'Zu Abschnitt Startseite springen' }).click()
  await expect(page.locator('.brand-title')).toBeVisible()
  await expect(items.first()).toHaveAttribute('aria-current', 'step')
})

test('beim Hover erscheint der Name des Abschnitts', async ({ page }) => {
  const item = nav(page).getByRole('button', { name: 'Zu Abschnitt Konzept springen' })
  const name = item.locator('.section-nav-name')
  await expect(name).toHaveText('Konzept')
  await expect(name).toHaveCSS('opacity', '0')
  await item.hover()
  await expect(name).toHaveCSS('opacity', '1')
})

test('per Tastatur bedienbar (Fokus + Enter)', async ({ page }) => {
  const target = nav(page).getByRole('button', { name: 'Zu Abschnitt Visuelle Möglichkeiten springen' })
  await target.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.section-title')).toHaveText('Visuelle Möglichkeiten')
  await expect(target).toHaveAttribute('aria-current', 'step')
})
