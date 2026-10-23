# Projektbewertung: MIR 3D (Mehrsinnlicher Interaktionsraum)

Stand: 22.10.2026 · Grundlage: Quellcode in `src/`, `package.json`, `public/`, `git log` (9 Commits), Build-Ausgabe, ESLint.
Am Code wurde für diese Bewertung nichts geändert.

**Vorab, der Ehrlichkeit halber:** Der Großteil des Codes ist in vielen kleinen Iterationen als Antwort auf einzelne Wünsche entstanden („füge X hinzu“, „ändere Y“), überwiegend KI-generiert und ohne zwischengeschaltete Aufräumrunden. Genau so sieht er aus: Jede Funktion ist für sich nachvollziehbar und kommentiert. Die Gesamtstruktur ist aber nie entworfen worden, sie ist gewachsen.

---

## 1. Anforderungen: Was macht das Projekt tatsächlich?

**Zweck:** Eine Präsentations-Website (Scrollytelling) für den physischen „Mehrsinnlichen Interaktionsraum“ der HTW. Sie erklärt die Sinneskanäle des Raums an einem 3D-Modell.

**Funktionen (6 Abschnitte, Wechsel per Mausrad/Pfeiltasten/Wischen, kein echtes Scrollen):**

| Abschnitt | Funktionen |
|---|---|
| Start / Kurzbeschreibung | Rotierendes 3D-Modell, Titel, Platzhaltertext |
| Soundsystem | Frontalansicht, halbdurchlässige Wände, 16 Lautsprecher leuchten; Surround-Einspielung (Phantomquelle wandert 2× im Kreis, synchronisiertes Leuchten); Klick auf Box = Beep mit Richtungswirkung (Web Audio, HRTF) + Schallwellen-Animation |
| Visuelle Möglichkeiten | Panoramen auf 3 Leinwänden (UV-Mapping per Code), Szenenwechsel, „Hue Lights“ (Ambilight aus Bildfarben), schwebender Button → im Raum stehen mit Maus-Umschauen (Pointer Lock) |
| Taktile Wahrnehmung | Video auf der Rückwand (Ränder auf den Seitenwänden), Bodenplatte vibriert (Grundpegel + Basserkennung + Bildbewegungsanalyse), Wellen, automatischer Kameraflug, Raketensound; danach Abfolge Wüste/Winter mit Thermometer, Farb-Overlay und Raumlicht |
| Geruchsausgabe | Lavendel-Panorama, Duft-Button → Partikelwolke |

**Daten:** Keine Nutzerdaten, kein Backend, keine Persistenz. Statische Inhalte: 1 GLB-Modell (1 MB), 5 Panoramen (11 MB), 3 Sounddateien (7,9 MB, davon 8 MB unkomprimiertes WAV), 1 Video (1,5 MB). Gesamt **~21 MB Medien**. Alle Texte sind noch **Lorem ipsum**.

**Nutzer:** Besucher der Website (Desktop, Maus, idealerweise Kopfhörer). **Mobil explizit noch nicht unterstützt.**

**Hosting:** Noch keines. Es handelt sich um eine rein statische Seite (`vite build` → `dist/`). Sie wäre auf GitHub Pages, Netlify oder einem HTW-Webserver lauffähig, aber siehe Problem P12 (absolute Pfade).

**Einordnung:** Inhaltlich ist es eine *interaktive Präsentation mit Echtzeit-3D, Audio-DSP und zeitgesteuerten Abläufen*, technisch also näher an einem kleinen Spiel als an einer Website.

---

## 2. Stack-Bewertung

### Ist-Stack
React 19 · @react-three/fiber 9 · @react-three/drei 10 · three 0.186 · Vite 8 · ESLint 10 mit `eslint-plugin-react-hooks` 7 (React-Compiler-Regeln) · reines JavaScript, kein TypeScript, keine Tests.

