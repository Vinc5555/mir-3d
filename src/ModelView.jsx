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
  Group,
  Mesh,
  RingGeometry,
  MeshBasicMaterial,
  CanvasTexture,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  VideoTexture,
} from 'three'
import { sceneEntry } from './scenes.js'
import {
  audioAllowed,
  bassLevel,
  connectVideoAudio,
  onAudioUnlock,
  playMovingSound,
  playSoundClip,
  playSpatialSound,
  preloadSound,
} from './spatialSound.js'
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
  // frontal, etwas höher: Blick auf die Bodenplatte. Nicht viel steiler möglich –
  // sonst verdeckt die Decke den hinteren Teil des Bodens (Blick durch die offene Seite)
  frontHigh: { elevation: MathUtils.degToRad(25), turn: (-3 * Math.PI) / 4 },
  scentview: { elevation: MathUtils.degToRad(5), turn: (-3 * Math.PI) / 4, zoom: 1.3 },

}
// Drehgeschwindigkeit in Radiant pro Sekunde (0.25 ≈ eine Umdrehung in 25 s)
const ROTATION_SPEED = 0.25
const BASE_FOV = 50 // Sichtwinkel der Kamera von außen (Grad)

// ---------- Im Raum stehen (Klick auf den schwebenden Button, per sections.js walkIn) ----------
const EYE_HEIGHT = 1.6 // Augenhöhe im Raum in Metern über dem Boden (auch Höhe des Buttons)
const IMMERSIVE_FOV = 75 // weiterer Sichtwinkel im Raum (Grad)
const FLY_DURATION = 3.5 // Dauer des Ein-/Ausflugs in Sekunden
const LOOK_SPEED = 0.0025 // Drehung des Blicks pro Pixel Mausbewegung (Radiant)
const MAX_PITCH = MathUtils.degToRad(80) // so weit kann man nach oben/unten schauen
const ORB_COLOR = '#f79a4b' // Orange wie der Titel
const UP = new Vector3(0, 1, 0)
const ORIGIN = new Vector3() // Ruheposition des Drehtellers
// Anteil der Fläche, die das Modell maximal ausfüllt (0.96 = 2 % Rand je Seite)
const SCREEN_FILL = 0.96

// ---------- Raumlicht (z.B. warm/kalt in der Abfolge nach dem Raketenvideo) ----------
// Farbiges Licht in der Raummitte unter der Decke; färbt Boden, Decke und Platte.
// Die Leinwand-Bilder werden zusätzlich leicht in dieser Farbe getönt.
const ROOM_LIGHT_INTENSITY = 5 // Helligkeit des farbigen Raumlichts
const ROOM_LIGHT_HEIGHT = 2.2 // Höhe der Lichtquelle über dem Boden (m)
const SCREEN_TINT = 0 // wie stark die Bilder getönt werden (0 = gar nicht, 1 = ganz)
// Farb-Overlay im Raum (Wärme/Kälte): halbdurchsichtige Farbschicht auf Wänden, Boden
// und Decke mit Verlauf von oben nach unten – wie eine Wärmebild-Darstellung
const CLIMATE_OPACITY = 0.45 // Deckkraft des Overlays (0 = unsichtbar, 1 = deckend)
const CLIMATE_FADE = 1.2 // wie schnell es ein-/ausblendet (kleiner = langsamer)
const IMAGE_FADE_IN = 1.5 // wie schnell Bilder auf den Leinwänden einblenden (kleiner = langsamer)
const WHITE = new Color('white')

// ---------- Halbdurchlässige Wände ----------
const ROOM_MESH = 'MIR' // Name des Raum-Objekts (Wände, Boden, Decke) in der .glb-Datei
const WALL_OPACITY = 0.25 // Deckkraft der Wände, wenn sie durchlässig sind (0 = unsichtbar)
const WALL_MATERIAL = 1 // Index des Wand-Materials innerhalb des Raum-Objekts

// ---------- Szenen auf den Leinwänden (per sections.js, Feld projections) ----------
// Welche Bilder/Videos es gibt, steht in scenes.js (PROJECTIONS).
// Ist das Bild höher als die Leinwand, wird oben/unten abgeschnitten. Welcher Teil
// bleibt? 0 = unterer Bildrand, 0.5 = Mitte, 1 = oberer Bildrand
const PROJECTION_ALIGN = 0.5

// ---------- Video mit vibrierender Bodenplatte (taktile Wahrnehmung) ----------
// Automatische Basserkennung: Die Tonspur wird live ausgewertet (tiefe Frequenzen
// bis ca. 150 Hz). Starker Bass → Bodenplatte wackelt und leuchtet kräftiger –
// wie die Körperschallwandler im echten MIR, die vom Bass angesteuert werden.
const BASS_THRESHOLD = 0.45 // ab diesem Basspegel (0…1) beginnt die Vibration
const PLATE_SHAKE = 0.05 // max. Auslenkung der Bodenplatte in Metern (bewusst übertrieben)
const ROOM_SHAKE = 0.012 // leichtes Mitwackeln des ganzen Raums in Metern
const CAMERA_SHAKE = 0.012 // Zittern der Kamera im Raum (Drehwinkel in Radiant)
const VIDEO_BASE_SHAKE = 0.5 // Grundvibration, solange das Video läuft (0…1); Bass/Ruckeln verstärken
const SHAKE_FADE_OUT = 3.5 // wie schnell die Vibration nach dem Video ausklingt (kleiner = langsamer, 1.2 ≈ 3 s)
// Wellen: orange Rahmen, die sich von der Bodenplatte nach außen ausbreiten und verblassen
const RIPPLE_COUNT = 3 // gleichzeitig sichtbare Wellen
const RIPPLE_PERIOD = 1.4 // Sekunden, bis sich eine Welle ganz ausgebreitet hat
const RIPPLE_GROWTH = 1.7 // Endgröße relativ zur Platte (1.7 = 70 % größer)
// Ruckeln im Bild: Das Video wird pro Bild verkleinert mit dem vorherigen verglichen.
// Verschiebt sich das Bild ruckartig um MOTION_FULL Pixel (bei 192 px Breite),
// wackelt die Platte voll. Ruhige Kameraschwenks werden herausgerechnet.
const MOTION_FULL = 2.5
const PROBE_WIDTH = 192 // Auflösung der Bewegungsmessung (Höhe passend zum Video)
const PROBE_MAX_SHIFT = 8 // größte gesuchte Verschiebung in Pixeln
// Ablauf beim Abspielen: so lange sieht man von außen die Platte wackeln,
// dann fliegt die Kamera in den Raum (Wert in App.jsx: VIDEO_FLY_IN_DELAY)

// ---------- Hue Lights (Lichtleisten über den Leinwänden, per sections.js hueLights) ----------
// Die Leisten werfen die Farben vom oberen Bildrand an die Decke ("Ambilight").
const HUE_SAMPLES = 24 // Farbpunkte entlang aller 3 Wände (8 pro Wand)
const HUE_BAND = 0.15 // oberster Anteil des sichtbaren Bildes, aus dem die Farben stammen
const HUE_GLOW_WIDTH = 1 // wie weit der Lichtschein von der Wand in den Raum reicht (m)
const HUE_SATURATION = 1.3 // Farben etwas satter als im Bild – wirkt wie LED-Licht

