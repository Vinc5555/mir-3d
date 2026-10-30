// =============================================================================
// ScreenVideo.jsx – Wiedergabe des Videos auf den Leinwänden (taktile Wahrnehmung)
//
// Das Video selbst lädt und zeigt Screens wie ein Bild (zuerst als Standbild).
// Hier: Abspielen/Anhalten per Button (Store), Wegmarken des laufenden Videos als
// GSAP-Timeline auf der Uhr des Videos (timelines/videoSequence.js: vibrateFrom →
// Vibration + Szenen-Sound, 2 s später Einflug, stopAt → anhalten), Ende melden
// und beim Verlassen zurück aufs Standbild.
//
// Ein Klick ist nötig: Browser spielen Video mit Ton erst nach einer Nutzeraktion
// (Play-Button). Beim ersten Abspielen wird der Ton über die Web Audio API
// geleitet, damit der Bass gemessen werden kann (connectVideoAudio – geht pro
// <video> nur einmal, daher dort zwischengespeichert).
//
// videoState (Ref, geteilt mit der Vibrationsmessung in ModelView):
//   video, texture, analyser  laufendes Video, seine Textur und der Bass-Analyser
//   sound, soundToken         Szenen-Sound (z.B. Raketenstart)
//   cues                      Wegmarken-Timeline des Videos (Phase A)
//   running                   Video läuft im Vibrations-Zeitfenster (pro Bild gesetzt)
// =============================================================================

import { useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { sceneEntry } from '../config/scenes.js'
import { connectVideoAudio, playSoundClip, preloadSound } from '../spatialSound.js'
import { selectProjection, selectVideoPlaying, useStore } from '../store/useStore.js'
import { FRAME_ORDER } from './frameOrder.js'
import { fileName, projectionError, soundError } from './lib/mediaNames.js'
import { loadProjection } from './lib/projections.js'
import { createVideoCues, syncVideoCues } from '../timelines/videoSequence.js'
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

// Zusätzlichen Szenen-Sound (scenes.js: sound) starten – mit Beginn der Vibration.
// token: Wird der Sound gestoppt, bevor er fertig geladen ist, erkennt der
// verspätete Start daran, dass er nicht mehr gebraucht wird.
function startSceneSound(state, entry) {
  stopSceneSound(state)
  if (!entry.sound) return
  const token = state.soundToken
  playSoundClip(entry.sound.src, entry.sound)
    .then((handle) => {
      if (token !== state.soundToken) return handle.stop()
      state.sound = handle
    })
    .catch((error) => useStore.getState().reportMediaError(soundError(entry.sound.src), error))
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
  // Video zu Ende / Vibration hat begonnen / Einflug – wird in den Store geschrieben
  const videoEnded = useStore((s) => s.videoEnded)
  const setRumbling = useStore((s) => s.setRumbling)
  const enterRoom = useStore((s) => s.enterRoom)

  // Video abspielen / anhalten (Button in der Bedienleiste)
  useEffect(() => {
    const entry = sceneEntry(projection)
    if (entry?.type !== 'video') return
    let cancelled = false
    const state = videoState.current
    const { reportMediaError } = useStore.getState()
    loadProjection(entry, wallMaterial.userData).then((texture) => {
      if (cancelled) return
      const video = texture.image
      state.video = video
      state.texture = texture
      // Wegmarken des Videos (einmal pro Video angelegt, beim Verlassen beendet)
      state.cues ??= createVideoCues(entry, {
        // Vibration beginnt (Rakete im Bild) → auch der Szenen-Sound (z.B. Raketenstart)
        onRumble: () => {
          setRumbling(true)
          startSceneSound(state, entry)
        },
        // Nach FLY_IN_DELAY von außen zusehen: automatisch in den Raum fliegen
        // (falls man nicht schon drin ist)
        onFlyIn: () => enterRoom('cinematic'),
        // stopAt: Video anhalten; das nächste Abspielen beginnt wieder am Anfang.
        // videoEnded startet die Abfolge danach (Wüste → Winter) bzw. den Rückflug.
        onStop: () => {
          video.pause()
          useStore.getState().setVideoAtPoster(true)
          videoEnded()
        },
      })
      if (videoPlaying) {
        state.analyser = connectVideoAudio(video)
        if (entry.sound) {
          // startet später ohne Verzögerung
          preloadSound(entry.sound.src).catch((error) => reportMediaError(soundError(entry.sound.src), error))
        }
        video.onended = () => {
          resetVideo(texture) // zurück aufs Standbild für das nächste Mal
          videoEnded()
        }
        playVideo(texture).catch((error) => {
          // AbortError = Abspielen wurde durch Anhalten unterbrochen – kein Fehler
          if (error.name !== 'AbortError') reportMediaError(`Video „${fileName(entry.src)}“ konnte nicht abgespielt werden.`, error)
          videoEnded()
        })
      } else {
        video.pause()
        stopSceneSound(state) // Pause/Ende: Szenen-Sound sanft ausblenden
      }
    }, (error) => !cancelled && reportMediaError(projectionError(entry), error))
    return () => {
      cancelled = true
    }
  }, [projection, videoPlaying, wallMaterial, videoEnded, setRumbling, enterRoom, videoState])

  // Szene/Abschnitt verlassen → Video anhalten und auf das Standbild zurücksetzen
  useEffect(() => {
    const entry = sceneEntry(projection)
    if (entry?.type !== 'video') return
    const state = videoState.current
    return () => {
      state.cues?.kill() // laufende Wegmarken abbrechen (z.B. Einflug kommt nicht mehr)
      state.cues = null
      state.video = null
      state.texture = null
      state.analyser = null
      stopSceneSound(state)
      // (konnte das Video nicht geladen werden, gibt es nichts zurückzusetzen – gemeldet ist es schon)
      loadProjection(entry, wallMaterial.userData).then(resetVideo, () => {})
    }
  }, [projection, wallMaterial, videoState])

  // Pro Bild, vor der Vibrationsmessung (siehe frameOrder.js): Wegmarken auf die
  // Videozeit stellen. Vibriert wird nur im Zeitfenster vibrateFrom … stopAt
  // (bei stopAt hält onStop das Video an).
  useFrame(() => {
    const vid = videoState.current
    const video = vid.texture?.image
    if (!video || video.paused || !vid.cues) {
      vid.running = false
      return
    }
    syncVideoCues(vid.cues, video.currentTime)
    const { entry } = vid.texture.userData
    vid.running = !video.paused && video.currentTime >= (entry.vibrateFrom ?? entry.start ?? 0)
  }, FRAME_ORDER.video)

  return null
}
