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
//   title  – große orange Überschrift (fehlt sie, erscheint der MIR-Titel)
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
  },
  {
    id: 'beschreibung',
    layout: 'text',
    label: 'Kurzbeschreibung',
    text: LOREM_LANG,
  },
  {
    id: 'sound',
    layout: 'info',
    title: 'Das Soundsystem',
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
