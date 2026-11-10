// =============================================================================
// glossaryText.js – zerlegt einen Text in normale Stücke und markierte Begriffe
//
// 'Die DAW [[Reaper]] wird genutzt.' →
//   [{ text: 'Die DAW ' }, { text: 'Reaper', term: 'reaper' }, { text: ' wird genutzt.' }]
//
// term ist der Schlüssel in GLOSSARY (config/glossary.js). Gibt es dort keinen Eintrag,
// bleibt das Wort ein normales Stück (ohne Klammern), damit nichts Leeres aufpoppt.
// =============================================================================

import { GLOSSARY } from '../config/glossary.js'

const MARK = /\[\[([^\]]+)\]\]/g

export function splitGlossaryText(text, glossary = GLOSSARY) {
  const parts = []
  let last = 0
  for (const match of text.matchAll(MARK)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) })
    const word = match[1]
    const term = word.toLowerCase()
    parts.push(Object.hasOwn(glossary, term) ? { text: word, term } : { text: word })
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}
