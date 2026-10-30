// =============================================================================
// ScreenVideo.jsx – Wiedergabe des Videos auf den Leinwänden (taktile Wahrnehmung)
//
// Das Video selbst lädt und zeigt Screens wie ein Bild (zuerst als Standbild).
// Hier: Abspielen/Anhalten per Button (Store), Zeitplan des laufenden Videos
// (vibrateFrom → Vibration + Szenen-Sound, stopAt → anhalten), Ende melden und
// beim Verlassen zurück aufs Standbild.
//
// Ein Klick ist nötig: Browser spielen Video mit Ton erst nach einer Nutzeraktion
// (Play-Button). Beim ersten Abspielen wird der Ton über die Web Audio API
// geleitet, damit der Bass gemessen werden kann (connectVideoAudio – geht pro
// <video> nur einmal, daher dort zwischengespeichert).
//
// videoState (Ref, geteilt mit der Vibrationsmessung in ModelView):
//   video, texture, analyser  laufendes Video, seine Textur und der Bass-Analyser
//   sound, soundToken         Szenen-Sound (z.B. Raketenstart)
//   running                   Video läuft im Vibrations-Zeitfenster (pro Bild gesetzt)
// =============================================================================

import { useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { sceneEntry } from '../config/scenes.js'
import { connectVideoAudio, playSoundClip, preloadSound } from '../spatialSound.js'
import { selectProjection, selectVideoPlaying, useStore } from '../store/useStore.js'
import { FRAME_ORDER } from './frameOrder.js'
import { loadProjection } from './lib/projections.js'
import { useModel } from './useModel.js'

// Video auf das Standbild zurücksetzen (nach dem Ende oder beim Verlassen)
function resetVideo(texture) {
  const { entry } = texture.userData
  texture.image.pause()
  texture.image.currentTime = entry.poster ?? entry.start ?? 0
  useStore.getState().setVideoAtPoster(true)
}

// Video abspielen – vom Standbild aus zuerst an den eigentlichen Anfang springen,
// nach einer Pause einfach weiterlaufen lassen. Beim Neustart beginnt auch die
// Vibration von vorn (rumbling = false → wird bei vibrateFrom erneut gemeldet).
function playVideo(texture) {
  const { entry } = texture.userData
  if (useStore.getState().videoAtPoster) {
    texture.image.currentTime = entry.start ?? 0
    useStore.setState({ videoAtPoster: false, rumbling: false })
  }
  return texture.image.play()
}

// Zeitplan des laufenden Videos prüfen (pro Bild aufgerufen):
//   ab vibrateFrom → Vibration an; beim ersten Mal onRumble melden (setzt rumbling im
//                    Store → App startet den Einflug)
//   ab stopAt      → Video anhalten und onStop melden (App: Rückflug); das nächste
//                    Abspielen beginnt wieder am Anfang
// Rückgabe: ob gerade vibriert werden soll.
function videoTimeline(texture, onRumble, onStop) {
  const { entry } = texture.userData
  const video = texture.image
  if (video.paused) return false
  if (entry.stopAt !== undefined && video.currentTime >= entry.stopAt) {
    video.pause()
    useStore.getState().setVideoAtPoster(true)
    onStop?.()
    return false
  }
  const rumbling = video.currentTime >= (entry.vibrateFrom ?? entry.start ?? 0)
  if (rumbling && !useStore.getState().rumbling) {
    onRumble?.(true)
  }
  return rumbling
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

export default function ScreenVideo({ videoState }) {
  const { wallMaterial } = useModel()
  const projection = useStore(selectProjection)
  const videoPlaying = useStore(selectVideoPlaying)
  // Video zu Ende / Vibration hat begonnen – beides wird in den Store geschrieben
  const videoEnded = useStore((s) => s.videoEnded)
  const setRumbling = useStore((s) => s.setRumbling)

  // Video abspielen / anhalten (Button in der Bedienleiste)
  useEffect(() => {
    const entry = sceneEntry(projection)
    if (entry?.type !== 'video') return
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
          videoEnded()
        }
        playVideo(texture).catch(() => videoEnded())
      } else {
        video.pause()
        stopSceneSound(state) // Pause/Ende: Szenen-Sound sanft ausblenden
      }
    })
    return () => {
      cancelled = true
    }
  }, [projection, videoPlaying, wallMaterial, videoEnded, videoState])

  // Szene/Abschnitt verlassen → Video anhalten und auf das Standbild zurücksetzen
  useEffect(() => {
    const entry = sceneEntry(projection)
    if (entry?.type !== 'video') return
    const state = videoState.current
    return () => {
      state.video = null
      state.texture = null
      state.analyser = null
      stopSceneSound(state)
      loadProjection(entry, wallMaterial.userData).then(resetVideo)
    }
  }, [projection, wallMaterial, videoState])

  // Pro Bild, vor der Vibrationsmessung (siehe frameOrder.js): Zeitplan prüfen.
  // Vibriert wird nur im Zeitfenster vibrateFrom … stopAt. Beginnt die Vibration,
  // startet auch der Szenen-Sound (z.B. Raketenstart).
  useFrame(() => {
    const vid = videoState.current
    const onRumble = (active) => {
      setRumbling(active)
      if (active) startSceneSound(vid, vid.texture.userData.entry)
    }
    vid.running = vid.texture ? videoTimeline(vid.texture, onRumble, videoEnded) : false
  }, FRAME_ORDER.video)

  return null
}
