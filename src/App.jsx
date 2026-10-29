// =============================================================================
// App.jsx – Hauptkomponente der Website
//
// Aufbau: Die Seite ist eine feste "Bühne" in Fenstergröße. Es wird nie
// wirklich nach unten gescrollt – stattdessen merkt sich die App, welcher
// Abschnitt gerade aktiv ist (index), und zeigt dessen Inhalte an.
// Welche Abschnitte es gibt, steht in config/sections.js.
// Die einzelnen Teile der Oberfläche liegen in src/ui/, die 3D-Szene in ModelView.
// =============================================================================

import { useEffect } from 'react'
import './App.css'
import ModelView from './ModelView.jsx'
import { selectSection, selectTemperature, selectVideoPlaying, useStore } from './store/useStore.js'
import { useSectionNavigation } from './useSectionNavigation.js'
import BrandTitle from './ui/BrandTitle.jsx'
import { ImmersiveHint, SoundHints } from './ui/Hints.jsx'
import ProgressBar from './ui/ProgressBar.jsx'
import SceneControls from './ui/SceneControls.jsx'
import ScrollHint from './ui/ScrollHint.jsx'
import SectionContent from './ui/SectionContent.jsx'
import Thermometer from './ui/Thermometer.jsx'

// Video in "taktile Wahrnehmung": so lange (ms) sieht man nach Beginn der Vibration
// (Rakete im Bild, vibrateFrom in scenes.js) von außen die Platte wackeln,
// bevor die Kamera in den Raum fliegt
const VIDEO_FLY_IN_DELAY = 2000

// -----------------------------------------------------------------------------
// Hauptkomponente – wird in main.jsx in die Seite eingehängt.
// -----------------------------------------------------------------------------
export default function App() {
  // Im Raum stehen ('free' / 'cinematic' / null, siehe Store) – Infobox/Titel verschwinden.
  // Betreten und Verlassen (Esc) erledigt ModelView direkt im Store.
  const immersive = useStore((s) => s.immersiveMode !== null)
  const enterRoom = useStore((s) => s.enterRoom)

  // Der Hook kümmert sich um Mausrad, Pfeiltasten und Wischen und ändert den
  // Abschnitts-Index im Store. Im Raum ist die Navigation gesperrt
  // (Mausrad soll nicht den Abschnitt wechseln).
  useSectionNavigation(immersive)

  // Das Daten-Objekt des aktiven Abschnitts aus sections.js
  const section = useStore(selectSection)

  // Abfolge nach einem Video (z.B. Wüste → Winter) und Video-Zustand stehen im Store.
  const sequence = useStore((s) => s.sequence)
  const temperature = useStore(selectTemperature)
  const videoPlaying = useStore(selectVideoPlaying)
  // Vibration hat begonnen (ModelView setzt true bei vibrateFrom, false beim Neustart)
  const rumbling = useStore((s) => s.rumbling)
  const showInSequence = useStore((s) => s.showInSequence)
  const nextSequenceStep = useStore((s) => s.nextSequenceStep)

  // Abfolge abspielen: Pro Schritt werden Bild, Raumgefühl und Temperatur jeweils
  // nach ihrer Verzögerung gesetzt; nach der Dauer des Schritts geht es zum nächsten.
  // Nach dem letzten ist alles vorbei und die Kamera fliegt aus dem Raum (nextSequenceStep).
  // Vorläufig hier mit setTimeout – wird in Schritt 6 zur GSAP-Timeline.
  useEffect(() => {
    if (!sequence) return
    const step = sequence.steps[sequence.step]
    const later = (seconds, change) => setTimeout(() => showInSequence(change), (seconds ?? 0) * 1000)
    const timers = []
    if (step.scene) timers.push(later(step.sceneDelay, { scene: step.scene }))
    if (step.climate) timers.push(later(step.climateDelay, { climate: step.climate }))
    if (step.temperature !== undefined) timers.push(later(step.temperatureDelay, { temperature: step.temperature }))
    timers.push(setTimeout(nextSequenceStep, step.duration * 1000))
    return () => timers.forEach(clearTimeout)
  }, [sequence, showInSequence, nextSequenceStep])

  // Ablauf: Sobald die Platte vibriert, VIDEO_FLY_IN_DELAY ms von außen zusehen,
  // dann automatisch in den Raum fliegen (falls man nicht schon drin ist).
  // Der Timer wird abgebrochen, wenn das Video vorher gestoppt wird.
  useEffect(() => {
    if (!videoPlaying || !rumbling) return
    const timer = setTimeout(() => enterRoom('cinematic'), VIDEO_FLY_IN_DELAY)
    return () => clearTimeout(timer)
  }, [videoPlaying, rumbling, enterRoom])

  return (
    // Die Klasse layout-intro / layout-text / layout-info steuert im CSS,
    // wo das Modell steht und wie die Inhalte angeordnet sind.
    // Wechselt die Klasse, sorgen CSS-Transitions für die weiche Bewegung.
    // immersive: 3D-Bereich füllt das ganze Fenster, Titel/Infobox blenden aus.
    <main className={`stage layout-${section.layout}${immersive ? ' immersive' : ''}`}>

      {/* 3D-Modell – eigener Rasterbereich (mittlere Spalte, siehe App.css). Bleibt die
          ganze Zeit bestehen, damit es nicht bei jedem Wechsel neu geladen wird.
          Keine Props: ModelView liest Abschnitt, Szene, Video, Hue Lights usw. direkt
          aus dem Store und schreibt dorthin zurück (Im-Raum-Modus, Surround-Status, Video-Ende). */}
      <div className="model-area">
        <ModelView />

        {/* Thermometer während der Abfolge (erscheint mit dem ersten Temperaturwert) */}
        {temperature !== null && <Thermometer level={temperature} />}
      </div>

      {/* Zeile unter dem Modell (eigener Rasterbereich, überdeckt das Modell nie):
          Scroll-Hinweis der Startseite, Bedienleiste, Hinweise zum Surround-Sound */}
      <div className="stage-footer">
        {section.layout === 'intro' && <ScrollHint />}
        <SceneControls />
        <SoundHints />
      </div>

      {/* Überschrift.
          key: Ändert sich der key, baut React das Element komplett neu – dadurch
          startet die Einblend-Animation aus dem CSS erneut. Startseite und
          Kurzbeschreibung haben beide key 'brand', daher bleibt der Titel
          dort einfach stehen, statt neu einzublenden.
          ?? bedeutet: "nimm section.title, und falls es keinen gibt, 'brand'". */}
      <header className="stage-title" key={section.title ?? 'brand'}>
        {section.title ? <h1 className="section-title">{section.title}</h1> : <BrandTitle />}
      </header>

      {/* Inhalt (Text / Info-Box / Scroll-Hinweis) – key = id des Abschnitts,
          damit bei jedem Wechsel die Animation neu startet. */}
      <div className="stage-content" key={section.id}>
        <SectionContent section={section} />
      </div>

      <ProgressBar />
      <ImmersiveHint />
    </main>
  )
}
