// =============================================================================
// videoSequence.js – Abfolge im Abschnitt "taktile Wahrnehmung" als GSAP-Timelines
//
//   Video → Vibration + Sound → Einflug → (Video hält an) → Wüste → Winter → Rückflug
//
// Zwei Phasen mit je einer Uhr:
//  A) Solange das Video läuft, zählt die Uhr des VIDEOS: Die Timeline ist angehalten
//     und wird jedes Bild auf video.currentTime gestellt (syncVideoCues). So bleibt
//     alles synchron, auch wenn das Video kurz puffert oder pausiert wird.
//  B) Nach dem Video läuft die Abfolge (scenes.js: after) auf der GSAP-Uhr, die von
//     der Uhr der 3D-Szene weitergestellt wird (TimelineClock).
// Zeitpunkte und Verzögerungen kommen aus config/scenes.js.
// =============================================================================

import { gsap } from 'gsap'

// So lange (Sekunden Video) sieht man nach Beginn der Vibration (Rakete im Bild,
// vibrateFrom) von außen die Platte wackeln, bevor die Kamera in den Raum fliegt
export const FLY_IN_DELAY = 2

// Phase A: Wegmarken im Video. Rückgabe: angehaltene Timeline (Zeit = Videozeit).
//   vibrateFrom                → onRumble (Vibration an, Szenen-Sound)
//   vibrateFrom + FLY_IN_DELAY → onFlyIn (automatischer Einflug)
//   stopAt                     → onStop (Video anhalten, Abfolge B beginnt)
export function createVideoCues(entry, { onRumble, onFlyIn, onStop }) {
  const vibrateFrom = entry.vibrateFrom ?? entry.start ?? 0
  const cues = gsap.timeline({ paused: true })
  cues.call(onRumble, null, vibrateFrom)
  cues.call(onFlyIn, null, vibrateFrom + FLY_IN_DELAY)
  if (entry.stopAt !== undefined) cues.call(onStop, null, entry.stopAt)
  return cues
}

// Timeline auf die Videozeit stellen. Vorwärts werden überquerte Wegmarken
// ausgelöst; zurück (Neustart vom Standbild) nicht – sonst käme z.B. die
// Vibration beim Zurückspulen noch einmal.
export function syncVideoCues(cues, videoTime) {
  if (videoTime < cues.time()) cues.time(videoTime, true)
  else cues.time(videoTime)
}

// Phase B: Abfolge nach dem Video. Pro Schritt werden Bild, Raumgefühl und
// Temperatur jeweils nach ihrer Verzögerung gezeigt (show); nach der Dauer des
// Schritts beginnt der nächste. Nach dem letzten ist alles vorbei (end).
// Rückgabe: die laufende Timeline (zum Abbrechen mit .kill()).
export function createAfterSequence(steps, { show, end }) {
  const sequence = gsap.timeline()
  let stepStart = 0
  for (const step of steps) {
    if (step.scene) sequence.call(show, [{ scene: step.scene }], stepStart + (step.sceneDelay ?? 0))
    if (step.climate) sequence.call(show, [{ climate: step.climate }], stepStart + (step.climateDelay ?? 0))
    if (step.temperature !== undefined) {
      sequence.call(show, [{ temperature: step.temperature }], stepStart + (step.temperatureDelay ?? 0))
    }
    stepStart += step.duration
  }
  sequence.call(end, null, stepStart)
  return sequence
}
