// =============================================================================
// projections.js – Bilder und Videos für die Leinwände laden
// (einmal pro Datei, danach aus dem Zwischenspeicher).
//
// aspects = Seitenverhältnisse der Wände und ihre Geometrie (vom Wand-Material,
// siehe splitWalls): aspect (3 Wände als Streifen), wallAspect (eine Wand), geometry.
// =============================================================================

import { SRGBColorSpace, TextureLoader, VideoTexture } from 'three'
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

// Schräge (anisotrope) Filterung macht die Seitenwände beim schrägen Blick schärfer.
// ABER: Manche Grafiktreiber (beobachtet: Chrome, Intel UHD Graphics 620, Direct3D 11)
// zeichnen ein Bild im sRGB-Format mit Bildstufen (Mipmaps) und schräger Filterung
// schwarz bzw. abgedunkelt, wenn es nur wenig verkleinert dargestellt wird – das
// betrifft kleine Bilder (z.B. Lavendel, 2000 px) auf der Rückwand, besonders im
// kleinen Fenster. Große Panoramen (8192 px) werden stärker verkleinert und sind
// nicht betroffen. Deshalb: schräge Filterung nur für große Bilder.
const ANISOTROPY = 8 // Stärke der schrägen Filterung für große Bilder
const ANISOTROPY_MIN_WIDTH = 4096 // ab dieser Bildbreite (px); kleinere Bilder ohne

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
            // schärfer bei schrägem Blick auf die Seitenwände – nur große Bilder (siehe oben)
            texture.anisotropy = texture.image.width >= ANISOTROPY_MIN_WIDTH ? ANISOTROPY : 1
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
