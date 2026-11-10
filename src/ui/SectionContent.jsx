// -----------------------------------------------------------------------------
// Inhalt eines Abschnitts – je nach Layout etwas anderes:
//   'text'  → Fließtext (ein oder mehrere Absätze) mit orangem Label ("Der MIR – ...")
//   'info'  → graue Info-Box mit mehreren Absätzen
//   sonst   → (Startseite) nichts – der Scroll-Hinweis steht unten in der Bedienleisten-Zeile
//
// { section } in den Klammern ist "Destructuring": Die Komponente bekommt
// ein Objekt mit Eigenschaften (props) und wir holen uns direkt section heraus.
// Fachbegriffe in [[…]] werden hervorgehoben und erklärt (GlossaryText).
// -----------------------------------------------------------------------------
import GlossaryText from './GlossaryText.jsx'

export default function SectionContent({ section }) {
  if (section.layout === 'text') {
    // text darf ein einzelner Text oder eine Liste von Absätzen sein;
    // das orange Label steht vor dem ersten Absatz.
    const paragraphs = [section.text].flat()
    return (
      <div className="description">
        {paragraphs.map((paragraph, i) => (
          <p key={i}>
            {i === 0 && (
              <>
                <span className="description-label">{section.label}</span> –{' '}
              </>
            )}
            <GlossaryText text={paragraph} />
          </p>
        ))}
      </div>
    )
  }

  if (section.layout === 'info') {
    return (
      <aside className="info-box">
        <h2>Info</h2>
        {/* .map() erzeugt für jeden Eintrag im info-Array einen eigenen Absatz.
            React braucht dabei einen eindeutigen "key" pro Element. */}
        {section.info.map((line, i) => (
          <p key={i}>
            <GlossaryText text={line} />
          </p>
        ))}
      </aside>
    )
  }

  return null
}
