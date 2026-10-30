// -----------------------------------------------------------------------------
// Hinweise am unteren Rand: Surround-Einspielung und Im-Raum-Ansicht.
// Beide lesen ihren Zustand direkt aus dem Store.
// -----------------------------------------------------------------------------

import { selectSection, useStore } from '../store/useStore.js'

// Hinweise zur Surround-Einspielung:
//   blockiert → Browser braucht erst einen Klick/Tastendruck (startet dann von selbst),
//   läuft → Statusanzeige, fertig → Hinweis auf das Anklicken der Boxen
export function SoundHints() {
  const section = useStore(selectSection)
  const surroundStatus = useStore((s) => s.surroundStatus)
  if (!section.surround) return null
  return (
    <>
      {surroundStatus === 'blocked' && (
        <p className="sound-hint" key="blocked">🔊 Klicke irgendwo, um den Surround-Sound zu hören</p>
      )}
      {surroundStatus === 'playing' && (
        <p className="sound-hint" key="playing">♪ Surround-Sound läuft …</p>
      )}
      {surroundStatus === 'done' && (
        <p className="sound-hint" key="done">Klicke auf eine Box, um sie einzeln zu hören</p>
      )}
    </>
  )
}

// Hinweis im Raum: dezent unten am Rand (beim freien Umschauen mit Maus-Hinweis)
export function ImmersiveHint() {
  const immersiveMode = useStore((s) => s.immersiveMode)
  if (immersiveMode === null) return null
  return (
    <p className="immersive-hint">
      {immersiveMode === 'free' && 'Maus bewegen zum Umschauen · '}
      Zum Abbrechen <kbd>Esc</kbd> drücken
    </p>
  )
}

// Ladefehler bei Bildern, Video und Ton – bleiben bis zum Abschnittswechsel stehen
export function MediaErrors() {
  const errors = useStore((s) => s.mediaErrors)
  return errors.map((message) => (
    <p className="sound-hint media-error" role="status" key={message}>
      ⚠ {message}
    </p>
  ))
}
