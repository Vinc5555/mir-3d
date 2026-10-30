// -----------------------------------------------------------------------------
// Error Boundary um die 3D-Ansicht: Scheitert etwas beim Laden oder Zeichnen
// (Modelldatei fehlt, 3D-Programmteil lädt nicht, Browser ohne WebGL …), stürzt
// nicht die ganze Seite ab – Texte und Navigation bleiben, im Modellbereich
// erscheint eine verständliche Meldung. Der Fehler steht in der Browser-Konsole.
// (Error Boundaries gibt es in React nur als Klassen-Komponente.)
// -----------------------------------------------------------------------------

import { Component } from 'react'
import { useStore } from '../store/useStore.js'
import SceneMessage from './SceneMessage.jsx'

export default class SceneErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error('3D-Ansicht konnte nicht geladen werden:', error)
    useStore.setState({ sceneFailed: true }) // Ladeanzeige ausblenden
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <SceneMessage
        title="Die 3D-Ansicht konnte nicht geladen werden."
        text="Die Texte der Seite lassen sich trotzdem lesen. Bitte die Seite neu laden. Hilft das nicht, unterstützt dieser Browser oder die Grafikkarte möglicherweise kein WebGL."
        action="Seite neu laden"
        onAction={() => window.location.reload()}
      />
    )
  }
}
