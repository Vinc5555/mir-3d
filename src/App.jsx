// =============================================================================
// App.jsx – Hauptkomponente der Website
//
// Aufbau: Die Seite ist eine feste "Bühne" in Fenstergröße. Es wird nie
// wirklich nach unten gescrollt – stattdessen merkt sich die App, welcher
// Abschnitt gerade aktiv ist (index), und zeigt dessen Inhalte an.
// Welche Abschnitte es gibt, steht in config/sections.js.
// Die einzelnen Teile der Oberfläche liegen in src/ui/, die 3D-Szene in ModelView.
// =============================================================================

import './App.css'
import { lazy, Suspense } from 'react'
import { selectSection, selectThermometerOn, useStore } from './store/useStore.js'
import { useSequenceTimeline } from './timelines/useSequenceTimeline.js'
import { useSectionNavigation } from './useSectionNavigation.js'
import BrandTitle from './ui/BrandTitle.jsx'
import { ImmersiveHint, MediaErrors, SoundHints } from './ui/Hints.jsx'
import LoadingIndicator from './ui/LoadingIndicator.jsx'
import PageBackground from './ui/PageBackground.jsx'
import SceneErrorBoundary from './ui/SceneErrorBoundary.jsx'
import ContextLostMessage from './ui/ContextLostMessage.jsx'
import GlossaryPopup from './ui/GlossaryPopup.jsx'
import SectionNav from './ui/SectionNav.jsx'
import SceneControls from './ui/SceneControls.jsx'
import ScrollHint from './ui/ScrollHint.jsx'
import SectionContent from './ui/SectionContent.jsx'
import Thermometer from './ui/Thermometer.jsx'

// Die 3D-Ansicht (Three.js, React Three Fiber – der größte Teil des Programms)
// wird erst nachgeladen: So erscheinen Titel, Texte und Navigation sofort, und
// die Ladeanzeige läuft, während der 3D-Teil und das Modell geladen werden.
const ModelView = lazy(() => import('./ModelView.jsx'))

// -----------------------------------------------------------------------------
// Hauptkomponente – wird in main.jsx in die Seite eingehängt.
// -----------------------------------------------------------------------------
export default function App() {
  // Im Raum stehen ('free' / 'cinematic' / null, siehe Store) – Infobox/Titel verschwinden.
  // Betreten und Verlassen (Esc) erledigt ModelView direkt im Store.
  const immersive = useStore((s) => s.immersiveMode !== null)

  // Der Hook kümmert sich um Mausrad, Pfeiltasten und Wischen und ändert den
  // Abschnitts-Index im Store. Im Raum ist die Navigation gesperrt
  // (Mausrad soll nicht den Abschnitt wechseln).
  useSectionNavigation(immersive)

  // Das Daten-Objekt des aktiven Abschnitts aus sections.js
  const section = useStore(selectSection)

  // Abfolge nach dem Video (z.B. Wüste → Winter) als GSAP-Timeline – startet, wenn das
  // Video endet, und bricht beim Abschnittswechsel ab (timelines/useSequenceTimeline.js).
  // Den Einflug beim Video steuert die Wegmarken-Timeline des Videos (ScreenVideo).
  useSequenceTimeline()
  const thermometerOn = useStore(selectThermometerOn)
  // Neustart der 3D-Ansicht (nach WebGL-Kontextverlust): neuer key = neue Zeichenfläche
  const sceneKey = useStore((s) => s.sceneKey)
  // Modell erst zeigen, wenn es steht UND Bilder/Medien vorbereitet sind (Preloader)
  const contentReady = useStore((s) => s.sceneReady && s.mediaReady)

  return (
    // Die Klasse layout-intro / layout-text / layout-info steuert im CSS,
    // wo das Modell steht und wie die Inhalte angeordnet sind.
    // Wechselt die Klasse, sorgen CSS-Transitions für die weiche Bewegung.
    // immersive: 3D-Bereich füllt das ganze Fenster, Titel/Infobox blenden aus.
    <main className={`stage layout-${section.layout}${immersive ? ' immersive' : ''}`}>
      <PageBackground />

      {/* 3D-Modell – eigener Rasterbereich (mittlere Spalte, siehe App.css). Bleibt die
          ganze Zeit bestehen, damit es nicht bei jedem Wechsel neu geladen wird.
          Keine Props: ModelView liest Abschnitt, Szene, Video, Hue Lights usw. direkt
          aus dem Store und schreibt dorthin zurück (Im-Raum-Modus, Surround-Status, Video-Ende). */}
      <div className={`model-area${contentReady ? '' : ' preparing'}`}>
        {/* Error Boundary: scheitert die 3D-Ansicht, erscheint hier eine Meldung,
            der Rest der Seite bleibt bedienbar */}
        <SceneErrorBoundary>
          <Suspense fallback={null}>
            <ModelView key={sceneKey} />
          </Suspense>
        </SceneErrorBoundary>
        <LoadingIndicator />
        <ContextLostMessage />

        {/* Thermometer während der Abfolge (erscheint mit dem ersten Temperaturwert) */}
        {thermometerOn && <Thermometer />}

        {/* Erklärung eines Fachbegriffs aus dem Text (über dem Modell, Modell leicht unscharf) */}
        <GlossaryPopup />
      </div>

      {/* Zeile unter dem Modell (eigener Rasterbereich, überdeckt das Modell nie):
          Scroll-Hinweis der Startseite, Bedienleiste, Hinweise zum Surround-Sound
          und zu Ladefehlern */}
      <div className="stage-footer">
        {section.layout === 'intro' && <ScrollHint />}
        <SceneControls />
        <SoundHints />
        <MediaErrors />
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

      <SectionNav />
      <ImmersiveHint />
    </main>
  )
}
