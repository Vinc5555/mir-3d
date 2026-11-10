# Zielarchitektur MIR 3D

**Status:** Entwurf zur Freigabe (Schritt 3). Beschreibt, wie der Code **nach** dem Umbau (Schritte 4–6) aufgebaut ist. Am Code ist noch nichts geändert.
**Grundlage:** [`ASSESSMENT.md`](ASSESSMENT.md) (Ist-Zustand) und die Architekturregeln in [`CLAUDE.md`](CLAUDE.md).

**Leitgedanke in einem Satz:** *Der Store weiß, was gerade los ist. Timelines entscheiden, wann etwas passiert. Komponenten zeigen es an, jede für genau eine Sache.*

```
                    ┌──────────────────────────────────────┐
  Nutzer ──────────►│  STORE (Zustand)                     │◄────── Timelines (GSAP)
  (Mausrad, Klick,  │  Abschnitt, Ansicht, Video, Abfolge, │        führen Abläufe aus und
   Esc, Buttons)    │  Hue, Duft, Surround, Im-Raum, …     │        schreiben Zwischenstände
                    └──────────────┬───────────────────────┘
                                   │ lesen
              ┌────────────────────┴─────────────────────┐
              ▼                                          ▼
     HTML-Oberfläche (src/ui/)                3D-Szene (src/scene/)
     Titel, Infobox, Bedienleiste,            CameraRig, Screens, Speakers,
     Thermometer, Hinweise                    Plate, Effekte … (je eigenes useFrame)
                                                         │ nutzen
                                                         ▼
                                       Reine Rechenfunktionen (src/scene/lib/)
                                       fitCamera, UV-Mapping, Puls … → Unit-Tests
```

---

## 1. Ordnerstruktur nach dem Umbau

```
src/
├── main.jsx                     Einstieg: Schrift, CSS, <App/>
├── App.jsx                      nur noch Seitengerüst (Raster), setzt UI und 3D zusammen
├── App.css · index.css          Layout (Grid) und Gestaltung – unverändert
│
├── config/                      INHALTE UND EINSTELLWERTE (kein Ablauf, keine Logik)
│   ├── assets.js                asset() – Medienpfade über BASE_URL (vorhanden)
│   ├── sections.js              Abschnitte (verschoben aus src/)
│   ├── scenes.js                Bilder/Videos/Abläufe, CLIMATES (verschoben aus src/)
│   ├── views.js                 Kamera-Ansichten VIEWS, Sichtwinkel, Augenhöhe, Flugdauer
│   ├── model.js                 alles, was vom 3D-Modell abhängt: Objektnamen (ROOM_MESH),
│   │                            Teilgruppen (HIGHLIGHT_GROUPS), Raumrichtung/offene Seite
│   ├── backgrounds.js           Seitenhintergrund (Standard + Backups über ?bg= in der Adresse)
│   ├── glossary.js              Erklärungen zu Fachbegriffen, im Text markiert mit [[…]]
│   └── look.js                  Farben und Effektwerte, die mehrere Komponenten teilen
│                                (Orange, Hover-Orange, Pulsdauer/-anzahl)
│
├── store/
│   └── useStore.js              zentraler Zustand (Zustand-Bibliothek), siehe Abschnitt 3
│
├── timelines/                   ABLÄUFE (GSAP), siehe Abschnitt 4
│   ├── useSectionTimelines.js   startet/beendet die Abläufe eines Abschnitts
│   ├── cameraFlight.js          Ein-/Ausflug in den Raum
│   ├── videoSequence.js         Video → Vibration → Sound → Einflug → Wüste/Winter → Rückflug
│   └── surround.js              Surround-Einspielung starten/stoppen
│
├── scene/                       3D-SZENE
│   ├── ModelView.jsx            nur Zusammenbau: <Canvas>, Grundlicht, Feature-Komponenten
│   ├── useModel.js              lädt das GLB einmal und bereitet es auf (Kopie, Mitte,
│   │                            Eckpunkte, gefundene Teile) → gemeinsame Datenbasis
│   ├── Turntable.jsx            Drehteller: Drehung (Startseite) bzw. Ausrichtung je Ansicht
│   ├── CameraRig.jsx            Kamera: Einpassen, Höhenwinkel/Zoom, Im-Raum, Umschauen
│   ├── Walls.jsx                halbdurchlässige Wände
│   ├── Screens.jsx              Bilder/Video auf den Leinwänden, Aus-/Einblenden
│   ├── ScreenBlend.jsx          zweite Bildschicht: Überblendung in der Abfolge
│   ├── HueLights.jsx            Leuchtband über den Leinwänden
│   ├── Climate.jsx              Farb-Overlay (Wärme/Kälte) + farbiges Raumlicht
│   ├── Highlights.jsx           Pulsieren/Leuchten von Teilgruppen (Lautsprecher, Beamer, Platte)
│   ├── Speakers.jsx             Hover und Klick auf Lautsprecher, Surround-Leuchten
│   ├── Plate.jsx                Vibration der Bodenplatte + Wellen
│   ├── VideoAnalyzer.jsx        misst Bass + Bildruckeln → Vibrationsstärke im Store
│   ├── WalkInOrb.jsx            schwebender Button „im Raum stehen“
│   ├── effects/
│   │   ├── useEffectPool.js     gemeinsames Muster: anlegen → animieren → aufräumen
│   │   ├── SoundWaves.jsx       Schallbögen beim Lautsprecher-Klick
│   │   └── ScentCloud.jsx       Duftwolke
│   └── lib/                     REINE FUNKTIONEN (ohne React, voll testbar)
│       ├── fitCamera.js         Kamera-Entfernung (rotationsfest)
│       ├── wallMapping.js       splitWalls, splitFloor, mapWallUVs, mapCenterVideoUVs, cropToAspect
│       ├── screenSurface.js     leere Leinwand: weiß und gelocht, direkt im Shader (ohne Textur)
│       ├── floorSurface.js      Boden (Linoleum) und Bodenplatte (Teppich), Muster im Shader
│       ├── hueColors.js         Lichtfarben aus dem Bildrand
│       ├── motion.js            measureMotion, bestShift (Bildruckeln)
│       ├── pulse.js             pulseLevel und Ein-/Ausblend-Helfer (damp-Varianten)
│       └── listener.js          Hörer-Koordinaten (listenerFrame, soundDirection)
│
├── audio/                       TON (ohne React)
│   ├── audioContext.js          ein AudioContext, Freigabe nach Nutzeraktion (Autoplay)
│   ├── spatialSound.js          Richtungsklang, Signalkette pro Lautsprecher (einmal gelöst)
│   ├── clips.js                 einfache Sounds mit Ausblenden (Raketenstart)
│   ├── videoAudio.js            Videoton anschließen + bassLevel
│   └── phantomSource.js         Klang auf mehrere Lautsprecher verteilen (vorhanden)
│
├── ui/                          HTML-OBERFLÄCHE
│   ├── SectionContent.jsx       Infobox / Kurzbeschreibung
│   ├── BrandTitle.jsx · ProgressBar.jsx
│   ├── SceneControls.jsx        Bedienleiste (Hue, Szene, Video, Duft)
│   ├── Thermometer.jsx
│   ├── PageBackground.jsx       Hintergrundbild der Seite (Standbild hinter allen Inhalten)
│   ├── GlossaryText.jsx         Text mit hervorgehobenen Fachbegriffen ([[…]] → Button)
│   ├── GlossaryPopup.jsx        Erklär-Popup über dem 3D-Bereich (Modell leicht unscharf)
│   ├── glossaryText.js          zerlegt Text in normale Stücke und Begriffe (testbar)
│   ├── Glossary.css             Aussehen von Begriff und Popup
│   └── Hints.jsx                Surround-, Scroll- und Esc-Hinweise
│
├── icons/                       SVG-Icons als Komponenten (Maus, Szene, Play/Pause, Duft)
└── hooks/
    └── useSectionNavigation.js  Mausrad/Tasten/Wischen → schreibt in den Store

tests/
├── unit/                        importieren dann direkt aus scene/lib, audio, config
│                                (der Quelltext-Helfer modelViewInternals.js entfällt)
└── e2e/smoke.spec.js            bleibt unverändert als Sicherheitsnetz
```

