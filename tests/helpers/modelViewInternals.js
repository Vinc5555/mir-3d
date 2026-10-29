// =============================================================================
// Test-Helfer: interne Funktionen und Konstanten aus src/ModelView.jsx laden
//
// ÜBERGANGSLÖSUNG bis Schritt 5 (ModelView.jsx aufteilen):
// Die Rechenfunktionen (fitCamera, mapWallUVs, …) sind dort nicht exportiert –
// ein Export würde die Lint-Regel react-refresh/only-export-components verletzen,
// und der Anwendungscode soll in Schritt 2 nicht verändert werden.
// Dieser Helfer liest daher den Quelltext, nimmt alle Konstanten und Funktionen
// auf oberster Ebene (ohne die React-Komponenten mit JSX) und führt sie mit den
// echten Importen aus. Getestet wird also exakt der Code, der im Browser läuft.
//
// Sobald die Funktionen in Schritt 5 in eigene Module wandern, wird dieser Helfer
// überflüssig und die Tests importieren direkt.
// =============================================================================

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'

const SOURCE = fileURLToPath(new URL('../../src/ModelView.jsx', import.meta.url))

// Lokale Module, die ModelView.jsx importiert – werden echt geladen.
// React/R3F/drei werden nur von den Komponenten gebraucht und bleiben leer.
const LOCAL_MODULES = {
  './config/scenes.js': () => import('../../src/config/scenes.js'),
  './config/assets.js': () => import('../../src/config/assets.js'),
  './spatialSound.js': () => import('../../src/spatialSound.js'),
  './phantomSource.js': () => import('../../src/phantomSource.js'),
}

// Klammer-Tiefe einer Zeile (Zeilenkommentare ignoriert)
function depthChange(line) {
  const code = line.replace(/(^|[^:'"])\/\/.*$/, '$1')
  let depth = 0
  for (const ch of code) {
    if ('([{'.includes(ch)) depth++
    else if (')]}'.includes(ch)) depth--
  }
  return depth
}

// Anweisungen auf oberster Ebene: const/let (bis die Klammern geschlossen sind)
// und Funktionen (bis zur schließenden Klammer in Spalte 0).
// Die Komponenten MIR und ModelView (enthalten JSX) werden übersprungen.
function topLevelStatements(source) {
  const lines = source.split(/\r?\n/)
  const statements = []
  const names = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const declaration = line.match(/^(?:const|let)\s+([A-Za-z_$][\w$]*)/)
    const fn = line.match(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/)
    if (declaration) {
      const block = [line]
      let depth = depthChange(line)
      while (depth > 0) {
        i++
        block.push(lines[i])
        depth += depthChange(lines[i])
      }
      statements.push(block.join('\n'))
      names.push(declaration[1])
    } else if (fn || /^export default function/.test(line)) {
      const block = [line]
      while (lines[i] !== '}') {
        i++
        block.push(lines[i])
      }
      const name = fn?.[1]
      if (name && name !== 'MIR') {
        statements.push(block.join('\n'))
        names.push(name)
      }
    }
  }
  return { body: statements.join('\n\n'), names }
}

// Importierte Namen samt Quelle: import { a, b } from 'x' (auch mehrzeilig)
function importedNames(source) {
  const imports = []
  for (const match of source.matchAll(/import\s*\{([^}]*)\}\s*from\s*'([^']+)'/g)) {
    const names = match[1].split(',').map((n) => n.trim()).filter(Boolean)
    imports.push({ from: match[2], names })
  }
  return imports
}

let cached = null

// Liefert ein Objekt mit allen Konstanten und Funktionen aus ModelView.jsx
export async function loadModelViewInternals() {
  if (cached) return cached
  const source = readFileSync(SOURCE, 'utf8')
  const scope = {}
  for (const { from, names } of importedNames(source)) {
    const module = from === 'three' ? THREE : LOCAL_MODULES[from] ? await LOCAL_MODULES[from]() : {}
    for (const name of names) scope[name] = module[name]
  }
  const { body, names } = topLevelStatements(source)
  const factory = new Function(...Object.keys(scope), `${body}\nreturn { ${names.join(', ')} }`)
  cached = factory(...Object.values(scope))
  return cached
}
