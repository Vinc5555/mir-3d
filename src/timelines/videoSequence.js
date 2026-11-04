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
// Zeitpunkte und Dauern kommen aus config/scenes.js.
// =============================================================================

import { gsap } from 'gsap'

// So lange (Sekunden Video) sieht man nach Beginn der Vibration (Rakete im Bild,
// vibrateFrom) von außen die Platte wackeln, bevor die Kamera in den Raum fliegt
export const FLY_IN_DELAY = 2

const TRANSITION_EASE = 'sine.inOut' // sanfter Anfang und sanftes Ende aller Übergänge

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

// Phase B: Abfolge nach dem Video in Abschnitte zerlegen. Zuerst blendet das Video aus,
// danach kommt pro Schritt ein Übergang. Jeder Abschnitt beschreibt mit view, wovon
// wohin sich Bild, Temperatur und Raumgefühl ändern (Rechnung ohne Zeitablauf, getestet).
//   screenFrom/To = Sichtbarkeit des Bildes auf den Wänden (0 … 1)
//   fading        = das bisherige Bild überblendet (statt erst aus-, dann einzublenden)
export function sequencePhases(steps, videoFadeOut = 0) {
  const phases = [{ duration: videoFadeOut, hold: 0, view: { screenFrom: 1, screenTo: 0 } }]
  let previous = null
  for (const step of steps) {
    phases.push({
      duration: step.transition,
      hold: step.hold,
      view: {
        scene: step.scene,
        fading: Boolean(previous),
        screenFrom: previous ? 1 : 0,
        screenTo: 1,
        temperatureFrom: previous?.temperature ?? step.temperatureFrom ?? step.temperature,
        temperatureTo: step.temperature,
        climateFrom: previous?.climate ?? null,
        climateTo: step.climate,
      },
    })
    previous = step
  }
  return phases
}

// Phase B ablaufen lassen: Jeder Abschnitt zeigt seine view (show) und zählt EINEN
// Fortschritt von 0 bis 1 (setMix). Bild, Thermometer und Raumgefühl lesen alle diesen
// Wert und laufen deshalb exakt parallel. Danach ist alles vorbei (end).
// Rückgabe: die laufende Timeline (zum Abbrechen mit .kill()).
export function createAfterSequence(phases, { show, setMix, end }) {
  const sequence = gsap.timeline()
  const progress = { mix: 0 }
  let at = 0
  for (const { duration, hold, view } of phases) {
    sequence.call(show, [view], at)
    sequence.fromTo(
      progress,
      { mix: 0 },
      { mix: 1, duration, ease: TRANSITION_EASE, immediateRender: false, onUpdate: () => setMix(progress.mix) },
      at,
    )
    at += duration + hold
  }
  sequence.call(end, null, at)
  return sequence
}
