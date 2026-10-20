// =============================================================================
// ModelView.jsx – 3D-Szene mit dem Modell des Raums
//
// Verwendet React Three Fiber (@react-three/fiber): Damit lässt sich Three.js
// (3D-Bibliothek für den Browser) wie normale React-Komponenten schreiben.
// drei (@react-three/drei) liefert fertige Helfer wie useGLTF.
// =============================================================================

import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Billboard, useGLTF } from '@react-three/drei'
import {
  AdditiveBlending,
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from 'three'
import { audioAllowed, onAudioUnlock, playMovingSound, playSpatialSound } from './spatialSound.js'
import { directionFromAngles, speakerWeights } from './phantomSource.js'

// Pfad zur Modell-Datei. Dateien im Ordner "public" sind direkt unter "/" erreichbar,
// public/assets/3D_MIR.glb also unter /assets/3D_MIR.glb
const MODEL_PATH = '/assets/3D_MIR.glb'
// Sounds (liegen in public/sound/)
const SPEAKER_SOUND = '/sound/ElevenLabs_Alert_beep_notification.mp3' // Klick auf eine Box
const SURROUND_SOUND = '/sound/mir_soundsystem.wav' // Rundum-Einspielung beim Betreten

// ---------- Kamera-Ansichten (per sections.js, Feld view) ----------
// elevation = Höhenwinkel der Kamera über der Waagerechten
// turn      = Drehung des Modells, damit die gewünschte Seite zur Kamera zeigt.
//             Die Kamera schaut immer aus Richtung (1, ·, 1) – für den Blick durch
//             die offene Raumseite (z = −2) wird das Modell daher um −135° gedreht.
// Die Entfernung berechnet fitCamera automatisch.
const VIEWS = {
  default: { elevation: Math.asin(1 / Math.sqrt(3)), turn: 0 }, // schräg von oben (ca. 35°)
  front: { elevation: MathUtils.degToRad(10), turn: (-3 * Math.PI) / 4 }, // frontal in den Raum
  // frontal, leicht von unten: Kamera unter Deckenhöhe, damit man die Beamer
  // sieht (sie hängen knapp unter der Decke und wären von oben verdeckt)
  frontLow: { elevation: MathUtils.degToRad(-5), turn: (-3 * Math.PI) / 4 },
}
// Drehgeschwindigkeit in Radiant pro Sekunde (0.25 ≈ eine Umdrehung in 25 s)
const ROTATION_SPEED = 0.25
const BASE_FOV = 50 // Sichtwinkel der Kamera von außen (Grad)

// ---------- Im Raum stehen (Klick auf den schwebenden Button, per sections.js walkIn) ----------
const EYE_HEIGHT = 1.6 // Augenhöhe im Raum in Metern über dem Boden (auch Höhe des Buttons)
const IMMERSIVE_FOV = 75 // weiterer Sichtwinkel im Raum (Grad)
const LOOK_SPEED = 0.0025 // Drehung des Blicks pro Pixel Mausbewegung (Radiant)
const MAX_PITCH = MathUtils.degToRad(80) // so weit kann man nach oben/unten schauen
const ORB_COLOR = '#f79a4b' // Orange wie der Titel
const UP = new Vector3(0, 1, 0)
// Anteil der Fläche, die das Modell maximal ausfüllt (0.96 = 2 % Rand je Seite)
const SCREEN_FILL = 0.96

// ---------- Halbdurchlässige Wände ----------
const ROOM_MESH = 'MIR' // Name des Raum-Objekts (Wände, Boden, Decke) in der .glb-Datei
const WALL_OPACITY = 0.25 // Deckkraft der Wände, wenn sie durchlässig sind (0 = unsichtbar)
const WALL_MATERIAL = 1 // Index des Wand-Materials innerhalb des Raum-Objekts

// ---------- Szenen auf den Leinwänden (per sections.js, Feld projection) ----------
// Panoramabild, das über alle drei Wände läuft (liegt in public/scenes/).
const PROJECTIONS = {
  forest: '/scenes/forest.jpg', // Bergsee-Panorama (Unsplash, Rafael Peier), auf 8192 px verkleinert
}
// Ist das Bild höher als die Leinwand, wird oben/unten abgeschnitten. Welcher Teil
// bleibt? 0 = unterer Bildrand, 0.5 = Mitte, 1 = oberer Bildrand
const PROJECTION_ALIGN = 0.5

// ---------- Hue Lights (Lichtleisten über den Leinwänden, per sections.js hueLights) ----------
// Die Leisten werfen die Farben vom oberen Bildrand an die Decke ("Ambilight").
const HUE_SAMPLES = 24 // Farbpunkte entlang aller 3 Wände (8 pro Wand)
const HUE_BAND = 0.15 // oberster Anteil des sichtbaren Bildes, aus dem die Farben stammen
const HUE_GLOW_WIDTH = 1.1 // wie weit der Lichtschein von der Wand in den Raum reicht (m)
const HUE_SATURATION = 1.3 // Farben etwas satter als im Bild – wirkt wie LED-Licht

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

// ---------- Surround-Einspielung (Sound wandert im Kreis) ----------
// Start links (−90°), dann über vorne nach rechts, hinten herum zurück nach links.
// Azimut: 0 = vorne, positiv = im Uhrzeigersinn (rechts).
const SURROUND_START = -Math.PI / 2
const SURROUND_ROUNDS = 2 // Anzahl Umrundungen während der Sounddatei (11 s)
const SURROUND_ELEVATION = 0 // Ohrhöhe – hier hängt der untere Lautsprecherring
const FOCUS_DIM = 0.25 // Leuchtstärke gerade nicht spielender Lautsprecher (spielende = 1)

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
  camera.fov = BASE_FOV // falls der Raum-Modus den Sichtwinkel verändert hatte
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
function listenerFrame(camera) {
  const forward = new Vector3(-camera.position.x, 0, -camera.position.z).normalize()
  const right = new Vector3(-forward.z, 0, forward.x)
  return { forward, right }
}
function soundDirection(mesh, camera) {
  const p = new Box3().setFromObject(mesh).getCenter(new Vector3()) // Box-Mitte (Raummitte = 0,0,0)
  const { forward, right } = listenerFrame(camera)
  return { x: p.dot(right), y: p.y, z: -p.dot(forward) }
}

// Lautsprecher für die Surround-Einspielung: alle Boxen außer dem Subwoofer
// (tiefe Töne lassen sich kaum orten), mit Position relativ zum Hörer.
function directionalSpeakers(parts, camera) {
  const list = []
  for (const [mesh, part] of parts) {
    if (part.group !== 'speaker' || /subwoofer/i.test(mesh.name)) continue
    list.push({ key: mesh, ...soundDirection(mesh, camera) })
  }
  return list
}

// Surround: Welche Lautsprecher spielen bei Fortschritt progress (0 … 1) wie laut?
// Die Quelle wandert als Phantomquelle (siehe phantomSource.js) SURROUND_ROUNDS-mal im Kreis.
// Rückgabe: Map Mesh → Anteil. Wird für Ton UND Leuchten genutzt → beides synchron.
function surroundWeights(speakers, progress) {
  const dirs = speakers.map(({ key, x, y, z }) => {
    const length = Math.hypot(x, y, z)
    return { key, dir: { x: x / length, y: y / length, z: z / length } }
  })
  const azimuth = SURROUND_START + progress * 2 * Math.PI * SURROUND_ROUNDS
  return speakerWeights(directionFromAngles(azimuth, SURROUND_ELEVATION), dirs)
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
  wallMaterial.userData.baseColor = wallMaterial.color.clone() // Wandfarbe ohne Bild
  wallMaterial.userData.aspect = mapWallUVs(geometry) // Seitenverhältnis der 3 Wände zusammen
  wallMaterial.userData.show = 0 // Sichtbarkeit des Bildes 0…1
  mesh.geometry = geometry
  mesh.material = [mesh.material, wallMaterial]
  return wallMaterial
}

// Bildkoordinaten (UV) der Wände so setzen, als wären die drei Wände zu einem
// langen Streifen aufgeklappt – wie man sie von innen sieht (Blick zur Rückwand):
//
//   | linke Wand (x max) | Rückwand (z max) | rechte Wand (x min) |
//   u = 0 ──────────────────────────────────────────────────── u = 1
//
// u = Position entlang des Streifens, v = Höhe (0 = Boden, 1 = Decke).
// An den Ecken stoßen die Bildteile genau aneinander → durchgehendes Panorama.
// Jede Wand hat eigene Eckpunkte, daher bekommt jede Wand ihren eigenen Ausschnitt.
// Rückgabe: Seitenverhältnis des Streifens (Gesamtbreite / Höhe).
function mapWallUVs(geometry) {
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox
  const side = max.z - min.z // Länge einer Seitenwand
  const back = max.x - min.x // Länge der Rückwand
  const height = max.y - min.y
  const total = 2 * side + back
  const pos = geometry.attributes.position
  const index = geometry.index.array
  const uv = new Float32Array(pos.count * 2)
  const eps = 0.01

  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i], index[i + 1], index[i + 2]]
    // Zu welcher Wand gehört das Dreieck? Alle Ecken liegen auf derselben Wandebene.
    const on = (axis, value) => corners.every((k) => Math.abs(pos[`get${axis}`](k) - value) < eps)
    const wall = on('X', max.x) ? 'left' : on('Z', max.z) ? 'back' : on('X', min.x) ? 'right' : null
    if (!wall) continue // Boden/Decke

    for (const k of corners) {
      const x = pos.getX(k), z = pos.getZ(k)
      const along =
        wall === 'left' ? z - min.z // von der offenen Seite nach hinten
        : wall === 'back' ? side + (max.x - x) // von links nach rechts
        : side + back + (max.z - z) // von hinten zur offenen Seite
      uv[2 * k] = along / total
      uv[2 * k + 1] = (pos.getY(k) - min.y) / height
    }
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  return total / height
}

