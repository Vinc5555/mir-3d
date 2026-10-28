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
}))

// -----------------------------------------------------------------------------
// Abgeleitete Werte ("Selektoren"): werden aus dem Zustand berechnet, nicht
// gespeichert. Sie liefern nur Werte, die sich bei gleichem Zustand nicht
// ändern (Einträge aus der Konfiguration, Texte, Zahlen) – sonst würde
// useStore bei jedem Aufruf ein Neuzeichnen auslösen.
// -----------------------------------------------------------------------------

// Daten-Objekt des aktiven Abschnitts aus sections.js
export const selectSection = (s) => sections[s.sectionIndex]
