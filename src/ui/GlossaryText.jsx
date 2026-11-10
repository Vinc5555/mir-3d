// =============================================================================
// GlossaryText.jsx – Text mit hervorgehobenen Fachbegriffen ([[…]], config/glossary.js)
//
// Ein Begriff ist ein Button, damit er auch mit Tastatur und Finger erreichbar ist:
//   Maus     – Hovern öffnet das Popup, Verlassen schließt es
//   Finger   – Antippen öffnet, Tippen daneben schließt (GlossaryPopup)
//   Tastatur – Ansteuern mit Tab öffnet, Esc schließt (GlossaryPopup)
// Welcher Begriff offen ist, steht im Store (glossaryTerm).
// =============================================================================

import { useEffect } from 'react'
import { GLOSSARY } from '../config/glossary.js'
import { useStore } from '../store/useStore.js'
import { GLOSSARY_POPUP_ID } from './GlossaryPopup.jsx'
import { splitGlossaryText } from './glossaryText.js'

export default function GlossaryText({ text }) {
  return splitGlossaryText(text).map((part, i) =>
    part.term ? <GlossaryTerm key={i} term={part.term} label={part.text} /> : part.text,
  )
}

function GlossaryTerm({ term, label }) {
  // Foto des Popups schon laden, sobald der Begriff im Text steht – sonst wäre das
  // Popup beim ersten Hovern kurz ohne Bild. Der Browser behält es im Zwischenspeicher.
  const imageSrc = GLOSSARY[term].image?.src
  useEffect(() => {
    if (imageSrc) new Image().src = imageSrc
  }, [imageSrc])

  const open = useStore((s) => s.glossaryTerm === term)
  const openGlossary = useStore((s) => s.openGlossary)
  const closeGlossary = useStore((s) => s.closeGlossary)

  // Nur echte Mausbewegungen: Beim Antippen meldet der Browser ebenfalls
  // pointerenter/pointerleave, dort entscheidet der Klick.
  const onPointerEnter = (e) => e.pointerType === 'mouse' && openGlossary(term)
  const onPointerLeave = (e) => e.pointerType === 'mouse' && closeGlossary(term)
  // Nur Fokus per Tastatur (:focus-visible) öffnet – nicht der Fokus, den ein
  // Mausklick oder die Rückkehr ins Browserfenster setzt
  const onFocus = (e) => e.currentTarget.matches(':focus-visible') && openGlossary(term)

  return (
    <button
      type="button"
      className="glossary-term"
      aria-expanded={open}
      aria-describedby={open ? GLOSSARY_POPUP_ID : undefined}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onFocus={onFocus}
      onBlur={() => closeGlossary(term)}
      onClick={() => openGlossary(term)}
    >
      {label}
    </button>
  )
}
