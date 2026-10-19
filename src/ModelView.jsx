// =============================================================================
// ModelView.jsx – 3D-Szene mit dem Modell des Raums
//
// Verwendet React Three Fiber (@react-three/fiber): Damit lässt sich Three.js
// (3D-Bibliothek für den Browser) wie normale React-Komponenten schreiben.
// drei (@react-three/drei) liefert fertige Helfer wie useGLTF.
// =============================================================================

import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Box3, Color, DoubleSide, MathUtils, Vector3 } from 'three'
import { playSpatialSound } from './spatialSound.js'

// Pfad zur Modell-Datei. Dateien im Ordner "public" sind direkt unter "/" erreichbar,
// public/assets/3D_MIR.glb also unter /assets/3D_MIR.glb
const MODEL_PATH = '/assets/3D_MIR.glb'
// Sound beim Klick auf einen Lautsprecher (liegt in public/sound/)
const SPEAKER_SOUND = '/sound/ElevenLabs_Alert_beep_notification.mp3'

// ---------- Kamera-Ansichten (per sections.js, Feld view) ----------
// elevation = Höhenwinkel der Kamera über der Waagerechten
// turn      = Drehung des Modells, damit die gewünschte Seite zur Kamera zeigt.
//             Die Kamera schaut immer aus Richtung (1, ·, 1) – für den Blick durch
//             die offene Raumseite (z = −2) wird das Modell daher um −135° gedreht.
// Die Entfernung berechnet fitCamera automatisch.
const VIEWS = {
  default: { elevation: Math.asin(1 / Math.sqrt(3)), turn: 0 }, // schräg von oben (ca. 35°)
  front: { elevation: MathUtils.degToRad(10), turn: (-3 * Math.PI) / 4 }, // frontal in den Raum
}
// Drehgeschwindigkeit in Radiant pro Sekunde (0.25 ≈ eine Umdrehung in 25 s)
const ROTATION_SPEED = 0.25
// Anteil der Fläche, die das Modell maximal ausfüllt (0.96 = 2 % Rand je Seite)
const SCREEN_FILL = 0.96

// ---------- Halbdurchlässige Wände ----------
const ROOM_MESH = 'MIR' // Name des Raum-Objekts (Wände, Boden, Decke) in der .glb-Datei
const WALL_OPACITY = 0.25 // Deckkraft der Wände, wenn sie durchlässig sind (0 = unsichtbar)
const WALL_MATERIAL = 1 // Index des Wand-Materials innerhalb des Raum-Objekts

// ---------- Hervorheben von Modellteilen (z.B. Lautsprecher) ----------
// Gruppen von Modellteilen, die per sections.js (Feld highlight) markiert
// werden können. Erkannt werden sie am Objektnamen aus der .glb-Datei.
const HIGHLIGHT_GROUPS = {
  speaker: /^(speaker|subwoofer)/i, // speaker1 … speaker9, speaker1.001 …, Subwoofer
  beamer: /^beamer/i, // für später: Beamer_links / _mitte / _rechts
}
const HIGHLIGHT_COLOR = new Color('#f79a4b') // gleiches Orange wie der Titel (--orange)
const HOVER_COLOR = new Color('#ff6a00') // kräftigeres Orange beim Hovern
const PULSE_PERIOD = 0.8 // Dauer eines Pulses in Sekunden
const PULSE_COUNT = 3 // Anzahl Pulse beim Betreten des Abschnitts
const BLACK = new Color('black')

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
function fitCamera(camera, aspect, points, elevation) {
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

  camera.position.copy(dir).multiplyScalar(distance)
  camera.lookAt(0, 0, 0)
  camera.near = distance / 100
  camera.far = distance * 10
  camera.updateProjectionMatrix()
}

// Sound-Richtung relativ zur Kameraansicht: Der Hörer steht in der Raummitte und
// schaut (waagerecht) in dieselbe Richtung wie die Kamera. Links im Bild = links
// im Ohr, Boxen auf der abgewandten Raumseite = vorne, auf der nahen Seite = hinten.
function soundDirection(mesh, camera) {
  const p = new Box3().setFromObject(mesh).getCenter(new Vector3()) // Box-Mitte (Raummitte = 0,0,0)
  const forward = new Vector3(-camera.position.x, 0, -camera.position.z).normalize()
  const right = new Vector3(-forward.z, 0, forward.x)
  return { x: p.dot(right), y: p.y, z: -p.dot(forward) }
}

