// =============================================================================
// scenes.js – Bilder und Videos für die Leinwände
//
// Name → Eintrag. Ein Eintrag ist entweder
//   - ein Pfad (Text): Panoramabild, das über alle 3 Wände durchläuft
//   - ein Objekt für Videos:
//       src     – Pfad zur MP4-Datei (in public/videos/)
//       type    – 'video'
//       layout  – wie das Video auf die Wände kommt:
//                 'perWall' – jede Wand zeigt das ganze Video (gleichzeitig)
//                 'center'  – Video auf der Rückwand; die Seitenwände zeigen den
//                             in die Breite gezogenen Randstreifen des Videos
//                             (Hintergrund läuft nahtlos um die Ecken weiter)
//       start   – Startzeitpunkt in Sekunden (z.B. um einen Vorspann zu überspringen)
//       poster  – Zeitpunkt in Sekunden, dessen Bild vor dem Abspielen als Standbild
//                 gezeigt wird (Standard: start)
//       vibrateFrom – ab dieser Sekunde vibriert die Bodenplatte (z.B. Rakete im Bild);
//                     kurz danach fliegt die Kamera in den Raum (Standard: start)
//       stopAt      – bei dieser Sekunde hält das Video an (z.B. Rakete aus dem Bild);
//                     Vibration klingt aus, Kamera fliegt zurück (Standard: Videoende)
//       sound       – zusätzlicher Sound, der startet, sobald die Platte vibriert:
//                     { src: Pfad, length: Dauer in s, fade: davon s Ausblenden am Ende }
//                     Sein Bass verstärkt auch die Vibration der Platte.
//       afterFadeOut – so lange (s) blendet das Video aus, bevor die Abfolge beginnt
//       after       – Abfolge nach dem Video (bevor die Kamera herausfliegt). Liste von
//                     Schritten. Bild, Temperatur und Raumgefühl wechseln innerhalb eines
//                     Schritts GLEICHZEITIG (eine gemeinsame Uhr):
//                       scene           – Bild auf den Leinwänden
//                       temperature     – Thermometer 0 (kalt) … 1 (heiß)
//                       temperatureFrom – Startwert im ersten Schritt (Thermometer erscheint)
//                       climate         – Raumgefühl aus CLIMATES (Overlay + Licht)
//                       transition      – Dauer des Übergangs in Sekunden
//                       hold            – so lange bleibt es danach unverändert stehen
//                     Während der Abfolge kann man sich im Raum mit der Maus umschauen.
//
// Neue Szene: Datei nach public/scenes/ bzw. public/videos/ legen, hier mit asset()
// eintragen und den Namen in sections.js unter projections ergänzen.
// Quelle und Lizenz jeder Datei gehören in public/CREDITS.md.
// =============================================================================

import { asset } from './assets.js'

export const PROJECTIONS = {
  // Panoramabilder als WebP (Qualität 80, aus den Originalen in 3D_MIR/scenes erzeugt,
  // max. 8192 px breit). Quellen und Lizenzen: public/CREDITS.md
  forest: asset('scenes/forest.webp'), // Bergsee
  beach: asset('scenes/beach.webp'), // Strand
  lavender: asset('scenes/lavender.webp'), // Lavendelfeld in der Provence (2000 px) – alt, ohne Nutzungsrechte, wird ersetzt
  lavenderAi: asset('scenes/lavendelfeld_ki.webp'), // Lavendelfeld, KI-generiert mit Gemini (1584 px)
  desert: asset('scenes/wueste_an_tran.webp'), // Wüste
  winter: asset('scenes/winter.webp'), // Winterwald

  // Raketenstart (1280×720, 20 s, mit Ton) – Pixabay, coverr-free-footage,
  // https://pixabay.com/de/videos/raketenstart-nasa-raumschiff-start-7284/
  // (Pixabay-Inhaltslizenz: frei nutzbar, Nennung nicht erforderlich)
  // Standbild bei 3 s: dort liegt ein Vollbild mit viel Bildinhalt.
  // vibrateFrom / stopAt: SCHÄTZWERTE – bitte an das Video anpassen
  // (Sekunde, in der die Rakete erscheint bzw. das Bild verlässt)
  rocket: {
    src: asset('videos/raketenstart.mp4'),
    type: 'video',
    layout: 'center',
    start: 0,
    poster: 3,
    vibrateFrom: 4,
    stopAt: 19,
    // Startgeräusch: beginnt mit der Vibration, nach 15 s vorbei (die letzten 3 s leiser werdend).
    // Die MP3 ist auf 15,5 s gekürzt (genutzter Teil + Reserve) – bei längerem length neu kürzen!
    sound: { src: asset('sound/raketenstart.mp3'), length: 15, fade: 3 },
    // Danach: Video blendet aus, dann Wärme → Kälte, dann fliegt die Kamera heraus
    afterFadeOut: 1.5,
    after: [
      // Wüste blendet ein, gleichzeitig steigt die Temperatur und der Raum wird warm
      { scene: 'desert', temperatureFrom: 0.35, temperature: 0.9, climate: 'warm', transition: 4, hold: 4 },
      // Winter überblendet die Wüste, gleichzeitig kühlen Thermometer und Raum ab
      { scene: 'winter', temperature: 0.15, climate: 'cold', transition: 6, hold: 4 },
    ],
  },
}

// Raumgefühl für die Abfolge: farbiges Overlay auf Wänden/Boden/Decke (Verlauf von
// oben nach unten) und farbiges Raumlicht
export const CLIMATES = {
  warm: { top: '#ff3b2f', bottom: '#ffa64d', light: '#ff5a2a' }, // Hitze: rot → orange
  cold: { top: '#9fe0ff', bottom: '#1f6fd1', light: '#4f8dff' }, // Kälte: eisblau → tiefblau
}

// Thermometer-Farbe passend zur Temperatur (0 = kalt/blau … 1 = heiß/rot)
export const THERMO_COLD = '#4f8dff'
export const THERMO_HOT = '#ff5a2a'

// Eintrag immer als Objekt liefern (Text-Einträge werden zu { src })
export function sceneEntry(name) {
  const entry = PROJECTIONS[name]
  if (!entry) return null
  return typeof entry === 'string' ? { src: entry } : entry
}

export const isVideoScene = (name) => sceneEntry(name)?.type === 'video'
