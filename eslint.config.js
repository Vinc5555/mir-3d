import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  // Build-Ausgabe und automatisch erzeugte Testberichte nicht prüfen
  globalIgnores(['dist', 'playwright-report', 'test-results']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  // 3D-Szene (React Three Fiber): Three.js-Objekte (Meshes, Materialien), die eine
  // Komponente einmal anlegt (z.B. mit useMemo), werden pro Bild in useFrame direkt
  // verändert – Deckkraft, Position, Sichtbarkeit. Das ist in R3F der vorgesehene Weg
  // (kein React-Zustand, kein Neuzeichnen). Die Regel react-hooks/immutability hält
  // das für einen Fehler; sie gilt deshalb nur außerhalb von src/scene.
  // (Bisher wurde sie umgangen, indem solcher Code in Funktionen außerhalb der
  // Komponenten stand – siehe ASSESSMENT.md, S1.)
  {
    files: ['src/scene/**/*.{js,jsx}'],
    rules: { 'react-hooks/immutability': 'off' },
  },
  // Tests und Konfigurationsdateien laufen in Node (nicht im Browser)
  {
    files: ['tests/**/*.js', '*.config.js'],
    languageOptions: { globals: { ...globals.node } },
  },
])
