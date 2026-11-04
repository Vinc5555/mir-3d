# Performance – Messungen

## So wird gemessen

1. Produktions-Build starten (der Entwicklungsserver ist langsamer und verfälscht die Werte):
   `npm run build` und dann `npm run preview`
2. Im Browser `localhost:4173/?perf` öffnen, Entwicklertools (F12) → Konsole.
3. Immer dieselbe Runde über die Abschnitts-Navigation: Konzept → Soundsystem → Visuell →
   „Szene“-Button → taktile Wahrnehmung → Geruchsausgabe → Visuell → Startseite
   (nach jedem Klick ca. 4 Sekunden warten).
4. In die Konsole `perfReport()` tippen: Tabelle der Wechsel und der geladenen Dateien.

Gemessen wird die Zeit zwischen zwei Bildern (`src/dev/perfMonitor.js`). Bei 60 Bildern pro
Sekunde sind das ~16,7 ms, Bilder über 50 ms sind als Hänger sichtbar. Je Wechsel werden
3 Sekunden aufgezeichnet. Ohne `?perf` wird die Messung nicht geladen.

## Ausgangswerte (03.11.2026, vor Optimierungen)

**Testbrowser** (Playwright, Chrome ohne Grafikkarte, Software-Rendering). Absolute Werte sind
schlecht (etwa 10 Bilder/s), aussagekräftig sind die Ausreißer.

| Wechsel | längstes Bild | längster Long Task |
|---|---|---|
| → Konzept (erster Besuch) | 333 ms | 264 ms |
| → Soundsystem (erster Besuch) | 400 ms | 389 ms |
| → Visuell (erster Besuch) | **2.816 ms** | 227 ms |
| Szene 2 (Strand) | **1.100 ms** | 1.181 ms |
| → taktile Wahrnehmung (erster Besuch) | 467 ms | 272 ms |
| → Geruchsausgabe (erster Besuch) | 317 ms | 306 ms |
| → Visuell (zweiter Besuch) | 117 ms | – |
| → Startseite | 200 ms | 208 ms |

- 3D-Ansicht steht nach 2,1 s (Modell 1 MB).
- Medien werden erst beim Betreten geladen: Wald nach 17 s, Strand nach 24 s, Lavendel nach 34 s.
  Alle Medien zusammen sind etwa 11 MB.
- **Befund:** Die großen Hänger entstehen beim ersten Anzeigen eines Panoramas (entpacken,
  hochladen, verkleinern im laufenden Bild). Beim zweiten Besuch ist der Hänger weg.

**Rechner mit Intel UHD 620 (Chrome, Produktions-Build, 03.11.2026)** – der realistische Maßstab:

| Wechsel | Ø Bilder/s | längstes Bild | längster Long Task |
|---|---|---|---|
| → Konzept (erster Besuch) | 60 | 33 ms | – |
| → Soundsystem (erster Besuch) | 57 | 150 ms | 154 ms |
| → Visuell (erster Besuch) | **5** | **3.050 ms** | **1.901 ms** |
| → taktile Wahrnehmung (erster Besuch) | 41 | 400 ms | 392 ms |
| → Geruchsausgabe (erster Besuch) | 56 | 117 ms | 127 ms |
| → Startseite | 58 | 100 ms | – |
| → Konzept (zweiter Besuch) | 60 | 17 ms | – |

- Grundsätzlich flüssig (57–60 Bilder/s). Die Rucke entstehen nur beim **ersten** Besuch eines Abschnitts.
- Der große Bremser ist das erste Anzeigen des Wald-Panoramas (8192 px): **3 s Standbild**.
- 3D-Ansicht steht nach 3,7 s. 21 Long Tasks seit Seitenstart, der längste 2,2 s.

## Baustein: alles beim Start vorladen und vorbereiten (Branch `perf/vorladen`)

`src/scene/Preloader.jsx`: Während der Ladeanzeige werden alle Panoramen geladen, entpackt
(`decode`), mit Hue-Farben vorberechnet und auf die Grafikkarte hochgeladen (`initTexture`).
Video und Sounds werden ebenfalls vorgeladen. Das Modell blendet erst danach ein, spätestens
nach 15 s.

**Testbrowser, gleiche Runde wie oben:**

| Wechsel | vorher | nachher |
|---|---|---|
| → Visuell (erster Besuch) | 2.816 ms | **600 ms** |
| Szene 2 (Strand) | 1.100 ms | **117 ms** |
| → Geruchsausgabe (erster Besuch) | 317 ms | **133 ms** |

- Alles vorbereitet nach 16,3 s (Software-Rendering, auf echter Grafikkarte schneller).
- Restlicher Ruck beim ersten Besuch von Visuell (600 ms): vermutlich die Übersetzung der
  Shader, wenn die Wände zum ersten Mal ein Bild bekommen. Kandidat für „Shader vorwärmen“.
- Nebenwirkung: Die Browser-Tests warten jeweils auf das vollständige Vorbereiten und dauern
  im Testbrowser jetzt etwa 9 statt 3 Minuten.

**Rechner mit Intel UHD 620** (03.11.2026, mit Zeitmessung pro Bild):