### Passt der Stack zu den Anforderungen?
**Grundsätzlich ja.** Vite + three.js ist für 3D im Browser die naheliegende Wahl. React für Navigation, Infobox und Bedienleiste ist vertretbar. R3F ist für React-Entwickler der etablierte Weg zu three.js. Die Versionen sind **aktuell, nichts ist veraltet.**

**Aber: Der Code nutzt den Stack nicht so, wie er gedacht ist, und arbeitet an mehreren Stellen dagegen.**

### Konkrete Stellen, an denen gegen den Stack gearbeitet wird

| # | Stelle | Problem |
|---|---|---|
| S1 | `ModelView.jsx`: `animateHighlight`, `animateWalls`, `shake`, `animateRipples` … (über 40 Funktionen auf Modulebene) | R3F lebt von **Komponenten** (`<Speakers/>`, `<Plate/>`, `<Walls/>`), die jeweils ihr eigenes `useFrame` haben. Hier gibt es **eine** Komponente `MIR` mit einem `useFrame`, das alles imperativ steuert. R3F wird damit faktisch nur als Canvas-Wrapper genutzt, und die Vorteile (Deklarativität, Zusammensetzbarkeit) fallen weg. |
| S2 | Kommentar Z. ~908: *„Eigene Funktion außerhalb der Komponente, da … React-Regeln gelten dafür nicht“* | Mehrfach wurde Code **nur deshalb** in Modul-Funktionen verschoben, damit die React-Compiler-Lintregel (`react-hooks/immutability`) nicht anschlägt. Das ist **ein Umgehen des Linters, keine Lösung.** Richtig wäre: Die Regel für R3F-Dateien bewusst abschalten (Mutation von Three-Objekten pro Frame ist in R3F der vorgesehene Weg) oder veränderlichen Zustand in Refs bzw. einem Store halten. |
| S3 | `userData` als Zustandsspeicher (`wallMaterial.userData.show/tint/pending`, `glow.userData.level`, `texture.userData.atPoster/rumbleReported`) | Anwendungszustand ist über Three.js-Objekte verstreut. Er ist nicht auffindbar, nicht typisiert und nicht testbar. |
| S4 | „Zähler als Ereignis“ (`scentRequest`, früher `playRequest`) und `onXChange`-Callbacks quer durch die Komponenten | React-Props werden als Event-Bus missbraucht. Ein kleiner Store (z. B. Zustand) oder ein expliziter Event-Kanal wäre angemessen. |
| S5 | Zeitsteuerung verteilt auf `setTimeout` in `App.jsx` (5×), `useFrame` + `damp`, `performance.now()`, `state.clock`, `video.currentTime` und `AudioContext.currentTime` | **Vier verschiedene Uhren** steuern zusammenhängende Abläufe (Video → Vibration → Sound → Kameraflug → Wüste/Winter). Hier fehlt eine Timeline-Bibliothek bzw. eine Zustandsmaschine. Das ist die Wurzel der häufigen Nachbesserungen beim Video-Ablauf. |
| S6 | Sequenz-Logik halb in `App.jsx` (`sequence`, `sequenceView`, Timer), halb in `ModelView.jsx` (`videoTimeline`, `stopAt`, `vibrateFrom`) | Ein Ablauf ist auf zwei Schichten verteilt, die über Callbacks und Props kommunizieren. |

### Überflüssige oder falsch platzierte Abhängigkeiten
- **`@types/three` steht in `dependencies`** und wird nicht gebraucht, weil das Projekt reines JavaScript ist. Wenn überhaupt, gehört das Paket in `devDependencies` (gilt sinngemäß auch für `@types/react*`).
- **`@react-three/drei`** liefert nur `useGLTF` und `Billboard`. Das ist vertretbar, weil drei tree-shakeable ist, ein Großteil der Paketidee bleibt aber ungenutzt.
- Sonst ist nichts überflüssig, und **es gibt keine veralteten Pakete.**

### Welchen Stack ich heute wählen würde
**Keinen grundlegend anderen, aber mit drei Ergänzungen:**

