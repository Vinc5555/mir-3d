# MIR 3D – Mehrsinnlicher Interaktionsraum

Interaktive Präsentations-Website für den **Mehrsinnlichen Interaktionsraum (MIR)** der HTW. An einem 3D-Modell des Raums erklärt die Seite in sechs Abschnitten, welche Sinne der Raum anspricht. Gewechselt wird per Mausrad, Pfeiltasten oder Wischen – oder direkt über die Abschnitts-Navigation am rechten Rand. Die Seite selbst scrollt nicht, es wechselt nur der Inhalt.

| Abschnitt | Inhalt |
|---|---|
| Start / Kurzbeschreibung | rotierendes 3D-Modell, Einführungstext |
| Das Soundsystem | 16 Lautsprecher, Surround-Einspielung, Klick auf eine Box spielt einen Ton aus ihrer Richtung (räumlicher Klang, Kopfhörer empfohlen) |
| Visuelle Möglichkeiten | Panoramen auf den drei Leinwänden, Szenenwechsel, „Hue Lights“, im Raum stehen und umschauen |
| Taktile Wahrnehmung | Raketenvideo, vibrierende Bodenplatte, danach Wärme/Kälte-Abfolge |
| Geruchsausgabe | Lavendel-Panorama, Duft-Button mit Duftwolke |

Rein statische Seite ohne Backend und ohne Nutzerdaten. Die Texte sind derzeit noch **Platzhalter (Lorem ipsum)**.

> **Status:** Der Umbau ist abgeschlossen (offen: Handy-Ansicht). Aufbau und Entscheidungen stehen in [`ARCHITECTURE.md`](ARCHITECTURE.md), Regeln in [`CLAUDE.md`](CLAUDE.md), die frühere Bewertung in [`ASSESSMENT.md`](ASSESSMENT.md).

## Technik