// Raum-Objekt in zwei Material-Bereiche teilen: Boden/Decke (0) und Wände (1),
// damit nur die Wände durchlässig werden können. Erkannt werden Wände an ihrer
// Ausrichtung: Die Flächennormale zeigt waagerecht (y-Anteil ≈ 0).
// Three.js braucht pro Material einen zusammenhängenden Bereich ("group") –
// daher werden die Dreiecke umsortiert: erst Boden/Decke, dann Wände.
function splitWalls(mesh) {
  const geometry = mesh.geometry.clone() // Kopie, das Original bleibt unverändert
  const pos = geometry.attributes.position
  const index = geometry.index.array
  const a = new Vector3(), b = new Vector3(), c = new Vector3()
  const solid = [], walls = []
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(pos, index[i])
    b.fromBufferAttribute(pos, index[i + 1])
    c.fromBufferAttribute(pos, index[i + 2])
    const normal = b.sub(a).cross(c.sub(a)).normalize()
    ;(Math.abs(normal.y) < 0.5 ? walls : solid).push(index[i], index[i + 1], index[i + 2])
  }
  geometry.setIndex([...solid, ...walls])
  geometry.clearGroups()
  geometry.addGroup(0, solid.length, 0)
  geometry.addGroup(solid.length, walls.length, WALL_MATERIAL)

  const wallMaterial = mesh.material.clone()
  wallMaterial.transparent = true
  mesh.geometry = geometry
  mesh.material = [mesh.material, wallMaterial]
  return wallMaterial
}

// Helligkeit der Markierung (0 = aus, 1 = voll) für die Zeit t seit Betreten
// des Abschnitts: Kosinus-Welle 0→1→0 …, nach dem letzten Hochpulsen bleibt sie bei 1.
function pulseLevel(t) {
  const end = (PULSE_COUNT - 0.5) * PULSE_PERIOD // Zeitpunkt des letzten Maximums
  if (t >= end) return 1
  return 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / PULSE_PERIOD)
}

// Leuchten pro Bild: Aktive Gruppe pulsiert 3x und bleibt dann an, andere blenden aus;
// das Teil unter der Maus wechselt weich zum kräftigeren Hover-Orange.
// Umsetzung: Grundfarbe → schwarz, Eigenleuchten (emissive) → Orange.
// toneMapped = false, damit das Orange exakt wie im CSS-Titel erscheint.
// (Eigene Funktion außerhalb der Komponente, da Three.js-Objekte hier direkt
// verändert werden – das ist in R3F üblich, React-Regeln gelten dafür nicht.)
function animateHighlight(parts, highlight, hoveredMesh, pulse, delta) {
  for (const [mesh, part] of parts) {
    const active = part.group === highlight
    part.level = active ? pulse : MathUtils.damp(part.level, 0, 6, delta)
    part.hover = MathUtils.damp(part.hover, active && hoveredMesh === mesh ? 1 : 0, 12, delta)

    const m = part.material
    m.color.copy(part.baseColor).lerp(BLACK, part.level)
    m.emissive.copy(HIGHLIGHT_COLOR).lerp(HOVER_COLOR, part.hover)
    m.emissiveIntensity = part.level
    const toneMapped = part.level < 0.001 // nur ohne Leuchten normal darstellen
    if (m.toneMapped !== toneMapped) {
      m.toneMapped = toneMapped
      m.needsUpdate = true // Shader muss neu erstellt werden
    }
  }
}

// Wände weich ein-/ausblenden. Solange sie durchlässig sind, schreiben sie nicht
// in den Tiefenpuffer (depthWrite) – sonst würden sie Teile dahinter verdecken.
function animateWalls(wallMaterial, transparent, delta) {
  const target = transparent ? WALL_OPACITY : 1
  wallMaterial.opacity = MathUtils.damp(wallMaterial.opacity, target, 4, delta)
  wallMaterial.depthWrite = wallMaterial.opacity > 0.99
}

