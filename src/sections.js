// Inhalte der einzelnen Abschnitte – Reihenfolge = Reihenfolge beim Scrollen.
// layout steuert die Anordnung:
//   'intro' – nur Titel + Modell mittig
//   'text'  – Fließtext links, Modell rechts
//   'info'  – Info-Box links, Modell mittig/rechts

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
