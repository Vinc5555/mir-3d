// Maus-Symbol mit zwei Pfeilen nach unten (Scroll-Hinweis der Startseite):
//   rect     = Umriss der Maus
//   line     = Mausrad
//   polyline = die beiden Pfeile (Chevrons) darunter
// "currentColor" übernimmt die Textfarbe aus dem CSS.
export default function MouseIcon() {
  return (
    <svg viewBox="0 0 40 72" width="34">
      <rect x="3" y="3" width="34" height="50" rx="17" fill="none" stroke="currentColor" strokeWidth="4" />
      <line x1="20" y1="13" x2="20" y2="23" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      <polyline points="11,56 20,63 29,56" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="11,64 20,71 29,64" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
