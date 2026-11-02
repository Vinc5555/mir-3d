// =============================================================================
// sections.js – Inhalte der einzelnen Abschnitte
//
// Reihenfolge im Array = Reihenfolge beim Scrollen.
// Neuen Abschnitt hinzufügen: einfach ein weiteres Objekt einfügen –
// Abschnitts-Navigation am rechten Rand und Scrollen passen sich automatisch an.
//
// Felder pro Abschnitt:
//   id     – eindeutiger Name (wird intern als key genutzt)
//   layout – steuert die Anordnung (Klasse layout-... in App.css):
//              'intro' – nur Titel + Modell mittig
//              'text'  – Fließtext links, Modell rechts
//              'info'  – Info-Box links, Modell mittig/rechts
//   rotate – true: Modell dreht sich langsam um sich selbst (Standard: false)
//   view   – Kamera-Ansicht (siehe VIEWS in config/views.js): 'default' (schräg
//            von oben, Standard), 'front' (frontal in den Raum) oder
//            'frontLow' (frontal, leicht von unten – Beamer sichtbar) oder
//            'frontHigh' (frontal, etwas höher – Blick auf die Bodenplatte)
//   transparentWalls – true: Wände halbdurchlässig (Standard: false)
//   projections – Liste von Panoramabildern für die 3 Leinwände (Namen aus
//                 PROJECTIONS in config/scenes.js), z.B. ['forest', 'beach'].
//                 Die erste wird zuerst gezeigt; ab 2 Einträgen erscheint der
//                 Button "Szene", der reihum zur nächsten wechselt. Ist die
//                 Szene ein Video, erscheint der Button "Video" (Abspielen/Pause).
//   walkIn – true: pulsierender Button in der Raummitte; Klick → im Raum stehen und
//            mit der Maus umherschauen (Esc = zurück)
//   scent – true: Duft-Button unter dem Modell; Klick → lila Duftwolke im Raum
//   hueLights – true: Schalter "Hue Lights" – Lichtleisten über den Leinwänden
//               leuchten in den Farben vom oberen Rand des Panoramabilds
//   surround – true: beim Betreten läuft der Sound einmal rundum über die Boxen
//              (links → vorne → rechts → hinten), danach sind die Boxen anklickbar
//   highlight – Modellteile, die orange leuchten (Gruppen siehe HIGHLIGHT_GROUPS
//               in config/model.js, z.B. 'speaker')
//   title  – große orange Überschrift (fehlt sie, erscheint der MIR-Titel); auch der
//            Name in der Abschnitts-Navigation
//   navLabel – Name in der Abschnitts-Navigation für Abschnitte ohne title
//   label  – nur bei 'text': oranges Stichwort vor dem Fließtext
//   text   – nur bei 'text': der Fließtext
//   info   – nur bei 'info': Liste von Absätzen für die Info-Box
// =============================================================================

// Platzhaltertexte – später durch echte Inhalte ersetzen

const LOREM_KURZ =
  'Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat.'

const LOREM_LANG =
  'Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet. Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua.'

export const sections = [
  {
    id: 'intro',
    layout: 'intro',
    navLabel: 'Startseite',
    rotate: true,
  },
  {
    id: 'beschreibung',
    layout: 'text',
    navLabel: 'Konzept',
    rotate: true,
    label: 'Kurzbeschreibung',
    text: LOREM_LANG,
  },
  {
    id: 'sound',
    layout: 'info',
    title: 'Das Soundsystem',
    view: 'front',
    transparentWalls: true,
    highlight: 'speaker',
    surround: true,
    info: [LOREM_KURZ, 'Lorem ipsum dolor sit amet.'],
  },
  {
    id: 'visuell',
    layout: 'info',
    title: 'Visuelle Möglichkeiten',
    view: 'frontLow',
    highlight: 'beamer',
    projections: ['forest', 'beach'],
    walkIn: true,
    hueLights: true,
    info: [LOREM_KURZ, 'Lorem ipsum dolor sit amet.'],
  },
  {
    id: 'taktil',
    layout: 'info',
    title: 'taktile Wahrnehmung',
    view: 'frontHigh',
    highlight: 'floor',
    projections: ['rocket'], // Video: Bodenplatte vibriert automatisch mit dem Bass
    info: [LOREM_KURZ, 'Lorem ipsum dolor sit amet.'],
  },
  {
    id: 'geruch',
    layout: 'info',
    title: 'Geruchsausgabe',
    view: 'scentview',
    projections: ['lavender'],
    scent: true, // Button "Duft" → Duftwolke im Raum
    info: [LOREM_KURZ, 'Lorem ipsum dolor sit amet.'],
  },
]