//eigene Komponente
// rotate           = true → Modell dreht sich langsam um die eigene (senkrechte) Achse
// view             = Kamera-Ansicht aus VIEWS ('default' oder 'front')
// highlight        = Name einer HIGHLIGHT_GROUPS-Gruppe (z.B. 'speaker') → diese Teile leuchten
// transparentWalls = true → Wände werden halbdurchlässig
function MIR({ rotate, view, highlight, transparentWalls }) {
  //laden der Datei – useGLTF lädt die .glb-Datei und liefert u.a. die "scene"
  //(alle Objekte des Modells). Das Ergebnis wird zwischengespeichert.
  const { scene } = useGLTF(MODEL_PATH)
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size) // Größe der Zeichenfläche in Pixeln
  const turntable = useRef() // "Drehteller", auf dem das Modell steht
  const hoveredPart = useRef(null) // Teil unter dem Mauszeiger
  const highlightStart = useRef(null) // Zeitpunkt, ab dem gepulst wird
  // Kamera-Zustand: aktueller Höhenwinkel + wofür zuletzt eingepasst wurde
  const cameraState = useRef({ elevation: VIEWS.default.elevation, fittedFor: null })

  // Einmalig nach dem Laden vorbereiten (useMemo = nur neu rechnen, wenn sich scene ändert):
  //  - Kopie des Modells, damit wir es frei verschieben können
  //  - Mittelpunkt bestimmen → Modell wird so verschoben, dass es um seine Mitte dreht
  //  - alle Eckpunkte als (Abstand zur Drehachse r, Höhe y) für fitCamera sammeln
  //  - markierbare Teile (HIGHLIGHT_GROUPS) finden und vorbereiten
  //  - Wände des Raums mit eigenem (durchlässig schaltbarem) Material versehen
  const { model, offset, points, parts, room, wallMaterial } = useMemo(() => {
    const model = scene.clone()
    model.updateMatrixWorld(true)
    const center = new Box3().setFromObject(model).getCenter(new Vector3())

    const points = []
    const parts = new Map() // Mesh → { group, material, level, hover }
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
      }

      // Markierbares Teil? Alle Teile des Modells teilen sich EIN Material –
      // daher bekommt es eine eigene Kopie, sonst würde alles orange.
      const group = Object.keys(HIGHLIGHT_GROUPS).find((key) => HIGHLIGHT_GROUPS[key].test(child.name))
      if (group) {
        child.material = child.material.clone()
        parts.set(child, {
          group,
          material: child.material,
          baseColor: child.material.color.clone(),
          level: 0, // aktuelle Leuchtstärke 0…1
          hover: 0, // aktuelle Hover-Stärke 0…1
        })
      }

      const positions = child.geometry.attributes.position
      for (let i = 0; i < positions.count; i++) {
        v.fromBufferAttribute(positions, i).applyMatrix4(child.matrixWorld).sub(center)
        points.push({ r: Math.hypot(v.x, v.z), y: v.y })
      }
    })

    return { model, offset: model.position.clone().sub(center), points, parts, room, wallMaterial }
  }, [scene])

  // Abschnitt gewechselt → Puls neu starten (Startzeit setzt useFrame) und Hover zurücksetzen
  useEffect(() => {
    highlightStart.current = null
    hoveredPart.current = null
    document.body.style.cursor = ''
  }, [highlight])

  // useFrame läuft bei jedem Bild (~60x pro Sekunde); delta = Sekunden seit dem letzten Bild.
  useFrame((state, delta) => {
    const target = VIEWS[view] ?? VIEWS.default

    // Drehung: automatisch → Winkel stetig erhöhen. Sonst weich zur Ansicht
    // (target.turn) gleiten – über den kürzesten Weg, ganze Umdrehungen
    // werden dabei ignoriert (damp = gedämpfte Annäherung).
    const t = turntable.current
    if (rotate) {
      t.rotation.y += delta * ROTATION_SPEED
    } else {
      const fullTurn = Math.PI * 2
      const goal = target.turn + Math.round((t.rotation.y - target.turn) / fullTurn) * fullTurn
      t.rotation.y = MathUtils.damp(t.rotation.y, goal, 2, delta)
    }

    // Höhenwinkel weich zur Ansicht führen
    const cam = cameraState.current
    cam.elevation = MathUtils.damp(cam.elevation, target.elevation, 2, delta)
    if (Math.abs(cam.elevation - target.elevation) < 1e-4) cam.elevation = target.elevation

    // Kamera nur neu einpassen, wenn sich Höhenwinkel oder Fenstergröße geändert haben
    const aspect = size.width / size.height
    const key = `${cam.elevation}|${aspect}`
    if (cam.fittedFor !== key) {
      fitCamera(camera, aspect, points, cam.elevation)
      cam.fittedFor = key
    }

    if (wallMaterial) animateWalls(wallMaterial, transparentWalls, delta)

    // Leuchten der markierten Teile aktualisieren (siehe animateHighlight)
    if (highlight && highlightStart.current === null) highlightStart.current = state.clock.elapsedTime
    const pulse = highlight ? pulseLevel(state.clock.elapsedTime - highlightStart.current) : 0
    animateHighlight(parts, highlight, hoveredPart.current, pulse, delta)
  })

  // Vorderstes getroffenes Objekt unter der Maus. Durchlässige Wände werden
  // übersprungen, damit man Lautsprecher dahinter anklicken kann.
  const frontHit = (e) =>
    e.intersections.find(
      (hit) => !(transparentWalls && hit.object === room && hit.face?.materialIndex === WALL_MATERIAL),
    )?.object

  // Hover: Nur das vorderste Objekt zählt (stopPropagation: Ereignis nur einmal
  // auswerten), damit Lautsprecher hinter festen Wänden nicht reagieren.
  const onPointerMove = (e) => {
    e.stopPropagation()
    const object = frontHit(e)
    const part = parts.get(object)
    const hit = part && part.group === highlight ? object : null
    if (hoveredPart.current !== hit) {
      hoveredPart.current = hit
      document.body.style.cursor = hit ? 'pointer' : ''
    }
  }
  const onPointerOut = () => {
    hoveredPart.current = null
    document.body.style.cursor = ''
  }

  // Klick auf einen leuchtenden Lautsprecher: Sound aus dessen Richtung
  // (relativ zur Kameraansicht, siehe soundDirection) abspielen.
  const onClick = (e) => {
    e.stopPropagation()
    const object = frontHit(e)
    const part = parts.get(object)
    if (part && part.group === highlight && part.group === 'speaker') {
      playSpatialSound(SPEAKER_SOUND, soundDirection(object, camera))
    }
  }

  //Ausgabe als 3DObjekt – <primitive> hängt ein fertiges Three.js-Objekt in die Szene.
  //Die äußere group dreht sich, das Modell darin ist auf die Drehachse zentriert.
  return (
    <group ref={turntable} onPointerMove={onPointerMove} onPointerOut={onPointerOut} onClick={onClick}>
      <primitive object={model} position={offset} />
    </group>
  )
}

export default function ModelView({ rotate = false, view = 'default', highlight = null, transparentWalls = false }) {
  return (
    // Canvas = die Zeichenfläche. Position der Kamera setzt fitCamera;
    // fov = Sichtwinkel in Grad. Der Hintergrund ist durchsichtig.
    <Canvas camera={{ fov: 50 }}>
      {/* Licht: ambientLight hellt alles gleichmäßig auf,
          directionalLight wirkt wie Sonnenlicht aus einer Richtung */}
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 5, 5]} intensity={1} />

      {/* Suspense: Solange das Modell noch lädt, wird fallback angezeigt
          (hier: nichts). Ist es geladen, erscheint es automatisch. */}
      <Suspense fallback={null}>
        <MIR rotate={rotate} view={view} highlight={highlight} transparentWalls={transparentWalls} />
      </Suspense>
    </Canvas>
  )
}

// Startet das Laden der Modell-Datei schon beim Import dieser Datei –
// so ist das Modell schneller sichtbar.
useGLTF.preload(MODEL_PATH)