// Panoramabild laden (einmal pro Datei) und so zuschneiden, dass es den Streifen
// ohne Verzerrung füllt: Ist das Bild "höher" als der Streifen, wird oben/unten
// abgeschnitten (PROJECTION_ALIGN), sonst links/rechts (mittig).
const projectionCache = new Map()
function loadProjection(url, aspect) {
  if (!projectionCache.has(url)) {
    projectionCache.set(
      url,
      new TextureLoader().loadAsync(url).then((texture) => {
        texture.colorSpace = SRGBColorSpace // Farben wie im Original
        texture.anisotropy = 8 // schärfer bei schrägem Blick auf die Seitenwände
        const imageAspect = texture.image.width / texture.image.height
        if (imageAspect < aspect) {
          const part = imageAspect / aspect // sichtbarer Anteil der Bildhöhe
          texture.repeat.set(1, part)
          texture.offset.set(0, (1 - part) * PROJECTION_ALIGN)
        } else {
          const part = aspect / imageAspect // sichtbarer Anteil der Bildbreite
          texture.repeat.set(part, 1)
          texture.offset.set((1 - part) / 2, 0)
        }
        return texture
      }),
    )
  }
  return projectionCache.get(url)
}

// Kamera für "im Raum stehen": weicher Flug von der Außenansicht (outside) zur
// Augenhöhe im Raum (eye). k = Fortschritt 0 (außen) … 1 (innen).
// Blickrichtung innen aus yaw (links/rechts) und pitch (hoch/runter); das Blickziel
// wandert dabei von der Raummitte (Außenansicht) zum Punkt vor den Augen.
function applyImmersiveCamera(camera, outside, eye, look, k) {
  const e = k * k * (3 - 2 * k) // "smoothstep": sanft anfahren und abbremsen
  const dir = new Vector3(
    Math.sin(look.yaw) * Math.cos(look.pitch),
    Math.sin(look.pitch),
    Math.cos(look.yaw) * Math.cos(look.pitch),
  )
  camera.position.lerpVectors(outside, eye, e)
  camera.lookAt(new Vector3().lerpVectors(new Vector3(), eye.clone().add(dir), e))
  camera.fov = MathUtils.lerp(BASE_FOV, IMMERSIVE_FOV, e)
  camera.near = 0.05
  camera.updateProjectionMatrix()
}

