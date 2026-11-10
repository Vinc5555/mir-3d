// =============================================================================
// useStore.js – zentraler Zustand der Anwendung (Bibliothek "Zustand")
//
// Hier steht an EINER Stelle, was gerade los ist: welcher Abschnitt aktiv ist,
// ob man im Raum steht, ob ein Video läuft usw. Komponenten lesen und ändern
// den Zustand direkt hier, statt Werte über Props und Rückrufe weiterzureichen.
//
// Lesen in React-Komponenten:   const index = useStore((s) => s.sectionIndex)
//   → die Komponente zeichnet neu, sobald sich genau dieser Wert ändert.
// Lesen in useFrame / Abläufen: useStore.getState().sectionIndex
//   → ohne Neuzeichnen (wichtig für Werte, die pro Bild gebraucht werden).
//
// Nur Anwendungszustand gehört hierher – keine Three.js-Objekte.
// Aufbau und Begründung: siehe ARCHITECTURE.md, Abschnitt 3.
// =============================================================================

import { create } from 'zustand'
import { sections } from '../config/sections.js'
import { isVideoScene, sceneEntry } from '../config/scenes.js'

// Betriebssystem-Einstellung "Bewegung reduzieren" (prefers-reduced-motion)
const reducedMotionQuery = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : null

// Anfangszustand der Abfolge nach dem Video: noch nichts sichtbar
const EMPTY_VIEW = {
  scene: null,
  fading: false,
  screenFrom: null,
  screenTo: null,
  temperatureFrom: null,
  temperatureTo: null,
  climateFrom: null,
  climateTo: null,
}