**Richtwerte:** Keine Datei über 300 Zeilen. `ModelView.jsx` schrumpft von 1.734 auf etwa 40 Zeilen.

---

## 2. Feature-Komponenten (3D)

Alle liegen unter `src/scene/`. Wer pro Bild etwas tut, hat **sein eigenes `useFrame`**. Gemeinsame Modelldaten kommen aus **`useModel()`**. Der Hook lädt einmal und liefert u. a. `model`, `center`, `points`, `room`, `wallMaterial`, `parts` (gefundene Teile je Gruppe), `eye`, `plate`. Zustand kommt aus dem Store, in `useFrame` per `useStore.getState()`.

| Komponente | Was sie macht | Welche Daten sie braucht |
|---|---|---|
| **ModelView** | Setzt die Szene zusammen: `<Canvas>`, Grundlicht, alle Feature-Komponenten. Keine eigene Logik. | – |
| **useModel** (Hook) | Lädt `3D_MIR.glb`, kopiert es, berechnet Mitte und Eckpunkte, findet Raum, Lautsprecher, Beamer und Platte über `config/model.js`, teilt die Wände (`splitWalls`). | `config/model.js` |
| **Turntable** | Drehteller, auf dem das Modell steht: dreht sich auf der Startseite, gleitet sonst zur Ausrichtung der Ansicht; leichtes Mitwackeln bei Vibration. | Store: `section.rotate`, `section.view`, `rumble`; `config/views.js` |
| **CameraRig** | Passt die Kamera ein (`fitCamera`), führt Höhenwinkel und Zoom weich nach, setzt im Raum die Kamera auf Augenhöhe (Fortschritt kommt von der Flug-Timeline), Umschauen per Maus und Pointer Lock, Kamerazittern. | Store: `view`, `immersion` (Modus, Fortschritt, Blick), `rumble`; `useModel().points/eye` |
| **Walls** | Wände weich halbdurchlässig machen (Soundsystem); beim Durchklicken übersprungen. | Store: `section.transparentWalls`; `wallMaterial` |
| **Screens** | Lädt Bilder/Videos, wählt das UV-Layout (Panorama, pro Wand, Mitte), überblendet beim Szenenwechsel, blendet erst nach dem Pulsieren ein, lädt Abfolge-Bilder vor. | Store: aktuelle `projection`, `highlightStartedAt`; `config/scenes.js`; `wallMaterial` |
| **HueLights** | Leuchtband in den Farben des oberen Bildrands; Farben wechseln mit der Szene. | Store: `hueOn`, Sichtbarkeit des Bildes; Bild von Screens (über Store-Feld `currentTexture`) |
| **ScreenBlend** | Überblendung in der Abfolge: Schicht mit dem bisherigen Bild liegt über den Wänden und blendet aus. | Store: `sequenceView.fading`, `sequenceMix`; `wallMaterial` |
| **Climate** | Farb-Overlay mit Verlauf auf Wänden/Boden/Decke und farbiges Raumlicht (Wärme/Kälte). | Store: `sequenceView.climateFrom/To`, `sequenceMix`; `config/scenes.js` (CLIMATES) |
| **Highlights** | Pulsieren und Leuchten der aktiven Teilgruppe (Lautsprecher, Beamer, Platte) im Titel-Orange; Hover-Verstärkung; Dimmen/Fokus während Surround; Aufleuchten bei Vibration. | Store: `section.highlight`, `hoveredPart`, `surround.weights`, `rumble`; `parts` |
| **Speakers** | Hover und Klick auf Lautsprecher (vorderstes Objekt, durchlässige Wände überspringen); Klick → Beep aus der Richtung + Schallwellen. | Store: `surround.status` (gesperrt während Einspielung), `transparentWalls`; `parts.speaker` |
| **Plate** | Lässt die Bodenplatte gemäß Vibrationsstärke zittern und zeigt die Wellen. | Store: `rumble`; `plate` |
| **VideoAnalyzer** | Misst pro Bild Bass (Videoton + Szenen-Sound) und Bildruckeln und schreibt die geglättete Vibrationsstärke in den Store. Rechnet nur, zeigt nichts. | Store: `video` (läuft? vibriert?); Video-Element, Analyser |
| **WalkInOrb** | Pulsierender Button in der Raummitte; Klick → Maus einfangen + „im Raum stehen“ starten. | Store: `section.walkIn`, `immersion.mode`; `eye` |
| **SoundWaves** | Schallbögen „)))“ vom Lautsprecher Richtung Raummitte. | Store: Liste `speakerPings` (Lautsprecher + Zeitpunkt) |
| **ScentCloud** | Lila Duftwolke in der Raummitte. | Store: Liste `scentBursts` (Zeitpunkte) |

