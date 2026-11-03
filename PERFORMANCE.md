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