1. **Vite + React + R3F + three bleiben**, weil sie für das Ziel passen, die Einarbeitung schon geschehen ist und das Ökosystem groß ist.
2. **+ Zustand (State-Store):** In R3F verbreitet, ein Store ist von außerhalb von React lesbar und schreibbar (auch in `useFrame`, ohne neu zu rendern). Er ersetzt Prop-Drilling, Zähler-Events und `userData`-Zustand.
3. **+ GSAP oder Theatre.js für Abläufe/Timelines:** Kameraflüge, Einblendungen und die Abfolge Video → Wüste → Winter sind klassische Timeline-Aufgaben. Eine Timeline gibt **eine** Uhr, Pausieren, Abbrechen und Debuggen, statt vieler `setTimeout`- und `damp`-Konstruktionen.
4. **+ TypeScript (schrittweise):** Bei 17 Props allein auf `MIR` und frei geformten Konfigurationsobjekten (`scenes.js`, `sections.js`) fängt TypeScript echte Fehler ab, etwa Tippfehler in Szenen-Namen, die heute stillschweigend `undefined` ergeben.

Eine Alternative wäre **Vanilla three.js ohne React**. Das ist bei diesem stark imperativen Code nicht abwegig. Für die HTML-Oberfläche (Infobox, Bedienleiste, Navigation, später Mobil) bringt React aber echten Nutzen. Ein Wechsel würde viel Arbeit kosten und wenig gewinnen. **Keine Empfehlung.**

---

## 3. Code-Zustand

### Kennzahlen
| Datei | Zeilen | Bemerkung |
|---|---|---|
| `src/ModelView.jsx` | **1.743** | über 40 Modul-Funktionen, 66 Konstanten; `MIR`: 17 Props, 15 Refs, 7 Effekte, 1 `useFrame` mit über 15 Aufgaben |
| `src/App.jsx` | 460 | 10 `useState`, 5 `setTimeout`, 5 Komponenten inkl. SVG-Icons inline |
| `src/App.css` | 441 | |
| `src/spatialSound.js` | 283 | 4 Abspielwege für Audio |
| Rest | < 120 je Datei | |

Build: **1,36 MB JS (380 kB gzip) in einem einzigen Chunk**. Keine Tests, kein TypeScript, keine CI. Lint: 1 Fehler (siehe P10).

### Architektur und Struktur
- **P1: God-Komponente `ModelView.jsx` / `MIR`.** Raum, Kamera, Wände, Bilder/Video, Hue Lights, Lautsprecher, Surround, Schallwellen, Bodenplatte, Vibration, Wellen, Duftwolke, Raumlicht, Klima-Overlay, Immersive-Modus und Pointer Lock stecken alle in einer Komponente und einem `useFrame`. Jede neue Funktion hat diese Datei weiter vergrößert. Die Datei ist kaum noch überschaubar, und Änderungen haben Fernwirkungen. Beispiel: Das „Bilder erst nach dem Pulsieren einblenden“ für das Video hat das Verhalten in „Visuelle Möglichkeiten“ mit verändert.
- **P2: Logik und UI sind nicht getrennt.** Ablaufsteuerung (wann vibriert die Platte, wann startet der Sound, wann fliegt die Kamera) ist mit Rendering-Code verwoben. `App.jsx` enthält neben Layout auch eine Zustandsmaschine für Video und Abfolge sowie SVG-Grafiken.
- **P3: Hart an dieses eine Modell gekoppelt.** Lautsprecher und Beamer werden per Namens-Regex gefunden (`/^(speaker|subwoofer)/i`). Die offene Raumseite (−z), die Drehung `-3π/4` und die Wanderkennung über Bounding-Box-Ebenen sind fest angenommen, ebenso die Gruppen-Strings (`'speaker'`, `'floor'`) im Klick-Code. Ein geändertes Modell oder eine andere Lautsprecher-Anordnung bricht vieles stillschweigend.
- **P4: Konfiguration ist halb deklarativ, halb hart codiert.** `sections.js`/`scenes.js` sind ein guter Ansatz. Viele Verhaltensweisen hängen aber an Sonderfällen im Code, etwa `part.group === 'speaker'` oder `layout === 'center'`. Dazu kommen 66 Konstanten oben in `ModelView.jsx`, die teils Inhalt sind (Farben, Zeiten) und teils Technik.

