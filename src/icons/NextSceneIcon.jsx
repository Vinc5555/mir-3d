// "Nächste Szene": Dreieck mit senkrechtem Strich (wie "Weiter" bei einem Player)
export default function NextSceneIcon() {
  return (
    <svg viewBox="0 0 24 24" width="26" aria-hidden="true">
      <path d="M5 4 L17 12 L5 20 Z" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
      <line x1="20" y1="4" x2="20" y2="20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}
