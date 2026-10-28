// =============================================================================
// useStore.js – zentraler Zustand der Anwendung (Bibliothek "Zustand")
//
// Hier steht an EINER Stelle, was gerade los ist: welcher Abschnitt aktiv ist,
// ob man im Raum steht, ob ein Video läuft usw. Komponenten lesen und ändern
// den Zustand direkt hier, statt Werte über Props und Rückrufe weiterzureichen.
//
// Lesen in React-Komponenten:   const index = useStore((s) => s.sectionIndex)
//   → die Komponente zeichnet neu, sobald sich genau dieser Wert ändert.
// Lesen in useFrame / Abläufen: useStore.getState().sectionIndex
//   → ohne Neuzeichnen (wichtig für Werte, die pro Bild gebraucht werden).
//
// Nur Anwendungszustand gehört hierher – keine Three.js-Objekte.
// Aufbau und Begründung: siehe ARCHITECTURE.md, Abschnitt 3.
// =============================================================================

import { create } from 'zustand'
import { sections } from '../sections.js'

export const useStore = create((set) => ({
  // --- Navigation ---------------------------------------------------------
  // Nummer des aktiven Abschnitts (0 = Startseite), siehe sections.js
  sectionIndex: 0,
  // Einen Abschnitt vor (1) oder zurück (-1), begrenzt auf den ersten/letzten
  stepSection: (direction) =>
    set((s) => ({ sectionIndex: Math.min(sections.length - 1, Math.max(0, s.sectionIndex + direction)) })),

  // --- Im Raum stehen -----------------------------------------------------
  // Infobox/Titel verschwinden, Kamera auf Augenhöhe, Esc beendet.
  //   'free'      – per Klick auf den schwebenden Button, Maus steuert den Blick
  //   'cinematic' – automatischer Einflug beim Video, Blick fest auf die Leinwand
  //   null        – draußen
  immersiveMode: null,
  // Raum betreten – ist man schon drin, bleibt der bisherige Modus
  enterRoom: (mode = 'free') => set((s) => ({ immersiveMode: s.immersiveMode ?? mode })),
  // Raum verlassen (Esc, Verlust des Pointer Locks, Ende einer Abfolge)
  exitRoom: () => set({ immersiveMode: null }),

  // --- Surround-Einspielung (Abschnitt "Soundsystem") -----------------------
  // Ablauf, gemeldet von der 3D-Szene: 'idle' (nicht aktiv), 'waiting' (Kamera fährt
  // in Position), 'blocked' (Browser erlaubt noch keinen Ton), 'playing', 'done'.
  // Die Oberfläche zeigt dazu passende Hinweise.
  surroundStatus: 'idle',
  setSurroundStatus: (surroundStatus) => set({ surroundStatus }),

  // --- Szenen -------------------------------------------------------------
  // Nummer der angezeigten Szene in der projections-Liste des Abschnitts.
  // Wird beim Abschnittswechsel bewusst nicht zurückgesetzt (wie bisher);
  // selectBaseProjection hält sie per % im gültigen Bereich.
  sceneIndex: 0,
  // Nächste Szene – nach der letzten wieder die erste (beliebig viele Szenen)
  nextScene: () =>
    set((s) => ({ sceneIndex: (s.sceneIndex + 1) % (selectSection(s).projections?.length || 1) })),

  // --- Hue Lights ---------------------------------------------------------
  // Schalter "Hue Lights" (Lichtleisten über den Leinwänden); leuchten nur in
  // Abschnitten mit hueLights, siehe selectHueLights
  hueOn: false,
  toggleHue: () => set((s) => ({ hueOn: !s.hueOn })),

  // --- Duft ---------------------------------------------------------------
  // Aufträge für Duftwolken: Jeder Klick auf den Duft-Button legt einen Eintrag
  // an (Zeitpunkt in Sekunden, performance.now). Die 3D-Szene holt die Aufträge
  // ab, lässt je eine Wolke erscheinen und leert die Liste (takeScentBursts).
  // Eine Liste statt eines Zählers: jeder Klick ist ein eigener, sichtbarer
  // Eintrag, und es geht keiner verloren, wenn zwei Klicks im selben Bild kommen.
  scentBursts: [],
  releaseScent: () => set((s) => ({ scentBursts: [...s.scentBursts, { time: performance.now() / 1000 }] })),
  takeScentBursts: () => set({ scentBursts: [] }),
}))

// -----------------------------------------------------------------------------
// Abgeleitete Werte ("Selektoren"): werden aus dem Zustand berechnet, nicht
// gespeichert. Sie liefern nur Werte, die sich bei gleichem Zustand nicht
// ändern (Einträge aus der Konfiguration, Texte, Zahlen) – sonst würde
// useStore bei jedem Aufruf ein Neuzeichnen auslösen.
// -----------------------------------------------------------------------------

// Daten-Objekt des aktiven Abschnitts aus sections.js
export const selectSection = (s) => sections[s.sectionIndex]

// Szenen des aktiven Abschnitts (z.B. ['forest', 'beach']); leer, wenn keine
const NO_SCENES = []
export const selectScenes = (s) => selectSection(s).projections ?? NO_SCENES

// Gewählte Szene des Abschnitts (ohne Abfolge nach einem Video) oder null
export const selectBaseProjection = (s) => {
  const scenes = selectScenes(s)
  return scenes.length ? scenes[s.sceneIndex % scenes.length] : null
}

// Leuchten die Hue Lights? Nur in Abschnitten mit hueLights und bei eingeschaltetem Schalter
export const selectHueLights = (s) => (selectSection(s).hueLights ?? false) && s.hueOn