### Duplikate
- **Spawn-/Animate-Muster vierfach:** Schallwellen, Duftwolke, Bodenplatten-Wellen und schwebender Button folgen demselben Schema (Objekte anlegen, pro Frame Fortschritt berechnen, skalieren, ausblenden, aufräumen). Dafür fehlt ein gemeinsames Effekt-System.
- **Ein- und Ausblenden per `MathUtils.damp`** mit jeweils eigenen Raten steht über 20-mal im Code, ohne gemeinsame Abstraktion.
- **Audio:** `playSpatialSound`, `playMovingSound`, `playSoundClip` und `connectVideoAudio` bauen ähnliche Signalketten jeweils selbst auf.
- **Inline-SVG-Icons** (Maus, Szene, Video, Duft, Thermometer) liegen direkt in `App.jsx`.

### Toter Code und Altlasten
- `src/assets/hero.png`, `react.svg`, `vite.svg` und `public/icons.svg` sind **ungenutzt** (Vite-Vorlage).
- `README.md` ist **noch das Vite-Template** und enthält keine Projektbeschreibung.
- `useSectionNavigation` gibt `goTo` zurück, das **nie verwendet** wird.
- `SCREEN_TINT = 0` macht den Tönungs-Code in `animateWalls` faktisch tot.
- `phantomSource.js` wurde für das (wieder entfernte) Steuermodul gebaut und wird nur noch für den Surround genutzt. Das ist okay, die Schnittstelle ist aber auf den alten Zweck ausgelegt.
- Kommentare beziehen sich teils auf entfernte Funktionen, z. B. „Steuermodul“ und `playRequest` in älteren Kommentaren. Die Git-Historie zeigt viel Hin und Her (P13).

### Fehlerbehandlung
- **P5: praktisch keine.** Im ganzen Projekt gibt es 3 `.catch`-Aufrufe, alle leer bzw. als Fallback.
  - Schlägt `loadProjection` (Bild/Video), `loadBuffer` (Audio) oder `useGLTF` fehl, entstehen **unbehandelte Promise-Rejections**. Die Wand bleibt dann schwarz, Ton fehlt, und es gibt **keine Meldung**.
  - **Kein Ladezustand:** `Suspense fallback={null}`, obwohl beim Start 1 MB Modell und später bis zu 21 MB Medien geladen werden. Bei langsamer Verbindung sieht man minutenlang weiße Fläche.
  - **Keine Error Boundary.** Ein Fehler im 3D-Teil reißt die ganze Seite mit.
  - **WebGL-Kontextverlust** (kommt auf Laptops oder bei Tab-Wechsel vor) ist nicht behandelt.
- **Zeitkritische Abläufe** (Video → Sound → Abfolge) laufen über verkettete Callbacks, Timer und Zustände in zwei Komponenten. Wird der Abschnitt mitten in der Abfolge verlassen, laufen Timer weiter und setzen später den Immersive-Modus zurück. Das ist ein bekannter, nur „harmlos“ eingeschätzter Randfall.

### Sicherheit und Datenschutz
- **Sicherheit im engeren Sinn ist unkritisch:** kein Backend, keine Eingaben, keine Nutzerdaten, keine Secrets im Code.
- **P6: Datenschutz.** `index.html` lädt die **Schrift von Google Fonts** (`fonts.googleapis.com`). Das überträgt die IP-Adressen der Besucher an Google und ist nach deutscher Rechtsprechung (LG München, 2022) **abmahnfähig**. Für eine Hochschul-Website sollte die Schrift selbst gehostet werden.
- **P7: Lizenzen.** Für das Lavendelbild, das Wüstenbild (nur „An Tran“ bekannt) und die Sounds ist die **Quelle bzw. Lizenz nicht dokumentiert**. Vor einer Veröffentlichung, besonders in einem öffentlichen Repository, muss das geklärt werden.