export const useStore = create((set, get) => ({
  // --- Navigation ---------------------------------------------------------
  // Nummer des aktiven Abschnitts (0 = Startseite), siehe sections.js
  sectionIndex: 0,
  // Zu Abschnitt index springen (z.B. Klick in der Abschnitts-Navigation), begrenzt
  // auf den ersten/letzten. Beim Wechsel wird alles Abschnittsbezogene zurückgesetzt:
  // laufendes Video und Abfolge danach brechen ab (ihre Timelines enden, sobald die
  // Werte hier weg sind), Ladefehler-Hinweise verschwinden.
  goToSection: (index) =>
    set((s) => {
      const sectionIndex = Math.min(sections.length - 1, Math.max(0, index))
      if (sectionIndex === s.sectionIndex) return {}
      return {
        sectionIndex,
        videoSection: null,
        rumbling: false,
        sequence: null,
        sequenceView: EMPTY_VIEW,
        mediaErrors: [],
        glossaryTerm: null,
      }
    }),
  // Einen Abschnitt vor (1) oder zurück (-1) – Mausrad, Pfeiltasten, Wischen
  stepSection: (direction) => get().goToSection(get().sectionIndex + direction),

  // --- Im Raum stehen -----------------------------------------------------
  // Infobox/Titel verschwinden, Kamera auf Augenhöhe, Esc beendet.
  //   'free'      – per Klick auf den schwebenden Button, Maus steuert den Blick
  //   'cinematic' – automatischer Einflug beim Video, Blick fest auf die Leinwand
  //   null        – draußen
  immersiveMode: null,
  // Raum betreten – ist man schon drin, bleibt der bisherige Modus
  enterRoom: (mode = 'free') => set((s) => ({ immersiveMode: s.immersiveMode ?? mode })),
  // Raum verlassen (Esc, Verlust des Pointer Locks, Ende einer Abfolge)
  exitRoom: () => set({ immersiveMode: null }),

  // --- Erklärung eines Fachbegriffs (Popup, siehe config/glossary.js) ----------
  // Schlüssel des offenen Begriffs (z.B. 'reaper') oder null. Hier im Store, damit
  // immer nur ein Popup offen ist und der Abschnittswechsel es schließt.
  glossaryTerm: null,
  openGlossary: (glossaryTerm) => set({ glossaryTerm }),
  // term angegeben: nur schließen, wenn genau dieser Begriff offen ist (Verlassen
  // eines Worts schließt nicht das Popup eines anderen)
  closeGlossary: (term) => set((s) => (term === undefined || s.glossaryTerm === term ? { glossaryTerm: null } : {})),

  // --- Surround-Einspielung (Abschnitt "Soundsystem") -----------------------
  // Ablauf, gemeldet von der 3D-Szene: 'idle' (nicht aktiv), 'waiting' (Kamera fährt
  // in Position), 'blocked' (Browser erlaubt noch keinen Ton), 'playing', 'done'.
  // Die Oberfläche zeigt dazu passende Hinweise.
  surroundStatus: 'idle',
  setSurroundStatus: (surroundStatus) => set({ surroundStatus }),

  // --- Video (Abschnitt "taktile Wahrnehmung") -----------------------------
  // id des Abschnitts, in dem das Video gestartet wurde. Wechselt man den
  // Abschnitt, passt sie nicht mehr und das Video gilt als gestoppt
  // (siehe selectVideoPlaying).
  videoSection: null,
  // Vibration hat begonnen (vibrateFrom erreicht) – startet den Einflug in den Raum
  rumbling: false,
  setRumbling: (rumbling) => set({ rumbling }),
  // Video steht auf dem Standbild (poster) bzw. am Anfang – nach dem Laden, nach dem
  // Ende und bei stopAt. Dann beginnt das nächste Abspielen von vorn, sonst läuft
  // es nach einer Pause einfach weiter. (Es gibt immer nur eine Videoszene gleichzeitig.)
  videoAtPoster: true,
  setVideoAtPoster: (videoAtPoster) => set({ videoAtPoster }),
  // Play/Pause-Button
  toggleVideo: () =>
    set((s) => ({ videoSection: selectVideoPlaying(s) ? null : selectSection(s).id })),
  // Video zu Ende bzw. bei stopAt angehalten → gestoppt. Hat das Video eine Abfolge
  // (after), startet sie jetzt: Die Kamera bleibt im Raum und man darf sich umschauen
  // ('free'). Sonst fliegt sie – falls automatisch eingeflogen – wieder zurück.
  videoEnded: () =>
    set((s) => {
      const entry = sceneEntry(selectBaseProjection(s))
      const after = entry?.after
      const cinematic = s.immersiveMode === 'cinematic'
      if (after?.length) {
        return {
          videoSection: null,
          rumbling: false,
          sequenceView: EMPTY_VIEW,
          sequence: { section: selectSection(s).id, steps: after, fadeOut: entry.afterFadeOut ?? 0 },
          immersiveMode: cinematic ? 'free' : s.immersiveMode,
        }
      }
      return { videoSection: null, rumbling: false, immersiveMode: cinematic ? null : s.immersiveMode }
    }),

  // --- Abfolge nach einem Video (scenes.js: after), z.B. Wüste → Winter ----
  //   sequence     = { section, steps, fadeOut } – in welchem Abschnitt, welche Schritte
  //   sequenceView = aktueller Übergang: wovon wohin sich Bild, Raumgefühl und
  //                  Temperatur ändern (siehe sequencePhases)
  //   sequenceMix  = Fortschritt dieses Übergangs 0 … 1 (pro Bild, gemeinsam für alle)
  // Wechselt man den Abschnitt, wird sie abgebrochen (goToSection).
  // Den zeitlichen Ablauf steuert eine GSAP-Timeline (timelines/useSequenceTimeline.js).
  sequence: null,
  sequenceView: EMPTY_VIEW,
  sequenceMix: 0,
  // Nächsten Übergang beginnen
  showInSequence: (view) => set({ sequenceView: { ...EMPTY_VIEW, ...view }, sequenceMix: 0 }),
  setSequenceMix: (sequenceMix) => set({ sequenceMix }),
  // Ende der Abfolge – alles vorbei, die Kamera fliegt aus dem Raum
  endSequence: () => set({ sequence: null, sequenceView: EMPTY_VIEW, immersiveMode: null }),

  // --- Barrierefreiheit ------------------------------------------------------
  // Weniger Bewegung in der 3D-Szene (siehe config/views.js); folgt der
  // Betriebssystem-Einstellung, auch wenn sie während des Besuchs geändert wird
  reducedMotion: reducedMotionQuery?.matches ?? false,

  // --- Laden der 3D-Ansicht ---------------------------------------------------
  // Fortschritt der Modelldatei 0…1 (useModel) und ob die Szene steht (ModelView)
  loadProgress: 0,
  sceneReady: false,
  // Vorladen der Bilder, des Videos und der Sounds (Preloader): erledigt / gesamt,
  // mediaReady = fertig (oder Obergrenze erreicht) → Modell erscheint
  preloadDone: 0,
  preloadTotal: 0,
  mediaReady: false,
  // 3D-Ansicht gescheitert (Error Boundary) bzw. WebGL-Kontext vom Browser entzogen
  sceneFailed: false,
  contextLost: false,
  // Zähler für den Neustart der 3D-Ansicht: Ändert er sich, baut App die
  // Zeichenfläche neu auf (neuer WebGL-Kontext)
  sceneKey: 0,
  restartScene: () => set((s) => ({ sceneKey: s.sceneKey + 1, contextLost: false })),

  // --- Ladefehler bei Bildern, Video und Ton ---------------------------------
  // Meldungen für die Besucher (unter dem Modell, bis zum Abschnittswechsel); die
  // technischen Details stehen zusätzlich in der Browser-Konsole.
  mediaErrors: [],
  reportMediaError: (message, error) => {
    console.error(message, error)
    set((s) => (s.mediaErrors.includes(message) ? {} : { mediaErrors: [...s.mediaErrors, message] }))
  },

  // --- 3D-Szene: Werte, die mehrere Komponenten pro Bild brauchen --------------
  // (pro Bild geschrieben/gelesen mit getState/setState – kein Neuzeichnen)
  // Zeitpunkt (Uhr der 3D-Szene, Sekunden), ab dem die Hervorhebung des Abschnitts
  // pulsiert; null = noch nicht begonnen. Bilder blenden erst nach dem Pulsieren ein.
  highlightStartedAt: null,
  // Sichtbarkeit des Bildes auf den Leinwänden 0…1 (Screens) – die Hue Lights blenden mit
  imageShow: 0,
  // Vibrationsstärke beim Video 0…1 – die Bodenplatte leuchtet mit (Highlights)
  rumble: 0,
  // Drehteller steht in der Ausrichtung der Ansicht (Turntable → CameraRig)
  turnSettled: false,
  // Kamera und Drehteller stehen in der Ansicht des Abschnitts (Surround startet erst dann)
  viewSettled: false,
  // Lautsprecher unter dem Mauszeiger (uuid des Meshes) oder null (Speakers → Highlights)
  hoveredPart: null,
  // Während der Surround-Einspielung: Anteil je spielendem Lautsprecher { uuid: 0…1 }, sonst null
  surroundWeights: null,

  // --- Szenen -------------------------------------------------------------
  // Nummer der angezeigten Szene in der projections-Liste des Abschnitts.
  // Wird beim Abschnittswechsel bewusst nicht zurückgesetzt (wie bisher);
  // selectBaseProjection hält sie per % im gültigen Bereich.
  sceneIndex: 0,
  // Nächste Szene – nach der letzten wieder die erste (beliebig viele Szenen)
  nextScene: () =>
    set((s) => ({ sceneIndex: (s.sceneIndex + 1) % (selectSection(s).projections?.length || 1) })),

  // --- Hue Lights ---------------------------------------------------------
  // Schalter "Hue Lights" (Lichtleisten über den Leinwänden); leuchten nur in
  // Abschnitten mit hueLights, siehe selectHueLights
  hueOn: false,
  toggleHue: () => set((s) => ({ hueOn: !s.hueOn })),

  // --- Duft ---------------------------------------------------------------
  // Aufträge für Duftwolken: Jeder Klick auf den Duft-Button legt einen Eintrag
  // an (Zeitpunkt in Sekunden, performance.now). Die 3D-Szene holt die Aufträge
  // ab, lässt je eine Wolke erscheinen und leert die Liste (takeScentBursts).
  // Eine Liste statt eines Zählers: jeder Klick ist ein eigener, sichtbarer
  // Eintrag, und es geht keiner verloren, wenn zwei Klicks im selben Bild kommen.
  scentBursts: [],
  releaseScent: () => set((s) => ({ scentBursts: [...s.scentBursts, { time: performance.now() / 1000 }] })),
  takeScentBursts: () => set({ scentBursts: [] }),

  // --- Lautsprecher-Klick -----------------------------------------------------
  // Aufträge für Schallwellen (gleiches Muster wie beim Duft): Ein Klick auf einen
  // Lautsprecher legt { origin, target, time } an – Lautsprecher und Raummitte als
  // Weltkoordinaten [x, y, z], Zeitpunkt in Sekunden (performance.now).
  // Die Schallwellen holen die Aufträge ab (takeSpeakerPings).
  speakerPings: [],
  pingSpeaker: (origin, target) =>
    set((s) => ({ speakerPings: [...s.speakerPings, { origin, target, time: performance.now() / 1000 }] })),
  takeSpeakerPings: () => set({ speakerPings: [] }),
}))

