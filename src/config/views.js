// =============================================================================
// views.js – Kamera: Ansichten der Abschnitte, Sichtwinkel, Im-Raum-Ansicht
// Genutzt von der Kamera-Einpassung (scene/lib/fitCamera.js) und der 3D-Szene.
// =============================================================================

import { MathUtils } from 'three'

// ---------- Kamera-Ansichten (per sections.js, Feld view) ----------
// elevation = Höhenwinkel der Kamera über der Waagerechten
// turn      = Drehung des Modells, damit die gewünschte Seite zur Kamera zeigt.
//             Die Kamera schaut immer aus Richtung (1, ·, 1) – für den Blick durch
//             die offene Raumseite (z = −2) wird das Modell daher um −135° gedreht.
// Die Entfernung berechnet fitCamera automatisch.
export const VIEWS = {
  default: { elevation: Math.asin(1 / Math.sqrt(3)), turn: 0 }, // schräg von oben (ca. 35°)
  front: { elevation: MathUtils.degToRad(10), turn: (-3 * Math.PI) / 4 }, // frontal in den Raum
  // frontal, leicht von unten: Kamera unter Deckenhöhe, damit man die Beamer
  // sieht (sie hängen knapp unter der Decke und wären von oben verdeckt)
  frontLow: { elevation: MathUtils.degToRad(-5), turn: (-3 * Math.PI) / 4 },
  // frontal, etwas höher: Blick auf die Bodenplatte. Nicht viel steiler möglich –
  // sonst verdeckt die Decke den hinteren Teil des Bodens (Blick durch die offene Seite)
  frontHigh: { elevation: MathUtils.degToRad(25), turn: (-3 * Math.PI) / 4 },
  scentview: { elevation: MathUtils.degToRad(5), turn: (-3 * Math.PI) / 4, zoom: 1.3 },

}
// Drehgeschwindigkeit in Radiant pro Sekunde (0.25 ≈ eine Umdrehung in 25 s)
export const ROTATION_SPEED = 0.25
export const BASE_FOV = 50 // Sichtwinkel der Kamera von außen (Grad)
// Anteil der Fläche, die das Modell maximal ausfüllt (0.96 = 2 % Rand je Seite)
export const SCREEN_FILL = 0.96

// ---------- Im Raum stehen (Klick auf den schwebenden Button, per sections.js walkIn) ----------
export const EYE_HEIGHT = 1.6 // Augenhöhe im Raum in Metern über dem Boden (auch Höhe des Buttons)
export const IMMERSIVE_FOV = 75 // weiterer Sichtwinkel im Raum (Grad)
export const FLY_DURATION = 3.5 // Dauer des Ein-/Ausflugs in Sekunden
export const LOOK_SPEED = 0.0025 // Drehung des Blicks pro Pixel Mausbewegung (Radiant)
export const MAX_PITCH = MathUtils.degToRad(80) // so weit kann man nach oben/unten schauen

// ---------- Weniger Bewegung (Betriebssystem-Einstellung "Bewegung reduzieren") ----------
// Für Menschen, denen Bewegung auf dem Bildschirm Schwindel oder Übelkeit macht
// (vestibuläre Störungen). Dann gilt in der 3D-Szene: keine Drehung auf der
// Startseite, kein Zittern von Kamera, Raum und Bodenplatte (Vibration nur als
// Leuchten und Wellen), kein Pulsieren der Größe des Buttons – und:
export const REDUCED_FLY_DURATION = 0.5 // Ein-/Ausflug in den Raum (Sekunden) statt FLY_DURATION
export const REDUCED_VIEW_SPEED = 8 // Ansichtswechsel (Drehung, Höhenwinkel, Zoom) schneller statt 2