### Performance
- **P8:** Pro Frame entstehen neue Objekte (`eye.clone()`, `lightPoint.clone()` und weitere, `new Vector3` in Hilfsfunktionen). Während der Surround-Einspielung wird **für 15 Lautsprecher pro Frame eine `Box3` berechnet** (`soundDirection`). Die Bewegungsanalyse liest **jedes Videobild per `getImageData` im Hauptthread** aus. Während der 1,2-s-Übergänge des Grid-Layouts wird der Canvas **jeden Frame neu skaliert**, und `fitCamera` iteriert über etwa 40.000 Punkte bei jeder Winkel- oder Zoomänderung. Auf einem Arbeitsrechner fällt das kaum auf, auf schwacher Hardware und erst recht mobil wird es ruckeln.
- **P9: Medien.** 8 MB unkomprimiertes WAV (`raketenstart.wav` nutzt nur 15 von 35 s), 4,3 MB JPEG-Panoramen. Mit MP3/Opus und WebP/AVIF ließe sich der Umfang auf **unter ein Drittel** bringen. Dazu kommt ein 1,36-MB-JS-Bundle ohne Code-Splitting.
- **Barrierefreiheit:** `prefers-reduced-motion` wirkt nur auf CSS. **Kamerazittern, Kameraflüge und rotierendes Modell ignorieren es.** Das ist für Menschen mit vestibulären Störungen ein echtes Problem.

### Weitere Befunde
- **P10:** Lint schlägt fehl: `import { rotate } from "three/src/nodes/utils/RotateNode.js"` in `sections.js:40`. Das ist ein versehentlicher Auto-Import aus Three-Interna und steht seit mehreren Iterationen dort.
- **P11:** Es gibt keine Tests und keine automatisierte Prüfung. Jede Änderung wurde nur per Lint, Build und teils Rechenskripten geprüft, **nie automatisiert im Browser.** Die meisten Fehler sind daher erst beim manuellen Ansehen aufgefallen (siehe P13).
- **P12: Hosting-Falle.** Alle Medienpfade sind **absolut** (`'/scenes/forest.jpg'`, `'/assets/3D_MIR.glb'`, …, 10 Stellen). Auf GitHub Pages unter `…github.io/mir-3d/` oder in einem Unterordner eines HTW-Servers **laden keine Medien**. Nötig sind `import.meta.env.BASE_URL` und `base` in `vite.config.js`.

### Was `git log` zeigt (auffällig oft Repariertes)
- **`App.jsx` steckt in 9 von 9 Commits, `ModelView.jsx` und `App.css` in je 8.** Fast jede Änderung berührt dieselben drei Dateien. Das ist das typische Bild einer fehlenden Modularisierung.
- **`App.css`: 726 Zeilen hinzugefügt, 316 entfernt.** Das Layout wurde mehrfach grundlegend umgebaut: absolute Positionierung mit `translateX`, dann Sonderfälle, dann komplett CSS Grid.
- **Mehrfach nachgebessert** (laut Historie und Verlauf):
  - **Video/Vibration/Kameraflug:** 3 Commits in Folge, dazu nicht committete Änderungen. Zeitpunkte, Dauervibration, `stopAt`/`vibrateFrom`, Einflug-Verzögerung, Wüste/Winter-Abfolge.
  - **Soundsystem:** Steuermodul gebaut und im nächsten Commit **wieder entfernt** (`6ebbbde`). Surround-Start und Autoplay-Sperre waren zweimal Thema.
  - **Kamera/Ansicht:** Bounds → eigene Einpassung → Frontalansichten → Zoom (zunächst defekt) → Grid-Einpassung.
