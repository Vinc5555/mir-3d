# Quellen und Lizenzen der Medien

Alle Dateien, die mit der Website ausgeliefert werden (Ordner `public/`), plus die eingebundene Schrift.
Neue Medien hier eintragen, **bevor** sie veröffentlicht werden.

**Stand: 23.10.2026.** Offene Punkte sind mit **UNGEKLÄRT** markiert. Vor einer öffentlichen Veröffentlichung (auch in einem öffentlichen Repository) müssen sie geklärt sein.

Die unbearbeiteten Originale liegen außerhalb des Projekts in `3D_MIR/scenes/` und `3D_MIR/sound/`. Die Dateien hier sind daraus verkleinert bzw. konvertiert (WebP, MP3).

## Bilder (`public/scenes/`)

| Datei | Motiv | Urheber | Quelle | Lizenz | Status |
|---|---|---|---|---|---|
| `forest.webp` | Bergsee mit Wald (Mount Robson, Kanada) | Rafael Peier | Unsplash → https://unsplash.com/photos/9dn1AoztQZU | Unsplash-Lizenz (frei nutzbar, auch kommerziell; Nennung erwünscht, nicht Pflicht) | geklärt (Link geprüft 11.11.2026) |
| `beach.webp` | Strand | Bernd Dittrich | Unsplash, Foto-ID `e-ldzQ5c4U4` (laut Original-Dateiname) → https://unsplash.com/photos/e-ldzQ5c4U4 | Unsplash-Lizenz | Link noch prüfen |
| `winter.webp` | Verschneiter Berg in der Sonne (Kappelrodeck) | Bernd Dittrich | Unsplash → https://unsplash.com/photos/SZDb5JnKge0 | Unsplash-Lizenz | geklärt (Link geprüft 11.11.2026) |
| `wueste_an_tran.webp` | Sandwüste (Mũi Né, Vietnam) | An Tran | Unsplash → https://unsplash.com/photos/qWQGk5mdVBU | Unsplash-Lizenz | geklärt (Link geprüft 11.11.2026) |
| `lavender.webp` | Lavendelfeld in der Provence | unbekannt | Google-Bildersuche, Urheber nicht ermittelt | **keine Nutzungsrechte** | **ERSETZEN** – vor einer Veröffentlichung durch ein eigenes, freies oder KI-erzeugtes Bild ersetzen |

## Video (`public/videos/`)

| Datei | Inhalt | Urheber | Quelle | Lizenz | Status |
|---|---|---|---|---|---|
| `raketenstart.mp4` | Raketenstart | coverr-free-footage | Pixabay → https://pixabay.com/de/videos/raketenstart-nasa-raumschiff-start-7284/ | Pixabay-Inhaltslizenz (frei nutzbar, Nennung nicht erforderlich) | geklärt |

## Sounds (`public/sound/`)

| Datei | Verwendung | Urheber | Quelle | Lizenz | Status |
|---|---|---|---|---|---|
| `ElevenLabs_Alert_beep_notification.mp3` | Beep beim Klick auf einen Lautsprecher | **UNGEKLÄRT** – laut Dateiname mit ElevenLabs (KI-Sound-Generator) erzeugt | ElevenLabs | **UNGEKLÄRT** – Nutzungsrechte hängen vom verwendeten ElevenLabs-Tarif ab | **UNGEKLÄRT** |
| `mir_soundsystem.wav` | Surround-Einspielung „MIR Soundsystem“ | Vincent Weigang (eigene Aufnahme/Produktion?) | eigene Produktion | frei nutzbar | geklärt |
| `raketenstart.mp3` | Startgeräusch in „taktile Wahrnehmung“ (gekürzt auf 15,5 s) | **UNGEKLÄRT** – Kanal des Videos noch eintragen | YouTube, „Space Shuttle Launch Audio - Sound Effect“ → https://www.youtube.com/watch?v=OMY0Z4Rf8D8 | **UNGEKLÄRT** – Lizenz in der Videobeschreibung prüfen (nur „Creative Commons“ oder ausdrückliche Freigabe erlaubt die Nutzung) | **UNGEKLÄRT** |

## 3D-Modell (`public/assets/`)

| Datei | Inhalt | Urheber | Quelle | Lizenz | Status |
|---|---|---|---|---|---|
| `3D_MIR.glb` | Modell des Raums (Wände, Lautsprecher, Beamer, Bodenplatte) | Vincent Weigang | eigene Erstellung|Rechte bei HTW/Ersteller | geklärt |

## Fotos in den Erklär-Popups (`public/assets/glossary/`)

| Datei | Motiv | Urheber | Quelle | Lizenz | Status |
|---|---|---|---|---|---|
| `blackmagic-ursa.webp` | Doppelbild: Kamera mit Fisheye-Objektiv; Kamera auf Stativ bei einer Aufnahme im Wald | Projekt (eigene Aufnahme) | eigene Aufnahme | Rechte beim Projekt | geklärt – Datei muss noch abgelegt werden |

## Sonstiges

| Datei | Inhalt | Quelle | Lizenz | Status |
|---|---|---|---|---|
| `favicon.svg` | Vite-Logo (Platzhalter aus der Projektvorlage) | Vite (https://vite.dev) | MIT; Logo ist eine Marke des Vite-Projekts | **sollte durch ein eigenes Icon ersetzt werden** |
| Schrift Roboto (im Build, nicht in `public/`) | Seiten-Schrift, Schnitte 400/600/700 | Google, über das npm-Paket `@fontsource/roboto` | SIL Open Font License 1.1 | geklärt |
