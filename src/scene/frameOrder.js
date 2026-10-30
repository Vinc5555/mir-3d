// =============================================================================
// frameOrder.js – Reihenfolge der useFrame-Aufrufe innerhalb eines Bildes
//
// Jede Komponente der 3D-Szene hat ihr eigenes useFrame. Manche bauen auf dem
// Ergebnis anderer auf (z.B. liest HueLights die Sichtbarkeit des Bildes, die
// Screens im selben Bild berechnet). React Three Fiber ruft useFrame nach
// Priorität auf: kleiner = früher. Die Reihenfolge wird hier ausdrücklich
// festgelegt, statt sich auf die Reihenfolge im JSX zu verlassen.
//
// Nur negative Werte: Eine positive Priorität würde R3F das automatische
// Zeichnen abschalten lassen.
// =============================================================================

export const FRAME_ORDER = {
  video: -3, // Zeitplan des Videos (läuft es im Vibrations-Zeitfenster?) – Grundlage der Vibration
  camera: -2, // Drehteller, Kamera, Vibration, Hervorhebung (noch in ModelView)
  screens: -1, // Wände und Bilder auf den Leinwänden
  // alle übrigen Komponenten: 0 (Standard) – sie lesen Drehteller, Kamera und Bilder
}
