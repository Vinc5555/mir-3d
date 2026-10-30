// -----------------------------------------------------------------------------
// Meldung im Modellbereich, wenn die 3D-Ansicht nicht (mehr) läuft – statt einer
// leeren oder eingefrorenen Fläche. Die übrige Seite (Texte, Navigation) bleibt
// bedienbar. role="alert": Screenreader lesen die Meldung sofort vor.
// -----------------------------------------------------------------------------

export default function SceneMessage({ title, text, action, onAction }) {
  return (
    <div className="scene-message" role="alert">
      <p className="scene-message-title">{title}</p>
      <p>{text}</p>
      <button type="button" className="scene-message-button" onClick={onAction}>
        {action}
      </button>
    </div>
  )
}
