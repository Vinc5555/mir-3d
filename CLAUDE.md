# MIR 3D – Mehrsinnlicher Interaktionsraum

Scrollytelling-Website für den physischen „Mehrsinnlichen Interaktionsraum“ der HTW. Sechs Abschnitte erklären die Sinneskanäle des Raums (Sound, Visuell, Taktil, Geruch) an einem 3D-Modell. Rein statische Seite, kein Backend.

**Stack:** Vite · React 19 · @react-three/fiber · @react-three/drei · three.js · Zustand (Store) · GSAP (Timelines) · JavaScript (kein TypeScript)
**Tests:** Vitest (Unit) · Playwright (Browser)

Die vollständige Bewertung des Ist-Zustands steht in `ASSESSMENT.md`.

---

## Aktueller Status: UMBAU ABGESCHLOSSEN

Der Umbau (Schritte 0–7) ist abgeschlossen; neue Funktionen sind wieder erlaubt – die Architekturregeln unten gelten weiter. Aufbau und Entscheidungen: `ARCHITECTURE.md`. Offen ist Schritt 8 (Handy-Ansicht).

Fortschritt des Umbaus:

- [x] Schritt 0 – Aufräumen & sichern
- [x] Schritt 1 – Schnelle Gewinne (Schrift, Pfade, Medien)
- [x] Schritt 2 – Tests als Sicherheitsnetz
- [x] Schritt 3 – Zielarchitektur planen (`ARCHITECTURE.md`)
- [x] Schritt 4 – Zentraler Store
- [x] Schritt 5 – `ModelView.jsx` aufteilen
- [x] Schritt 6 – Abläufe als Timeline
- [x] Schritt 7 – Robustheit & Barrierefreiheit
- [ ] Schritt 8 – Handy-Ansicht (offen)

---

## Architekturregeln

Diese Regeln gelten für jede Änderung. Sie verhindern, dass der Code wieder zu einer einzigen großen Datei zusammenwächst.

### Struktur
- **Eine Komponente = eine Aufgabe.** Jede 3D-Funktion (Lautsprecher, Wände, Bodenplatte, Kamera, Effekte …) ist eine eigene Komponente in einer eigenen Datei unter `src/scene/`.
- **Keine neue Logik in `ModelView.jsx`.** Die Datei wird nur noch kleiner. Ziel: Sie setzt nur die Feature-Komponenten zusammen.
- **Dateien bleiben klein.** Richtwert: unter 300 Zeilen. Wird eine Datei größer, schlage eine Aufteilung vor.
- **Jede Feature-Komponente hat ihr eigenes `useFrame`**, wenn sie pro Frame etwas tun muss. Kein zentrales `useFrame`, das alles steuert.
- **Konstanten gehören zu ihrer Komponente** oder in eine Konfigurationsdatei (`src/config/`), nicht gesammelt an den Anfang einer großen Datei.
- **Inhalte vs. Technik trennen:** Texte, Szenen, Farben und Zeiten stehen in Konfigurationsdateien (`sections.js`, `scenes.js`, `src/config/`), nicht im Code verstreut.
- **Wiederkehrende Muster einmal lösen:** Ein-/Ausblenden, „Effekt anlegen → animieren → aufräumen“ und Audio-Signalketten bekommen jeweils eine gemeinsame Hilfsfunktion statt Kopien.
- **SVG-Icons** liegen als eigene Komponenten unter `src/icons/`, nicht inline in `App.jsx`.

### Zustand
- **Anwendungszustand gehört in den Store** (Zustand, `src/store/`): aktueller Abschnitt, Immersive-Modus, Video, Abfolge, Hue Lights, Duft usw.
- **Kein Zustand in `userData`** von Three.js-Objekten.
- **Keine Zähler als Ereignisse** und keine Callback-Ketten über mehrere Komponenten. Komponenten lesen und schreiben den Store.
- In `useFrame` den Store mit `useStore.getState()` lesen, damit nicht jeden Frame neu gerendert wird.

### Abläufe und Zeit
- **Zeitgesteuerte Abläufe laufen über GSAP-Timelines**, nicht über `setTimeout`-Ketten.
- Jede Timeline wird beim Verlassen eines Abschnitts **sauber abgebrochen** (keine weiterlaufenden Timer).
- Kontinuierliche, reaktive Bewegungen (z. B. Nachziehen per `damp`) sind in `useFrame` erlaubt, aber **keine Ablaufsteuerung** dort.

### Performance
- In `useFrame` **keine neuen Objekte pro Frame** anlegen (`new Vector3`, `.clone()`). Objekte einmal anlegen und wiederverwenden.
- Werte, die sich nicht ändern (z. B. Lautsprecherpositionen), einmal berechnen und zwischenspeichern.

### Medien und Pfade
- Medienpfade immer über `import.meta.env.BASE_URL`, nie absolut (`'/scenes/…'`).
- Keine Ressourcen von externen Servern laden (Datenschutz). Schriften liegen lokal im Projekt.
- Neue Medien komprimiert einbinden (Bilder: WebP/AVIF, Audio: MP3/Opus). Quelle und Lizenz in `public/CREDITS.md` eintragen.

### Code-Qualität
- **Lint-Regeln nicht umgehen** (z. B. Code nur verschieben, damit eine Regel nicht greift). Wenn eine Regel für R3F-Code nicht passt, in `eslint.config.js` gezielt und mit Kommentar anpassen.
- Fehler beim Laden (Modell, Bilder, Audio, Video) **nie stillschweigend schlucken.** Mindestens eine sichtbare Meldung bzw. ein Fallback.
- Bewegungen respektieren `prefers-reduced-motion`, auch in 3D (Kamerazittern, Kameraflüge, Rotation).

---

## Arbeitsweise

- **Vor größeren Änderungen erst einen Plan zeigen** und auf meine Freigabe warten.
- **Kleine Schritte:** eine Aufgabe pro Änderung, danach `npm run lint`, `npm run build` und (sobald vorhanden) `npm test` ausführen.
- **Kleine Commits** mit klarer Nachricht, ein Thema pro Commit. Für jeden Umbauschritt einen eigenen Branch (`refactor/schritt-X`).
- **Verhalten beim Umbau nicht verändern.** Zeitpunkte, Geschwindigkeiten und Farbwerte bleiben exakt gleich, außer ich wünsche es ausdrücklich. Wenn sich etwas nicht 1:1 übertragen lässt, vorher fragen.
- **Warum-Entscheidungen festhalten:** Nicht offensichtliche Lösungen (z. B. Autoplay-Sperre, Pointer Lock, VideoTexture) kurz im Code kommentieren und wichtige Entscheidungen in `ARCHITECTURE.md` notieren.
- Erkläre mir Änderungen kurz und verständlich – ich prüfe nach jedem Schritt im Browser, ob alles noch genauso aussieht und funktioniert.

## Befehle

- `npm run dev` – Entwicklungsserver
- `npm run build` – Produktions-Build nach `dist/`
- `npm run lint` – ESLint
- `npm test` – Tests (ab Schritt 2)
