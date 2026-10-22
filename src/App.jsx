// =============================================================================
// App.jsx – Hauptkomponente der Website
//
// Aufbau: Die Seite ist eine feste "Bühne" in Fenstergröße. Es wird nie
// wirklich nach unten gescrollt – stattdessen merkt sich die App, welcher
// Abschnitt gerade aktiv ist (index), und zeigt dessen Inhalte an.
// Welche Abschnitte es gibt, steht in sections.js.
// =============================================================================

import { useCallback, useEffect, useState } from 'react'
import './App.css'
import ModelView from './ModelView.jsx'
import { isVideoScene } from './scenes.js'
import { sections } from './sections.js'
import { useSectionNavigation } from './useSectionNavigation.js'

// Video in "taktile Wahrnehmung": so lange (ms) sieht man nach Beginn der Vibration
// (Rakete im Bild, vibrateFrom in scenes.js) von außen die Platte wackeln,
// bevor die Kamera in den Raum fliegt
const VIDEO_FLY_IN_DELAY = 2000

// -----------------------------------------------------------------------------
// Titel "Mehrsinnlicher Interaktions Raum" mit hervorgehobenen Anfangsbuchstaben.
// Die <b>-Tags werden in App.css orange und größer dargestellt.
// -----------------------------------------------------------------------------
function BrandTitle() {
  return (
    <h1 className="brand-title">
      <span><b>M</b>ehrsinnlicher</span>
      <span><b>I</b>nteraktions</span>
      <span><b>R</b>aum</span>
    </h1>
  )
}

// -----------------------------------------------------------------------------
// Maus-Symbol mit zwei Pfeilen nach unten – Hinweis auf der Startseite,
// dass man scrollen soll. Als SVG direkt im Code gezeichnet:
//   rect     = Umriss der Maus
//   line     = Mausrad
//   polyline = die beiden Pfeile (Chevrons) darunter
// "currentColor" übernimmt die Textfarbe aus dem CSS.
// aria-hidden: Screenreader überspringen das rein dekorative Element.
// -----------------------------------------------------------------------------
function ScrollHint() {
  return (
    <div className="scroll-hint" aria-hidden="true">
      <svg viewBox="0 0 40 72" width="34">
        <rect x="3" y="3" width="34" height="50" rx="17" fill="none" stroke="currentColor" strokeWidth="4" />
        <line x1="20" y1="13" x2="20" y2="23" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        <polyline points="11,56 20,63 29,56" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points="11,64 20,71 29,64" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>Scrollen</span>
    </div>
  )
}

