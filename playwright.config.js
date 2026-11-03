import { defineConfig } from '@playwright/test'

// Browser-Tests (Playwright): Die Seite wird gebaut und mit "vite preview" gestartet –
// getestet wird also der echte Produktions-Build, nicht der Entwicklungsserver.
const PORT = 4173

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 240_000, // Vorladen aller Medien + Shader vorwärmen; WebGL läuft im Test per Software (langsam)
  retries: 0,
  // Nacheinander statt parallel: Jeder Test rechnet 3D per Software (SwiftShader).
  // Mehrere gleichzeitig überlasten den Rechner, dann laufen Wartezeiten ab.
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]], // Bericht in playwright-report/
  use: {
    baseURL: `http://localhost:${PORT}`,
    browserName: 'chromium',
    viewport: { width: 1440, height: 900 },
    // WebGL ohne echte Grafikkarte: Software-Rendering (SwiftShader) erlauben
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
    trace: 'retain-on-failure', // bei Fehlschlag: Ablauf zum Nachsehen in playwright-report/
  },
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