**Wiederkehrende Muster einmal gelöst:**
- `effects/useEffectPool.js` ist das gemeinsame „anlegen → pro Bild Fortschritt 0…1 → aufräumen“ für SoundWaves, ScentCloud und die Platten-Wellen.
- `scene/lib/pulse.js` sammelt Puls und weiches Nachführen (`damp`), statt über 20 Kopien.
- `audio/spatialSound.js` baut die Signalkette für einen Lautsprecher an einer einzigen Stelle. Beep, Surround und Raketensound nutzen sie gemeinsam.

---

## 3. Der Store (`src/store/useStore.js`)

**Bibliothek:** [Zustand](https://zustand.docs.pmnd.rs/). Sie ist klein, aus demselben Umfeld wie React Three Fiber und lässt sich **außerhalb von React** lesen und schreiben (`useStore.getState()` in `useFrame`, in Timelines). Das löst nebenbei auch keine unnötigen Neuzeichnungen aus.

**Grundregeln:**
- Nur **Anwendungszustand** gehört in den Store. Three.js-Objekte (Meshes, Materialien) bleiben in den Komponenten.
- **Keine Zähler als Ereignisse.** Statt `scentRequest++` gibt es eine Aktion `releaseScent()`, die einen Eintrag in `scentBursts` legt. Die Wolke zeigt diese Liste an und räumt abgelaufene Einträge weg.
- Werte, die sich **jedes Bild** ändern (z. B. `rumble`, Flugfortschritt), werden ohne Abonnement gelesen (`getState()`). So entsteht kein Neuzeichnen.

| Bereich | Werte | Wer ändert | Wer liest |
|---|---|---|---|
| **Navigation** | `sectionIndex` (+ abgeleitet: `section` aus `config/sections.js`), `navigationLocked` | `useSectionNavigation` (Mausrad/Tasten/Wischen); Sperre durch Im-Raum-Modus | App/UI (Titel, Infobox, Fortschritt), alle 3D-Komponenten, `useSectionTimelines` |
| **Ansicht/Kamera** | `immersion: { mode: null \| 'free' \| 'cinematic', progress 0…1, yaw, pitch }` | WalkInOrb (`enterRoom`), Esc/Pointer-Lock-Verlust (`exitRoom`), Flug-Timeline (`progress`), CameraRig (Blick) | CameraRig, Turntable, UI (Hinweise, Bedienleiste ausblenden), Navigation (Sperre) |
| **Szenen** | `sceneIndex`, `projection` (abgeleitet: Szene des Abschnitts, während einer Abfolge deren Bild) | Bedienleiste (`nextScene`), Abfolge-Timeline | Screens, HueLights, UI |
| **Highlight** | `highlightStartedAt`, `hoveredPart` | `useSectionTimelines` (beim Abschnittswechsel), Speakers (Hover) | Highlights, Screens (Einblenden nach dem Pulsieren) |
| **Hue Lights** | `hueOn` | Bedienleiste | HueLights, UI |
| **Duft** | `scentBursts: [{ id, time }]` | Bedienleiste (`releaseScent`), ScentCloud (aufräumen) | ScentCloud |
| **Lautsprecher** | `speakerPings: [{ id, speaker, time }]` | Speakers (Klick), SoundWaves (aufräumen) | SoundWaves |
| **Surround** | `surround: { status: 'idle' \| 'waiting' \| 'blocked' \| 'loading' \| 'playing' \| 'done', progress, weights }` | Surround-Timeline | Highlights (Leuchten), Speakers (Klick-Sperre), UI (Hinweise) |
| **Video** | `video: { status: 'idle' \| 'playing' \| 'paused', rumbling }`, `rumble` (0…1, pro Bild) | Bedienleiste (Play/Pause), Video-Timeline (`rumbling`, Ende), VideoAnalyzer (`rumble`) | Plate, Turntable, CameraRig (Zittern), Highlights, UI (Play-Symbol) |
| **Abfolge** | `sequence`, `sequenceView` (aktueller Übergang: wovon wohin), `sequenceMix` (Fortschritt 0…1, gemeinsam für alle) | Video-Timeline (Schritte nach dem Video) | Screens, ScreenBlend, Climate, UI (Thermometer) |
| **Fachbegriff** | `glossaryTerm` (Schlüssel aus `config/glossary.js` oder null) | GlossaryText (`openGlossary`/`closeGlossary`), GlossaryPopup (Esc, Tippen daneben), `goToSection` (zurücksetzen) | GlossaryText, GlossaryPopup |
| **Ton** | `audioUnlocked` | `audio/audioContext.js` (erste Nutzeraktion) | Surround-Timeline (blockiert → wartet) |

**Abschnittswechsel als eine Aktion:** `goToSection(i)` setzt den Index **und** setzt alles Abschnittsbezogene zurück: Video-Status, Abfolge, Surround, Hover, `highlightStartedAt`. Heute geschieht das verteilt (Abschnitts-ids in `videoSection`, `sequence.section`, mehrere Effekte). Künftig steht es an einer Stelle.

### Stand nach Schritt 4

Umgesetzt in [`src/store/useStore.js`](src/store/useStore.js). Die Werte tragen vorerst noch die Namen und die Form aus `App.jsx`, damit sich das Verhalten nicht ändert:

| Im Store | ersetzt |
|---|---|
| `sectionIndex`, `stepSection` | `useState` im Navigations-Hook |
| `immersiveMode`, `enterRoom`, `exitRoom` | `useState` in App + Rückruf `onImmersiveChange` |
| `hueOn`, `toggleHue` · `sceneIndex`, `nextScene` | `useState` in App |
| `scentBursts`, `releaseScent`, `takeScentBursts` | Zähler `scentRequest` |
| `surroundStatus`, `setSurroundStatus` | `useState` in App + Rückruf `onSurroundChange` |
| `videoSection`, `toggleVideo`, `rumbling`, `setRumbling`, `videoEnded` | `useState` in App + Rückrufe `onVideoEnded`, `onVideoRumble` |
| `videoAtPoster` | `texture.userData.atPoster`; `userData.rumbleReported` entfällt (= `rumbling`) |
| `sequence`, `sequenceView`, `showInSequence`, `nextSequenceStep` | `useState` in App |
| Selektoren `selectSection`, `selectProjection`, `selectClimateTo`, `selectTemperature`, `selectVideoPlaying`, … | Berechnungen in App |

`ModelView` hat **keine Props** mehr. Es liest alles aus dem Store und schreibt dorthin zurück.

**Abweichungen vom Plan:**
- **Duft als Auftragsliste:** Der Button legt einen Auftrag an. Die 3D-Szene holt ihn im nächsten Bild ab und leert die Liste (`takeScentBursts`). Das ist einfacher als „Liste anzeigen, abgelaufene entfernen“ und ebenso eindeutig.
- **Noch nicht umgesetzt (bewusst):** `goToSection` mit gemeinsamem Zurücksetzen. Das kommt mit `useSectionTimelines` in Schritt 6. Die Abfolge-Timer und der verzögerte Einflug laufen bis dahin als Effekte in `App.jsx`, aber mit Store-Aktionen. `speakerPings` und `hoveredPart` sind bisher nur innerhalb von ModelView nötig. Sie kommen mit den Komponenten Speakers/SoundWaves in Schritt 5 in den Store.
- **Übrige `userData`:** Was jetzt noch in `userData` steht, ist kein Anwendungszustand. Es sind interne Animationswerte (z. B. Sichtbarkeit des Bildes, Leuchtstärke des Orbs, Klima-Overlay), Zwischenspeicher (Hue-Farben) und feste Modelldaten (Seitenverhältnisse, Zuordnung zur Wand). Das gehört nicht in den globalen Store. Es wandert in Schritt 5 in die `useRef`s der jeweiligen Komponente. Dort, wo es mehrere Komponenten brauchen (Sichtbarkeit des Bildes → HueLights), kommt es dann in den Store.

---

## 4. Abläufe: Store hält den Zustand, Timeline führt aus

### Was eine GSAP-Timeline wird – und was nicht

| Ablauf | Umsetzung | Warum |
|---|---|---|
| **Kameraflug** in den Raum und zurück (3,5 s) | GSAP-Tween auf `immersion.progress` mit eigener Ease-Funktion (*smootherstep*, identisch zu heute) | echter Ablauf mit Start/Ende, abbrechbar, gleiche Kurve wie bisher |
| **Video-Abfolge** (taktile Wahrnehmung) | `timelines/videoSequence.js`, zwei Phasen (siehe unten) | heute verteilt auf `videoTimeline`, `setTimeout` (Einflug), `onVideoEnded`, Abfolge-Timer in App |
| **Abfolge Wüste/Winter** | Teil der Video-Timeline (Phase B): Bild, Klima, Temperatur zu ihren Verzögerungen, danach Rückflug | ersetzt die `setTimeout`-Kette in `App.jsx` |
| **Surround-Einspielung** | `timelines/surround.js`: wartet auf „Kamera steht“ und Ton-Freigabe, startet den Ton, hält `status`/`progress` im Store | Start/Abbruch wie bei Timelines; **Tonverlauf selbst bleibt auf der Uhr des AudioContext** (siehe Entscheidungen) |
| Höhenwinkel/Zoom/Drehteller gleiten zur Ansicht | bleibt `damp` in `useFrame` (CameraRig, Turntable) | reaktive Bewegung ohne festes Ende – laut Regeln erlaubt |
| Pulsieren (3×), Wellen, Duftwolke, Hover | bleibt zeitbasiert in den Komponenten (`pulse.js`, `useEffectPool`) | Darstellung, keine Ablaufsteuerung |
| Thermometer-Säule | CSS-Übergang (wie heute) | reine Oberfläche |

### Video-Abfolge im Detail (zwei Phasen, je eine Uhr)

```
Phase A – läuft auf der Uhr des VIDEOS            Phase B – läuft auf der GSAP-Uhr
(Timeline pausiert, wird jedes Bild auf            (normale Timeline)
 video.currentTime gesetzt → bleibt synchron,
 auch wenn das Video kurz puffert)

 0 s ─ Play                                       stopAt ─ Video anhalten
 vibrateFrom ─ rumbling = true, Sound starten      +0 s    Wüste einblenden
 vibrateFrom + 2 s ─ Einflug (cinematic)           +3 s    Thermometer, warm
 stopAt ─ ► weiter mit Phase B                     10 s    Temperatur fällt → +2,5 s Winter, kalt
                                                   20 s    Rückflug, alles zurücksetzen
```

Die Zeitpunkte kommen **unverändert** aus `config/scenes.js` (`vibrateFrom`, `stopAt`, `after[…]`) und `VIDEO_FLY_IN_DELAY` (2000 ms).

### Start und Abbruch

- **`useSectionTimelines`** ist der einzige Ort, der Abläufe startet und beendet. Er hört auf `sectionIndex` und relevante Store-Werte, etwa den Video-Status.
- Jeder Ablauf läuft in einem **`gsap.context()` des Abschnitts**. Beim Abschnittswechsel genügt `context.revert()`: Alle Timelines und Tweens werden gestoppt, und die Aufräum-Funktionen laufen (Sound sanft ausblenden, Video auf Standbild, Im-Raum beenden, Abfolge zurücksetzen).
- **Esc** beendet nur den Im-Raum-Modus (Rückflug). Eine laufende Abfolge läuft wie heute draußen weiter, bis sie endet oder man den Abschnitt verlässt.
- **Pause** pausiert die Video-Timeline (Phase A) samt Video. Ein neues **Abspielen nach dem Ende** startet die Timeline neu.
- Es laufen **nie** Timer weiter, nachdem ein Abschnitt verlassen wurde. Das behebt den in `ASSESSMENT.md` genannten Randfall.

### Wer steuert was

| | Store | Timeline | Komponente |
|---|---|---|---|
| Rolle | hält den **aktuellen Stand** | **entscheidet, wann** sich der Stand ändert | **zeigt** den Stand an |
| Beispiel Einflug | `immersion.mode = 'cinematic'`, `progress` | tweent `progress` 0 → 1 in 3,5 s | CameraRig setzt Kamera gemäß `progress` |
| Beispiel Wüste | `sequenceView` = Übergang zu `desert`/`warm`, `sequenceMix` | tweent `sequenceMix` 0 → 1; alle lesen denselben Wert und laufen dadurch parallel | Screens blendet ein, Climate färbt, Thermometer steigt |

---

## 5. Reihenfolge des Herauslösens (Schritte 4–6)

Prinzip: **erst das Fundament, dann die unabhängigsten Teile, zuletzt das Zentrum.** Nach jedem Punkt laufen `npm run lint`, `npm run build` und `npm test`, und es gibt einen eigenen Commit. Du prüfst im Browser.

**Schritt 4 – Store (Verhalten unverändert)**
1. `zustand` und `gsap` installieren, `useStore.js` mit allen Werten aus Abschnitt 3 anlegen.
2. `useSectionNavigation` schreibt in den Store, App liest von dort.
3. App-Zustände nacheinander in den Store: Hue, Szene, Duft (Zähler → `scentBursts`), Im-Raum-Modus, Surround-Status, Video/Abfolge. ModelView bekommt diese Werte dann aus dem Store statt als Props. Ziel: **keine Props mehr zwischen App und ModelView** außer dem Zusammenbau.

**Schritt 5 – `ModelView.jsx` aufteilen** (von außen nach innen)
1. **Reine Funktionen → `scene/lib/`, Konstanten → `config/`.** Kein Verhaltensrisiko. Die Unit-Tests importieren danach direkt, der Quelltext-Helfer entfällt.
   *Erledigt.* Abweichungen vom Ordnerplan: zusätzlich `config/sounds.js` (Beep, Surround) und `scene/lib/surround.js` (Surround-Rechnung, getrennt von `listener.js`). `PROJECTION_ALIGN` steht bei `cropToAspect` in `wallMapping.js`. Die Hue-Farben werden statt in `texture.userData` in einer `WeakMap` zwischengespeichert. Nur bereichsübergreifende Konstanten liegen in `config/`, alle anderen wandern mit ihrer Komponente.
2. **Icons und UI-Teile aus `App.jsx`** → `icons/`, `ui/`. Nur HTML, keine 3D-Logik.
   *Erledigt.* `SoundHints` und `ImmersiveHint` liegen gemeinsam in `ui/Hints.jsx`. Play und Pause sind ein Icon (`PlayPauseIcon`). Die Bedienleiste, die Hinweise und die Fortschrittsleiste lesen den Store selbst.
3. **`useModel`** herauslösen: gemeinsame Datenbasis für alle folgenden Komponenten.
   *Erledigt.* Das aufbereitete Modell wird pro geladener Datei zwischengespeichert (`WeakMap`), damit alle Komponenten dieselbe Kopie bekommen. Zusätzlich liefert der Hook `center`, `roomBox` und `roomCenter`. Hue-Leiste, Klima-Overlay und Platten-Wellen werden vorerst in ModelView erzeugt und per `useLayoutEffect` an- und abgehängt. Sie ziehen mit ihren Komponenten um.
4. **WalkInOrb**: in sich geschlossen.
   *Erledigt.* Den Drehteller bekommt der Orb vorerst als Ref von ModelView. Mit Turntable (Punkt 10) wird das neu geregelt. **Reihenfolge pro Bild:** ModelView rechnet Drehteller und Kamera mit `useFrame`-Priorität −1 *vor* allen Feature-Komponenten. Negative Prioritäten ändern nichts am automatischen Zeichnen, nur positive tun das. Gemeinsame Hilfsfunktion `fade()` (weiches Ein-/Ausblenden) in `scene/lib/pulse.js`. Der Orb legt pro Bild keinen neuen Vektor mehr an.
5. **SoundWaves, ScentCloud** mit `useEffectPool`: unabhängig, nur Store-Listen.
   *Erledigt.* `useEffectPool` ist eine kleine Klasse mit eigener `Group`: `add`, `update(now, animate)` und Aufräumen beim Abbau. Der Lautsprecher-Klick (noch in ModelView) legt über `pingSpeaker` einen Auftrag `speakerPings` an, mit Positionen als `[x, y, z]`, nicht als Three.js-Objekte. Die Bildschirm-Projektion der Bögen nutzt wiederverwendete Vektoren, pro Bild wird nichts mehr neu angelegt.
6. **HueLights**, dann **Climate**: eigene Meshes, wenig Verflechtung.
   *Erledigt.* HueLights erkennt den Bildwechsel selbst: Ändert sich `wallMaterial.emissiveMap`, übernimmt es im selben Bild die Farben. ModelView ruft dafür nichts mehr auf. Die Sichtbarkeit des Bildes liest es vorerst noch aus `wallMaterial.userData.show`, das zieht mit Screens um. Climate enthält Overlay und Raumlicht und bekommt den Drehteller als Ref. Mit diesem Punkt ist auch die Lint-Regel `react-hooks/immutability` für `src/scene/**` abgeschaltet (Begründung in `eslint.config.js`).
7. **Walls**, dann **Screens**: Screens ist komplex (Video, Überblendung, Layouts) und baut auf Walls auf.
   *Erledigt*, in zwei Teilen. `Walls.jsx` übernimmt das Durchlässig-Machen. `Screens.jsx` lädt, tauscht und blendet die Bilder (Laden in `scene/lib/projections.js`). Die Video-Wiedergabe liegt abweichend vom Plan in einer eigenen Datei `ScreenVideo.jsx`, damit Screens unter 300 Zeilen bleibt. Die Reihenfolge pro Bild steht ausdrücklich in `scene/frameOrder.js` (video −3, camera −2, screens −1, Rest 0). Die Sichtbarkeit des Bildes (`imageShow`) und der Beginn der Hervorhebung (`highlightStartedAt`) liegen im Store. Der Bild-Zustand (`show`, `pending`) steht nicht mehr in `userData`. Feste Modelldaten (Grundfarbe, Seitenverhältnisse, Wand-Zuordnung) bleiben vorerst dort, weil die Tests sie nutzen und sie sich nie ändern. Das Video-Laufzeitobjekt `videoState` teilen sich ScreenVideo und die Vibration in ModelView als Ref, bis Punkt 9.
8. **Highlights** und **Speakers**: teilen sich die Teile-Materialien. Hover/Klick hängt an Surround.
   *Erledigt.* `Speakers.jsx` umschließt das Modell, empfängt so Hover und Klicks und enthält Surround-Start, -Ablauf und -Abbruch. `Highlights.jsx` übernimmt das Leuchten und legt den Beginn des Pulsierens fest. Was beide und ModelView austauschen, steht als einfache Werte im Store: `surroundWeights` (`{ uuid: Anteil }`), `hoveredPart` (`uuid`), `rumble`, `viewSettled`. Es sind keine Three.js-Objekte. Reihenfolge pro Bild: video −5, camera −4, speakers −3, highlights −2, screens −1, Rest 0.
9. **VideoAnalyzer** und **Plate**: brauchen Video und Screens.
   *Erledigt.* `VideoAnalyzer.jsx` misst Bass und Bildruckeln und schreibt `rumble` in den Store, und zwar vor Kamera und Drehteller (`FRAME_ORDER.analyzer`), weil Raum und Kamera im selben Bild mitzittern. `Plate.jsx` lässt die Platte zittern und zeigt die Wellen. Gemeinsame Hilfsfunktion `shake()` in `scene/lib/shake.js` für Platte und Drehteller. Raum-Zittern und Kamera-Ruckeln ziehen mit Turntable/CameraRig um.
10. **Turntable** und **CameraRig** zuletzt: Fast alle anderen hängen von Kamera und Drehung ab. Hier ist das Risiko am höchsten, also kommt es erst, wenn alles andere stabil ist.
   *Erledigt.* `Turntable.jsx` übernimmt Drehung und Mitwackeln des Raums. Den Drehteller-Ref reicht ModelView an die Komponenten weiter, deren Punkte mitdrehen. `CameraRig.jsx` übernimmt Ansichten, Einpassen, Ein-/Ausflug, Umschauen, Pointer Lock, Esc und Kamera-Ruckeln. Neu im Store ist `turnSettled`. Die endgültige Reihenfolge pro Bild: video −7, analyzer −6, turntable −5, camera −4, speakers −3, highlights −2, screens −1, Rest 0. Der Kameraflug legt pro Bild keine neuen Vektoren mehr an. **`ModelView.jsx` setzt jetzt nur noch zusammen (85 statt 1.734 Zeilen).**

**Schritt 6 – Abläufe als Timelines**
1. Kameraflug als Tween (smootherstep, 3,5 s).
2. Video-Abfolge (Phase A + B) ersetzt `videoTimeline`, `setTimeout`-Einflug, `onVideoEnded` und die Abfolge-Timer.
3. Surround-Start/-Abbruch.
4. `useSectionTimelines` mit `gsap.context` für sauberes Abbrechen.

*Stand:* Punkt 1 und 2 sind erledigt, Punkt 3 und 4 sind offen bzw. anders gelöst:
- **Eine Uhr:** `timelines/TimelineClock.jsx` stellt GSAP von der Uhr der 3D-Szene weiter, als Erstes in jedem Bild (`FRAME_ORDER.timelines`). Ist der Tab im Hintergrund, stehen auch die Abläufe still.
- **Kameraflug:** `timelines/cameraFlight.js`, ein Tween auf k (linear, `FLY_DURATION` × verbleibender Weg). Die smootherstep-Kurve rechnet weiterhin CameraRig. Der Flug startet direkt bei der Store-Änderung (`subscribe`), nicht erst nach dem Neuzeichnen.
- **Video-Abfolge:** `timelines/videoSequence.js`. Phase A ist eine angehaltene Timeline, die ScreenVideo jedes Bild auf `video.currentTime` stellt, mit den Wegmarken vibrateFrom (Vibration und Sound), vibrateFrom + 2 s (Einflug) und stopAt (anhalten). Beim Zurückspulen werden Wegmarken nicht ausgelöst. Phase B (Wüste → Winter → Rückflug) startet `useSequenceTimeline` in App, sobald der Store eine Abfolge meldet.
- **Abbrechen beim Abschnittswechsel** geht ohne `gsap.context`: `stepSection` setzt Video und Abfolge im Store zurück. Daraufhin beenden die Timelines sich selbst, Phase B per Effekt-Aufräumen, Phase A beim Verlassen der Video-Szene.
- **Surround** läuft weiter auf der Uhr des AudioContext (Start/Abbruch in Speakers). Er war nicht Teil dieses Auftrags.

**Risikoarm halten:**
- Jede Komponente wird **1:1 übertragen**: gleiche Konstanten, gleiche Formeln, gleiche Reihenfolge innerhalb eines Bildes, wo das wichtig ist (z. B. erst Vibration messen, dann Kamera zittern).
- Wenn die Aufteilung auf mehrere `useFrame` die Reihenfolge ändern würde, wird sie über die **Priorität** von `useFrame` festgelegt, nicht dem Zufall überlassen.
- Lässt sich etwas nicht 1:1 übertragen, wird vorher gefragt.

---

## 6. Wichtige Entscheidungen und warum

### Browser-Regeln
- **Autoplay-Sperre:** Browser spielen Ton erst nach einem Klick, Tipp oder Tastendruck. **Mausrad-Scrollen zählt nicht.** Deshalb gibt es genau einen AudioContext (`audio/audioContext.js`), der bei der ersten Nutzeraktion freigeschaltet wird. Die Surround-Einspielung wartet sonst im Status `blocked` und startet beim ersten Klick von selbst. Video mit Ton startet nur über den Play-Button.
- **Pointer Lock** (Maus einfangen zum Umschauen) ist **nur direkt in einem Klick erlaubt.** Beim schwebenden Button passiert das im Klick. Beim automatischen Einflug ist es nicht möglich, deshalb gilt dort: Umschauen per Mausbewegung ohne Einfangen, und ein Klick fängt die Maus ein. `Esc` hebt den Lock browserseitig auf, das wird als „Raum verlassen“ erkannt.
- **Videoton nur einmal anschließbar:** `createMediaElementSource` darf pro `<video>` nur einmal aufgerufen werden. Deshalb wird der Analyser pro Element zwischengespeichert (`videoAudio.js`).

### Three.js / Darstellung
- **VideoTexture bei pausiertem Video:** Die Textur aktualisiert sich nur, während das Video läuft. Standbild und Zurückspulen brauchen ein ausdrückliches `texture.needsUpdate = true` (nach `seeked`), sonst bleiben die Wände schwarz.
- **Projektionen als Eigenleuchten** (`emissiveMap`, Grundfarbe schwarz, `toneMapped = false`): Bilder und Videos erscheinen wie eine Projektion, unabhängig vom Licht und in exakten Farben. Dasselbe gilt für das Titel-Orange der Hervorhebungen.
- **Wände per Code aufgeteilt:** Der Raum ist im Modell ein einziges Objekt. Die Wände werden über ihre Flächennormale erkannt und bekommen ein eigenes Material (Groups). Drei UV-Sätze: `uv` (Panorama über alle Wände), `uv1` (Video pro Wand), `uv2` (Video Mitte + Ränder). Gewählt wird per `texture.channel`.
- **Oberflächen ohne Bilddateien:** Leinwand (`screenSurface.js`), Boden und Bodenplatte (`floorSurface.js`) bekommen ihr Muster direkt im Shader. Wiederholte Bilder bräuchten Bildstufen (Mipmaps), und die machen auf Intel-Grafik Flächen schwarz (siehe Bekannte Fehler). Boden und Platte ändern dabei nur die Grundfarbe: Licht, Raumgefühl und das orange Leuchten wirken unverändert. Feine Körnung blendet aus, sobald ein Bildpunkt größer als ein Korn ist – sonst flimmert sie beim Drehen.
- **Überblendung als „aus – tauschen – ein“** statt echter Kreuzblende. Eine echte Kreuzblende bräuchte einen eigenen Shader. Bewusst so belassen, bis es anders gewünscht wird.
- **Kamera fest, Modell dreht sich:** Die Kamera schaut immer aus Richtung (1, ·, 1). Ansichten werden über den Drehteller erzeugt. Dadurch gilt die Einpassung (`fitCamera`) **für jede Drehstellung exakt**, und das Modell wird nie angeschnitten.
- **Layout per CSS Grid:** Das Modell hat einen eigenen Rasterbereich, Überlappungen mit der Infobox sind ausgeschlossen. Die 3D-Fläche wird nicht per `transform` skaliert, weil das die Größenmessung des Canvas verfälscht.

### Ton
- **Phantomquelle statt Einzelbox:** Der Surround verteilt den Klang wie das echte MIR auf die 3 nächsten Lautsprecher. Die Gesamtleistung bleibt gleich (Σ w² = 1). Der Subwoofer bleibt außen vor, weil tiefe Töne kaum ortbar sind.
- **Richtung relativ zur Kameraansicht:** Der Hörer steht in der Raummitte und schaut wie die Kamera. Die Richtung wird verstärkt durch HRTF, Dumpfheit hinten, Höhen oben und Hall in der Ferne.
- **Zwei Uhren, bewusst:** Tonverläufe (Surround, Lautstärkekurven) laufen auf der **AudioContext-Uhr**. Nur sie ist für Ton stichgenau. Video-Ereignisse laufen auf der **Video-Uhr**, weil das Video puffern kann. Alle übrigen Abläufe laufen auf der **GSAP-Uhr**. Die Darstellung liest den Fortschritt der jeweils maßgeblichen Uhr ab. Heute kommen vier Uhren unkoordiniert vor. Künftig hat jede eine klar umrissene Aufgabe.

### Struktur
- **Zustand statt Props-Ketten:** Ein Store ersetzt 17 Props, Zähler-Ereignisse und Rückruf-Ketten. Gewählt wurde die Bibliothek Zustand, weil sie sich ohne Neuzeichnen aus `useFrame` lesen lässt.
- **GSAP für Abläufe:** eine Uhr, Pausieren, sauberes Abbrechen (`gsap.context`), eigene Ease-Kurven. Damit bleiben die bisherigen Bewegungen exakt erhalten.
- **Lint-Regeln nicht mehr umgehen:** Das pro Bild veränderte Three.js-Objekt ist in React Three Fiber der vorgesehene Weg. Die Regel `react-hooks/immutability` wird deshalb **für `src/scene/**` gezielt und kommentiert** in `eslint.config.js` angepasst, statt Code nur zu verschieben.
- **Modellabhängigkeit gebündelt:** Alle Objektnamen und Annahmen über das Modell (Namen, offene Seite, Drehung) stehen in `config/model.js`. Ein späteres „Lautsprecher-Layout per Konfiguration“ setzt genau dort an. Das ist nicht Teil dieses Umbaus.
- **Fachbegriff-Popup ohne Timer:** Hovern öffnet sofort (Store), sichtbar wird das Popup erst nach einer CSS-Verzögerung (`animation-delay`). Wer nur kurz über das Wort fährt, sieht nichts – und es bleibt kein Timer übrig, der beim Abschnittswechsel aufgeräumt werden müsste. Das Popup fängt keine Maus ab (`pointer-events: none`), sonst würde es beim Erscheinen das Hovern beenden. Die Unschärfe (`backdrop-filter`) wirkt nur auf den 3D-Bereich; auf schwacher Grafik kann sie Leistung kosten, solange das Popup offen ist.
- **Keine externen Ressourcen, Pfade über `asset()`:** Datenschutz (Schrift lokal) und Hosting in Unterordnern (`base` in `vite.config.js`).

### Offen bzw. bewusst nicht Teil des Umbaus
- **Handy-Ansicht:** Das Raster ist vorbereitet, Bedienung per Touch folgt später.
- **`prefers-reduced-motion` in 3D:** *erledigt in Schritt 7.* `reducedMotion` im Store, Werte in `config/views.js`, umgesetzt in Turntable, CameraRig, Plate, WalkInOrb und `cameraFlight`.
- **Ladeanzeige und Fehlerbehandlung:** *erledigt in Schritt 7.* Die 3D-Ansicht wird per `React.lazy` nachgeladen. Die Ladeanzeige zeigt den Fortschritt des Modells (`useLoader` mit `onProgress`). Die Error Boundary (`ui/SceneErrorBoundary.jsx`) fängt Fehler der 3D-Ansicht ab, der WebGL-Kontextverlust wird in `ModelView` überwacht. Medienfehler meldet `reportMediaError` im Store.
- **Noch offen (Performance):** Die Bewegungsmessung liest jedes Videobild per `getImageData` im Hauptthread. Eine Drosselung würde die Vibration verändern. Während der Raster-Übergänge (1,2 s) wird die Zeichenfläche bei jedem Bild neu skaliert. Beides fällt erst auf schwacher Hardware bzw. mobil auf, also bei Schritt 8.

---

## Bekannte Fehler

### Video läuft beim Zurückkehren in den Abschnitt von selbst wieder an

- **Beobachtung:** Video in „taktile Wahrnehmung“ starten, den Abschnitt vor dem Einflug verlassen und zurückkehren. Das Video startet dann von vorn neu, ohne Klick, und der Button zeigt „Video anhalten“.
- **Ursache:** Der Store merkt sich, in welchem Abschnitt das Video gestartet wurde (`videoSection`). Beim Verlassen gilt es als gestoppt, bei der Rückkehr passt die Abschnitts-id wieder.
- **Seit wann:** schon auf `master` vor Schritt 4 (geprüft am 30.10.2026 im Vergleich), also kein Fehler aus dem Umbau.
- **Plan:** Das in Schritt 6 geplante gemeinsame Zurücksetzen beim Abschnittswechsel (`goToSection`) würde das beheben, ändert damit aber das Verhalten. Vorher fragen.
- **Behoben in Schritt 6:** Mit dem gewünschten sauberen Abbrechen beim Verlassen eines Abschnitts setzt `stepSection` das Video zurück. Bei der Rückkehr steht es wieder auf dem Standbild.

### Rückwand in Chrome zu dunkel (Geruchsausgabe)

- **Beobachtung:** Im Abschnitt „Geruchsausgabe“ (Lavendel) erscheint die Rückwand deutlich dunkler als die Seitenwände. Das tritt schon auf, wenn man von der Startseite direkt hinscrollt, ohne vorher etwas zu bedienen.
- **Wo:** nur in Chrome mit Grafikkarte *Intel UHD Graphics 620* (`chrome://gpu`: ANGLE, Direct3D11, Treiber 22.20.16.4771). In der Browser-Vorschau von VS Code und im Testbrowser (Playwright/SwiftShader) ist die Wand korrekt hell.
- **Seit wann:** schon auf `master` **vor** Schritt 4 vorhanden (geprüft am 29.10.2026). Der Fehler stammt also nicht aus dem Umbau.
- **Vermutung (noch nicht geprüft):** Direkt an der Rückwand liegen mehrere halbdurchsichtige Flächen übereinander: Wandmaterial (`transparent`), Klima-Overlay und Hue-Leiste. Je nach Grafikkarte werden sie in anderer Reihenfolge oder mit anderer Tiefengenauigkeit gezeichnet. Dann kann eine eigentlich unsichtbare Fläche (Deckkraft 0) die Wand verdecken oder abdunkeln. Dass nur eine Wand betroffen ist, spricht gegen einen allgemeinen Belichtungsfehler.
- **Plan:** Behebung **nach Abschluss des Umbaus** (Entscheidung vom 29.10.2026, nach Schritt 5.1 erneut bestätigt: VS-Code-Vorschau korrekt, Chrome weiterhin dunkel). Dann sind Walls, Screens, Climate und HueLights eigene Komponenten und lassen sich einzeln abschalten, um den Verursacher zu finden. Die Behebung kommt als eigener Commit und wird in Chrome auf dieser Grafikkarte geprüft.
- **Ursache gefunden und behoben** (02.11.2026, Branch `fix/rueckwand-dunkel`). Es ist ein Fehler im Grafiktreiber und lag nicht an überlagernden Flächen (die Vermutung oben war falsch). Schwarz bzw. dunkel wird die Wand nur, wenn alles zusammenkommt: Bildstufen (Mipmaps), sRGB-Format und schräge (anisotrope) Filterung, bei einem Bild, das nur wenig verkleinert dargestellt wird. Das betrifft das kleine Lavendelbild (2000 px) auf der Rückwand, und je kleiner das Fenster, desto dunkler. Getestet auf der betroffenen Grafikkarte: Jede der drei Zutaten allein abzuschalten machte die Wand hell. Schwächere Filterung (2, 4) half nicht. Wald und Strand (8192 px) sind nicht betroffen. Der Fehler tritt aber **nicht immer gleich** auf: Ohne schräge Filterung war die Wand im ersten Test hell, im zweiten wieder dunkel. Nur ohne Bildstufen war sie zuverlässig richtig.
- **Lösung:** Bilder unter 4096 px Breite (Lavendel, Wüste) werden **ohne Bildstufen** und ohne schräge Filterung gezeichnet (`scene/lib/projections.js`). Große Panoramen behalten beides und bleiben an den Seitenwänden scharf und flimmerfrei. Auf der betroffenen Grafikkarte bestätigt: Die Rückwand ist in jeder Fenstergröße hell.
- **Bekannte Nebenwirkung:** Während man das Fenster größer oder kleiner zieht, flimmern die feinen Lavendelreihen kurz, weil ohne Bildstufen abgetastet wird. Steht das Bild still, sieht man davon nichts. Mögliche spätere Verbesserung: Bildstufen selbst berechnen und mitliefern, statt sie vom Treiber erzeugen zu lassen. Das muss auf der betroffenen Grafikkarte geprüft werden.