// ---------- Hervorheben von Modellteilen (z.B. Lautsprecher) ----------
// Gruppen von Modellteilen, die per sections.js (Feld highlight) markiert
// werden können. Erkannt werden sie am Objektnamen aus der .glb-Datei.
const HIGHLIGHT_GROUPS = {
  speaker: /^(speaker|subwoofer)/i, // speaker1 … speaker9, speaker1.001 …, Subwoofer
  beamer: /^beamer/i, // Beamer_links / _mitte / _rechts
  floor: /^bodenplatte/i, // Bodenplatte (taktile Wahrnehmung)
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
function fitCamera(camera, aspect, points, elevation, zoom = 1) {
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

  camera.position.copy(dir).multiplyScalar(distance / zoom)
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
  // Seitenverhältnisse: aspect = 3 Wände zusammen, wallAspect = eine Wand
  Object.assign(wallMaterial.userData, mapWallUVs(geometry))
  wallMaterial.userData.geometry = geometry // für Video-Layouts, die eigene UVs brauchen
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
//
// Zweiter UV-Satz "uv1": läuft auf JEDER Wand einzeln von 0 bis 1 – damit kann
// ein Video auf allen drei Wänden gleichzeitig vollständig gezeigt werden
// (Textur mit channel = 1 nutzt uv1 statt uv).
// Rückgabe: { aspect: Seitenverhältnis des Streifens, wallAspect: einer Wand }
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
  const uv1 = new Float32Array(pos.count * 2)
  const wallOf = new Int8Array(pos.count).fill(-1) // je Eckpunkt: 0 links, 1 Rückwand, 2 rechts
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
      const v = (pos.getY(k) - min.y) / height
      const wallLength = wall === 'back' ? back : side
      const wallStart = wall === 'left' ? 0 : wall === 'back' ? side : side + back
      uv[2 * k] = along / total
      uv[2 * k + 1] = v
      uv1[2 * k] = (along - wallStart) / wallLength
      uv1[2 * k + 1] = v
      wallOf[k] = wall === 'left' ? 0 : wall === 'back' ? 1 : 2
    }
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  geometry.setAttribute('uv1', new BufferAttribute(uv1, 2))
  geometry.setAttribute('uv2', new BufferAttribute(new Float32Array(pos.count * 2), 2)) // für Video-Layout 'center'
  geometry.userData.wallOf = wallOf
  return { aspect: total / height, wallAspect: side / height }
}

// Ausschnitt so wählen, dass die Textur eine Fläche mit Seitenverhältnis target
// ohne Verzerrung füllt: Ist sie "höher", wird oben/unten abgeschnitten
// (PROJECTION_ALIGN), sonst links/rechts (mittig).
function cropToAspect(texture, sourceAspect, target) {
  if (sourceAspect < target) {
    const part = sourceAspect / target // sichtbarer Anteil der Höhe
    texture.repeat.set(1, part)
    texture.offset.set(0, (1 - part) * PROJECTION_ALIGN)
  } else {
    const part = target / sourceAspect // sichtbarer Anteil der Breite
    texture.repeat.set(part, 1)
    texture.offset.set((1 - part) / 2, 0)
  }
}

// Layout 'center': Video auf der Rückwand, Seitenwände zeigen den Randstreifen.
// Eigener UV-Satz "uv2" (Textur mit channel = 2):
//   Rückwand    – das Video, links/rechts so weit beschnitten, dass es ohne
//                 Verzerrung passt (margin = abgeschnittener Anteil je Seite)
//   Seitenwände – genau dieser abgeschnittene Rand (mind. MIN_EDGE breit), in die
//                 Breite gezogen. An der Ecke schließt er nahtlos an die Rückwand an.
const MIN_EDGE = 0.04 // Mindestbreite des Randstreifens (Anteil der Videobreite)
function mapCenterVideoUVs(geometry, videoAspect, wallAspect) {
  const { wallOf } = geometry.userData // je Eckpunkt: 0 = links, 1 = Rückwand, 2 = rechts
  const uv1 = geometry.attributes.uv1 // läuft auf jeder Wand von 0 bis 1
  const margin = Math.max(0, (1 - wallAspect / videoAspect) / 2)
  const edge = Math.max(margin, MIN_EDGE)
  // Ist das Video "höher" als die Wand, oben/unten gleichmäßig beschneiden
  const vPart = Math.min(1, videoAspect / wallAspect)
  const uv2 = new Float32Array(uv1.count * 2)
  for (let k = 0; k < uv1.count; k++) {
    const local = uv1.getX(k)
    const u =
      wallOf[k] === 0 ? margin - edge + local * edge // links: Rand bis zur Ecke
      : wallOf[k] === 1 ? margin + local * (1 - 2 * margin) // Rückwand: das Video
      : wallOf[k] === 2 ? 1 - margin + local * edge // rechts: von der Ecke weg
      : 0
    uv2[2 * k] = MathUtils.clamp(u, 0, 1)
    uv2[2 * k + 1] = (1 - vPart) / 2 + uv1.getY(k) * vPart
  }
  geometry.setAttribute('uv2', new BufferAttribute(uv2, 2))
}

// Video als Textur vorbereiten: <video>-Element erzeugen, ggf. an den Startzeitpunkt
// springen und warten, bis das erste Bild da ist (wird dann auf den Wänden gezeigt).
function loadVideo(entry, aspects) {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    video.src = entry.src
    video.playsInline = true // auf Handys nicht ins Vollbild springen
    video.preload = 'auto'
    video.addEventListener('error', () => reject(video.error), { once: true })

    const finish = () => {
      const texture = new VideoTexture(video) // aktualisiert sich beim Abspielen selbst
      texture.colorSpace = SRGBColorSpace
      const videoAspect = video.videoWidth / video.videoHeight
      if (entry.layout === 'perWall') {
        texture.channel = 1 // uv1: ganzes Video auf jeder Wand
        cropToAspect(texture, videoAspect, aspects.wallAspect)
      } else if (entry.layout === 'center') {
        texture.channel = 2 // uv2: Video auf der Rückwand, Ränder auf den Seitenwänden
        mapCenterVideoUVs(aspects.geometry, videoAspect, aspects.wallAspect)
      } else {
        cropToAspect(texture, videoAspect, aspects.aspect) // als Panorama über alle Wände
      }
      texture.userData.entry = entry
      texture.userData.atPoster = true // steht auf dem Standbild (nicht mitten im Video)
      // Wichtig: Eine Video-Textur aktualisiert sich von selbst nur, während das Video
      // läuft. Bei einem pausierten Video (Standbild, Zurückspulen) muss das neue Bild
      // ausdrücklich hochgeladen werden – sonst bleiben die Wände schwarz.
      texture.needsUpdate = true
      video.addEventListener('seeked', () => (texture.needsUpdate = true))
      resolve(texture)
    }

    // Erst wenn ein Bild da ist, die Textur anlegen. Standbild (poster) bzw. Start > 0:
    // zuerst dorthin springen ("seeked"), sonst reicht das erste Bild ("loadeddata").
    const first = entry.poster ?? entry.start ?? 0
    if (first > 0) {
      video.addEventListener(
        'loadedmetadata',
        () => {
          video.addEventListener('seeked', finish, { once: true })
          video.currentTime = first
        },
        { once: true },
      )
    } else {
      video.addEventListener('loadeddata', finish, { once: true })
    }
  })
}

