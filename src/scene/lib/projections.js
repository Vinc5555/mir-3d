// =============================================================================
// projections.js – Bilder und Videos für die Leinwände laden
// (einmal pro Datei, danach aus dem Zwischenspeicher).
//
// aspects = Seitenverhältnisse der Wände und ihre Geometrie (vom Wand-Material,
// siehe splitWalls): aspect (3 Wände als Streifen), wallAspect (eine Wand), geometry.
// =============================================================================

import { LinearFilter, SRGBColorSpace, TextureLoader, VideoTexture } from 'three'
import { useStore } from '../../store/useStore.js'
import { cropToAspect, mapCenterVideoUVs } from './wallMapping.js'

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
      useStore.getState().setVideoAtPoster(true) // steht auf dem Standbild (nicht mitten im Video)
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

// Kleine Bilder OHNE verkleinerte Bildstufen (Mipmaps) und ohne schräge Filterung.
// Grund: Manche Grafiktreiber (beobachtet: Chrome, Intel UHD Graphics 620, Direct3D 11)
// berechnen die Bildstufen eines sRGB-Bildes fehlerhaft, wenn es nur wenig verkleinert
// gezeichnet wird – kleine Bilder (z.B. Lavendel, 2000 px) erscheinen auf der Rückwand
// dunkel bis schwarz (je kleiner das Fenster, desto dunkler), teils mit schwarzen
// Rändern an den Seitenwänden. Der Fehler tritt nicht immer gleich auf; nur ohne
// Bildstufen war das Bild auf der betroffenen Grafikkarte zuverlässig richtig.
// Große Panoramen (8192 px) sind nicht betroffen und behalten Bildstufen und schräge
// Filterung – ohne Bildstufen würden sie beim starken Verkleinern flimmern.
const ANISOTROPY = 8 // Stärke der schrägen Filterung für große Bilder (schärfere Seitenwände)
const LARGE_IMAGE_WIDTH = 4096 // ab dieser Bildbreite (px) gilt ein Bild als groß

// Bild oder Video laden (einmal pro Datei, danach aus dem Zwischenspeicher).
// Panoramabilder füllen den Streifen über alle 3 Wände ohne Verzerrung.
const projectionCache = new Map()
export function loadProjection(entry, aspects) {
  if (!projectionCache.has(entry.src)) {
    const promise =
      entry.type === 'video'
        ? loadVideo(entry, aspects)
        : new TextureLoader().loadAsync(entry.src).then((texture) => {
            texture.colorSpace = SRGBColorSpace // Farben wie im Original
            if (texture.image.width >= LARGE_IMAGE_WIDTH) {
              texture.anisotropy = ANISOTROPY // schärfer bei schrägem Blick auf die Seitenwände
            } else {
              texture.generateMipmaps = false // kleine Bilder: ohne Bildstufen (siehe oben)
              texture.minFilter = LinearFilter
            }
            cropToAspect(texture, texture.image.width / texture.image.height, aspects.aspect)
            texture.userData.entry = entry
            return texture
          })
    // Scheitert das Laden, Eintrag wieder entfernen – beim nächsten Mal neuer Versuch
    promise.catch(() => projectionCache.delete(entry.src))
    projectionCache.set(entry.src, promise)
  }
  return projectionCache.get(entry.src)
}