- **Commit-Qualität:** Wenige, sehr große Commits mit mehreren Themen. Aktuell liegen **erneut 5 geänderte Dateien und 3 neue Medien nicht committet** vor. Ein Rückgängigmachen einzelner Änderungen ist so kaum möglich.

---

## 4. Einordnung je Problem

| # | Problem | Art | Begründung |
|---|---|---|---|
| P1 | God-Komponente `ModelView.jsx` | **strukturell** | Jede weitere Funktion verschlimmert es; das Aufteilen berührt fast den ganzen 3D-Code |
| P2 | Logik/UI vermischt, Abläufe auf zwei Schichten | **strukturell** | Braucht ein Zustands- und Timeline-Konzept (S4–S6) |
| S1–S3 | gegen R3F gearbeitet, `userData`-Zustand, Lint-Umgehung | **strukturell** | Gehört zur Neuordnung von P1/P2 |
| S5 | vier Uhren, `setTimeout`-Ketten | **strukturell** | Ursache wiederkehrender Timing-Fehler |
| P3 | Kopplung an dieses Modell | **strukturell** (mittel) | Lautsprecher-/Raum-Konfiguration statt Namensregeln |
| P4 | halb deklarative Konfiguration | lokal → strukturell | Mit P3 zusammen lösen |
| P5 | fehlende Fehlerbehandlung / Ladezustand | **lokal** | Ladeanzeige, Error Boundary, `.catch` mit Hinweis |
| P6 | Google Fonts | **lokal** | Schrift selbst hosten (30 min) |
| P7 | Lizenzen unklar | **lokal** (organisatorisch) | Quellen klären und dokumentieren |
| P8 | Performance pro Frame | **lokal** | Objekte wiederverwenden, Positionen cachen |
| P9 | Mediengröße | **lokal** | Konvertieren und kürzen |
| P10 | Lint-Fehler `rotate` | **lokal** | 1 Zeile löschen |
| P11 | keine Tests | **strukturell** (Prozess) | Ohne Absicherung ist jedes Refactoring riskant |
| P12 | absolute Pfade | **lokal** | `BASE_URL` und `vite.config.js` |
| P13 | große, gemischte Commits | **lokal** (Prozess) | Kleinere Commits, Branches |
| — | Duplikate (Effekte, damp, Audio) | lokal | Ergibt sich beim Aufteilen von P1 fast von selbst |
| — | toter Code / Vorlagenreste | lokal | Aufräumen |
| — | Mobil fehlt | strukturell (für Mobil) | Layout ist vorbereitet (Grid), Interaktion (Hover, Pointer Lock, Esc) aber nicht |
| — | reduced-motion in 3D | lokal | Abfrage und Abschwächung von Zittern und Flügen |

---

## 5. Empfehlung

### Urteil: **Gezieltes Refactoring mit Teil-Neubau des 3D-Kerns**, kein kompletter Neubau

**Warum kein Neubau:** Stack, Inhalte, Konfigurationsidee (`sections.js`/`scenes.js`), Layout (Grid), Audio-DSP und die mathematisch geprüften Teile (Kamera-Einpassung, UV-Mapping, Phantomquelle) sind **brauchbar und funktionieren**. Ein Neubau würde diese Arbeit wiederholen und neue Fehler einführen.

**Warum mehr als Aufräumen:** `ModelView.jsx` und die Ablaufsteuerung sind das Fundament jeder weiteren Funktion. In der jetzigen Form wird **jede neue Funktion teurer und fehleranfälliger als die vorige**. Die Historie zeigt das bereits. Spätestens bei der Mobil-Version und der geplanten flexiblen Lautsprecher-Anordnung wird es kritisch.

### Reihenfolge und grobe Aufwände (eine Person, Erfahrung mit React/three vorausgesetzt)