// Schwebender Button: dauerhaft pulsieren (Größe + Lichtring), beim Hovern etwas
// größer; weich ein-/ausblenden (sichtbar nur in walkIn-Abschnitten, nicht im Raum)
function animateOrb(orb, halo, position, visible, hovered, time, delta) {
  const data = orb.userData
  data.show = MathUtils.damp(data.show ?? 0, visible ? 1 : 0, 5, delta)
  data.hover = MathUtils.damp(data.hover ?? 0, hovered ? 1 : 0, 10, delta)
  const pulse = Math.sin(time * 3) // −1 … 1, ca. 2 s pro Puls
  orb.position.copy(position)
  orb.scale.setScalar(data.show * (1 + 0.08 * pulse + 0.15 * data.hover))
  orb.visible = data.show > 0.01
  halo.opacity = (0.3 + 0.15 * pulse) * data.show
}

// Helligkeit der Markierung (0 = aus, 1 = voll) für die Zeit t seit Betreten
// des Abschnitts: Kosinus-Welle 0→1→0 …, nach dem letzten Hochpulsen bleibt sie bei 1.
function pulseLevel(t) {
  const end = (PULSE_COUNT - 0.5) * PULSE_PERIOD // Zeitpunkt des letzten Maximums
  if (t >= end) return 1
  return 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / PULSE_PERIOD)
}

/// Leuchten pro Bild: Aktive Gruppe pulsiert 3x und bleibt dann an, andere blenden aus;
// das Teil unter der Maus wechselt weich zum kräftigeren Hover-Orange.
// Während der Surround-Einspielung (weights): Die gerade spielenden Boxen leuchten
// je nach Anteil voll im kräftigen Orange, die übrigen sind gedimmt.
// Umsetzung: Grundfarbe → schwarz, Eigenleuchten (emissive) → Orange.
// toneMapped = false, damit das Orange exakt wie im CSS-Titel erscheint.
// (Eigene Funktion außerhalb der Komponente, da Three.js-Objekte hier direkt
// verändert werden – das ist in R3F üblich, React-Regeln gelten dafür nicht.)
function animateHighlight(parts, highlight, hoveredMesh, pulse, delta, weights) {
  const maxWeight = weights ? Math.max(...weights.values()) : 1
  for (const [mesh, part] of parts) {
    const active = part.group === highlight
    const share = active && weights ? (weights.get(mesh) ?? 0) / maxWeight : 0 // Anteil 0…1
    part.level = active ? pulse : MathUtils.damp(part.level, 0, 6, delta)
    part.hover = MathUtils.damp(part.hover, active && hoveredMesh === mesh ? 1 : 0, 12, delta)
    part.focus = MathUtils.damp(part.focus, share, 10, delta)
    const dimTarget = active && weights ? FOCUS_DIM + (1 - FOCUS_DIM) * share : 1
    part.dim = MathUtils.damp(part.dim, dimTarget, 10, delta)

    const m = part.material
    m.color.copy(part.baseColor).lerp(BLACK, part.level)
    m.emissive.copy(HIGHLIGHT_COLOR).lerp(HOVER_COLOR, Math.max(part.hover, part.focus))
    m.emissiveIntensity = part.level * part.dim
    const toneMapped = part.level < 0.001 // nur ohne Leuchten normal darstellen
    if (m.toneMapped !== toneMapped) {
      m.toneMapped = toneMapped
      m.needsUpdate = true // Shader muss neu erstellt werden
    }
  }
}

