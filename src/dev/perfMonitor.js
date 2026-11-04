// =============================================================================
// perfMonitor.js – Messung der Flüssigkeit (nur zum Entwickeln, nicht für Besucher)
//
// Einschalten: Seite mit ?perf in der Adresse öffnen, z.B. localhost:5173/?perf
// (Ohne ?perf wird diese Datei gar nicht geladen – siehe main.jsx.)
//
// Gemessen wird die Zeit zwischen zwei Bildern des Browsers. Bei 60 Bildern pro
// Sekunde sind das ~16,7 ms; dauert ein Bild länger als 50 ms, sieht man einen
// Hänger. Nach jedem Abschnittswechsel und jedem Szenenwechsel ("Szene"-Button)
// wird 3 Sekunden lang aufgezeichnet und das Ergebnis in die Konsole geschrieben.
// Video und Abfolge danach (Wüste, Winter) werden länger aufgezeichnet, bis zum
// nächsten Schritt – sie laufen ja von selbst weiter.
// Zusätzlich: lange Aufgaben im Hauptthread (Long Tasks, > 50 ms) und die Zeit
// bis die 3D-Ansicht steht.
//
// In der Browser-Konsole: perfReport() zeigt alle Messungen als Tabelle,
// window.perfResults enthält die Rohdaten (z.B. für automatische Tests).
// =============================================================================

import { sections } from '../config/sections.js'
import { useStore } from '../store/useStore.js'

const WINDOW_MS = 3000 // so lange nach einem Wechsel aufzeichnen
const LONG_WINDOW_MS = 20000 // Video/Abfolge: höchstens so lange (der nächste Schritt beendet früher)
const HITCH_MS = 50 // ab dieser Bildzeit gilt ein Bild als sichtbarer Hänger
const SLOW_MS = 33 // ab dieser Bildzeit fällt die Bildrate unter 30 pro Sekunde

const results = []
const visited = new Set([0])
let recording = null // laufende Aufzeichnung { label, start, windowMs, frames, longTasks }
let lastFrame = performance.now()

// Bildzeiten messen (unabhängig von der 3D-Szene)
function onFrame(now) {
  const duration = now - lastFrame
  lastFrame = now
  if (recording) {
    recording.frames.push(duration)
    if (now - recording.start > recording.windowMs) finish()
  }
  requestAnimationFrame(onFrame)
}
requestAnimationFrame(onFrame)

// Lange Aufgaben im Hauptthread (blockieren das Zeichnen)
const longTasks = []
try {
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      longTasks.push(entry)
      recording?.longTasks.push(entry.duration)
    }
  }).observe({ type: 'longtask', buffered: true })
} catch {
  // ältere Browser ohne Long-Task-Messung – Bildzeiten reichen dann
}

function start(label, windowMs = WINDOW_MS) {
  if (recording) finish()
  recording = { label, start: performance.now(), windowMs, frames: [], longTasks: [] }
}

function finish() {
  const { label, frames, longTasks: tasks } = recording
  recording = null
  if (!frames.length) return
  const sorted = [...frames].sort((a, b) => a - b)
  const result = {
    Wechsel: label,
    Bilder: frames.length,
    'Ø Bilder/s': Math.round((frames.length * 1000) / frames.reduce((a, b) => a + b, 0)),
    'längstes Bild (ms)': Math.round(sorted[sorted.length - 1]),
    'Bilder > 33 ms': frames.filter((d) => d > SLOW_MS).length,
    'Hänger > 50 ms': frames.filter((d) => d > HITCH_MS).length,
    'Hänger gesamt (ms)': Math.round(frames.filter((d) => d > HITCH_MS).reduce((a, b) => a + b, 0)),
    'Long Tasks': tasks.length,
    'längster Long Task (ms)': Math.round(Math.max(0, ...tasks)),
  }
  results.push(result)
  console.log(`[perf] ${label}`, result)
}

// Wechsel erkennen: Abschnitt (Scrollen, Navigation) und Szene ("Szene"-Button)
useStore.subscribe((state, prev) => {
  if (state.sectionIndex !== prev.sectionIndex) {
    const first = !visited.has(state.sectionIndex)
    visited.add(state.sectionIndex)
    const section = sections[state.sectionIndex]
    start(`→ ${section.title ?? section.navLabel}${first ? ' (erster Besuch)' : ''}`)
  } else if (state.sceneIndex !== prev.sceneIndex) {
    start(`Szene ${state.sceneIndex + 1} (${sections[state.sectionIndex].title})`)
  } else if (state.videoSection && !prev.videoSection) {
    start('Video läuft', LONG_WINDOW_MS)
  } else if (state.sequenceView.scene && state.sequenceView.scene !== prev.sequenceView.scene) {
    start(`Abfolge: Bild ${state.sequenceView.scene}`, LONG_WINDOW_MS)
  } else if (state.sequenceView.climate && state.sequenceView.climate !== prev.sequenceView.climate) {
    start(`Abfolge: Raumgefühl ${state.sequenceView.climate}`, LONG_WINDOW_MS)
  } else if (!state.sequence && prev.sequence) {
    start('Abfolge zu Ende (Rückflug)')
  }
  if (state.sceneReady && !prev.sceneReady) {
    console.log(`[perf] 3D-Ansicht steht nach ${Math.round(performance.now())} ms`)
  }
  if (state.mediaReady && !prev.mediaReady) {
    console.log(`[perf] Bilder und Medien vorbereitet nach ${Math.round(performance.now())} ms (${state.preloadDone} von ${state.preloadTotal})`)
  }
})

// Alle Messungen als Tabelle; dazu Ladezeiten und Datenmenge der Medien
window.perfReport = () => {
  console.table(results)
  const media = performance
    .getEntriesByType('resource')
    .filter((entry) => /\.(webp|mp4|mp3|wav|glb|js)$/.test(entry.name))
    .map((entry) => ({
      Datei: entry.name.split('/').pop(),
      'kB übertragen': Math.round(entry.transferSize / 1024),
      'geladen nach (ms)': Math.round(entry.responseEnd),
    }))
  console.table(media)
  console.log(`[perf] Long Tasks seit Seitenstart: ${longTasks.length}, längster ${Math.round(Math.max(0, ...longTasks.map((t) => t.duration)))} ms`)
  return results
}
window.perfResults = results

console.log('[perf] Messung aktiv – nach dem Durchklicken perfReport() in die Konsole tippen')
