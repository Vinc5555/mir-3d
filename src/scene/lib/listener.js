// =============================================================================
// listener.js – Richtung eines Lautsprechers aus Sicht des Hörers.
// Reine Rechenfunktionen ohne React (getestet in tests/unit).
// =============================================================================

import { Box3, Vector3 } from 'three'

// Sound-Richtung relativ zur Kameraansicht: Der Hörer steht in der Raummitte und
// schaut (waagerecht) in dieselbe Richtung wie die Kamera. Links im Bild = links
// im Ohr, Boxen auf der abgewandten Raumseite = vorne, auf der nahen Seite = hinten.
export function listenerFrame(camera) {
  const forward = new Vector3(-camera.position.x, 0, -camera.position.z).normalize()
  const right = new Vector3(-forward.z, 0, forward.x)
  return { forward, right }
}
export function soundDirection(mesh, camera) {
  const p = new Box3().setFromObject(mesh).getCenter(new Vector3()) // Box-Mitte (Raummitte = 0,0,0)
  const { forward, right } = listenerFrame(camera)
  return { x: p.dot(right), y: p.y, z: -p.dot(forward) }
}