Vite · React 19 · three.js · [@react-three/fiber](https://r3f.docs.pmnd.rs/) (three.js in React) · [@react-three/drei](https://drei.docs.pmnd.rs/) (Hilfsfunktionen) · Web Audio API · JavaScript

## Starten

Voraussetzung: [Node.js](https://nodejs.org/) (getestet mit Version 24).

```bash
npm install      # einmalig: Abhängigkeiten installieren
npm run dev      # Entwicklungsserver starten → http://localhost:5173
```

Weitere Befehle:

| Befehl | Wirkung |
|---|---|
| `npm run build` | fertige Website nach `dist/` bauen |
| `npm run preview` | den Build lokal ansehen → http://localhost:4173 |
| `npm run lint` | Code mit ESLint prüfen |
| `npm test` | alle Tests: erst Unit-Tests, dann Browser-Tests |
| `npm run test:unit` | nur Unit-Tests (Vitest, wenige Sekunden) |
| `npm run test:e2e` | nur Browser-Tests (Playwright, ca. 2–3 Minuten) |

**Tests:** Unit-Tests (`tests/unit/`) prüfen die Rechenfunktionen (Kamera-Einpassung, Wand-Mapping, Klangverteilung) und die Konfiguration (Verweise, vorhandene Mediendateien). Die Browser-Tests (`tests/e2e/`) bauen die Seite und prüfen im echten Browser: alle 6 Abschnitte ohne Fehler (`smoke`), verständliche Meldungen bei fehlenden Dateien und bei Verlust der 3D-Grafik (`robustness`), dass bei „Bewegung reduzieren“ nichts von selbst dreht (`reduced-motion`), die Abschnitts-Navigation (`navigation`) und dass das Modell beim Abschnittswechsel nicht zur Seite springt (`layout`). Sie laufen nacheinander, weil jeder 3D per Software rechnet. Vor dem ersten Browser-Test einmalig `npx playwright install chromium` ausführen. Bei einem Fehlschlag zeigt `npx playwright show-report` einen Bericht mit dem Ablauf.

**Windows/PowerShell:** Meldet PowerShell, dass die Ausführung von Skripts deaktiviert ist, `npm.cmd` statt `npm` verwenden (z. B. `npm.cmd run dev`) oder einmalig `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` ausführen.

### Hinweise zur Nutzung
- **Desktop mit Maus** ist vorgesehen. Eine Handy-Ansicht gibt es noch nicht.
- **Ton:** Browser spielen Ton erst nach einem Klick oder Tastendruck auf der Seite ab, reines Scrollen reicht nicht. Für den räumlichen Klang Kopfhörer verwenden.
- **Im Raum stehen:** Mit der Maus umschauen, mit `Esc` zurück.

## Ordnerstruktur

```
MIR_3D/
├── index.html                 Einstiegsseite (lädt src/main.jsx)
├── vite.config.js             Vite-Konfiguration
├── eslint.config.js           ESLint-Regeln
├── public/                    Dateien, die unverändert ausgeliefert werden
│   ├── assets/3D_MIR.glb      3D-Modell des Raums (aus Blender exportiert)
│   ├── scenes/                Panoramabilder für die Leinwände
│   ├── sound/                 Sounds (Beep, Surround-Einspielung, Raketenstart)
│   └── videos/                Videos für die Leinwände
└── src/
    ├── main.jsx               startet die React-App
    ├── App.jsx                Seitenaufbau (Raster)
    ├── timelines/             Abläufe als GSAP-Timelines (Kameraflug, Video → Wüste → Winter)
    ├── ui/                    Teile der Oberfläche: Bedienleiste, Thermometer, Hinweise, …
    ├── icons/                 SVG-Icons (Maus, Szene, Duft, Play/Pause)
    ├── App.css / index.css    Layout (CSS Grid) und Gestaltung
    ├── ModelView.jsx          3D-Szene: setzt nur die Komponenten aus scene/ zusammen
    ├── scene/                 eine Datei pro Funktion der 3D-Szene: Turntable, CameraRig,
    │                          Screens, ScreenVideo, Walls, Speakers, Highlights, Plate,
    │                          VideoAnalyzer, HueLights, Climate, WalkInOrb, effects/ …
    │                          frameOrder.js = Reihenfolge pro Bild, useModel.js = Modell
    ├── scene/lib/             Rechenfunktionen der 3D-Szene (Kamera, Wände/UV, Surround, …)
    ├── store/useStore.js      zentraler Zustand (Abschnitt, Video, Abfolge, Hue, …)
    ├── config/views.js        Kamera-Ansichten der Abschnitte, Sichtwinkel, Im-Raum-Werte
    ├── config/model.js        Modelldatei, Objektnamen und Teilgruppen des 3D-Modells
    ├── config/look.js         gemeinsame Farben und Pulsieren der Hervorhebung
    ├── config/sounds.js       Sounds der 3D-Szene (Beep, Surround)
    ├── config/sections.js     Inhalte und Einstellungen der Abschnitte
    ├── config/scenes.js       Bilder, Videos und Abläufe für die Leinwände
    ├── spatialSound.js        Audio: räumlicher Klang, Surround, Videoton, Basserkennung
    ├── phantomSource.js       verteilt einen Klang auf mehrere Lautsprecher (Phantomquelle)
    └── useSectionNavigation.js  Abschnittswechsel per Mausrad, Tastatur, Wischen
```

## Inhalte ändern

- **Texte, Reihenfolge und Verhalten der Abschnitte:** [`src/config/sections.js`](src/config/sections.js). Die Felder sind am Dateianfang erklärt.
- **Bilder und Videos für die Leinwände:** Datei nach `public/scenes/` bzw. `public/videos/` legen, in [`src/config/scenes.js`](src/config/scenes.js) unter `PROJECTIONS` mit `asset('…')` eintragen und den Namen in `sections.js` unter `projections` ergänzen. Panoramen als **WebP**, höchstens ca. 8192 px breit. Sounds als **MP3**.
- **Feinwerte** (Geschwindigkeiten, Farben, Stärke der Effekte): gemeinsame Werte in [`src/config/`](src/config/), alles Übrige als Konstanten am Anfang von [`src/ModelView.jsx`](src/ModelView.jsx) bzw. der jeweiligen Datei unter `src/scene/`.

## Hosting

Die Seite ist rein statisch: `npm run build` erzeugt den Ordner `dist/`, der auf jeden Webserver kopiert werden kann. Liegt die Seite **nicht im Wurzelverzeichnis** der Domain (z. B. GitHub Pages unter `https://<name>.github.io/mir-3d/`), vorher in [`vite.config.js`](vite.config.js) den Wert `base` anpassen (z. B. `base: '/mir-3d/'`) und neu bauen.

## Medien und Lizenzen

Quelle und Lizenz jeder Mediendatei stehen in [`public/CREDITS.md`](public/CREDITS.md). Mehrere Punkte sind dort noch als **UNGEKLÄRT** markiert und müssen vor einer Veröffentlichung geklärt werden.
