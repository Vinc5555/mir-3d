// =============================================================================
// ModelView.jsx – 3D-Szene mit dem Modell des Raums
//
// Verwendet React Three Fiber (@react-three/fiber): Damit lässt sich Three.js
// (3D-Bibliothek für den Browser) wie normale React-Komponenten schreiben.
// drei (@react-three/drei) liefert fertige Helfer wie useGLTF oder Bounds.
// =============================================================================

import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { useGLTF, Bounds, Center } from '@react-three/drei'

// Pfad zur Modell-Datei. Dateien im Ordner "public" sind direkt unter "/" erreichbar,
// public/assets/3D_MIR.glb also unter /assets/3D_MIR.glb
const MODEL_PATH = '/assets/3D_MIR.glb'

//eigene Komponente
function MIR() {
  //laden der Datei – useGLTF lädt die .glb-Datei und liefert u.a. die "scene"
  //(alle Objekte des Modells). Das Ergebnis wird zwischengespeichert.
  const { scene } = useGLTF(MODEL_PATH)

  // Der Zaubertrick: Wir gehen durch alle Teile des Modells
  // und sagen jedem Material, es soll "DoubleSide" (beidseitig) sein!
  // Sonst sind Flächen von hinten unsichtbar (z.B. Wände von innen).
  scene.traverse((child) => {
    if (child.isMesh) {
      child.material.side = 2 // 2 steht in Three.js mathematisch für THREE.DoubleSide
    }
  })

  //Ausgabe als 3DObjekt – <primitive> hängt ein fertiges Three.js-Objekt in die Szene
  return <primitive object={scene} />
}

// Statische Ansicht des Modells – noch ohne Kamerafahrten / Interaktion.
export default function ModelView() {
  return (
    // Canvas = die Zeichenfläche. Die Kamera schaut schräg von oben
    // (x, y, z = 10, 10, 10) auf das Modell; fov = Sichtwinkel in Grad.
    // Der Hintergrund ist durchsichtig, daher sieht man die weiße Seite.
    <Canvas camera={{ position: [10, 10, 10], fov: 50 }}>
      {/* Licht: ambientLight hellt alles gleichmäßig auf,
          directionalLight wirkt wie Sonnenlicht aus einer Richtung (Schatten-Seiten) */}
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 5, 5]} intensity={1} />

      {/* Suspense: Solange das Modell noch lädt, wird fallback angezeigt
          (hier: nichts). Ist es geladen, erscheint es automatisch. */}
      <Suspense fallback={null}>
        {/* Bounds: richtet die Kamera so aus, dass das Modell genau in die
            Fläche passt – egal wie groß das Modell in der Datei ist.
              fit     = beim Laden einpassen
              clip    = Sichtweite (near/far) passend zum Modell setzen
              observe = bei Größenänderung des Fensters neu einpassen
              margin  = etwas Rand drumherum (1.15 = 15 %) */}
        <Bounds fit clip observe margin={1.15}>
          {/* Center: verschiebt das Modell so, dass seine Mitte im Ursprung liegt */}
          <Center>
            <MIR />
          </Center>
        </Bounds>
      </Suspense>
    </Canvas>
  )
}

// Startet das Laden der Modell-Datei schon beim Import dieser Datei –
// so ist das Modell schneller sichtbar.
useGLTF.preload(MODEL_PATH)