// Video auf das Standbild zurücksetzen (nach dem Ende oder beim Verlassen)
function resetVideo(texture) {
  const { entry } = texture.userData
  texture.image.pause()
  texture.image.currentTime = entry.poster ?? entry.start ?? 0
  texture.userData.atPoster = true
}

// Video abspielen – vom Standbild aus zuerst an den eigentlichen Anfang springen,
// nach einer Pause einfach weiterlaufen lassen
function playVideo(texture) {
  const { entry } = texture.userData
  if (texture.userData.atPoster) {
    texture.image.currentTime = entry.start ?? 0
    texture.userData.atPoster = false
    texture.userData.rumbleReported = false // Vibrationsbeginn neu melden
  }
  return texture.image.play()
}

// Zeitplan des laufenden Videos prüfen (pro Bild aufgerufen):
//   ab vibrateFrom → Vibration an; beim ersten Mal onRumble melden (App startet Einflug)
//   ab stopAt      → Video anhalten und onStop melden (App: Rückflug); das nächste
//                    Abspielen beginnt wieder am Anfang
// Rückgabe: ob gerade vibriert werden soll.
function videoTimeline(texture, onRumble, onStop) {
  const { entry } = texture.userData
  const video = texture.image
  if (video.paused) return false
  if (entry.stopAt !== undefined && video.currentTime >= entry.stopAt) {
    video.pause()
    texture.userData.atPoster = true
    onStop?.()
    return false
  }
  const rumbling = video.currentTime >= (entry.vibrateFrom ?? entry.start ?? 0)
  if (rumbling && !texture.userData.rumbleReported) {
    texture.userData.rumbleReported = true
    onRumble?.(true)
  }
  return rumbling
}

// Wellen um die Bodenplatte: RIPPLE_COUNT quadratische Rahmen, flach knapp über
// dem Boden. Ein Ring mit 4 Segmenten ist ein Quadrat (auf der Spitze) – um 45°
// gedreht liegt er parallel zu den Plattenkanten. Additive Mischung = leuchtet.
function createRipples(plate) {
  plate.geometry.computeBoundingBox()
  const box = plate.geometry.boundingBox
  const center = box.getCenter(new Vector3()).add(plate.position)
  const halfSide = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2
  const group = new Group()
  group.position.set(center.x, plate.position.y + box.min.y + 0.02, center.z)
  group.userData.baseScale = halfSide / Math.SQRT1_2 // Quadrat genau so groß wie die Platte
  for (let i = 0; i < RIPPLE_COUNT; i++) {
    const geometry = new RingGeometry(0.96, 1, 4, 1).rotateZ(Math.PI / 4).rotateX(-Math.PI / 2)
    const material = new MeshBasicMaterial({
      color: HIGHLIGHT_COLOR,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: DoubleSide,
    })
    const ring = new Mesh(geometry, material)
    ring.raycast = () => {} // Wellen sollen keine Klicks abfangen
    group.add(ring)
  }
  group.visible = false
  return group
}

// Wellen bewegen: Jede Welle wächst von Plattengröße auf RIPPLE_GROWTH und verblasst
// dabei; die Wellen sind zeitlich versetzt → ständiger Strom nach außen.
// Helligkeit folgt der Vibrationsstärke (level).
function animateRipples(group, level, time) {
  group.visible = level > 0.01
  if (!group.visible) return
  group.children.forEach((ring, i) => {
    const phase = (time / RIPPLE_PERIOD + i / RIPPLE_COUNT) % 1 // 0 = Start … 1 = ganz außen
    ring.scale.setScalar(group.userData.baseScale * (1 + phase * (RIPPLE_GROWTH - 1)))
    ring.material.opacity = level * (1 - phase) * 0.9
  })
}

// Ruckeln im Videobild messen (0 … 1). Pro neuem Videobild:
//   1. Bild stark verkleinert in Graustufen auslesen
//   2. Helligkeit je Zeile und je Spalte aufsummieren ("Profile")
//   3. Profil mit dem des vorigen Bildes vergleichen: Bei welcher Verschiebung
//      passen sie am besten zusammen? → Verschiebung in x und y
//   4. Gleichmäßige Bewegung (Kameraschwenk) herausrechnen – nur das Zittern zählt
function measureMotion(probe, video) {
  if (video.currentTime === probe.lastTime) return probe.value // kein neues Bild
  probe.lastTime = video.currentTime
  const width = PROBE_WIDTH
  const height = Math.round((PROBE_WIDTH * video.videoHeight) / video.videoWidth)
  if (!probe.context) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    probe.context = canvas.getContext('2d', { willReadFrequently: true })
  }
  probe.context.drawImage(video, 0, 0, width, height)
  const data = probe.context.getImageData(0, 0, width, height).data
  const rows = new Float32Array(height)
  const cols = new Float32Array(width)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const k = (y * width + x) * 4
      const light = data[k] + data[k + 1] + data[k + 2]
      rows[y] += light / width
      cols[x] += light / height
    }
  }
  if (probe.rows) {
    const dx = bestShift(probe.cols, cols)
    const dy = bestShift(probe.rows, rows)
    probe.panX = MathUtils.lerp(probe.panX ?? 0, dx, 0.15) // gleitender Durchschnitt = Schwenk
    probe.panY = MathUtils.lerp(probe.panY ?? 0, dy, 0.15)
    const jitter = Math.hypot(dx - probe.panX, dy - probe.panY)
    probe.value = MathUtils.clamp(jitter / MOTION_FULL, 0, 1)
  }
  probe.rows = rows
  probe.cols = cols
  return probe.value ?? 0
}

// Verschiebung (in Pixeln, mit Nachkommastellen), bei der Profil b am besten auf a passt
function bestShift(a, b) {
  const errors = []
  for (let s = -PROBE_MAX_SHIFT; s <= PROBE_MAX_SHIFT; s++) {
    let sum = 0, count = 0
    for (let i = PROBE_MAX_SHIFT; i < a.length - PROBE_MAX_SHIFT; i++) {
      sum += Math.abs(a[i] - b[i + s])
      count++
    }
    errors.push(sum / count)
  }
  const best = errors.indexOf(Math.min(...errors))
  // Feiner als ganze Pixel: Parabel durch den besten Wert und seine Nachbarn legen
  const [l, m, r] = [errors[best - 1], errors[best], errors[best + 1]]
  const fine = l !== undefined && r !== undefined && l + r - 2 * m > 0 ? (l - r) / (2 * (l + r - 2 * m)) : 0
  return best - PROBE_MAX_SHIFT + fine
}

// ---------- Schallwellen beim Klick auf einen Lautsprecher ----------
// Drei orange Bögen ")))" pro Klick: Sie gehen vom Lautsprecher aus, wachsen,
// öffnen sich Richtung Raummitte und verblassen – visuelles Feedback zum Beep.
const WAVE_COUNT = 3 // Bögen pro Klick
const WAVE_GAP = 0.18 // Sekunden zwischen den Bögen
const WAVE_LIFE = 1.1 // Lebensdauer eines Bogens in Sekunden
const WAVE_MAX_RADIUS = 1.4 // Endgröße eines Bogens in Metern
const WAVE_ARC = MathUtils.degToRad(110) // Öffnungswinkel eines Bogens
// Ein Ringstück um die x-Achse herum (wird pro Bogen gedreht und skaliert)
const WAVE_GEOMETRY = new RingGeometry(0.88, 1, 32, 1, -WAVE_ARC / 2, WAVE_ARC)

