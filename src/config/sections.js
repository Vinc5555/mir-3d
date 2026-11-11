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
//   text   – nur bei 'text': der Fließtext; ein Text oder eine Liste von Absätzen
//   info   – nur bei 'info': Liste von Absätzen für die Info-Box
//   In text und info lassen sich Fachbegriffe mit [[…]] markieren, z.B. [[Reaper]]:
//   Beim Hovern erklärt ein Popup den Begriff (Erklärungen in config/glossary.js).
// =============================================================================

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
    label: 'Der MIR',
    text: [
      'ein Projekt der interdisziplinären Forschungsgruppe mimig für multimodale, immersive und interaktive Gestaltung.',
      'Konzipiert als Lern- und Forschungslabor können über Bild, Klang, Duft und Haptik realitätsnahe Atmosphären geschaffen werden. Der MIR eignet sich demnach für experimentelle Forschung, interaktive Medienpräsentationen und praxisnahe Schulungsszenarien – überall dort, wo Atmosphäre den Unterschied macht.',
    ],
  },
  {
    id: 'sound',
    layout: 'info',
    title: 'Das Soundsystem',
    view: 'front',
    transparentWalls: true,
    highlight: 'speaker',
    surround: true,
    info: ['Ein 16-Kanal-Audiosystem sorgt im Ambisonics 3rd-Order Format für räumliche Klangdarstellung.',
          'Audiospuren werden syntetisch erstellt oder vor Ort mittels Ambisonics-Mikrofonen wie bspw. dem [[Zoom H3-VR]] aufgenommen. Zur Spatialisation und Soundmapping des Audios wird die DAW [[Reaper]] genutzt.',
    ],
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
    info: ['Drei 4k-Kurzdistanzbeamer projizieren die Umgebungen auf eine 270° Leinwandfläche.',
          'Zur Erstellung der visuellen Inhalte werden Umgebungen digital über Unreal Engine erstellt, oder auch Real-World-Szenarien mittels einer [[Blackmagic Ursa Mini 12k]] Kamera mit Fisheye-Objektiv aufgenommen und mit Davinci Resolve entsprechend aufbereitet',
    ],
  },
  {
    id: 'taktil',
    layout: 'info',
    title: 'taktile Wahrnehmung',
    view: 'frontHigh',
    highlight: 'floor',
    projections: ['rocket'], // Video: Bodenplatte vibriert automatisch mit dem Bass
    info: ['Ob über Vibrationen der eingebauten Bodenplatte, konfigurierbare Klimaeinstellungen oder Windsimulation - die Atmosphären sind hautnah am gesamten Körper spürbar.'],
  },
  {
    id: 'geruch',
    layout: 'info',
    title: 'Geruchsausgabe',
    view: 'scentview',
    projections: ['lavenderAi'],
    scent: true, // Button "Duft" → Duftwolke im Raum
    info: ['Bei der Wahrnehmung unserer Umwelt spielt der Geruchssinn eine entscheidende Rolle.',
       'Durch die Geruchsausgabe per Smellboard oder weiteren olfaktorischen Devices lassen sich die Atmosphären noch immersiver und intensiver erleben.'],
  },
]