// Wände weich ein-/ausblenden. Solange sie durchlässig sind, schreiben sie nicht
// in den Tiefenpuffer (depthWrite) – sonst würden sie Teile dahinter verdecken.
// Panoramabild (showImage) weich überblenden: Es wird als Eigenleuchten
// (emissiveMap) dargestellt – wie eine Projektion, unabhängig vom Licht.
// Grundfarbe → schwarz, damit nur das Bild zu sehen ist; toneMapped = false für
// unverfälschte Farben (nur solange das Bild sichtbar ist).
function animateWalls(wallMaterial, transparent, showImage, delta) {
  const target = transparent ? WALL_OPACITY : 1
  wallMaterial.opacity = MathUtils.damp(wallMaterial.opacity, target, 4, delta)
  wallMaterial.depthWrite = wallMaterial.opacity > 0.99

  const data = wallMaterial.userData
  data.show = MathUtils.damp(data.show, showImage && wallMaterial.emissiveMap ? 1 : 0, 3, delta)
  wallMaterial.color.copy(data.baseColor).lerp(BLACK, data.show)
  wallMaterial.emissiveIntensity = data.show
  const toneMapped = data.show < 0.001
  if (wallMaterial.toneMapped !== toneMapped) {
    wallMaterial.toneMapped = toneMapped
    wallMaterial.needsUpdate = true // Shader muss neu erstellt werden
  }
}

// Hue Lights: Leuchtband unter der Decke entlang der Oberkanten der 3 Wände.
// Pro Wand ein Streifen aus 3 Reihen: an der Wand (voll), knapp davor (kräftig)
// und HUE_GLOW_WIDTH weiter im Raum (ausgeblendet) → weicher Lichtschein.
// Farben pro Eckpunkt (Vertex Colors mit Transparenz), benachbarte Farben gehen
// fließend ineinander über. Additive Mischung: Licht addiert sich wie echtes Licht.
// Die Wände laufen in derselben Reihenfolge wie das Panorama (siehe mapWallUVs),
// jeder Eckpunkt merkt sich, welcher Farbpunkt (0 … HUE_SAMPLES) zu ihm gehört.
function createHueGlow(geometry) {
  const { min, max } = geometry.boundingBox
  const side = max.z - min.z
  const back = max.x - min.x
  const total = 2 * side + back
  const y = max.y - 0.01 // knapp unter der Decke (sonst flimmern Decke und Licht)
  const rows = [
    { inset: 0, alpha: 1 },
    { inset: 0.06, alpha: 0.8 },
    { inset: HUE_GLOW_WIDTH, alpha: 0 },
  ]
  // Wände: Start-/Endpunkt an der Oberkante, Richtung in den Raum, Startposition im Panorama
  const walls = [
    { from: [max.x, min.z], to: [max.x, max.z], inward: [-1, 0], start: 0 },
    { from: [max.x, max.z], to: [min.x, max.z], inward: [0, -1], start: side },
    { from: [min.x, max.z], to: [min.x, min.z], inward: [1, 0], start: side + back },
  ]
  const segments = HUE_SAMPLES / walls.length

  const positions = [], alphas = [], sampleIndex = [], indices = []
  for (const wall of walls) {
    const first = positions.length / 3
    const length = Math.hypot(wall.to[0] - wall.from[0], wall.to[1] - wall.from[1])
    for (let s = 0; s <= segments; s++) {
      const t = s / segments
      const ex = MathUtils.lerp(wall.from[0], wall.to[0], t)
      const ez = MathUtils.lerp(wall.from[1], wall.to[1], t)
      const sample = Math.round(((wall.start + t * length) / total) * HUE_SAMPLES)
      for (const row of rows) {
        positions.push(ex + wall.inward[0] * row.inset, y, ez + wall.inward[1] * row.inset)
        alphas.push(row.alpha)
        sampleIndex.push(sample)
      }
    }
    // je zwei Dreiecke zwischen benachbarten Reihen/Segmenten
    for (let s = 0; s < segments; s++) {
      for (let r = 0; r < rows.length - 1; r++) {
        const a = first + s * rows.length + r
        const b = a + rows.length
        indices.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
  }

  const glowGeometry = new BufferGeometry()
  glowGeometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  glowGeometry.setAttribute('color', new BufferAttribute(new Float32Array((positions.length / 3) * 4), 4))
  glowGeometry.setIndex(indices)
  const material = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0, // eingeblendet wird in animateHue
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: DoubleSide,
  })
  const glow = new Mesh(glowGeometry, material)
  glow.userData = { alphas, sampleIndex, hasColors: false }
  glow.raycast = () => {} // Licht soll keine Klicks abfangen
  return glow
}