// Bögen für einen Klick anlegen: origin = Lautsprecher, target = Raummitte (Welt)
function spawnWaves(group, waves, origin, target, now) {
  for (let i = 0; i < WAVE_COUNT; i++) {
    const material = new MeshBasicMaterial({
      color: HIGHLIGHT_COLOR,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: DoubleSide,
    })
    const mesh = new Mesh(WAVE_GEOMETRY, material)
    mesh.raycast = () => {} // Bögen sollen keine Klicks abfangen
    mesh.renderOrder = 12
    mesh.visible = false
    group.add(mesh)
    waves.push({ mesh, origin, target, start: now + i * WAVE_GAP })
  }
}

// Bögen bewegen: Jeder Bogen dreht sich zur Kamera (wirkt aus jedem Winkel wie ")"),
// zeigt auf dem Bildschirm vom Lautsprecher Richtung Raummitte, wächst und verblasst.
// Abgelaufene Bögen werden entfernt.
function animateWaves(group, waves, camera, now) {
  for (let i = waves.length - 1; i >= 0; i--) {
    const wave = waves[i]
    const progress = (now - wave.start) / WAVE_LIFE // 0 = Start … 1 = vorbei
    if (progress >= 1) {
      group.remove(wave.mesh)
      wave.mesh.material.dispose()
      waves.splice(i, 1)
      continue
    }
    wave.mesh.visible = progress >= 0
    if (progress < 0) continue // dieser Bogen startet noch etwas später

    // Richtung auf dem Bildschirm: Lautsprecher und Raummitte projizieren
    const a = wave.origin.clone().project(camera)
    const b = wave.target.clone().project(camera)
    const angle = Math.atan2(b.y - a.y, (b.x - a.x) * camera.aspect)

    wave.mesh.position.copy(wave.origin)
    wave.mesh.quaternion.copy(camera.quaternion) // flach zur Kamera
    wave.mesh.rotateZ(angle) // Bogen öffnet sich in Richtung Raummitte
    wave.mesh.scale.setScalar(MathUtils.lerp(0.12, WAVE_MAX_RADIUS, progress))
    wave.mesh.material.opacity = (1 - progress) * 0.9
  }
}

// ---------- Duftwolke (Geruchsausgabe, Button in der App) ----------
// Viele weiche, halbdurchlässige lila "Schwaden" (Sprites = Bilder, die immer zur
// Kamera zeigen) quellen aus der Raummitte, dehnen sich aus und verblassen.
const SCENT_COLOR = '#9a6ad6' // Lila (Lavendel)
const SCENT_PUFFS = 26 // Anzahl Schwaden pro Klick
const SCENT_LIFE = 5 // Sekunden, bis eine Wolke verblasst ist
const SCENT_HEIGHT = 1.3 // Höhe der Wolkenmitte über dem Boden (m)
const SCENT_START_RADIUS = 0.3 // anfängliche Ausdehnung der Wolke (m)
const SCENT_END_RADIUS = 1.6 // Ausdehnung am Ende (m) – Raum ist 4 m breit
const SCENT_OPACITY = 0.4 // Deckkraft einer Schwade auf dem Höhepunkt

// Weicher runder Fleck (innen deckend, nach außen durchsichtig) als Bild für die
// Schwaden – einmal per Canvas gemalt und für alle wiederverwendet
let puffTexture = null
function getPuffTexture() {
  if (!puffTexture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const context = canvas.getContext('2d')
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(0.4, 'rgba(255,255,255,0.6)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 128, 128)
    puffTexture = new CanvasTexture(canvas)
  }
  return puffTexture
}

// Eine Duftwolke anlegen: SCENT_PUFFS Schwaden mit zufälliger Richtung (eher
// waagerecht als senkrecht), Größe, Drehung und leicht versetztem Start
function spawnScent(group, puffs, center, now) {
  for (let i = 0; i < SCENT_PUFFS; i++) {
    const direction = new Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.6, Math.random() - 0.5).normalize()
    const sprite = new Sprite(
      new SpriteMaterial({
        map: getPuffTexture(),
        color: SCENT_COLOR,
        transparent: true,
        opacity: 0,
        depthWrite: false, // Schwaden verdecken sich nicht gegenseitig hart
      }),
    )
    sprite.raycast = () => {} // Wolke soll keine Klicks abfangen
    sprite.visible = false
    group.add(sprite)
    puffs.push({
      sprite,
      center,
      direction,
      start: now + Math.random() * 0.5,
      size: 0.6 + Math.random() * 0.6,
      spin: (Math.random() - 0.5) * 1.5,
      distance: 0.5 + Math.random() * 0.5, // wie weit diese Schwade nach außen wandert (Anteil)
    })
  }
}

// Wolke bewegen: Schwaden quellen schnell auf und werden dann langsamer (ease-out),
// steigen leicht auf, blenden kurz ein und lange aus. Abgelaufene werden entfernt.
function animateScent(group, puffs, now) {
  for (let i = puffs.length - 1; i >= 0; i--) {
    const puff = puffs[i]
    const progress = (now - puff.start) / SCENT_LIFE // 0 = Start … 1 = verblasst
    if (progress >= 1) {
      group.remove(puff.sprite)
      puff.sprite.material.dispose()
      puffs.splice(i, 1)
      continue
    }
    puff.sprite.visible = progress >= 0
    if (progress < 0) continue

    const spread = 1 - Math.pow(1 - progress, 3) // ease-out: erst schnell, dann langsam
    const radius = MathUtils.lerp(SCENT_START_RADIUS, SCENT_END_RADIUS, spread) * puff.distance
    puff.sprite.position.copy(puff.center).addScaledVector(puff.direction, radius)
    puff.sprite.position.y += progress * 0.4 // Duft steigt leicht auf
    puff.sprite.scale.setScalar(puff.size * (1 + spread * 2.2))
    const fade = progress < 0.15 ? progress / 0.15 : (1 - progress) / 0.85 // ein- und ausblenden
    puff.sprite.material.opacity = SCENT_OPACITY * fade
    puff.sprite.material.rotation = puff.spin * progress
  }
}

// Farb-Overlay: Kopie der Raumflächen (Wände, Boden, Decke), 2 % nach innen
// versetzt (sonst flimmern Overlay und Wand), mit einer Farbe pro Eckpunkt.
// heights: Höhe jedes Eckpunkts 0 (Boden) … 1 (Decke) → Verlauf unten → oben.
function createClimateOverlay(geometry) {
  const overlayGeometry = geometry.clone()
  overlayGeometry.clearGroups() // eine Farbschicht für alle Flächen
  const { min, max } = geometry.boundingBox
  const pos = overlayGeometry.attributes.position
  const heights = new Float32Array(pos.count)
  for (let k = 0; k < pos.count; k++) heights[k] = (pos.getY(k) - min.y) / (max.y - min.y)
  overlayGeometry.setAttribute('color', new BufferAttribute(new Float32Array(pos.count * 3), 3))

  const material = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  })
  const overlay = new Mesh(overlayGeometry, material)
  const center = geometry.boundingBox.getCenter(new Vector3())
  overlay.scale.setScalar(0.98)
  overlay.position.copy(center).multiplyScalar(0.02) // um die Raummitte herum verkleinern
  overlay.renderOrder = 5 // nach den Wänden zeichnen → liegt als Schleier darüber
  overlay.raycast = () => {} // soll keine Klicks abfangen
  overlay.visible = false
  overlay.userData = { heights, top: new Color(), bottom: new Color(), level: 0 }
  return overlay
}

