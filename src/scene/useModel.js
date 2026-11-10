// =============================================================================
// useModel.js – lädt das 3D-Modell und bereitet es EINMAL für alle Komponenten auf
//
// Liefert die gemeinsame Datenbasis der 3D-Szene:
//   model        Kopie des Modells (frei verschiebbar), offset = Verschiebung auf die Drehachse
//   center       Mitte des Modells (Drehachse)
//   points       äußere Eckpunkte als (Abstand zur Drehachse r, Höhe y) für fitCamera
//   parts        markierbare Teile (HIGHLIGHT_GROUPS): Mesh → { group, material, … }
//   room         Raum-Objekt (Wände, Boden, Decke), wallMaterial = Material der Wände
//   roomBox      Ausdehnung des Raums, roomCenter = seine Mitte (Modell-Koordinaten)
//   eye          Augenpunkt im Raum (relativ zur Modellmitte = Drehteller-Koordinaten)
//   plate        Bodenplatte, plateRest = ihre Ruheposition
//
// Warum ein Zwischenspeicher statt useMemo: Mehrere Komponenten rufen useModel()
// auf. useMemo würde für jede eine eigene Kopie des Modells anlegen – die Kopie
// muss aber für alle dieselbe sein. Daher wird pro geladener Datei (gltf.scene)
// genau einmal aufbereitet und das Ergebnis wiederverwendet.
// =============================================================================

import { useLoader } from '@react-three/fiber'
import { Box3, DoubleSide, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { useStore } from '../store/useStore.js'
import { HIGHLIGHT_GROUPS, MODEL_PATH, ROOM_MESH } from '../config/model.js'
import { FLOOR_SURFACE, PLATE_SURFACE, SPEAKER_COLOR } from '../config/look.js'
import { EYE_HEIGHT } from '../config/views.js'
import { outerPoints } from './lib/fitCamera.js'
import { applyFloorSurface } from './lib/floorSurface.js'
import { applyScreenSurface } from './lib/screenSurface.js'
import { splitFloor, splitWalls } from './lib/wallMapping.js'

const prepared = new WeakMap() // gltf.scene → aufbereitete Daten

// Ladefortschritt der Modelldatei (0…1) in den Store – für die Ladeanzeige
function reportProgress(event) {
  if (event.total > 0) useStore.setState({ loadProgress: event.loaded / event.total })
}

export function useModel() {
  // useLoader lädt die .glb-Datei (einmal, danach zwischengespeichert) und liefert
  // u.a. die "scene" (alle Objekte des Modells). Solange geladen wird, "wartet" die
  // 3D-Szene (Suspense); der Fortschritt in Bytes geht an die Ladeanzeige.
  // Scheitert das Laden, landet der Fehler bei der Error Boundary um die 3D-Ansicht.
  const { scene } = useLoader(GLTFLoader, MODEL_PATH, undefined, reportProgress)
  if (!prepared.has(scene)) prepared.set(scene, prepareModel(scene))
  return prepared.get(scene)
}

// Einmalig nach dem Laden vorbereiten:
//  - Kopie des Modells, damit wir es frei verschieben können
//  - Mittelpunkt bestimmen → Modell wird so verschoben, dass es um seine Mitte dreht
//  - alle Eckpunkte als (Abstand zur Drehachse r, Höhe y) für fitCamera sammeln
//  - markierbare Teile (HIGHLIGHT_GROUPS) finden und vorbereiten
//  - Wände des Raums mit eigenem (durchlässig schaltbarem) Material versehen
//  - Boden (Linoleum) und Bodenplatte (Teppich) mit Oberfläche versehen
function prepareModel(scene) {
  const model = scene.clone()
  model.updateMatrixWorld(true)
  const center = new Box3().setFromObject(model).getCenter(new Vector3())

  const points = []
  const parts = new Map() // Mesh → { group, material, level, hover, … }
  let room = null
  let wallMaterial = null
  const v = new Vector3()
  model.traverse((child) => {
    if (!child.isMesh) return
    // Der Zaubertrick: Jedes Material beidseitig ("DoubleSide") machen,
    // sonst sind Flächen von hinten unsichtbar (z.B. Wände von innen).
    child.material.side = DoubleSide

    if (child.name === ROOM_MESH) {
      room = child
      wallMaterial = splitWalls(child)
      applyScreenSurface(wallMaterial)
      // Boden als Linoleum; die Decke behält das Material aus dem Modell
      applyFloorSurface(splitFloor(child), FLOOR_SURFACE)
    }

    // Markierbares Teil? Alle Teile des Modells teilen sich EIN Material –
    // daher bekommt es eine eigene Kopie, sonst würde alles orange.
    const group = Object.keys(HIGHLIGHT_GROUPS).find((key) => HIGHLIGHT_GROUPS[key].test(child.name))
    if (group) {
      child.material = child.material.clone()
      // Boxen dunkelgrau und matt: Das Material im Modell ist voll metallisch – Metall ohne
      // Umgebung zum Spiegeln zeigt seine Farbe kaum und wirkt fast schwarz.
      if (group === 'speaker') {
        child.material.color.copy(SPEAKER_COLOR)
        child.material.metalness = 0
      }
      // Bodenplatte in Teppich-Optik – vor baseColor unten, damit das Leuchten
      // (Highlights) von dieser Farbe aus ein- und ausblendet
      if (group === 'floor') applyFloorSurface(child.material, PLATE_SURFACE)
      parts.set(child, {
        group,
        material: child.material,
        baseColor: child.material.color.clone(),
        level: 0, // aktuelle Leuchtstärke 0…1
        hover: 0, // aktuelle Hover-Stärke 0…1
        focus: 0, // Anteil an der Surround-Einspielung 0…1
        dim: 1, // Dimmung gerade nicht spielender Boxen (1 = ungedimmt)
      })
    }

    const positions = child.geometry.attributes.position
    for (let i = 0; i < positions.count; i++) {
      v.fromBufferAttribute(positions, i).applyMatrix4(child.matrixWorld).sub(center)
      points.push({ r: Math.hypot(v.x, v.z), y: v.y })
    }
  })

  // Augenpunkt im Raum: Mitte der Grundfläche, EYE_HEIGHT über dem Boden
  // (relativ zur Modellmitte, also in den Koordinaten des Drehtellers)
  const roomBox = new Box3().setFromObject(room)
  const roomCenter = roomBox.getCenter(new Vector3())
  const eye = new Vector3(roomCenter.x, roomBox.min.y + EYE_HEIGHT, roomCenter.z).sub(center)

  // Bodenplatte + ihre Ruheposition (für die Vibration beim Video)
  const plate = [...parts].find(([, part]) => part.group === 'floor')?.[0] ?? null
  const plateRest = plate ? plate.position.clone() : null

  return {
    model,
    center,
    offset: model.position.clone().sub(center),
    points: outerPoints(points), // nur die äußere Hülle – gleiche Kamera, viel weniger Rechnen
    parts,
    room,
    wallMaterial,
    roomBox,
    roomCenter,
    eye,
    plate,
    plateRest,
  }
}
