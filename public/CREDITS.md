# Quellen und Lizenzen der Medien

Alle Dateien, die mit der Website ausgeliefert werden (Ordner `public/`), plus die eingebundene Schrift.
Neue Medien hier eintragen, **bevor** sie veröffentlicht werden.

**Stand: 23.10.2026.** Offene Punkte sind mit **UNGEKLÄRT** markiert. Vor einer öffentlichen Veröffentlichung (auch in einem öffentlichen Repository) müssen sie geklärt sein.

Die unbearbeiteten Originale liegen außerhalb des Projekts in `3D_MIR/scenes/` und `3D_MIR/sound/`. Die Dateien hier sind daraus verkleinert bzw. konvertiert (WebP, MP3).

## Bilder (`public/scenes/`)

| Datei | Motiv | Urheber | Quelle | Lizenz | Status |
|---|---|---|---|---|---|
| `forest.webp` | Bergsee mit Wald (Mount Robson, Kanada) | Rafael Peier | Unsplash → https://unsplash.com/photos/9dn1AoztQZU | Unsplash-Lizenz (frei nutzbar, auch kommerziell; Nennung erwünscht, nicht Pflicht) | geklärt (Link geprüft 11.11.2026) |
| `beach.webp` | Tropischer Strand (El Nido, Philippinen) | Bernd Dittrich | Unsplash → https://unsplash.com/photos/e-ldzQ5c4U4 | Unsplash-Lizenz | geklärt (Link geprüft 11.11.2026) |
| `winter.webp` | Verschneiter Berg in der Sonne (Kappelrodeck) | Bernd Dittrich | Unsplash → https://unsplash.com/photos/SZDb5JnKge0 | Unsplash-Lizenz | geklärt (Link geprüft 11.11.2026) |
| `wueste_an_tran.webp` | Sandwüste (Mũi Né, Vietnam) | An Tran | Unsplash → https://unsplash.com/photos/qWQGk5mdVBU | Unsplash-Lizenz | geklärt (Link geprüft 11.11.2026) |
| `lavender.webp` | Lavendelfeld in der Provence | unbekannt | Google-Bildersuche, Urheber nicht ermittelt | **keine Nutzungsrechte** | **ERSETZEN** – wird nicht mehr angezeigt (ersetzt durch `lavendelfeld_ki.webp`); Datei vor einer Veröffentlichung löschen |
| `lavendelfeld_ki.webp` | Lavendelfeld in der Provence mit Steinhaus (Mittag) | KI-generiert mit Google Gemini (Prompt siehe unten) | eigene Erzeugung; Original `3D_MIR/scenes/Lavendelfeld_KI.jpg` | Nutzung nach den Gemini-Nutzungsbedingungen erlaubt | geklärt |

### Prompt für `lavendelfeld_ki.webp`

Erzeugt mit Google Gemini (Nano Banana), 21:9, Ergebnis 1584 × 672 px (11.11.2026):

```
A wide 21:9 panoramic landscape photograph of a lavender field in Provence, France, at midday in high summer. Long, perfectly straight rows of vivid purple lavender run from the foreground toward a single vanishing point in the exact center of the image. In the far distance, slightly right of center, stands an old stone farmhouse with a terracotta roof and a few tall cypress trees, with soft rolling hills along the horizon. The horizon sits just below the middle of the frame. The upper part of the image is a clear, deep blue summer sky with a few small white clouds. Bright, natural sunlight, crisp details, realistic colors, shot at eye level with a natural, undistorted perspective. The left and right edges show only lavender rows and sky, with nothing important cut off. This image will be projected across three walls of a room, so it should feel calm, wide and immersive. No people, no text, no watermark, no fisheye distortion, no vignette.
```

## Video (`public/videos/`)

| Datei | Inhalt | Urheber | Quelle | Lizenz | Status |
|---|---|---|---|---|---|
| `raketenstart.mp4` | Raketenstart | coverr-free-footage | Pixabay → https://pixabay.com/de/videos/raketenstart-nasa-raumschiff-start-7284/ | Pixabay-Inhaltslizenz (frei nutzbar, Nennung nicht erforderlich) | geklärt |

## Sounds (`public/sound/`)

| Datei | Verwendung | Urheber | Quelle | Lizenz | Status |
|---|---|---|---|---|---|
| `ElevenLabs_Alert_beep_notification.mp3` | Beep beim Klick auf einen Lautsprecher | ElevenLabs (KI-Sound-Generator) | ElevenLabs, heruntergeladen mit kostenlosem Konto | Kostenloser Tarif: nach den ElevenLabs-Bedingungen nur nicht-kommerziell und mit Nennung „ElevenLabs“ | **ERSETZEN empfohlen** – z. B. durch einen CC0-Sound (Pixabay); sonst Nennung auf der Seite nötig |
| `mir_soundsystem.wav` | Surround-Einspielung „MIR Soundsystem“ | Vincent Weigang (eigene Aufnahme/Produktion?) | eigene Produktion | frei nutzbar | geklärt |
| `raketenstart.mp3` | Startgeräusch in „taktile Wahrnehmung“ (gekürzt auf 15,5 s) | YouTube-Kanal des Videos (siehe Link) | YouTube, „Space Shuttle Launch Audio - Sound Effect“ → https://www.youtube.com/watch?v=OMY0Z4Rf8D8 | Creative Commons 0 (CC0, laut Videobeschreibung; frei nutzbar, Nennung nicht erforderlich) | geklärt (11.11.2026) |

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