// Farben der Hue Lights aus dem Panoramabild berechnen: Für jeden Farbpunkt die
// Durchschnittsfarbe im obersten Streifen (HUE_BAND) des SICHTBAREN Bildausschnitts
// (Zuschnitt aus loadProjection beachtet). Danach auf LED-Helligkeit bringen:
// Farbton bleibt, Sättigung etwas höher, Helligkeit einheitlich.
// Ergebnis wird am Bild gespeichert → jede Szene wird nur einmal ausgewertet.
function hueColorsFor(texture) {
  if (texture.userData.hueColors) return texture.userData.hueColors
  const image = texture.image
  const width = 512 // verkleinert auswerten – reicht für Durchschnittsfarben
  const height = Math.round((image.height * width) / image.width)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.drawImage(image, 0, 0, width, height)
  const data = context.getImageData(0, 0, width, height).data

  const { offset, repeat } = texture
  const top = Math.floor((1 - (offset.y + repeat.y)) * height) // Oberkante des sichtbaren Bereichs
  const bandHeight = Math.max(1, Math.round(repeat.y * height * HUE_BAND))
  const colors = []
  for (let i = 0; i <= HUE_SAMPLES; i++) {
    const half = 0.5 / HUE_SAMPLES
    const x0 = Math.floor((offset.x + Math.max(0, i / HUE_SAMPLES - half) * repeat.x) * width)
    const x1 = Math.max(x0 + 1, Math.ceil((offset.x + Math.min(1, i / HUE_SAMPLES + half) * repeat.x) * width))
    let r = 0, g = 0, b = 0, n = 0
    for (let y = top; y < top + bandHeight; y++) {
      for (let x = x0; x < x1; x++) {
        const k = (y * width + x) * 4
        r += data[k]
        g += data[k + 1]
        b += data[k + 2]
        n++
      }
    }
    const color = new Color().setRGB(r / n / 255, g / n / 255, b / n / 255, SRGBColorSpace)
    const hsl = {}
    color.getHSL(hsl)
    colors.push(color.setHSL(hsl.h, Math.min(1, hsl.s * HUE_SATURATION), 0.5))
  }
  texture.userData.hueColors = colors
  return colors
}

// Berechnete Farben in das Leuchtband schreiben (Farbe × Transparenz der Reihe)
function setHueColors(glow, colors) {
  const attribute = glow.geometry.attributes.color
  const { alphas, sampleIndex } = glow.userData
  for (let v = 0; v < alphas.length; v++) {
    const c = colors[sampleIndex[v]]
    attribute.setXYZW(v, c.r, c.g, c.b, alphas[v])
  }
  attribute.needsUpdate = true
  glow.userData.hasColors = true
}

// Hue Lights weich ein-/ausblenden (nur wenn schon Farben berechnet sind)
function animateHue(glow, on, delta) {
  const target = on && glow.userData.hasColors ? 1 : 0
  glow.material.opacity = MathUtils.damp(glow.material.opacity, target, 3, delta)
  glow.visible = glow.material.opacity > 0.005
}

// Geladenes Panoramabild auf das Wand-Material legen (zunächst unsichtbar,
// eingeblendet wird in animateWalls)
function setProjection(wallMaterial, texture) {
  if (wallMaterial.emissiveMap === texture) return
  wallMaterial.emissiveMap = texture
  wallMaterial.emissive.set('white')
  wallMaterial.needsUpdate = true
}

// Surround-Einspielung starten. Ablauf (state.status):
//   'waiting' – Abschnitt betreten, Kamera fährt noch in Position
//   'blocked' – Browser erlaubt noch keinen Ton (bisher nur gescrollt, nie geklickt)
//               → startet automatisch beim ersten Klick/Tastendruck irgendwo
//   'loading' – Sounddatei wird geladen
//   'playing' – Sound wandert im Kreis, Boxen leuchten mit
//   'done'    – fertig, Boxen einzeln anklickbar
// token: wird bei jedem Start/Verlassen erhöht – ein verspätet geladener Sound
// eines alten Durchlaufs erkennt so, dass er nicht mehr gebraucht wird.
function startSurround(state, parts, camera, onChange) {
  if (!audioAllowed()) {
    state.status = 'blocked'
    onChange?.('blocked')
    state.unsubscribe = onAudioUnlock(() => {
      if (state.status === 'blocked') startSurround(state, parts, camera, onChange)
    })
    return
  }
  const token = ++state.token
  const speakers = directionalSpeakers(parts, camera) // Positionen bei fester Frontalansicht
  state.speakers = speakers
  state.status = 'loading'
  playMovingSound(SURROUND_SOUND, speakers, (progress) => surroundWeights(speakers, progress)).then((handle) => {
    if (token !== state.token) return handle.stop()
    state.handle = handle
    state.status = 'playing'
    onChange?.('playing')
  })
}

