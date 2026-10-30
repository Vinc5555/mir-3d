// =============================================================================
// shake.js – zufälliges Zittern um eine Ruheposition (Vibration beim Video)
// Genutzt für die Bodenplatte (Plate) und den ganzen Raum (Drehteller).
// =============================================================================

// Objekt um seine Ruheposition zufällig zittern lassen (amount in Metern)
export function shake(object, rest, amount) {
  object.position.set(
    rest.x + (Math.random() - 0.5) * 2 * amount,
    rest.y + (Math.random() - 0.5) * amount, // vertikal etwas weniger
    rest.z + (Math.random() - 0.5) * 2 * amount,
  )
}
