// =============================================================================
// fitCamera.js – Kamera so einpassen, dass das Modell ganz zu sehen ist.
// Reine Rechenfunktionen ohne React (getestet in tests/unit).
// =============================================================================

import { MathUtils, Vector3 } from 'three'
import { BASE_FOV, SCREEN_FILL } from '../../config/views.js'

// -----------------------------------------------------------------------------
// Kamera-Entfernung so berechnen, dass das Modell vollständig UND möglichst
// groß ins Bild passt – und zwar in JEDER Drehstellung.
//
// Umsetzung: Jeder Eckpunkt des Modells beschreibt beim Drehen um die
// senkrechte Achse einen Kreis (Radius r, Höhe y). Für jeden Punkt wird
// berechnet, wie weit die Kamera mindestens weg sein muss, damit der ganze
// Kreis im Sichtfeld (oben/unten/links/rechts) liegt. Das Maximum über alle
// Punkte ist die gesuchte Entfernung – exakt, ohne Schätzung.
// elevation = Höhenwinkel der Kamera.
// -----------------------------------------------------------------------------
export function fitCamera(camera, aspect, points, elevation, zoom = 1) {
  camera.fov = BASE_FOV // falls der Raum-Modus den Sichtwinkel verändert hatte
  // Blickrichtung aus dem Höhenwinkel (waagerecht immer aus Richtung (1, ·, 1))
  const dir = new Vector3(Math.cos(elevation) * Math.SQRT1_2, Math.sin(elevation), Math.cos(elevation) * Math.SQRT1_2)
  // Bildschirm-Achsen der Kamera: rechts (waagerecht) und oben
  const right = new Vector3().crossVectors(camera.up, dir).normalize()
  const up = new Vector3().crossVectors(dir, right).normalize()
  // halbe Sichtweite pro Entfernungseinheit (vertikal aus fov, horizontal über Seitenverhältnis)
  const tanV = Math.tan(MathUtils.degToRad(camera.fov / 2)) * SCREEN_FILL
  const tanH = tanV * aspect

  // Für die 4 Bildränder (rechts/links/oben/unten) je einen Hilfsvektor k:
  // Ein Punkt braucht die Entfernung  r * |k_waagerecht| + y * k_y
  // (|k_waagerecht| = größtmöglicher Wert über alle Drehwinkel).
  const edges = []
  for (const [axis, tan] of [[right, tanH], [up, tanV]]) {
    for (const sign of [1, -1]) {
      const k = dir.clone().addScaledVector(axis, sign / tan)
      edges.push({ horizontal: Math.hypot(k.x, k.z), vertical: k.y })
    }
  }

  let distance = 0
  for (const { r, y } of points) {
    for (const k of edges) {
      distance = Math.max(distance, r * k.horizontal + y * k.vertical)
    }
  }

  camera.position.copy(dir).multiplyScalar(distance / zoom)
  camera.lookAt(0, 0, 0)
  camera.near = distance / 100
  camera.far = distance * 10
  camera.updateProjectionMatrix()
}

// -----------------------------------------------------------------------------
// Nur die "äußeren" Punkte behalten (konvexe Hülle der (r, y)-Punkte).
// fitCamera sucht für jeden Bildrand das Maximum von  r * a + y * b  über alle
// Punkte. Das Maximum einer solchen (linearen) Rechnung liegt immer auf einem
// Eckpunkt der konvexen Hülle – innere Punkte können nie den Ausschlag geben.
// Ergebnis: exakt dieselbe Kamera, aber statt ~40.000 nur noch wenige Dutzend
// Punkte pro Einpassung (Verfahren: "monotone chain", nach r sortiert).
// -----------------------------------------------------------------------------
export function outerPoints(points) {
  const sorted = [...points].sort((p, q) => p.r - q.r || p.y - q.y)
  const cross = (o, a, b) => (a.r - o.r) * (b.y - o.y) - (a.y - o.y) * (b.r - o.r)
  const half = (list) => {
    const hull = []
    for (const p of list) {
      while (hull.length >= 2 && cross(hull[hull.length - 2], hull[hull.length - 1], p) <= 0) hull.pop()
      hull.push(p)
    }
    hull.pop() // letzter Punkt ist der Anfang der anderen Hälfte
    return hull
  }
  return [...half(sorted), ...half([...sorted].reverse())]
}