//eigene Komponente
// rotate           = true → Modell dreht sich langsam um die eigene (senkrechte) Achse
// view             = Kamera-Ansicht aus VIEWS ('default' oder 'front')
// highlight        = Name einer HIGHLIGHT_GROUPS-Gruppe (z.B. 'speaker') → diese Teile leuchten
// transparentWalls = true → Wände werden halbdurchlässig
// surround         = true → beim Betreten Surround-Einspielung (siehe startSurround)
// onSurroundChange = meldet den Ablauf-Status an die App (für Hinweise)
// projection       = Name eines Bildes aus PROJECTIONS (z.B. 'forest') → auf den Leinwänden
// walkIn           = true → schwebender Button in der Raummitte (Klick = im Raum stehen)
// immersive        = true → Kamera steht im Raum, Maus steuert den Blick
// onImmersiveChange= meldet Betreten (true) / Verlassen (false, z.B. per Esc) an die App
// hueLights        = true → Lichtleisten über den Leinwänden leuchten in den Bildfarben
function MIR({
  hueLights,
  rotate,
  view,
  highlight,
  transparentWalls,
  surround,
  onSurroundChange,
  projection,
  walkIn,
  immersive,
  onImmersiveChange,
}) {
  //laden der Datei – useGLTF lädt die .glb-Datei und liefert u.a. die "scene"
  //(alle Objekte des Modells). Das Ergebnis wird zwischengespeichert.
  const { scene } = useGLTF(MODEL_PATH)
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size) // Größe der Zeichenfläche in Pixeln
  const turntable = useRef() // "Drehteller", auf dem das Modell steht
  const hoveredPart = useRef(null) // Teil unter dem Mauszeiger
  const highlightStart = useRef(null) // Zeitpunkt, ab dem gepulst wird
  const surroundState = useRef({ status: 'idle', token: 0, handle: null, speakers: null })
  // Kamera-Zustand: aktueller Höhenwinkel, wofür zuletzt eingepasst wurde, Außenposition
  const cameraState = useRef({ elevation: VIEWS.default.elevation, fittedFor: null, outside: new Vector3() })
  // Im Raum: Fortschritt des Kameraflugs k (0 = außen … 1 = innen) und Blickrichtung
  const immersion = useRef({ k: 0, yaw: 0, pitch: 0 })
  const gl = useThree((state) => state.gl) // Renderer – gl.domElement ist das <canvas>
  const orb = useRef() // schwebender Button
  const orbHalo = useRef() // Material des Lichtrings um den Button
  const orbHovered = useRef(false)

  // Einmalig nach dem Laden vorbereiten (useMemo = nur neu rechnen, wenn sich scene ändert):
  //  - Kopie des Modells, damit wir es frei verschieben können
  //  - Mittelpunkt bestimmen → Modell wird so verschoben, dass es um seine Mitte dreht
  //  - alle Eckpunkte als (Abstand zur Drehachse r, Höhe y) für fitCamera sammeln
  //  - markierbare Teile (HIGHLIGHT_GROUPS) finden und vorbereiten
  //  - Wände des Raums mit eigenem (durchlässig schaltbarem) Material versehen
  const { model, offset, points, parts, room, wallMaterial, eye, hueGlow } = useMemo(() => {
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

    // Hue Lights als Kind des Raums: bewegen/drehen sich automatisch mit
    // (erst nach traverse anhängen, sonst würde traverse sie mit durchlaufen)
    const hueGlow = createHueGlow(room.geometry)
    room.add(hueGlow)

    // Augenpunkt im Raum: Mitte der Grundfläche, EYE_HEIGHT über dem Boden
    // (relativ zur Modellmitte, also in den Koordinaten des Drehtellers)
    const roomBox = new Box3().setFromObject(room)
    const roomCenter = roomBox.getCenter(new Vector3())
    const eye = new Vector3(roomCenter.x, roomBox.min.y + EYE_HEIGHT, roomCenter.z).sub(center)

    return { model, offset: model.position.clone().sub(center), points, parts, room, wallMaterial, eye, hueGlow }
  }, [scene])

  // Abschnitt gewechselt → Puls neu starten (Startzeit setzt useFrame) und Hover zurücksetzen
  useEffect(() => {
    highlightStart.current = null
    hoveredPart.current = null
    document.body.style.cursor = ''
  }, [highlight])

  // Panoramabild für die Leinwände laden, sobald ein Abschnitt eines anzeigt.
  // (Erst bei Bedarf geladen, damit die Seite am Anfang schneller startet.)
  useEffect(() => {
    const url = PROJECTIONS[projection]
    if (!url || !wallMaterial) return
    let cancelled = false
    loadProjection(url, wallMaterial.userData.aspect).then((texture) => {
      if (cancelled) return
      setProjection(wallMaterial, texture)
      setHueColors(hueGlow, hueColorsFor(texture)) // Lichtfarben passend zur Szene
    })
    return () => {
      cancelled = true
    }
  }, [projection, wallMaterial, hueGlow])

  // Abschnitt mit Surround betreten → warten, bis die Kamera steht (Start in useFrame).
  // Abschnitt verlassen → Sound sanft ausblenden und alles zurücksetzen.
  useEffect(() => {
    if (!surround) return
    const state = surroundState.current
    state.status = 'waiting'
    onSurroundChange?.('waiting')
    return () => {
      state.token++
      state.unsubscribe?.() // nicht mehr auf den ersten Klick warten
      state.handle?.stop()
      state.handle = null
      state.status = 'idle'
      onSurroundChange?.('idle')
    }
  }, [surround, onSurroundChange])

  // Im Raum: Mausbewegung dreht den Blick. Esc (bzw. Verlust des Pointer Locks,
  // den der Browser bei Esc selbst aufhebt) beendet die Ansicht.
  // Pointer Lock = Mauszeiger verschwindet, Bewegungen werden unbegrenzt gemeldet
  // → man kann sich komplett umdrehen. Ohne Lock funktioniert es eingeschränkt auch.
  useEffect(() => {
    if (!immersive) return
    const canvas = gl.domElement
    const look = immersion.current
    // Start-Blickrichtung: von der Außenkamera aus in den Raum hinein
    const outside = cameraState.current.outside
    look.yaw = Math.atan2(-outside.x, -outside.z)
    look.pitch = 0

    const exit = () => onImmersiveChange?.(false)
    const onMove = (e) => {
      look.yaw -= e.movementX * LOOK_SPEED
      look.pitch = MathUtils.clamp(look.pitch - e.movementY * LOOK_SPEED, -MAX_PITCH, MAX_PITCH)
    }
    const onKey = (e) => e.key === 'Escape' && exit()
    const onLockChange = () => document.pointerLockElement !== canvas && exit()

    window.addEventListener('mousemove', onMove)
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerlockchange', onLockChange)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerlockchange', onLockChange)
      if (document.pointerLockElement === canvas) document.exitPointerLock()
    }
  }, [immersive, gl, onImmersiveChange])

  // Klick auf den schwebenden Button: Maus "einfangen" (muss direkt im Klick
  // passieren, sonst erlaubt der Browser es nicht) und Raum-Ansicht starten
  // (Three.js prüft bei Klicks nicht, ob ein Objekt sichtbar ist – daher fragen
  // die Handler selbst ab, ob der Button gerade aktiv ist.)
  const enterRoom = (e) => {
    if (!walkIn || immersive) return
    e.stopPropagation()
    orbHovered.current = false
    document.body.style.cursor = ''
    gl.domElement.requestPointerLock?.()?.catch?.(() => {}) // falls nicht erlaubt: ohne Lock weiter
    onImmersiveChange?.(true)
  }
  const onOrbMove = (e) => {
    if (!walkIn || immersive) return
    e.stopPropagation() // Objekte dahinter (Wände) bekommen das Ereignis nicht
    if (!orbHovered.current) {
      orbHovered.current = true
      document.body.style.cursor = 'pointer'
    }
  }
  const onOrbOut = () => {
    orbHovered.current = false
    document.body.style.cursor = ''
  }

  // useFrame läuft bei jedem Bild (~60x pro Sekunde); delta = Sekunden seit dem letzten Bild.
  useFrame((state, delta) => {
    const target = VIEWS[view] ?? VIEWS.default

    // Drehung: automatisch → Winkel stetig erhöhen. Sonst weich zur Ansicht
    // (target.turn) gleiten – über den kürzesten Weg, ganze Umdrehungen
    // werden dabei ignoriert (damp = gedämpfte Annäherung).
    const t = turntable.current
    let turnSettled = false
    if (rotate) {
      t.rotation.y += delta * ROTATION_SPEED
    } else {
      const fullTurn = Math.PI * 2
      const goal = target.turn + Math.round((t.rotation.y - target.turn) / fullTurn) * fullTurn
      t.rotation.y = MathUtils.damp(t.rotation.y, goal, 2, delta)
      turnSettled = Math.abs(t.rotation.y - goal) < 0.01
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
      cam.outside.copy(camera.position) // Außenposition merken (Start/Ziel des Raum-Flugs)
      cam.fittedFor = key
    }

    // Im Raum stehen: Kamera weich zwischen Außenansicht und Augenhöhe bewegen.
    // Der Augenpunkt dreht mit dem Modell (Drehteller) mit.
    const eyeWorld = eye.clone().applyAxisAngle(UP, t.rotation.y)
    const imm = immersion.current
    imm.k = MathUtils.damp(imm.k, immersive ? 1 : 0, 2.5, delta)
    if (imm.k > 0.001) {
      applyImmersiveCamera(camera, cam.outside, eyeWorld, imm, imm.k)
      imm.active = true
    } else if (imm.active) {
      imm.active = false // wieder ganz draußen → normale Kamera wiederherstellen
      imm.k = 0
      cam.fittedFor = null
    }

    // Schwebender Button in der Raummitte (nur sichtbar, solange man draußen ist)
    animateOrb(orb.current, orbHalo.current, eyeWorld, walkIn && !immersive, orbHovered.current, state.clock.elapsedTime, delta)

    if (wallMaterial) animateWalls(wallMaterial, transparentWalls, Boolean(projection), delta)
    animateHue(hueGlow, hueLights && Boolean(projection), delta)

    // Surround: starten, sobald die Kamera in Position ist; während des Abspielens
    // aus dem Fortschritt berechnen, welche Boxen gerade spielen (gleiche Rechnung
    // wie für den Ton → Leuchten und Klang sind synchron).
    const surr = surroundState.current
    if (surr.status === 'waiting' && turnSettled && cam.elevation === target.elevation) {
      startSurround(surr, parts, camera, onSurroundChange)
    }
    let weights = null
    if (surr.status === 'playing') {
      const progress = surr.handle.progress()
      if (progress >= 1) {
        surr.status = 'done'
        onSurroundChange?.('done')
      } else {
        weights = surroundWeights(surr.speakers, progress)
      }
    }

    // Leuchten der markierten Teile aktualisieren (siehe animateHighlight)
    if (highlight && highlightStart.current === null) highlightStart.current = state.clock.elapsedTime
    const pulse = highlight ? pulseLevel(state.clock.elapsedTime - highlightStart.current) : 0
    animateHighlight(parts, highlight, hoveredPart.current, pulse, delta, weights)
  })

  // Boxen sind anklickbar, außer während die Surround-Einspielung lädt/läuft
  const clickable = () => !['loading', 'playing'].includes(surroundState.current.status)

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
    // Hover-Effekt nur bei anklickbaren Teilen (Lautsprecher) – Beamer leuchten nur
    const hit = part && part.group === highlight && part.group === 'speaker' && clickable() ? object : null
    if (hoveredPart.current !== hit) {
      hoveredPart.current = hit
      document.body.style.cursor = hit ? 'pointer' : ''
    }
  }
  const onPointerOut = () => {
    hoveredPart.current = null
    document.body.style.cursor = ''
  }

  // Klick auf einen leuchtenden Lautsprecher: Beep aus dessen Richtung
  // (relativ zur Kameraansicht, siehe soundDirection) abspielen.
  const onClick = (e) => {
    e.stopPropagation()
    const object = frontHit(e)
    const part = parts.get(object)
    if (part && part.group === highlight && part.group === 'speaker' && clickable()) {
      playSpatialSound(SPEAKER_SOUND, soundDirection(object, camera))
    }
  }

  //Ausgabe als 3DObjekt – <primitive> hängt ein fertiges Three.js-Objekt in die Szene.
  //Die äußere group dreht sich, das Modell darin ist auf die Drehachse zentriert.
  //Der schwebende Button liegt außerhalb; seine Position setzt animateOrb.
  //Billboard: dreht die Scheibe immer zur Kamera → wirkt aus jedem Winkel rund.
  //depthWrite false: halbdurchlässig, verdeckt nichts dahinter.
  return (
    <>
      <group ref={turntable} onPointerMove={onPointerMove} onPointerOut={onPointerOut} onClick={onClick}>
        <primitive object={model} position={offset} />
      </group>
      <Billboard ref={orb} visible={false} onClick={enterRoom} onPointerMove={onOrbMove} onPointerOut={onOrbOut}>
        <mesh renderOrder={10}>
          <circleGeometry args={[0.36, 48]} />
          <meshBasicMaterial ref={orbHalo} color={ORB_COLOR} transparent opacity={0.3} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh renderOrder={11}>
          <circleGeometry args={[0.2, 48]} />
          <meshBasicMaterial color={ORB_COLOR} transparent opacity={0.85} depthWrite={false} toneMapped={false} />
        </mesh>
      </Billboard>
    </>
  )
}

