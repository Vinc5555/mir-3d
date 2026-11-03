// Gemeinsame Hilfe für die Browser-Tests: warten, bis die Seite fertig vorbereitet ist.
// Die Ladeanzeige verschwindet erst, wenn Modell, Bilder, Video und Sounds geladen und
// die Shader vorgewärmt sind (scene/Preloader.jsx). Im Testbrowser rechnet die 3D-Grafik
// ohne Grafikkarte – das dauert dort deutlich länger als auf einem echten Rechner.

import { expect } from '@playwright/test'

export const READY_TIMEOUT = 120_000

export async function waitUntilReady(page) {
  await expect(page.locator('.loading')).toHaveCount(0, { timeout: READY_TIMEOUT })
}
