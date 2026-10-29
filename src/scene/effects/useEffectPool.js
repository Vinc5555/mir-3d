// =============================================================================
// useEffectPool.js – gemeinsames Muster für kurzlebige Effekte:
//   anlegen → pro Bild Fortschritt 0…1 animieren → nach Ablauf aufräumen
//
// Genutzt von SoundWaves (Schallbögen) und ScentCloud (Duftwolke), später auch
// von den Wellen um die Bodenplatte.
//
// Verwendung in einer Komponente:
//   const pool = useEffectPool(LIFE)               // Lebensdauer in Sekunden
//   pool.add(mesh, start, { … eigene Daten … })    // Effekt-Objekt anlegen
//   pool.update(now, (item, progress) => { … })    // pro Bild: nur laufende Objekte
//   <primitive object={pool.group} />              // alle Objekte hängen hier
//
// Zeitbasis: start und now in Sekunden (performance.now() / 1000). Ein Objekt mit
// start in der Zukunft bleibt unsichtbar, bis es dran ist (z.B. versetzte Bögen).
// =============================================================================

import { useEffect, useState } from 'react'
import { Group } from 'three'

class EffectPool {
  constructor(life) {
    this.life = life
    this.group = new Group()
    this.items = []
  }

  // Effekt-Objekt (Mesh/Sprite mit eigenem Material) anlegen. Es fängt keine Klicks
  // ab und bleibt unsichtbar, bis update() es zu seinem Startzeitpunkt zeigt.
  add(object, start, data) {
    object.raycast = () => {}
    object.visible = false
    this.group.add(object)
    this.items.push({ ...data, object, start })
  }

  // Pro Bild: abgelaufene Objekte entfernen, laufende mit ihrem Fortschritt
  // (0 = Start … 1 = vorbei) an animate übergeben
  update(now, animate) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i]
      const progress = (now - item.start) / this.life
      if (progress >= 1) {
        this.remove(item)
        this.items.splice(i, 1)
        continue
      }
      item.object.visible = progress >= 0
      if (progress < 0) continue // dieses Objekt startet noch etwas später
      animate(item, progress)
    }
  }

  remove(item) {
    this.group.remove(item.object)
    item.object.material.dispose()
  }

  // alles entfernen (beim Abbau der Komponente)
  clear() {
    for (const item of this.items) this.remove(item)
    this.items = []
  }
}

export function useEffectPool(life) {
  const [pool] = useState(() => new EffectPool(life))
  useEffect(() => () => pool.clear(), [pool])
  return pool
}
