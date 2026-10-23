// Test-Helfer: das echte 3D-Modell (public/assets/3D_MIR.glb) in Node laden
// und so vorbereiten wie in ModelView.jsx (Mittelpunkt, Eckpunkte für fitCamera).

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Box3, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const MODEL = fileURLToPath(new URL('../../public/assets/3D_MIR.glb', import.meta.url))

export async function loadModel() {
  const file = readFileSync(MODEL)
  const buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)
  const gltf = await new Promise((resolve, reject) => new GLTFLoader().parse(buffer, '', resolve, reject))
  const model = gltf.scene
  model.updateMatrixWorld(true)
  const center = new Box3().setFromObject(model).getCenter(new Vector3())

  // Eckpunkte relativ zur Mitte: als (r, y) für fitCamera und als echte Punkte für Projektionstests
  const points = []
  const vertices = []
  const v = new Vector3()
  model.traverse((child) => {
    if (!child.isMesh) return
    const positions = child.geometry.attributes.position
    for (let i = 0; i < positions.count; i++) {
      v.fromBufferAttribute(positions, i).applyMatrix4(child.matrixWorld).sub(center)
      points.push({ r: Math.hypot(v.x, v.z), y: v.y })
      vertices.push(v.clone())
    }
  })
  return { model, center, points, vertices }
}