export default function ModelView({
  rotate = false,
  view = 'default',
  highlight = null,
  transparentWalls = false,
  surround = false,
  onSurroundChange,
  projection = null,
  walkIn = false,
  immersive = false,
  onImmersiveChange,
  hueLights = false,
}) {
  return (
    // Canvas = die Zeichenfläche. Position der Kamera setzt fitCamera;
    // fov = Sichtwinkel in Grad. Der Hintergrund ist durchsichtig.
    <Canvas camera={{ fov: BASE_FOV }}>
      {/* Licht: ambientLight hellt alles gleichmäßig auf,
          directionalLight wirkt wie Sonnenlicht aus einer Richtung */}
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 5, 5]} intensity={1} />

      {/* Suspense: Solange das Modell noch lädt, wird fallback angezeigt
          (hier: nichts). Ist es geladen, erscheint es automatisch. */}
      <Suspense fallback={null}>
        <MIR
          rotate={rotate}
          view={view}
          highlight={highlight}
          transparentWalls={transparentWalls}
          surround={surround}
          onSurroundChange={onSurroundChange}
          projection={projection}
          walkIn={walkIn}
          immersive={immersive}
          onImmersiveChange={onImmersiveChange}
          hueLights={hueLights}
        />
      </Suspense>
    </Canvas>
  )
}

// Startet das Laden der Modell-Datei schon beim Import dieser Datei –
// so ist das Modell schneller sichtbar.
useGLTF.preload(MODEL_PATH)
