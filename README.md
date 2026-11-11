# MIR 3D – Mehrsinnlicher Interaktionsraum

Interaktive Präsentations-Website für den **Mehrsinnlichen Interaktionsraum (MIR)** der HTW. An einem 3D-Modell des Raums erklärt die Seite in sechs Abschnitten, welche Sinne der Raum anspricht. Gewechselt wird per Mausrad, Pfeiltasten oder Wischen – oder direkt über die Abschnitts-Navigation am rechten Rand. Die Seite selbst scrollt nicht, es wechselt nur der Inhalt.

| Abschnitt | Inhalt |
|---|---|
| Start / Kurzbeschreibung | rotierendes 3D-Modell, Einführungstext |
| Das Soundsystem | 16 Lautsprecher, Surround-Einspielung, Klick auf eine Box spielt einen Ton aus ihrer Richtung (räumlicher Klang, Kopfhörer empfohlen) |
| Visuelle Möglichkeiten | Panoramen auf den drei Leinwänden, Szenenwechsel, „Hue Lights“, im Raum stehen und umschauen |
| Taktile Wahrnehmung | Raketenvideo, vibrierende Bodenplatte, danach Wärme/Kälte-Abfolge |
| Geruchsausgabe | Lavendel-Panorama, Duft-Button mit Duftwolke |

Fachbegriffe im Text (z. B. „Reaper“) sind hervorgehoben: Beim Hovern erklärt ein Popup den Begriff, teils mit Foto.

Rein statische Seite ohne Backend und ohne Nutzerdaten. Schrift und alle Medien liegen im Projekt – es werden keine externen Dienste geladen.

> **Status:** Der Umbau ist abgeschlossen (offen: Handy-Ansicht). Aufbau und Entscheidungen stehen in [`ARCHITECTURE.md`](ARCHITECTURE.md), Regeln in [`CLAUDE.md`](CLAUDE.md), die frühere Bewertung in [`ASSESSMENT.md`](ASSESSMENT.md).

## Technik