reducedMotionQuery?.addEventListener('change', (event) => useStore.setState({ reducedMotion: event.matches }))

// -----------------------------------------------------------------------------
// Abgeleitete Werte ("Selektoren"): werden aus dem Zustand berechnet, nicht
// gespeichert. Sie liefern nur Werte, die sich bei gleichem Zustand nicht
// ändern (Einträge aus der Konfiguration, Texte, Zahlen) – sonst würde
// useStore bei jedem Aufruf ein Neuzeichnen auslösen.
// -----------------------------------------------------------------------------

// Daten-Objekt des aktiven Abschnitts aus sections.js
export const selectSection = (s) => sections[s.sectionIndex]

// Szenen des aktiven Abschnitts (z.B. ['forest', 'beach']); leer, wenn keine
const NO_SCENES = []
export const selectScenes = (s) => selectSection(s).projections ?? NO_SCENES

// Gewählte Szene des Abschnitts (ohne Abfolge nach einem Video) oder null
export const selectBaseProjection = (s) => {
  const scenes = selectScenes(s)
  return scenes.length ? scenes[s.sceneIndex % scenes.length] : null
}

// Läuft die Abfolge nach dem Video im aktiven Abschnitt?
const selectInSequence = (s) => s.sequence?.section === selectSection(s).id

