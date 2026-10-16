import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { useGLTF, Bounds, Center } from '@react-three/drei'

const MODEL_PATH = '/assets/3D_MIR.glb'

//eigene Komponente
function MIR() {
  //laden der Datei
  const { scene } = useGLTF(MODEL_PATH)

  // Der Zaubertrick: Wir gehen durch alle Teile des Modells
  // und sagen jedem Material, es soll "DoubleSide" (beidseitig) sein!
  scene.traverse((child) => {
    if (child.isMesh) {
      child.material.side = 2 // 2 steht in Three.js mathematisch für THREE.DoubleSide
    }
  })

  //Ausgabe als 3DObjekt
  return <primitive object={scene} />
}

// Statische Ansicht des Modells – noch ohne Kamerafahrten / Interaktion.
// Bounds passt die Kamera so an, dass das Modell immer in den Container passt.
export default function ModelView() {
  return (
    <Canvas camera={{ position: [10, 10, 10], fov: 50 }}>
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 5, 5]} intensity={1} />

      <Suspense fallback={null}>
        <Bounds fit clip observe margin={1.15}>
          <Center>
            <MIR />
          </Center>
        </Bounds>
      </Suspense>
    </Canvas>
  )
}

useGLTF.preload(MODEL_PATH)