| Panoramabreite | vorbereitet nach | Wald: Entpacken / Hochladen | → Visuell (erster Besuch) | Schärfe (Urteil) |
|---|---|---|---|---|
| 8192 px (Original) | 13,6 s | 7,0 s / 1,6 s | 417 ms | passt |
| 6144 px (Test) | 11,0 s | 4,1 s / 0,8 s | 200 ms | ausreichend, weicher |
| 4096 px (Test) | 7,3 s | 2,3 s / 0,5 s | – | sehr weich |

- Die meiste Zeit kostet das **Entpacken** der großen Bilder, und zwar nacheinander. Das Hochladen ist kleiner.
- **Entscheidung:** Die Panoramen bleiben bei **8192 px**, Schärfe geht vor (die Wartezeit ist zweitrangig).
  Beurteilt nach dem Schärfe-Fix (vorher war das 3D-Bild durch krumme Pixelmaße leicht verwischt).

## Baustein: Shader vorwärmen

`src/scene/lib/warmShaders.js` läuft am Ende des Vorladens. Alle Material-Varianten, die
später vorkommen, werden einmal eingestellt, übersetzt (`renderer.compile`) und zurückgestellt:
farbiges Raumlicht aus/an, Wände ohne Bild/mit Bild/mit Video, jeweils mit und ohne
Farbumrechnung (auch der Zwischenzustand beim Einblenden), Boxen/Beamer/Platte normal und
leuchtend, Schallbogen und Duftschwade (`effects/effectObjects.js`).

**Prüfung über die Zahl der übersetzten Shader-Programme** (`renderer.info.programs`):
nach dem Laden 42. Beim Durchklicken aller Abschnitte, Hue Lights, Szenenwechsel und Duft
kommt **kein** neues Programm mehr dazu. Vor der Korrektur des Zwischenzustands kamen beim
ersten Besuch von Visuell und Taktil noch je 2 dazu, ohne Vorwärmen deutlich mehr.
Der Testbrowser rechnet ohne Grafikkarte, deshalb ist die Bildzeit dort kein Maßstab für diesen Baustein.

## Baustein: Panoramen einmal zeichnen

Nach dem Vorwärmen ruckelte der erste Besuch von Visuell auf der Intel-Grafik noch (350 ms).
Chrome (Windows/Direct3D) erledigt das Hochladen einer Textur erst beim ersten Zeichnen
wirklich, `initTexture` reicht dort nicht. Deshalb zeichnet `warmShaders.js` jedes Bild einmal
auf die Wände, solange die Zeichenfläche noch unsichtbar ist.

**Ergebnis (Intel UHD 620, erster Besuch von Visuell):** längstes Bild 350 ms → 33 ms,
0 Hänger, 60 Bilder/s.

**Wiederholung Visuell → Konzept → Visuell → Konzept:** alle Wechsel 60 Bilder/s, 0 Hänger,
längstes Bild 17–33 ms. Die 13 Hänger (917 ms) einer früheren Messung traten nicht wieder auf.
Während jener Messung liefen im Hintergrund die Browser-Tests (Software-3D, hohe CPU-Last);
das ist die wahrscheinliche Ursache. **Beim Messen dürfen keine Tests laufen.**

## Stand nach allen Bausteinen (Intel UHD 620, ohne Hintergrundlast)

| Wechsel | Bilder/s | längstes Bild | Hänger gesamt |
|---|---|---|---|
| → Soundsystem (1. / 2. Besuch) | 60 / 60 | 17 / 17 ms | 0 / 0 ms |
| → Konzept (zweimal) | 60 / 60 | 33 / 17 ms | 0 / 0 ms |
| → Taktil | 60 | 17 ms | 0 ms |
| Video läuft (Raketenstart, gesamt) | 58 | 100 ms | 200 ms (3 Hänger) |
| Abfolge: Wüste, Raumgefühl, Winter, Rückflug | 59–60 | 17–33 ms | 0 ms |

- **Noch nicht geklärt:** In einer früheren Runde hatte der Wechsel zu Soundsystem einmal
  6 Hänger (400 ms). Das trat in dieser Messung nicht wieder auf, die Ursache ist unbekannt.
- Wo im Video die 3 Hänger liegen, zeigt die Messung nicht (nur die Summe über die ganze Laufzeit).
- Wechsel Rakete → Wüste und Wüste → Winter ruckeln nicht. Was daran noch verbessert werden
  soll, ist also eine Frage der Gestaltung, nicht der Leistung.

## Baustein: Überblendung Wüste → Winter

Zwei 8192-px-Bilder liegen während der Überblendung gleichzeitig auf den Wänden (`ScreenBlend`).

**Ergebnis (Intel UHD 620, drei vollständige Durchläufe):** Überblendung und Winter 60 Bilder/s,
längstes Bild 17 ms, 0 Hänger. Wüste ebenso, Rückflug 57–59 Bilder/s ohne Hänger. Das Video hatte
beim ersten Abspielen 3 Hänger (183 ms), danach keine. Abbruch mitten in der Überblendung: flüssig.
