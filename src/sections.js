// =============================================================================
// sections.js – Inhalte der einzelnen Abschnitte
//
// Reihenfolge im Array = Reihenfolge beim Scrollen.
// Neuen Abschnitt hinzufügen: einfach ein weiteres Objekt einfügen –
// Fortschrittsleiste und Navigation passen sich automatisch an.
//
// Felder pro Abschnitt:
//   id     – eindeutiger Name (wird intern als key genutzt)
//   layout – steuert die Anordnung (Klasse layout-... in App.css):
//              'intro' – nur Titel + Modell mittig
//              'text'  – Fließtext links, Modell rechts
//              'info'  – Info-Box links, Modell mittig/rechts
//   rotate – true: Modell dreht sich langsam um sich selbst (Standard: false)
//   view   – Kamera-Ansicht (siehe VIEWS in ModelView.jsx): 'default' (schräg
//            von oben, Standard) oder 'front' (frontal in den Raum)
//   transparentWalls – true: Wände halbdurchlässig (Standard: false)
//   surround – true: beim Betreten läuft der Sound einmal rundum über die Boxen
//              (links → vorne → rechts → hinten), danach sind die Boxen anklickbar
//   highlight – Modellteile, die orange leuchten (Gruppen siehe HIGHLIGHT_GROUPS
//               in ModelView.jsx, z.B. 'speaker')
//   title  – große orange Überschrift (fehlt sie, erscheint der MIR-Titel)
//   label  – nur bei 'text': oranges Stichwort vor dem Fließtext
//   text   – nur bei 'text': der Fließtext
//   info   – nur bei 'info': Liste von Absätzen für die Info-Box
// =============================================================================

import { rotate } from "three/src/nodes/utils/RotateNode.js"

// Platzhaltertexte – später durch echte Inhalte ersetzen

const LOREM_KURZ =
  'Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat.'

const LOREM_LANG =
  'Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet. Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua.'

export const sections = [
  {
    id: 'intro',
    layout: 'intro',
    rotate: true,
  },
  {
    id: 'beschreibung',
    layout: 'text',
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
    info: [LOREM_KURZ, 'Lorem ipsum dolor sit amet.'],
  },
  {
    id: 'taktil',
    layout: 'info',
    title: 'taktile Wahrnehmung',
    info: [LOREM_KURZ, 'Lorem ipsum dolor sit amet.'],
  },
  {
    id: 'geruch',
    layout: 'info',
    title: 'Geruchsausgabe',
    info: [LOREM_KURZ, 'Lorem ipsum dolor sit amet.'],
  },
]