// Overlay pro Bild: weich ein-/ausblenden und Farben weich zur neuen Stimmung
// gleiten lassen (rot → blau); jeder Eckpunkt bekommt die Mischung je nach Höhe.
function animateClimate(overlay, climate, delta) {
  const data = overlay.userData
  if (climate) {
    if (data.level < 0.01) {
      data.top.copy(climate.top) // aus dem Nichts: gleich die richtige Farbe
      data.bottom.copy(climate.bottom)
    } else {
      const k = 1 - Math.exp(-2 * delta)
      data.top.lerp(climate.top, k)
      data.bottom.lerp(climate.bottom, k)
    }
  }
  data.level = MathUtils.damp(data.level, climate ? 1 : 0, CLIMATE_FADE, delta)
  overlay.material.opacity = data.level * CLIMATE_OPACITY
  overlay.visible = data.level > 0.005
  if (!overlay.visible) return
  const colors = overlay.geometry.attributes.color
  const mix = new Color()
  for (let k = 0; k < colors.count; k++) {
    mix.copy(data.bottom).lerp(data.top, data.heights[k])
    colors.setXYZ(k, mix.r, mix.g, mix.b)
  }
  colors.needsUpdate = true
}

// Raumlicht: an die Raummitte setzen, Helligkeit weich ein-/ausblenden und die
// Farbe weich zur Zielfarbe gleiten lassen (z.B. rot → blau)
function animateRoomLight(light, color, position, delta) {
  light.position.copy(position)
  if (color) light.color.lerp(color, 1 - Math.exp(-2 * delta))
  light.intensity = MathUtils.damp(light.intensity, color ? ROOM_LIGHT_INTENSITY : 0, 2, delta)
  light.visible = light.intensity > 0.01
}

// Zusätzlichen Szenen-Sound (scenes.js: sound) starten – mit Beginn der Vibration.
// token: Wird der Sound gestoppt, bevor er fertig geladen ist, erkennt der
// verspätete Start daran, dass er nicht mehr gebraucht wird.
function startSceneSound(state, entry) {
  stopSceneSound(state)
  if (!entry.sound) return
  const token = state.soundToken
  playSoundClip(entry.sound.src, entry.sound).then((handle) => {
    if (token !== state.soundToken) return handle.stop()
    state.sound = handle
  })
}

// Szenen-Sound vorzeitig sanft ausblenden (Pause, Abschnitt verlassen)
function stopSceneSound(state) {
  state.soundToken = (state.soundToken ?? 0) + 1
  state.sound?.stop()
  state.sound = null
}

// Kamera im Raum leicht zittern lassen (kleine zufällige Drehung)
function jitterCamera(camera, amount) {
  if (amount <= 0) return
  camera.rotateX((Math.random() - 0.5) * 2 * amount)
  camera.rotateY((Math.random() - 0.5) * 2 * amount)
}

// Bild oder Video laden (einmal pro Datei, danach aus dem Zwischenspeicher).
// Panoramabilder füllen den Streifen über alle 3 Wände ohne Verzerrung.
const projectionCache = new Map()
function loadProjection(entry, aspects) {
  if (!projectionCache.has(entry.src)) {
    const promise =
      entry.type === 'video'
        ? loadVideo(entry, aspects)
        : new TextureLoader().loadAsync(entry.src).then((texture) => {
            texture.colorSpace = SRGBColorSpace // Farben wie im Original
            texture.anisotropy = 8 // schärfer bei schrägem Blick auf die Seitenwände
            cropToAspect(texture, texture.image.width / texture.image.height, aspects.aspect)
            texture.userData.entry = entry
            return texture
          })
    projectionCache.set(entry.src, promise)
  }
  return projectionCache.get(entry.src)
}

// Vibrationsstärke: Solange das Video läuft, mindestens VIDEO_BASE_SHAKE (Dauer-
// vibration); Basspegel (über BASS_THRESHOLD) und Ruckeln im Videobild (motion)
// verstärken – der stärkste Wert gewinnt. Ohne Video: Ruhe.
// Schnell ansteigen, langsamer abklingen – wirkt wie ein nachschwingender Boden.
function updateShake(state, playing, bass, motion, delta) {
  const fromBass = MathUtils.clamp((bass - BASS_THRESHOLD) / (1 - BASS_THRESHOLD), 0, 1)
  const target = playing ? Math.max(VIDEO_BASE_SHAKE, fromBass, motion) : 0
  const fadeRate = playing ? 5 : SHAKE_FADE_OUT // nach dem Video langsam ausklingen
  state.level = target > state.level ? MathUtils.lerp(state.level, target, 0.6) : MathUtils.damp(state.level, target, fadeRate, delta)
  return state.level
}

// Objekt um seine Ruheposition zufällig zittern lassen (amount in Metern)
function shake(object, rest, amount) {
  object.position.set(
    rest.x + (Math.random() - 0.5) * 2 * amount,
    rest.y + (Math.random() - 0.5) * amount, // vertikal etwas weniger
    rest.z + (Math.random() - 0.5) * 2 * amount,
  )
}

