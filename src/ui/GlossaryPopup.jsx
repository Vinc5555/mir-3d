// =============================================================================
// GlossaryPopup.jsx – Popup mit der Erklärung eines Fachbegriffs (config/glossary.js)
//
// Liegt über dem 3D-Bereich und lässt ihn dahinter leicht verschwimmen; der Text mit
// dem Begriff links bleibt scharf. Das Popup fängt keine Mausereignisse ab
// (pointer-events: none), sonst würde es beim Erscheinen unter dem Mauszeiger das
// Hovern über dem Wort beenden und sofort wieder zugehen.
//
// Warum die Verzögerung im CSS steckt (Glossary.css) und nicht in einem Timer:
// Das Popup ist sofort da, wird aber erst nach kurzer Zeit sichtbar. Fährt die Maus
// nur über das Wort, ist es schon wieder weg, bevor man es sieht – ohne Timer, der
// beim Abschnittswechsel aufgeräumt werden müsste.
//
// Schließen: Maus verlässt das Wort (GlossaryText), Esc, Tippen/Klicken neben einen
// Begriff, Abschnittswechsel (Store).
// =============================================================================

import { useEffect, useState } from 'react'
import { GLOSSARY } from '../config/glossary.js'
import { useStore } from '../store/useStore.js'
import './Glossary.css'

export const GLOSSARY_POPUP_ID = 'glossary-popup'

export default function GlossaryPopup() {
  const term = useStore((s) => s.glossaryTerm)
  const closeGlossary = useStore((s) => s.closeGlossary)
  const entry = term ? GLOSSARY[term] : null

  useEffect(() => {
    if (!entry) return
    const onKey = (e) => e.key === 'Escape' && closeGlossary()
    // Antippen auf dem Handy: Tippen außerhalb eines Begriffs schließt
    const onPointerDown = (e) => !e.target.closest?.('.glossary-term') && closeGlossary()
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [entry, closeGlossary])

  if (!entry) return null
  return (
    // key: Wechsel zu einem anderen Begriff startet das Einblenden neu
    <div className="glossary-backdrop" key={term}>
      <div className={`glossary-popup${entry.image ? ' with-image' : ''}`} id={GLOSSARY_POPUP_ID} role="tooltip">
        {entry.image && <GlossaryImage image={entry.image} />}
        <h2>{entry.title}</h2>
        {entry.fullName && <p className="glossary-full-name">({entry.fullName})</p>}
        {entry.text.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
        {entry.details?.map((detail) => (
          <p key={detail.label}>
            <strong>{detail.label}:</strong> {detail.text}
          </p>
        ))}
      </div>
    </div>
  )
}

// Foto oben im Popup. Fehlt die Datei, verschwindet nur das Bild – die Erklärung
// bleibt lesbar; der Pfad steht in der Konsole, damit der Fehler auffällt.
function GlossaryImage({ image }) {
  const [failed, setFailed] = useState(false)
  if (failed) return null
  const onError = () => {
    console.error(`Bild im Erklär-Popup nicht gefunden: ${image.src} (Datei in public/assets/glossary/ ablegen)`)
    setFailed(true)
  }
  return <img className="glossary-image" src={image.src} alt={image.alt} onError={onError} />
}
