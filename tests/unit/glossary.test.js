// Unit-Tests: Erkennen markierter Fachbegriffe ([[…]]) und Inhalt des Glossars

import { describe, expect, it } from 'vitest'
import { GLOSSARY } from '../../src/config/glossary.js'
import { sections } from '../../src/config/sections.js'
import { splitGlossaryText } from '../../src/ui/glossaryText.js'

const glossary = { reaper: { title: 'Reaper', text: ['…'] } }

describe('splitGlossaryText', () => {
  it('Text ohne Markierung bleibt ein Stück', () => {
    expect(splitGlossaryText('Nur Text.', glossary)).toEqual([{ text: 'Nur Text.' }])
  })

  it('erkennt einen Begriff mitten im Satz (Groß-/Kleinschreibung egal)', () => {
    expect(splitGlossaryText('Die DAW [[Reaper]] wird genutzt.', glossary)).toEqual([
      { text: 'Die DAW ' },
      { text: 'Reaper', term: 'reaper' },
      { text: ' wird genutzt.' },
    ])
  })

  it('Begriff am Anfang und Ende, mehrfach', () => {
    expect(splitGlossaryText('[[Reaper]] und [[REAPER]]', glossary)).toEqual([
      { text: 'Reaper', term: 'reaper' },
      { text: ' und ' },
      { text: 'REAPER', term: 'reaper' },
    ])
  })

  it('unbekannter Begriff erscheint als normales Wort ohne Klammern', () => {
    expect(splitGlossaryText('Mit [[Ableton]].', glossary)).toEqual([{ text: 'Mit ' }, { text: 'Ableton' }, { text: '.' }])
    expect(splitGlossaryText('[[constructor]]', glossary)).toEqual([{ text: 'constructor' }])
  })
})

describe('GLOSSARY', () => {
  it('jeder Eintrag hat Überschrift und Erklärung', () => {
    for (const entry of Object.values(GLOSSARY)) {
      expect(typeof entry.title).toBe('string')
      expect(entry.text.length).toBeGreaterThan(0)
    }
  })

  it('jeder in sections.js markierte Begriff hat eine Erklärung', () => {
    const texts = sections.flatMap((s) => [s.info ?? [], s.text ?? []].flat())
    for (const text of texts) {
      for (const [, word] of text.matchAll(/\[\[([^\]]+)\]\]/g)) {
        expect(GLOSSARY, `Erklärung zu „${word}“ fehlt in glossary.js`).toHaveProperty(word.toLowerCase())
      }
    }
  })
})
