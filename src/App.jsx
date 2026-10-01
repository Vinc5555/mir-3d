import { Canvas } from '@react-three/fiber'
import { useGLTF, OrbitControls, PointerLockControls, Grid } from '@react-three/drei'

//eigene Komponente
function MIR() {
  //laden der DAtei
  const {scene} = useGLTF('/assets/3D_MIR.glb')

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

export default function App(){

  return (
    <div style={{width: '100vw', height: '100vh', background: '#111'}}>
      <Canvas camera={{ position:[10, 10, 10], fov: 50 }}>

        <ambientLight intensity={0.5} />
        <directionalLight position={[5, 5, 5]} intensity={1} />

        <MIR/>
        <OrbitControls />

      </Canvas>
    </div>
  )
}