// Kamera für "im Raum stehen": weicher Flug von der Außenansicht (outside) zur
// Augenhöhe im Raum (eye). k = Fortschritt 0 (außen) … 1 (innen).
// Blickrichtung innen aus yaw (links/rechts) und pitch (hoch/runter); das Blickziel
// wandert dabei von der Raummitte (Außenansicht) zum Punkt vor den Augen.
function applyImmersiveCamera(camera, outside, eye, look, k) {
  // "smootherstep": sehr sanft anfahren und abbremsen (keine Ruck-Kanten am Anfang/Ende)
  const e = k * k * k * (k * (6 * k - 15) + 10)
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

// Leuchten pro Bild: Aktive Gruppe pulsiert 3x und bleibt dann an, andere blenden aus;
// das Teil unter der Maus wechselt weich zum kräftigeren Hover-Orange.
// Während der Surround-Einspielung (weights): Die gerade spielenden Boxen leuchten
// je nach Anteil voll im kräftigen Orange, die übrigen sind gedimmt.
// boost (0…1): zusätzliches Aufleuchten der aktiven Gruppe, z.B. Bodenplatte bei Bass.
// Umsetzung: Grundfarbe → schwarz, Eigenleuchten (emissive) → Orange.
// toneMapped = false, damit das Orange exakt wie im CSS-Titel erscheint.
// (Eigene Funktion außerhalb der Komponente, da Three.js-Objekte hier direkt
// verändert werden – das ist in R3F üblich, React-Regeln gelten dafür nicht.)
function animateHighlight(parts, highlight, hoveredMesh, pulse, delta, weights, boost = 0) {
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
    const kick = active ? boost : 0
    m.emissive.copy(HIGHLIGHT_COLOR).lerp(HOVER_COLOR, Math.max(part.hover, part.focus, kick))
    m.emissiveIntensity = part.level * part.dim * (1 + 0.8 * kick)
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
// Szenenwechsel: Ein neu geladenes Bild wartet (pending), bis das alte ausgeblendet
// ist; dann werden Bild und Hue-Farben getauscht und das neue blendet ein.
// tint (Farbe oder null): Bild leicht in der Farbe des Raumlichts tönen (warm/kalt).
function animateWalls(wallMaterial, transparent, showImage, hueGlow, tint, delta) {
  const target = transparent ? WALL_OPACITY : 1
  wallMaterial.opacity = MathUtils.damp(wallMaterial.opacity, target, 4, delta)
  wallMaterial.depthWrite = wallMaterial.opacity > 0.99

  const data = wallMaterial.userData
  const swapping = data.pending && data.pending !== wallMaterial.emissiveMap
  if (swapping && (data.show < 0.02 || !wallMaterial.emissiveMap)) {
    setProjection(wallMaterial, data.pending)
    if (!data.pending.isVideoTexture) setHueColors(hueGlow, hueColorsFor(data.pending))
    data.pending = null
  } else if (!swapping) {
    data.pending = null
  }
  const visible = showImage && wallMaterial.emissiveMap && !data.pending
  // ausblenden zügig, einblenden langsam (IMAGE_FADE_IN)
  data.show = MathUtils.damp(data.show, visible ? 1 : 0, visible ? IMAGE_FADE_IN : 4, delta)
  wallMaterial.color.copy(data.baseColor).lerp(BLACK, data.show)
  wallMaterial.emissiveIntensity = data.show

  // Tönung: weich zur neuen Farbe gleiten bzw. ausblenden (Bild wieder neutral weiß)
  data.tintColor ??= new Color('white')
  if (tint) data.tintColor.lerp(tint, 1 - Math.exp(-3 * delta))
  data.tint = MathUtils.damp(data.tint ?? 0, tint ? 1 : 0, 3, delta)
  wallMaterial.emissive.copy(WHITE).lerp(data.tintColor, data.tint * SCREEN_TINT)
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

// Hue Lights weich ein-/ausblenden (nur wenn schon Farben berechnet sind).
// target = Helligkeit im eingeschalteten Zustand. Zusätzlich mit der Sichtbarkeit
// des Bildes (imageShow) multipliziert → beim Szenenwechsel blendet das Licht mit.
function animateHue(glow, on, imageShow, delta) {
  const data = glow.userData
  const target = on && data.hasColors ? 1 : 0
  data.level = MathUtils.damp(data.level ?? 0, target, 3, delta)
  glow.material.opacity = data.level * imageShow
  glow.visible = glow.material.opacity > 0.005
}

// Neu geladenes Panoramabild vormerken; getauscht wird in animateWalls, sobald das
// alte Bild ausgeblendet ist. Die Hue-Farben werden schon jetzt berechnet, damit
// der Tausch selbst nicht ruckelt.
function queueProjection(wallMaterial, texture) {
  if (!texture.isVideoTexture) hueColorsFor(texture) // Hue Lights gibt es nur zu Bildern
  wallMaterial.userData.pending = texture
}

// Panoramabild auf das Wand-Material legen (Ein-/Ausblenden in animateWalls)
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
// projection       = Name eines Bildes/Videos aus PROJECTIONS (scenes.js) → auf den Leinwänden
// videoPlaying     = true → Video der aktuellen Szene läuft (Bodenplatte vibriert mit dem Bass)
// onVideoEnded     = wird aufgerufen, wenn das Video zu Ende ist (oder bei stopAt anhält)
// onVideoRumble    = meldet true, sobald die Vibration beginnt (vibrateFrom erreicht),
//                    und false beim Neustart des Videos
// lookAround       = im Raum mit der Maus umherschauen (false = Blick fest nach vorne)
// scentRequest     = Zähler; jede Erhöhung lässt eine Duftwolke im Raum erscheinen
// climate          = Raumgefühl { top, bottom, light } (Farben, siehe CLIMATES in scenes.js)
//                    → Farb-Overlay mit Verlauf + farbiges Raumlicht; null = aus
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
  videoPlaying,
  onVideoEnded,
  onVideoRumble,
  lookAround,
  scentRequest,
  climate,
}) {
  // Farben des Raumgefühls als Three.js-Farben (nur neu erzeugen, wenn es sich ändert)
  const climateColors = useMemo(
    () =>
      climate
        ? { top: new Color(climate.top), bottom: new Color(climate.bottom), light: new Color(climate.light) }
        : null,
    [climate],
  )
  //laden der Datei – useGLTF lädt die .glb-Datei und liefert u.a. die "scene"
  //(alle Objekte des Modells). Das Ergebnis wird zwischengespeichert.
  const { scene } = useGLTF(MODEL_PATH)
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size) // Größe der Zeichenfläche in Pixeln
  const turntable = useRef() // "Drehteller", auf dem das Modell steht
  const hoveredPart = useRef(null) // Teil unter dem Mauszeiger
  const highlightStart = useRef(null) // Zeitpunkt, ab dem gepulst wird
  const surroundState = useRef({ status: 'idle', token: 0, handle: null, speakers: null })
  // Laufendes Video: <video>-Element, Bass-Analyser und aktuelle Vibrationsstärke
  const videoState = useRef({ video: null, analyser: null, level: 0 })
  // Kamera-Zustand: aktueller Höhenwinkel, wofür zuletzt eingepasst wurde, Außenposition
  const cameraState = useRef({ elevation: VIEWS.default.elevation, fittedFor: null, outside: new Vector3() })
  // Im Raum: Fortschritt des Kameraflugs k (0 = außen … 1 = innen) und Blickrichtung
  const immersion = useRef({ k: 0, yaw: 0, pitch: 0 })
  const gl = useThree((state) => state.gl) // Renderer – gl.domElement ist das <canvas>
  const orb = useRef() // schwebender Button
  const orbHalo = useRef() // Material des Lichtrings um den Button
  const orbHovered = useRef(false)
  const wavesGroup = useRef() // Schallwellen beim Klick auf einen Lautsprecher
  const waves = useRef([]) // aktive Bögen (siehe spawnWaves / animateWaves)
  const scentGroup = useRef() // Duftwolken
  const scentPuffs = useRef([]) // aktive Schwaden (siehe spawnScent / animateScent)
  const roomLightRef = useRef() // farbiges Raumlicht

  // Einmalig nach dem Laden vorbereiten (useMemo = nur neu rechnen, wenn sich scene ändert):
  //  - Kopie des Modells, damit wir es frei verschieben können
  //  - Mittelpunkt bestimmen → Modell wird so verschoben, dass es um seine Mitte dreht
  //  - alle Eckpunkte als (Abstand zur Drehachse r, Höhe y) für fitCamera sammeln
  //  - markierbare Teile (HIGHLIGHT_GROUPS) finden und vorbereiten
  //  - Wände des Raums mit eigenem (durchlässig schaltbarem) Material versehen
  const { model, offset, points, parts, room, wallMaterial, eye, hueGlow, plate, plateRest, ripples, screenPitch, scentCenter, lightPoint, climateOverlay } = useMemo(() => {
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
    // Farb-Overlay für Wärme/Kälte, ebenfalls als Kind des Raums
    const climateOverlay = createClimateOverlay(room.geometry)
    room.add(climateOverlay)

    // Augenpunkt im Raum: Mitte der Grundfläche, EYE_HEIGHT über dem Boden
    // (relativ zur Modellmitte, also in den Koordinaten des Drehtellers)
    const roomBox = new Box3().setFromObject(room)
    const roomCenter = roomBox.getCenter(new Vector3())
    const eye = new Vector3(roomCenter.x, roomBox.min.y + EYE_HEIGHT, roomCenter.z).sub(center)

    // Blick beim automatischen Einflug (Video): frontal, aber so weit nach unten
    // geneigt, dass die Oberkante der Rückwand (Leinwand) genau am oberen Bildrand liegt.
    // Winkel zur Oberkante (über Augenhöhe) minus halber Sichtwinkel = Neigung.
    const toTop = Math.atan2(roomBox.max.y - (roomBox.min.y + EYE_HEIGHT), roomBox.max.z - roomCenter.z)
    const screenPitch = toTop - MathUtils.degToRad(IMMERSIVE_FOV / 2)

    // Mitte der Duftwolke: Raummitte, SCENT_HEIGHT über dem Boden (Drehteller-Koordinaten)
    const scentCenter = new Vector3(roomCenter.x, roomBox.min.y + SCENT_HEIGHT, roomCenter.z).sub(center)
    // Position des Raumlichts: Raummitte, ROOM_LIGHT_HEIGHT über dem Boden
    const lightPoint = new Vector3(roomCenter.x, roomBox.min.y + ROOM_LIGHT_HEIGHT, roomCenter.z).sub(center)

    // Bodenplatte + ihre Ruheposition (für die Vibration beim Video) und die Wellen
    const plate = [...parts].find(([, part]) => part.group === 'floor')?.[0] ?? null
    const plateRest = plate ? plate.position.clone() : null
    const ripples = plate ? createRipples(plate) : null
    if (ripples) plate.parent.add(ripples) // neben (nicht an) die Platte: Wellen zittern nicht mit

    return {
      screenPitch,
      scentCenter,
      lightPoint,
      ripples,
      model,
      offset: model.position.clone().sub(center),
      points,
      parts,
      room,
      wallMaterial,
      eye,
      hueGlow,
      climateOverlay,
      plate,
      plateRest,
    }
  }, [scene])

  // Abschnitt gewechselt → Puls neu starten (Startzeit setzt useFrame) und Hover zurücksetzen
  useEffect(() => {
    highlightStart.current = null
    hoveredPart.current = null
    document.body.style.cursor = ''
  }, [highlight])

  // Bild/Video für die Leinwände laden, sobald ein Abschnitt eines anzeigt.
  // (Erst bei Bedarf geladen, damit die Seite am Anfang schneller startet.)
  useEffect(() => {
    const entry = sceneEntry(projection)
    if (!entry || !wallMaterial) return
    let cancelled = false
    loadProjection(entry, wallMaterial.userData).then((texture) => {
      if (!cancelled) queueProjection(wallMaterial, texture) // Tausch + Lichtfarben in animateWalls
    })
    // Bilder einer Abfolge nach dem Video (after) schon jetzt vorladen → später ohne Pause
    for (const step of entry.after ?? []) {
      const next = sceneEntry(step.scene)
      if (next) loadProjection(next, wallMaterial.userData)
    }
    return () => {
      cancelled = true
    }
  }, [projection, wallMaterial])

  // Video abspielen / anhalten (Button in der App). Beim ersten Abspielen wird der
  // Ton über die Web Audio API geleitet, damit der Bass gemessen werden kann.
  useEffect(() => {
    const entry = sceneEntry(projection)
    if (entry?.type !== 'video' || !wallMaterial) return
    let cancelled = false
    const state = videoState.current
    loadProjection(entry, wallMaterial.userData).then((texture) => {
      if (cancelled) return
      const video = texture.image
      state.video = video
      state.texture = texture
      if (videoPlaying) {
        state.analyser = connectVideoAudio(video)
        if (entry.sound) preloadSound(entry.sound.src) // startet später ohne Verzögerung
        video.onended = () => {
          resetVideo(texture) // zurück aufs Standbild für das nächste Mal
          onVideoEnded?.()
        }
        if (texture.userData.atPoster) onVideoRumble?.(false) // Neustart: Vibration noch nicht begonnen
        playVideo(texture).catch(() => onVideoEnded?.())
      } else {
        video.pause()
        stopSceneSound(state) // Pause/Ende: Szenen-Sound sanft ausblenden
      }
    })
    return () => {
      cancelled = true
    }
  }, [projection, videoPlaying, wallMaterial, onVideoEnded, onVideoRumble])

  // Szene/Abschnitt verlassen → Video anhalten und auf das Standbild zurücksetzen
  useEffect(() => {
    const entry = sceneEntry(projection)
    if (entry?.type !== 'video' || !wallMaterial) return
    const state = videoState.current
    return () => {
      state.video = null
      state.texture = null
      state.analyser = null
      stopSceneSound(state)
      loadProjection(entry, wallMaterial.userData).then(resetVideo)
    }
  }, [projection, wallMaterial])

  // Duft-Button geklickt (Zähler erhöht) → Duftwolke in der Raummitte erscheinen lassen.
  // Die Raummitte dreht mit dem Modell (Drehteller) mit.
  useEffect(() => {
    if (!scentRequest) return
    const center = scentCenter.clone().applyAxisAngle(UP, turntable.current.rotation.y)
    spawnScent(scentGroup.current, scentPuffs.current, center, performance.now() / 1000)
  }, [scentRequest, scentCenter])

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

  // Im Raum: Mausbewegung dreht den Blick (nur bei lookAround). Esc (bzw. Verlust
  // des Pointer Locks, den der Browser bei Esc selbst aufhebt) beendet die Ansicht.
  // Pointer Lock = Mauszeiger verschwindet, Bewegungen werden unbegrenzt gemeldet
  // → man kann sich komplett umdrehen. Ohne Lock funktioniert es eingeschränkt auch.
  // Ohne lookAround (automatischer Einflug beim Video) bleibt der Blick nach vorne.
  // Wird lookAround eingeschaltet, während man schon drin ist (z.B. Temperatur-Abfolge
  // nach dem Video), bleibt der aktuelle Blick erhalten. Ein Klick fängt dann die Maus
  // ein (Pointer Lock) – nötig, weil der Browser das nur direkt nach einem Klick erlaubt.
  useEffect(() => {
    if (!immersive) return
    const canvas = gl.domElement
    const look = immersion.current
    if (look.k < 0.01) {
      // Start-Blickrichtung (nur beim Hineinfliegen): von der Außenkamera in den Raum
      const outside = cameraState.current.outside
      look.yaw = Math.atan2(-outside.x, -outside.z)
      // frei umschauen: geradeaus; automatischer Einflug: Leinwand-Oberkante = oberer Bildrand
      look.pitch = lookAround ? 0 : screenPitch
    }

    const exit = () => onImmersiveChange?.(false)
    const onMove = (e) => {
      look.yaw -= e.movementX * LOOK_SPEED
      look.pitch = MathUtils.clamp(look.pitch - e.movementY * LOOK_SPEED, -MAX_PITCH, MAX_PITCH)
    }
    const onKey = (e) => e.key === 'Escape' && exit()
    const onLockChange = () => document.pointerLockElement !== canvas && exit()
    const onClickLock = () => {
      if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.()?.catch?.(() => {})
    }

    window.addEventListener('keydown', onKey)
    if (lookAround) {
      window.addEventListener('mousemove', onMove)
      document.addEventListener('pointerlockchange', onLockChange)
      canvas.addEventListener('click', onClickLock)
    }
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousemove', onMove)
      document.removeEventListener('pointerlockchange', onLockChange)
      canvas.removeEventListener('click', onClickLock)
      if (document.pointerLockElement === canvas) document.exitPointerLock()
    }
  }, [immersive, lookAround, gl, onImmersiveChange, screenPitch])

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

    // Höhenwinkel und Zoom weich zur Ansicht führen (Zoom: 1 = ganzes Modell, wenn
    // in der Ansicht nichts angegeben ist)
    const cam = cameraState.current
    cam.elevation = MathUtils.damp(cam.elevation, target.elevation, 2, delta)
    if (Math.abs(cam.elevation - target.elevation) < 1e-4) cam.elevation = target.elevation
    const targetZoom = target.zoom ?? 1
    cam.zoom = MathUtils.damp(cam.zoom ?? 1, targetZoom, 2, delta)
    if (Math.abs(cam.zoom - targetZoom) < 1e-4) cam.zoom = targetZoom

    // Kamera nur neu einpassen, wenn sich Höhenwinkel, Zoom oder Fenstergröße geändert haben
    const aspect = size.width / size.height
    const key = `${cam.elevation}|${cam.zoom}|${aspect}`
    if (cam.fittedFor !== key) {
      fitCamera(camera, aspect, points, cam.elevation, cam.zoom)
      cam.outside.copy(camera.position) // Außenposition merken (Start/Ziel des Raum-Flugs)
      cam.fittedFor = key
    }

    // Video läuft: Ruckeln messen – aus dem Ton (Bass) und aus dem Bild (Verwacklung).
    // Bodenplatte zittert kräftig, der ganze Raum leicht mit, im Raum auch die Kamera.
    // Ohne Video stehen alle still in Ruheposition.
    const vid = videoState.current
    // Vibriert wird nur im Zeitfenster vibrateFrom … stopAt (siehe videoTimeline)
    // Beginnt die Vibration, startet auch der Szenen-Sound (z.B. Raketenstart).
    const onRumble = (active) => {
      onVideoRumble?.(active)
      if (active) startSceneSound(vid, vid.texture.userData.entry)
    }
    const running = vid.texture ? videoTimeline(vid.texture, onRumble, onVideoEnded) : false
    // Bass aus dem Videoton und aus dem Szenen-Sound – der lautere zählt
    const bass = running
      ? Math.max(vid.analyser ? bassLevel(vid.analyser) : 0, vid.sound ? bassLevel(vid.sound.analyser) : 0)
      : 0
    const motion = running ? measureMotion((vid.probe ??= {}), vid.video) : 0
    const rumble = updateShake(vid, running, bass, motion, delta)
    if (plate) shake(plate, plateRest, PLATE_SHAKE * rumble)
    shake(t, ORIGIN, ROOM_SHAKE * rumble)
    if (ripples) animateRipples(ripples, rumble, state.clock.elapsedTime)

    // Im Raum stehen: Kamera weich zwischen Außenansicht und Augenhöhe bewegen.
    // Der Augenpunkt dreht mit dem Modell (Drehteller) mit.
    // k läuft gleichmäßig in FLY_DURATION Sekunden von 0 nach 1 (bzw. zurück);
    // die sanfte Beschleunigung/Bremsung macht applyImmersiveCamera.
    const eyeWorld = eye.clone().applyAxisAngle(UP, t.rotation.y)
    const imm = immersion.current
    const step = delta / FLY_DURATION
    imm.k = immersive ? Math.min(1, imm.k + step) : Math.max(0, imm.k - step)
    if (imm.k > 0.001) {
      applyImmersiveCamera(camera, cam.outside, eyeWorld, imm, imm.k)
      jitterCamera(camera, CAMERA_SHAKE * rumble * imm.k) // Ruckler auch im Blick
      imm.active = true
    } else if (imm.active) {
      imm.active = false // wieder ganz draußen → normale Kamera wiederherstellen
      imm.k = 0
      cam.fittedFor = null
    }

    // Schwebender Button in der Raummitte (nur sichtbar, solange man draußen ist)
    animateOrb(orb.current, orbHalo.current, eyeWorld, walkIn && !immersive, orbHovered.current, state.clock.elapsedTime, delta)

    // Bild/Video auf den Leinwänden erst einblenden, wenn das Hervorheben (3x Pulsieren)
    // vorbei ist – erst die Platte/Beamer, dann die Leinwand
    if (highlight && highlightStart.current === null) highlightStart.current = state.clock.elapsedTime
    const sinceHighlight = highlight ? state.clock.elapsedTime - highlightStart.current : Infinity
    const highlightDone = sinceHighlight >= (PULSE_COUNT - 0.5) * PULSE_PERIOD
    const showProjection = Boolean(projection) && highlightDone
    if (wallMaterial) animateWalls(wallMaterial, transparentWalls, showProjection, hueGlow, climateColors?.light ?? null, delta)

    // Farbiges Raumlicht (warm/kalt) – Position dreht mit dem Modell mit
    animateRoomLight(roomLightRef.current, climateColors?.light ?? null, lightPoint.clone().applyAxisAngle(UP, t.rotation.y), delta)
    // Farb-Overlay (Wärme/Kälte) auf Wänden, Boden und Decke
    animateClimate(climateOverlay, climateColors, delta)
    animateHue(hueGlow, hueLights && Boolean(projection), wallMaterial?.userData.show ?? 0, delta)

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
    const pulse = highlight ? pulseLevel(sinceHighlight) : 0
    animateHighlight(parts, highlight, hoveredPart.current, pulse, delta, weights, rumble)

    // Schallwellen der angeklickten Lautsprecher (gleiche Zeitbasis wie beim Anlegen)
    animateWaves(wavesGroup.current, waves.current, camera, performance.now() / 1000)
    animateScent(scentGroup.current, scentPuffs.current, performance.now() / 1000)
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
  // (relativ zur Kameraansicht, siehe soundDirection) abspielen und Schallwellen
  // vom Lautsprecher in Richtung Raummitte (Augenhöhe) aussenden.
  const onClick = (e) => {
    e.stopPropagation()
    const object = frontHit(e)
    const part = parts.get(object)
    if (part && part.group === highlight && part.group === 'speaker' && clickable()) {
      playSpatialSound(SPEAKER_SOUND, soundDirection(object, camera))
      const origin = new Box3().setFromObject(object).getCenter(new Vector3())
      const roomCenter = eye.clone().applyAxisAngle(UP, turntable.current.rotation.y)
      spawnWaves(wavesGroup.current, waves.current, origin, roomCenter, performance.now() / 1000)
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
      <group ref={wavesGroup} />
      <group ref={scentGroup} />
      {/* Farbiges Raumlicht: decay 0 = wird mit der Entfernung nicht schwächer */}
      <pointLight ref={roomLightRef} intensity={0} decay={0} visible={false} />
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
  videoPlaying = false,
  onVideoEnded,
  onVideoRumble,
  lookAround = true,
  scentRequest = 0,
  climate = null,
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
          videoPlaying={videoPlaying}
          lookAround={lookAround}
          scentRequest={scentRequest}
          climate={climate}
          onVideoEnded={onVideoEnded}
          onVideoRumble={onVideoRumble}
          hueLights={hueLights}
        />
      </Suspense>
    </Canvas>
  )
}

// Startet das Laden der Modell-Datei schon beim Import dieser Datei –
// so ist das Modell schneller sichtbar.
useGLTF.preload(MODEL_PATH)
