// =============================================================================
// model.js – alles, was vom 3D-Modell (public/assets/3D_MIR.glb) abhängt:
// Dateipfad, Objektnamen und Teilgruppen. Wird das Modell in Blender geändert
// (umbenannt, neue Teile), muss nur diese Datei angepasst werden.
// =============================================================================

import { asset } from './assets.js'

// Pfad zur Modell-Datei (public/assets/3D_MIR.glb). asset() setzt den Basis-Pfad
// der Website davor (siehe src/config/assets.js und vite.config.js).
export const MODEL_PATH = asset('assets/3D_MIR.glb')

export const ROOM_MESH = 'MIR' // Name des Raum-Objekts (Wände, Boden, Decke) in der .glb-Datei
export const WALL_MATERIAL = 1 // Index des Wand-Materials innerhalb des Raum-Objekts
export const FLOOR_MATERIAL = 2 // Index des Boden-Materials (Index 0 = Decke, Material aus dem Modell)

// ---------- Hervorheben von Modellteilen (z.B. Lautsprecher) ----------
// Gruppen von Modellteilen, die per sections.js (Feld highlight) markiert
// werden können. Erkannt werden sie am Objektnamen aus der .glb-Datei.
export const HIGHLIGHT_GROUPS = {
  speaker: /^(speaker|subwoofer)/i, // speaker1 … speaker9, speaker1.001 …, Subwoofer
  beamer: /^beamer/i, // Beamer_links / _mitte / _rechts
  floor: /^bodenplatte/i, // Bodenplatte (taktile Wahrnehmung)
}