// Bild/Video auf den Leinwänden: während der Abfolge deren Bild, sonst die gewählte Szene
export const selectProjection = (s) => (selectInSequence(s) && s.sequenceView.scene) || selectBaseProjection(s)

// Sichtbarkeit des Bildes (0 … 1), solange die Abfolge sie vorgibt, sonst null
export const selectSequenceScreen = (s) => {
  if (!selectInSequence(s) || s.sequenceView.screenTo === null) return null
  const { screenFrom, screenTo } = s.sequenceView
  return screenFrom + (screenTo - screenFrom) * s.sequenceMix
}

// Deckkraft des bisherigen Bildes beim Überblenden (1 → 0), sonst null
export const selectSequenceFade = (s) => (selectInSequence(s) && s.sequenceView.fading ? 1 - s.sequenceMix : null)

// Raumgefühl der Abfolge: Name des Ziels (aus CLIMATES) bzw. des Ausgangs, sonst null.
// Dazwischen mischt sequenceMix.
export const selectClimateTo = (s) => (selectInSequence(s) ? s.sequenceView.climateTo : null)
export const selectClimateFrom = (s) => (selectInSequence(s) ? s.sequenceView.climateFrom : null)

// Aktuelle Temperatur der Abfolge (0 = kalt … 1 = heiß), null = kein Thermometer.
// Ändert sich pro Bild – nur dort lesen, wo sie angezeigt wird (siehe selectThermometerOn).
export const selectTemperature = (s) => {
  if (!selectInSequence(s) || s.sequenceView.temperatureTo === null) return null
  const { temperatureFrom, temperatureTo } = s.sequenceView
  return temperatureFrom + (temperatureTo - temperatureFrom) * s.sequenceMix
}

// Wird das Thermometer gezeigt?
export const selectThermometerOn = (s) => selectTemperature(s) !== null

// Ist die aktuelle Szene ein Video? Während der Abfolge nicht – auch nicht, solange
// das angehaltene Video noch ausblendet (dort gibt es nichts mehr abzuspielen).
export const selectHasVideo = (s) => !selectInSequence(s) && isVideoScene(selectProjection(s))

// Läuft das Video? Nur in dem Abschnitt, in dem es gestartet wurde
export const selectVideoPlaying = (s) => selectHasVideo(s) && s.videoSection === selectSection(s).id

// Leuchten die Hue Lights? Nur in Abschnitten mit hueLights und bei eingeschaltetem Schalter
export const selectHueLights = (s) => (selectSection(s).hueLights ?? false) && s.hueOn
