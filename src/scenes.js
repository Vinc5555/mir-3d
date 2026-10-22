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
//
// Neue Szene: Datei nach public/scenes/ bzw. public/videos/ legen, hier eintragen
// und den Namen in sections.js unter projections ergänzen.
// =============================================================================

export const PROJECTIONS = {
  // Panoramabilder, auf 8192 px Breite verkleinert (Unsplash-Lizenz)
  forest: '/scenes/forest.jpg', // Bergsee (Rafael Peier)
  beach: '/scenes/beach.jpg', // Strand (Bernd Dittrich)
  lavender: '/scenes/lavender.webp', // Lavendelfeld in der Provence (WebP, 2000 px)

  // Raketenstart (1280×720, 20 s, mit Ton) – Pixabay, coverr-free-footage,
  // https://pixabay.com/de/videos/raketenstart-nasa-raumschiff-start-7284/
  // (Pixabay-Inhaltslizenz: frei nutzbar, Nennung nicht erforderlich)
  // Standbild bei 3 s: dort liegt ein Vollbild mit viel Bildinhalt.
  // vibrateFrom / stopAt: SCHÄTZWERTE – bitte an das Video anpassen
  // (Sekunde, in der die Rakete erscheint bzw. das Bild verlässt)
  rocket: {
    src: '/videos/raketenstart.mp4',
    type: 'video',
    layout: 'center',
    start: 0,
    poster: 3,
    vibrateFrom: 4,
    stopAt: 19,
  },
}

// Eintrag immer als Objekt liefern (Text-Einträge werden zu { src })
export function sceneEntry(name) {
  const entry = PROJECTIONS[name]
  if (!entry) return null
  return typeof entry === 'string' ? { src: entry } : entry
}

export const isVideoScene = (name) => sceneEntry(name)?.type === 'video'