// -----------------------------------------------------------------------------
// Inhalt eines Abschnitts – je nach Layout etwas anderes:
//   'text'  → Fließtext mit orangem Label ("Kurzbeschreibung – ...")
//   'info'  → graue Info-Box mit mehreren Absätzen
//   sonst   → (Startseite) nichts – der Scroll-Hinweis steht unten in der Bedienleisten-Zeile
//
// { section } in den Klammern ist "Destructuring": Die Komponente bekommt
// ein Objekt mit Eigenschaften (props) und wir holen uns direkt section heraus.
// -----------------------------------------------------------------------------
function SectionContent({ section }) {
  if (section.layout === 'text') {
    return (
      <p className="description">
        <span className="description-label">{section.label}</span> – {section.text}
      </p>
    )
  }

  if (section.layout === 'info') {
    return (
      <aside className="info-box">
        <h2>Info</h2>
        {/* .map() erzeugt für jeden Eintrag im info-Array einen eigenen Absatz.
            React braucht dabei einen eindeutigen "key" pro Element. */}
        {section.info.map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </aside>
    )
  }

  return null
}

// -----------------------------------------------------------------------------
// Hauptkomponente – wird in main.jsx in die Seite eingehängt.
// -----------------------------------------------------------------------------
export default function App() {
  // Im Raum stehen – Infobox/Titel verschwinden, Esc beendet (meldet ModelView zurück).
  //   'free'      – per Klick auf den schwebenden Button, Maus steuert den Blick
  //   'cinematic' – automatischer Einflug beim Video, Blick fest auf die Leinwand
  //   null        – draußen
  const [immersiveMode, setImmersiveMode] = useState(null)
  const immersive = immersiveMode !== null
  const onImmersiveChange = useCallback(
    (inside) => setImmersiveMode((mode) => (inside ? (mode ?? 'free') : null)),
    [setImmersiveMode],
  )

  // Schalter "Hue Lights" (Lichtleisten über den Leinwänden) – nur in Abschnitten mit hueLights
  const [hueOn, setHueOn] = useState(false)

  // Duft-Button: Jeder Klick erhöht den Zähler → ModelView lässt eine Duftwolke erscheinen
  const [scentRequest, setScentRequest] = useState(0)

  // Nummer der angezeigten Szene in der projections-Liste des Abschnitts
  const [sceneIndex, setSceneIndex] = useState(0)

  // index = Nummer des aktiven Abschnitts (0 = Startseite).
  // Der Hook kümmert sich um Mausrad, Pfeiltasten und Wischen und
  // ändert index entsprechend. Bei jeder Änderung zeichnet React neu.
  // Im Raum ist die Navigation gesperrt (Mausrad soll nicht den Abschnitt wechseln).
  const { index } = useSectionNavigation(sections.length, immersive)

  // Das Daten-Objekt des aktiven Abschnitts aus sections.js
  const section = sections[index]

  // Surround-Einspielung: Status meldet ModelView ('waiting', 'blocked', 'playing', 'done', …)
  const [surroundStatus, setSurroundStatus] = useState('idle')

  // Szenen des Abschnitts (z.B. ['forest', 'beach']). % (Rest) hält die Nummer
  // im gültigen Bereich – der Button zählt einfach hoch und beginnt nach der
  // letzten Szene wieder bei der ersten. Funktioniert mit beliebig vielen Szenen.
  const scenes = section.projections ?? []
  const projection = scenes.length ? scenes[sceneIndex % scenes.length] : null
  const nextScene = () => setSceneIndex((i) => (i + 1) % scenes.length)

  // Video abspielen: Gespeichert wird die id des Abschnitts, in dem gestartet wurde –
  // wechselt man den Abschnitt, passt sie nicht mehr und das Video gilt als gestoppt.
  // useCallback: dieselbe Funktion bei jedem Zeichnen (ModelView reagiert sonst unnötig).
  const [videoSection, setVideoSection] = useState(null)
  const hasVideo = isVideoScene(projection)
  const videoPlaying = hasVideo && videoSection === section.id
  // Vibration hat begonnen (ModelView meldet true bei vibrateFrom, false beim Neustart)
  const [rumbling, setRumbling] = useState(false)
  const onVideoRumble = useCallback((active) => setRumbling(active), [setRumbling])

  // Video zu Ende bzw. bei stopAt angehalten → gestoppt; war man automatisch
  // eingeflogen, fliegt die Kamera auf demselben Weg wieder zurück
  const onVideoEnded = useCallback(() => {
    setVideoSection(null)
    setRumbling(false)
    setImmersiveMode((mode) => (mode === 'cinematic' ? null : mode))
  }, [setVideoSection, setRumbling, setImmersiveMode])

  // Ablauf: Sobald die Platte vibriert, VIDEO_FLY_IN_DELAY ms von außen zusehen,
  // dann automatisch in den Raum fliegen (falls man nicht schon drin ist).
  // Der Timer wird abgebrochen, wenn das Video vorher gestoppt wird.
  useEffect(() => {
    if (!videoPlaying || !rumbling) return
    const timer = setTimeout(() => setImmersiveMode((mode) => mode ?? 'cinematic'), VIDEO_FLY_IN_DELAY)
    return () => clearTimeout(timer)
  }, [videoPlaying, rumbling])

  const showControls = !immersive && (section.hueLights || scenes.length > 1 || hasVideo || section.scent)

  return (
    // Die Klasse layout-intro / layout-text / layout-info steuert im CSS,
    // wo das Modell steht und wie die Inhalte angeordnet sind.
    // Wechselt die Klasse, sorgen CSS-Transitions für die weiche Bewegung.
    // immersive: 3D-Bereich füllt das ganze Fenster, Titel/Infobox blenden aus.
    <main className={`stage layout-${section.layout}${immersive ? ' immersive' : ''}`}>

      {/* 3D-Modell – eigener Rasterbereich (mittlere Spalte, siehe App.css). Bleibt die
          ganze Zeit bestehen, damit es nicht bei jedem Wechsel neu geladen wird.
          Die Einstellungen kommen aus sections.js:
          rotate:           ob sich das Modell dreht
          view:             Kamera-Ansicht, z.B. 'front'
          highlight:        welche Modellteile leuchten sollen, z.B. 'speaker'
          transparentWalls: ob die Wände halbdurchlässig sind
          surround:         Rundum-Einspielung beim Betreten
          projection:       aktuelles Bild/Video auf den Leinwänden (aus projections)
          videoPlaying:     Video läuft → Bodenplatte vibriert mit dem Bass
          walkIn:           schwebender Button → im Raum stehen
          hueLights:        Lichtleisten in den Bildfarben (an/aus per Schalter) */}
      <div className="model-area">
        <ModelView
          rotate={section.rotate ?? false}
          view={section.view ?? 'default'}
          highlight={section.highlight ?? null}
          transparentWalls={section.transparentWalls ?? false}
          surround={section.surround ?? false}
          onSurroundChange={setSurroundStatus}
          projection={projection}
          walkIn={section.walkIn ?? false}
          immersive={immersive}
          lookAround={immersiveMode === 'free'}
          onImmersiveChange={onImmersiveChange}
          hueLights={(section.hueLights ?? false) && hueOn}
          videoPlaying={videoPlaying}
          onVideoEnded={onVideoEnded}
          onVideoRumble={onVideoRumble}
          scentRequest={scentRequest}
        />
      </div>

      {/* Zeile unter dem Modell (eigener Rasterbereich, überdeckt das Modell nie):
          Bedienleiste, Hinweise zum Surround-Sound bzw. Scroll-Hinweis der Startseite */}
      <div className="stage-footer">
        {section.layout === 'intro' && <ScrollHint />}

        {/* Bedienleiste – nur in der Außenansicht, nicht im Raum */}
        {showControls && (
          <div className="scene-controls">
            {/* Schalter Hue Lights.
                role="switch" + aria-checked: Screenreader erkennen ihn als An/Aus-Schalter */}
            {section.hueLights && (
              <div className="control">
                <span id="hue-label">Hue Lights</span>
                <button
                  className="switch"
                  role="switch"
                  aria-checked={hueOn}
                  aria-labelledby="hue-label"
                  onClick={() => setHueOn((on) => !on)}
                >
                  <span className="switch-knob" />
                </button>
              </div>
            )}

            {/* Nächste Szene (nur wenn der Abschnitt mehr als eine hat) */}
            {scenes.length > 1 && (
              <button
                className="control scene-button"
                onClick={nextScene}
                aria-label={`Nächste Szene (aktuell ${(sceneIndex % scenes.length) + 1} von ${scenes.length})`}
              >
                Szene
                <svg viewBox="0 0 24 24" width="26" aria-hidden="true">
                  <path d="M5 4 L17 12 L5 20 Z" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
                  <line x1="20" y1="4" x2="20" y2="20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              </button>
            )}

            {/* Duft ausgeben: Kreis mit Nase und Duftlinien (orange) → Duftwolke im Raum */}
            {section.scent && (
              <button className="scent-button" onClick={() => setScentRequest((n) => n + 1)} aria-label="Duft ausgeben">
                <svg viewBox="0 0 48 48" width="52" aria-hidden="true">
                  <circle cx="24" cy="24" r="21.5" fill="none" stroke="currentColor" strokeWidth="3" />
                  {/* Nase: Nasenrücken links/rechts und Nasenflügel unten */}
                  <path
                    d="M20.5 11 C20.5 16 18.5 19.5 16.5 22 C14.6 24.4 15.6 27.6 18.4 27.3 C20 27.1 21 28.6 22.6 29 C23.6 29.2 24.4 29.2 25.4 29 C27 28.6 28 27.1 29.6 27.3 C32.4 27.6 33.4 24.4 31.5 22 C29.5 19.5 27.5 16 27.5 11"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Duftlinien, die aus der Nase strömen */}
                  <path
                    d="M19.5 31.5 C17.5 33.5 19.5 35 17.5 37.5 M23.5 32 C21.5 34.5 23.5 36.5 21 39.5 M27.5 31.5 C25.5 33.5 27.5 35 25.5 37.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            )}

            {/* Video abspielen / anhalten (nur wenn die aktuelle Szene ein Video ist).
                Ein Klick ist nötig: Browser spielen Video mit Ton erst nach einer Nutzeraktion. */}
            {hasVideo && (
              <button
                className="control scene-button"
                onClick={() => setVideoSection(videoPlaying ? null : section.id)}
                aria-label={videoPlaying ? 'Video anhalten' : 'Video abspielen'}
              >
                Video
                <svg viewBox="0 0 24 24" width="26" aria-hidden="true">
                  {videoPlaying ? (
                    <>
                      <line x1="8" y1="5" x2="8" y2="19" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                      <line x1="16" y1="5" x2="16" y2="19" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </>
                  ) : (
                    <path d="M7 4 L19 12 L7 20 Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                  )}
                </svg>
              </button>
            )}
          </div>
        )}

        {/* Hinweise zur Surround-Einspielung:
            blockiert → Browser braucht erst einen Klick/Tastendruck (startet dann von selbst),
            läuft → Statusanzeige, fertig → Hinweis auf das Anklicken der Boxen */}
        {section.surround && surroundStatus === 'blocked' && (
          <p className="sound-hint" key="blocked">🔊 Klicke irgendwo, um den Surround-Sound zu hören</p>
        )}
        {section.surround && surroundStatus === 'playing' && (
          <p className="sound-hint" key="playing">♪ Surround-Sound läuft …</p>
        )}
        {section.surround && surroundStatus === 'done' && (
          <p className="sound-hint" key="done">Klicke auf eine Box, um sie einzeln zu hören</p>
        )}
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

      {/* Senkrechte Fortschrittsleiste am rechten Rand.
          Die Füllhöhe wird in Prozent berechnet:
          erster Abschnitt = 0 %, letzter Abschnitt = 100 %.
          role/aria-*: teilt Screenreadern mit, dass das ein Fortschrittsbalken ist. */}
      <div
        className="progress"
        role="progressbar"
        aria-label="Fortschritt"
        aria-valuemin={1}
        aria-valuemax={sections.length}
        aria-valuenow={index + 1}
      >
        <div className="progress-fill" style={{ height: `${(index / (sections.length - 1)) * 100}%` }} />
      </div>

      {/* Hinweis im Raum: dezent unten am Rand */}
      {immersive && (
        <p className="immersive-hint">
          Zum Abbrechen <kbd>Esc</kbd> drücken
        </p>
      )}
    </main>
  )
}