| Schritt | Inhalt | Aufwand |
|---|---|---|
| **0. Sichern** | Aktuellen Stand committen; Lint-Fehler P10 beheben; toten Code und Vorlagenreste löschen; README schreiben | 0,5 Tag |
| **1. Schnelle Gewinne** | Schrift selbst hosten (P6), `BASE_URL`-Pfade (P12), Medien komprimieren und WAV kürzen (P9), Lizenzen klären (P7) | 1 Tag (+ Klärung Lizenzen) |
| **2. Sicherheitsnetz** | Playwright-Smoke-Tests: jeden Abschnitt anfahren, Screenshot, keine Konsolenfehler; dazu Unit-Tests für reine Funktionen (`fitCamera`, `mapWallUVs`, `speakerWeights`). Die Rechenskripte aus der Entwicklung sind eine gute Vorlage. | 1,5–2 Tage |
| **3. Zustand zentralisieren** | Zustand-Store (Abschnitt, Immersive-Modus, Video, Abfolge, Hue, Duft); Zähler-Events und Callback-Ketten ersetzen | 1,5–2 Tage |
| **4. 3D-Kern aufteilen** | `MIR` in Feature-Komponenten zerlegen (`<Room>`, `<Screens>`, `<Speakers>`, `<Plate>`, `<CameraRig>`, `<Effects>`), jede mit eigenem `useFrame`, eigenen Konstanten und Zugriff auf den Store; gemeinsames Effekt-Modul für Wellen/Wolke/Ripples; Lint-Regel für R3F-Dateien bewusst konfigurieren statt umgehen | 3–5 Tage |
| **5. Abläufe als Timeline** | GSAP/Theatre-Timeline für Kameraflüge, Video → Sound → Abfolge; eine Uhr; sauberes Abbrechen beim Abschnittswechsel | 2–3 Tage |
| **6. Modell entkoppeln** | Lautsprecher, Beamer, Platte und Raumgeometrie per Konfiguration statt Namens-Regex (wie im Verlauf vorgeschlagen) | 2–3 Tage |
| **7. Robustheit und Barrierefreiheit** | Ladeanzeige mit Fortschritt, Error Boundary, Medien-Fehler sichtbar machen, WebGL-Kontextverlust, `prefers-reduced-motion` in 3D, Performance P8 | 1,5–2 Tage |
| **8. Mobil** | Grid-Spalten zu Zeilen, Touch-Steuerung statt Hover/Pointer Lock/Esc, reduzierte Effekte | 3–5 Tage |
| **optional** | TypeScript schrittweise (Konfiguration und Store zuerst) | 2–3 Tage |

**Summe:** etwa **15–25 Personentage** ohne Mobil und TypeScript bis Schritt 7, mit Mobil etwa 20–30.

Die Schritte 0–2 sollten **vor jeder weiteren Funktion** passieren. Ab Schritt 3 lohnt es sich, neue Wünsche nur noch in der neuen Struktur umzusetzen.

### Risiken
- **Verhaltensänderungen ohne Tests:** Viele Feinheiten (Zeitpunkte, Ein- und Ausblendgeschwindigkeiten, die „Gefühlswerte“) sind nur im Code dokumentiert. Ohne Schritt 2 gehen beim Umbau mit Sicherheit Details verloren. **Schritt 2 nicht überspringen.**
- **Timing-Gefühl:** Eine Timeline-Bibliothek verhält sich anders als `damp` (z. B. Easing). Die Abläufe müssen danach neu abgestimmt werden.
- **Abhängigkeit von einer Person bzw. einem KI-Verlauf:** Das Wissen, warum etwas so gelöst ist (Autoplay-Sperre, Pointer-Lock-Einschränkungen, VideoTexture-Upload, Grid-Animation), steckt in Kommentaren und im Chatverlauf. Wichtige Entscheidungen gehören in die README bzw. in kurze Entscheidungsnotizen.
- **Inhalte fehlen noch:** Alle Texte sind Platzhalter, und Lizenzen sind offen. Technisch fertig heißt hier nicht veröffentlichungsreif.
- **Scope Creep:** Das Projekt ist schnell gewachsen. Ohne Feature-Stopp während des Refactorings wird der Umbau nie fertig.
