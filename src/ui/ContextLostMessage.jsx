// -----------------------------------------------------------------------------
// Meldung, wenn der Browser die 3D-Grafik (WebGL-Kontext) entzieht – z.B. nach
// einem Grafiktreiber-Neustart oder bei zu vielen offenen 3D-Tabs. Oft gibt der
// Browser sie von selbst zurück (dann verschwindet die Meldung); sonst startet
// der Knopf die 3D-Ansicht neu, ohne die ganze Seite neu zu laden.
// -----------------------------------------------------------------------------

import { useStore } from '../store/useStore.js'
import SceneMessage from './SceneMessage.jsx'

export default function ContextLostMessage() {
  const lost = useStore((s) => s.contextLost)
  const restartScene = useStore((s) => s.restartScene)
  if (!lost) return null
  return (
    <SceneMessage
      title="Die 3D-Ansicht wurde unterbrochen."
      text="Der Browser hat die 3D-Grafik vorübergehend abgeschaltet (z.B. nach einem Neustart des Grafiktreibers)."
      action="3D-Ansicht neu starten"
      onAction={restartScene}
    />
  )
}
