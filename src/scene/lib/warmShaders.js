// =============================================================================
// warmShaders.js – Shader vorab übersetzen ("vorwärmen")
//
// Die Grafikkarte übersetzt für jede Material-Variante ein eigenes Programm
// (Shader) – beim ersten Mal, wenn die Variante gezeichnet wird. Das dauerte auf
// einer Intel-Grafik einige hundert Millisekunden und war als Ruck zu sehen: beim
// ersten Leuchten der Boxen, beim ersten Bild/Video auf den Wänden, beim Einschalten
// des farbigen Raumlichts (Wüste/Winter), beim ersten Klick-Effekt.
// Hier werden alle diese Varianten beim Start einmal kurz eingestellt, übersetzt
// (renderer.compile) und wieder zurückgestellt – hinter der Ladeanzeige.
// Three.js merkt sich die Programme; später wird nur noch umgeschaltet.
// =============================================================================

import { createPuff, createWave } from '../effects/effectObjects.js'

// gl = Renderer, parts/wallMaterial aus useModel, image/video = je eine fertig
// geladene Bild- und Video-Textur (oder null)
export function warmShaders(gl, scene, camera, { parts, wallMaterial, image, video }) {
  const changes = [] // [Objekt, Eigenschaft, ursprünglicher Wert] zum Zurückstellen
  const set = (target, key, value) => {
    changes.push([target, key, target[key]])
    target[key] = value
  }

  // Effekte, die erst beim Klick entstehen, mit denselben Materialien kurz dazunehmen
  const extras = [createWave(), createPuff()]
  scene.add(...extras)
  // Unsichtbare Lichter (farbiges Raumlicht) zählen beim Übersetzen nicht mit – ihre
  // Anzahl gehört aber zum Programm: einmal ohne, einmal mit ihnen übersetzen
  const hiddenLights = []
  scene.traverse((object) => object.isLight && !object.visible && hiddenLights.push(object))
  const partMaterials = [...parts.values()].map((part) => part.material)

  for (const lightsOn of [false, true]) {
    for (const light of hiddenLights) set(light, 'visible', lightsOn)
    // Wände: ohne Bild, mit Bild, mit Video
    for (const map of [null, image, video]) {
      set(wallMaterial, 'emissiveMap', map)
      // jeweils mit und ohne Farbumrechnung (toneMapped): Wände und Teile (Boxen, Beamer,
      // Platte) wechseln beim Ein-/Ausblenden bzw. Leuchten zwischen beidem – auch im
      // Zwischenzustand "Bild schon da, Umrechnung noch an". Jedes Material hängt nur
      // von seinem eigenen Zustand ab, daher reicht eine gemeinsame Schleife.
      for (const toneMapped of [true, false]) {
        for (const material of [wallMaterial, ...partMaterials]) set(material, 'toneMapped', toneMapped)
        gl.compile(scene, camera)
      }
    }
  }

  // alles zurückstellen und als geändert markieren – beim nächsten Zeichnen wählt
  // Three.js dann wieder das passende (jetzt schon übersetzte) Programm
  while (changes.length) {
    const [target, key, value] = changes.pop()
    target[key] = value
  }
  for (const material of [wallMaterial, ...partMaterials]) material.needsUpdate = true
  scene.remove(...extras)
}