Vite · React 19 · three.js · [@react-three/fiber](https://r3f.docs.pmnd.rs/) (three.js in React) · [@react-three/drei](https://drei.docs.pmnd.rs/) (Hilfsfunktionen) · Zustand (zentraler Zustand) · GSAP (zeitliche Abläufe) · Web Audio API · Schrift Roboto über Fontsource (lokal) · JavaScript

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
| `npm run test:e2e` | nur Browser-Tests (Playwright, ca. 10–12 Minuten) |

**Tests:** Unit-Tests (`tests/unit/`) prüfen die Rechenfunktionen (Kamera-Einpassung, Wand-Mapping, Klangverteilung, Oberflächen-Shader, Abfolge) und die Konfiguration (Verweise, vorhandene Mediendateien, Glossar-Einträge, Hintergründe). Die Browser-Tests (`tests/e2e/`) bauen die Seite und prüfen im echten Browser: alle 6 Abschnitte ohne Fehler (`smoke`), verständliche Meldungen bei fehlenden Dateien und bei Verlust der 3D-Grafik (`robustness`), dass bei „Bewegung reduzieren“ nichts von selbst dreht (`reduced-motion`), die Abschnitts-Navigation (`navigation`), dass das Modell beim Abschnittswechsel nicht zur Seite springt (`layout`) und die Fachbegriff-Popups mit Maus und Tastatur (`glossary`). Sie laufen nacheinander, weil jeder 3D per Software rechnet. Vor dem ersten Browser-Test einmalig `npx playwright install chromium` ausführen. Bei einem Fehlschlag zeigt `npx playwright show-report` einen Bericht mit dem Ablauf.

**Windows/PowerShell:** Meldet PowerShell, dass die Ausführung von Skripts deaktiviert ist, `npm.cmd` statt `npm` verwenden (z. B. `npm.cmd run dev`) oder einmalig `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` ausführen.

### Hinweise zur Nutzung
- **Desktop mit Maus** ist vorgesehen. Eine Handy-Ansicht gibt es noch nicht.
- **Ton:** Browser spielen Ton erst nach einem Klick oder Tastendruck auf der Seite ab, reines Scrollen reicht nicht. Für den räumlichen Klang Kopfhörer verwenden.
- **Im Raum stehen:** Mit der Maus umschauen, mit `Esc` zurück.
- **Adress-Zusätze zum Ausprobieren:** `?bg=netz`, `?bg=flaechen` oder `?bg=weiss` zeigen die früheren Hintergründe; `?perf` misst die Flüssigkeit (Auswertung in der Browser-Konsole mit `perfReport()`).

## Ordnerstruktur

```
MIR_3D/
├── index.html                 Einstiegsseite (lädt src/main.jsx)
├── vite.config.js             Vite-Konfiguration
├── eslint.config.js           ESLint-Regeln
├── public/                    Dateien, die unverändert ausgeliefert werden
│   ├── CREDITS.md             Quelle und Lizenz jeder Mediendatei
│   ├── assets/3D_MIR.glb      3D-Modell des Raums (aus Blender exportiert)
│   ├── assets/backgrounds/    Seitenhintergründe (SVG)
│   ├── assets/glossary/       Fotos für die Fachbegriff-Popups (WebP)
│   ├── scenes/                Panoramabilder für die Leinwände
│   ├── sound/                 Sounds (Beep, Surround-Einspielung, Raketenstart)
│   └── videos/                Videos für die Leinwände
└── src/
    ├── main.jsx               startet die React-App
    ├── App.jsx                Seitenaufbau (Raster)
    ├── timelines/             Abläufe als GSAP-Timelines (Kameraflug, Video → Wüste → Winter)
    ├── ui/                    Teile der Oberfläche: Bedienleiste, Thermometer, Hinweise,
    │                          Abschnittstexte, Fachbegriff-Popup (Glossary*), …
    ├── icons/                 SVG-Icons (Maus, Szene, Duft, Play/Pause)
    ├── App.css / index.css    Layout (CSS Grid) und Gestaltung
    ├── ModelView.jsx          3D-Szene: setzt nur die Komponenten aus scene/ zusammen
    ├── scene/                 eine Datei pro Funktion der 3D-Szene: Turntable, CameraRig,
    │                          Screens, ScreenVideo, Walls, Speakers, Highlights, Plate,
    │                          VideoAnalyzer, HueLights, Climate, WalkInOrb, effects/ …
    │                          frameOrder.js = Reihenfolge pro Bild, useModel.js = Modell
    ├── scene/lib/             Rechenfunktionen der 3D-Szene (Kamera, Wände/UV, Surround,
    │                          Oberflächen von Leinwand und Boden, …)
    ├── store/useStore.js      zentraler Zustand (Abschnitt, Video, Abfolge, Hue, Popup, …)
    ├── dev/perfMonitor.js     Messung der Flüssigkeit (nur mit ?perf)
    ├── config/sections.js     Inhalte und Einstellungen der Abschnitte
    ├── config/glossary.js     Erklärungen der Fachbegriffe (Popups)
    ├── config/scenes.js       Bilder, Videos und Abläufe für die Leinwände
    ├── config/sounds.js       Sounds der 3D-Szene (Beep, Surround)
    ├── config/backgrounds.js  Seitenhintergrund und Backup-Varianten
    ├── config/views.js        Kamera-Ansichten der Abschnitte, Sichtwinkel, Im-Raum-Werte
    ├── config/look.js         Farben/Oberflächen im 3D-Modell, Pulsieren der Hervorhebung
    ├── config/model.js        Modelldatei, Objektnamen und Teilgruppen des 3D-Modells
    ├── config/assets.js       asset(): Pfad zu einer Datei in public/ (beachtet base)
    ├── spatialSound.js        Audio: räumlicher Klang, Surround, Videoton, Basserkennung
    ├── phantomSource.js       verteilt einen Klang auf mehrere Lautsprecher (Phantomquelle)
    └── useSectionNavigation.js  Abschnittswechsel per Mausrad, Tastatur, Wischen
```

## Wo ändere ich was?

Faustregel: **Inhalte und Einstellwerte stehen in [`src/config/`](src/config/)**, jede Datei erklärt ihre Felder am Anfang. Code unter `src/scene/`, `src/ui/` usw. muss man dafür nicht anfassen. Nach jeder Änderung `npm run lint`, `npm run build` und `npm test` ausführen – die Tests melden z. B. vergessene Glossar-Einträge oder fehlende Dateien.

### Inhalte

| Was | Wo | Wie |
|---|---|---|
| Texte der Abschnitte | [`config/sections.js`](src/config/sections.js) | `text` (Konzept-Text) bzw. `info` (Info-Boxen), `title`, `label` |
| Neuer Absatz | [`config/sections.js`](src/config/sections.js) | `text`/`info` als Liste schreiben: `['Absatz 1', 'Absatz 2']` – jeder Eintrag ist ein Absatz |
| Fachbegriff mit Popup | [`config/sections.js`](src/config/sections.js) + [`config/glossary.js`](src/config/glossary.js) | Im Text `[[Begriff]]` schreiben, in `glossary.js` einen Eintrag unter dem Begriff in Kleinbuchstaben anlegen (mit Leerzeichen/Bindestrich in Anführungszeichen: `'zoom h3-vr'`). Ohne Eintrag erscheint das Wort als normaler Text. |
| Foto im Popup | `public/assets/glossary/` + [`config/glossary.js`](src/config/glossary.js) | Foto als WebP (ca. 1200–1600 px breit) ablegen, beim Begriff `image: { src: asset('assets/glossary/name.webp'), alt: '…' }` eintragen, Quelle in `CREDITS.md` |
| Reihenfolge, neuer Abschnitt | [`config/sections.js`](src/config/sections.js) | Reihenfolge im Array = Reihenfolge auf der Seite; Navigation passt sich an |
| Was ein Abschnitt zeigt | [`config/sections.js`](src/config/sections.js) | Felder wie `view` (Kamera), `rotate`, `highlight`, `projections`, `walkIn`, `scent`, `hueLights`, `surround` – erklärt am Dateianfang |
| Bilder und Videos auf den Leinwänden | `public/scenes/`, `public/videos/` + [`config/scenes.js`](src/config/scenes.js) | Datei ablegen, unter `PROJECTIONS` mit `asset('…')` eintragen, Namen in `sections.js` unter `projections` ergänzen. Panoramen als WebP, höchstens ca. 8192 px breit |
| Abfolge Video → Wüste → Winter | [`config/scenes.js`](src/config/scenes.js) | beim Video-Eintrag: `vibrateFrom`, `stopAt`, `sound`, `after` (Schritte mit Bild, Temperatur, Dauer) |
| Sounds | `public/sound/` + [`config/sounds.js`](src/config/sounds.js) | Datei als MP3 ablegen, Pfad eintragen |
| Seitenhintergrund | `public/assets/backgrounds/` + [`config/backgrounds.js`](src/config/backgrounds.js) | `DEFAULT_BACKGROUND` ändern; weitere Varianten in `BACKGROUNDS` (aufrufbar mit `?bg=name`) |
| 3D-Modell | `public/assets/3D_MIR.glb` + [`config/model.js`](src/config/model.js) | Neue Datei aus Blender exportieren (Meter, gleiche Objektnamen). Ändern sich Namen oder Materialien, in `model.js` anpassen |
| Bildnachweise | [`public/CREDITS.md`](public/CREDITS.md) | Für jede neue Datei Quelle und Lizenz eintragen. Fremde Fotos (z. B. aus Shops) nur mit Erlaubnis |

### Aussehen

| Was | Wo |
|---|---|
| Farben der Seite (Orange, Text, Kästen) | [`src/index.css`](src/index.css), Variablen oben (`--orange`, `--box-bg`, …) |
| Schrift | [`src/index.css`](src/index.css) (`--sans`) und [`src/main.jsx`](src/main.jsx) (welche Schriftstärken geladen werden). Neue Schrift lokal per Fontsource installieren, nicht von Google laden |
| Layout, Abstände, Textkästen | [`src/App.css`](src/App.css) (z. B. `.info-box`, `.description`); Popup in [`src/ui/Glossary.css`](src/ui/Glossary.css) |
| Farben im 3D-Modell: Hervorhebung, Boxen, Leinwand, Boden, Bodenplatte | [`config/look.js`](src/config/look.js) (`HIGHLIGHT_COLOR`, `SPEAKER_COLOR`, `SCREEN_SURFACE`, `FLOOR_SURFACE`, `PLATE_SURFACE`) |
| Wärme/Kälte-Farben, Thermometer | [`config/scenes.js`](src/config/scenes.js) (`CLIMATES`, `THERMO_COLD`, `THERMO_HOT`) |
| Kamera-Ansichten, Drehgeschwindigkeit, Im-Raum-Ansicht | [`config/views.js`](src/config/views.js) |

### Verhalten und Logik

| Was | Wo |
|---|---|
| Feinwerte einzelner Effekte (Wackeln, Ausblenden, Wellen der Platte, …) | Konstanten am Anfang der jeweiligen Datei in [`src/scene/`](src/scene/), z. B. `Plate.jsx`, `Highlights.jsx`, `Climate.jsx` |
| Abschnittswechsel (Mausrad-Empfindlichkeit, Sperrzeit, Wischen) | [`src/useSectionNavigation.js`](src/useSectionNavigation.js), Konstanten oben |
| Zeitliche Abläufe (Kameraflug, Video-Abfolge) | [`src/timelines/`](src/timelines/) – GSAP-Timelines; die Zeitpunkte selbst stehen in `config/scenes.js` und `config/views.js` |
| Zustand der Seite (aktiver Abschnitt, Video, offenes Popup, …) | [`src/store/useStore.js`](src/store/useStore.js) |
| Neue Funktion in der 3D-Szene | neue Datei in [`src/scene/`](src/scene/), in [`ModelView.jsx`](src/ModelView.jsx) nur einbinden |
| Neues Bedienelement | neue Datei in [`src/ui/`](src/ui/) |

**Bevor du Logik änderst:** [`ARCHITECTURE.md`](ARCHITECTURE.md) erklärt, welche Datei wofür zuständig ist und warum Dinge so gebaut sind (z. B. warum Boden und Leinwand ohne Bilddateien auskommen). Die Regeln für Änderungen stehen in [`CLAUDE.md`](CLAUDE.md).

## Hosting

Die Seite ist rein statisch: `npm run build` erzeugt den Ordner `dist/`, der auf jeden Webserver kopiert werden kann. Liegt die Seite **nicht im Wurzelverzeichnis** der Domain (z. B. GitHub Pages unter `https://<name>.github.io/mir-3d/`), vorher in [`vite.config.js`](vite.config.js) den Wert `base` anpassen (z. B. `base: '/mir-3d/'`) und neu bauen.

## Medien und Lizenzen

Quelle und Lizenz jeder Mediendatei (auch der Schrift Roboto) stehen in [`public/CREDITS.md`](public/CREDITS.md). Mehrere Punkte sind dort noch als **UNGEKLÄRT** markiert und müssen vor einer Veröffentlichung geklärt werden.
