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
  size: -9, // Größe der Zeichenfläche an den Modellbereich anpassen (CanvasSize)
  timelines: -8, // GSAP-Uhr weiterstellen (Abläufe, Kameraflug) – alle anderen sehen den neuen Stand
  video: -7, // Zeitplan des Videos (läuft es im Vibrations-Zeitfenster?)
  analyzer: -6, // Vibrationsstärke aus Bass und Bildruckeln (rumble) – Raum und Kamera zittern mit
  turntable: -5, // Drehung des Modells – der Augenpunkt dreht mit, die Kamera braucht ihn
  camera: -4, // Kamera: Einpassen, Ein-/Ausflug in den Raum, Umschauen
  speakers: -3, // Surround starten/verfolgen → welche Boxen gerade spielen
  highlights: -2, // Leuchten der Teile; legt den Beginn des Pulsierens fest
  screenBlend: -1.5, // Überblendung übernimmt das bisherige Bild, bevor Screens tauscht
  screens: -1, // Wände und Bilder (blenden erst nach dem Pulsieren ein)
  // alle übrigen Komponenten: 0 (Standard) – sie lesen Drehteller, Kamera und Bilder
}
