// =============================================================================
// glossary.js – Erklärungen zu Fachbegriffen (Popup beim Hovern)
//
// Im Text (sections.js: info oder text) wird ein Begriff mit doppelten eckigen
// Klammern markiert, z.B. 'Zur Erstellung des Audios wird die DAW [[Reaper]] genutzt.'
// Das Wort erscheint dann hervorgehoben; beim Hovern (Maus), Antippen (Handy) oder
// Ansteuern mit der Tab-Taste erklärt ein Popup den Begriff.
//
// Gesucht wird der Eintrag unter dem markierten Wort in Kleinbuchstaben
// ([[Reaper]] → reaper). Fehlt der Eintrag, erscheint das Wort als normaler Text.
// Enthält der Name Leerzeichen oder Bindestriche, steht er in Anführungszeichen:
// [[Zoom H3-VR]] → 'zoom h3-vr'.
//
// Felder pro Begriff:
//   title    – Überschrift im Popup
//   fullName – ausgeschriebener Name (optional, in Klammern unter der Überschrift)
//   text     – Erklärung, eine Liste von Absätzen
//   details  – weitere Angaben mit frei gewählter, fett gedruckter Bezeichnung
//              (optional), z.B. [{ label: 'Einsatzbereich', text: '…' }]
//              → „Einsatzbereich: …“. So hat jeder Begriff seine passenden Kategorien.
//   image    – Foto oben im Popup (optional): { src: asset('assets/glossary/….webp'),
//              alt: 'kurze Bildbeschreibung für Screenreader' }. Datei in
//              public/assets/glossary/ ablegen, als WebP, etwa 1200–1600 px breit.
//              Fehlt die Datei, erscheint das Popup ohne Bild (Hinweis in der Konsole).
//              Quelle und Lizenz in public/CREDITS.md eintragen.
// =============================================================================

import { asset } from './assets.js'

export const GLOSSARY = {
  reaper: {
    title: 'Reaper',
    fullName: 'Rapid Environment for Audio Production, Engineering, and Recording',
    text: ['ist eine leistungsstarke und flexible Digital Audio Workstation (DAW) von Cockos.'],
    details: [
      {
        label: 'Einsatzbereich',
        text: 'Mehrspur-Audio- und MIDI-Aufnahme, Editing, Mischen und Mastern sowie Podcast-Produktion und Videovertonung.',
      },
    ],
  },

  'zoom h3-vr': {
    title: 'Zoom H3-VR',
    text: ['ist ein handlicher Audiorecorder von Zoom mit vier Mikrofonkapseln, der Klang aus allen Richtungen aufnimmt.'],
    details: [
      { label: 'Format', text: 'Ambisonics 1st Order, wahlweise auch Stereo oder binaural.' },
      { label: 'Einsatzbereich', text: 'Raumklang-Aufnahmen vor Ort, z. B. für VR-Videos und 360°-Inhalte.' },
    ],
  },

  'blackmagic ursa mini 12k': {
    title: 'Blackmagic URSA Mini Pro 12K',
    image: {
      src: asset('assets/glossary/blackmagic-ursa.webp'),
      alt: 'Die Kamera mit Fisheye-Objektiv, daneben auf einem Stativ bei einer Aufnahme im Wald',
    },
    text: ['ist eine digitale Filmkamera von Blackmagic Design mit einem Bildsensor in 12K-Auflösung.'],
    details: [
      { label: 'Objektiv', text: 'Fisheye – erfasst einen sehr weiten Bildwinkel für die 270°-Leinwand.' },
      { label: 'Einsatzbereich', text: 'Aufnahmen realer Umgebungen, die im MIR als Panorama projiziert werden.' },
    ],
  },
}
