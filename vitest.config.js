import { defineConfig } from 'vitest/config'

// Unit-Tests (Vitest): reine Rechen- und Konfigurationstests in Node, ohne Browser.
// Die Browser-Tests (Playwright) liegen in tests/e2e und laufen separat.
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.js'],
    environment: 'node',
  },
})
