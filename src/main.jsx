import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Schrift Noto Sans lokal (Fontsource) statt von Google Fonts – aus Datenschutzgründen
// werden keine externen Server angefragt. Dieselben Schnitte wie zuvor: 400, 600, 700.
// Die Sammeldateien enthalten alle Zeichensätze mit unicode-range: Der Browser lädt
// nur die Teile, deren Zeichen auf der Seite vorkommen (wie bisher bei Google).
import '@fontsource/noto-sans/400.css'
import '@fontsource/noto-sans/600.css'
import '@fontsource/noto-sans/700.css'
import './index.css'
import App from './App.jsx'

// Messung der Flüssigkeit nur mit ?perf in der Adresse (siehe dev/perfMonitor.js) –
// sonst wird sie gar nicht erst geladen
if (new URLSearchParams(window.location.search).has('perf')) import('./dev/perfMonitor.js')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
