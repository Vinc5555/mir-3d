// =============================================================================
// cameraFlight.js – Ein-/Ausflug der Kamera in den Raum (GSAP-Tween)
//
// Der Fortschritt k (0 = außen … 1 = innen) läuft gleichmäßig (ease 'none') in
// FLY_DURATION Sekunden; die sanfte Beschleunigung/Bremsung ("smootherstep")
// rechnet CameraRig aus k – genau wie vor dem Umbau, die Bewegung bleibt gleich.
// Dreht der Flug mitten drin um (z.B. Esc während des Einflugs), läuft er vom
// aktuellen Stand zurück und braucht nur den entsprechenden Teil der Zeit.
// =============================================================================

import { gsap } from 'gsap'
import { FLY_DURATION, REDUCED_FLY_DURATION } from '../config/views.js'

// immersion = Objekt mit k (wird vom Tween verändert); inside = hinein (true) / hinaus
// reduced = weniger Bewegung gewünscht → kurzer Flug (REDUCED_FLY_DURATION)
// Rückgabe: der Tween (zum Abbrechen mit .kill())
export function flyCamera(immersion, inside, reduced = false) {
  const target = inside ? 1 : 0
  return gsap.to(immersion, {
    k: target,
    duration: (reduced ? REDUCED_FLY_DURATION : FLY_DURATION) * Math.abs(target - immersion.k),
    ease: 'none',
  })
}
