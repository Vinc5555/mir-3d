// -----------------------------------------------------------------------------
// Inhalt eines Abschnitts – je nach Layout etwas anderes:
//   'text'  → Fließtext mit orangem Label ("Kurzbeschreibung – ...")
//   'info'  → graue Info-Box mit mehreren Absätzen
//   sonst   → (Startseite) nichts – der Scroll-Hinweis steht unten in der Bedienleisten-Zeile
//
// { section } in den Klammern ist "Destructuring": Die Komponente bekommt
// ein Objekt mit Eigenschaften (props) und wir holen uns direkt section heraus.
// -----------------------------------------------------------------------------
export default function SectionContent({ section }) {
  if (section.layout === 'text') {
    return (
      <p className="description">
        <span className="description-label">{section.label}</span> – {section.text}
      </p>
    )
  }

  if (section.layout === 'info') {
    return (
      <aside className="info-box">
        <h2>Info</h2>
        {/* .map() erzeugt für jeden Eintrag im info-Array einen eigenen Absatz.
            React braucht dabei einen eindeutigen "key" pro Element. */}
        {section.info.map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </aside>
    )
  }

  return null
}
