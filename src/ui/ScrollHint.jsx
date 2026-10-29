import MouseIcon from '../icons/MouseIcon.jsx'

// Hinweis auf der Startseite, dass man scrollen soll.
// aria-hidden: Screenreader überspringen das rein dekorative Element.
export default function ScrollHint() {
  return (
    <div className="scroll-hint" aria-hidden="true">
      <MouseIcon />
      <span>Scrollen</span>
    </div>
  )
}
