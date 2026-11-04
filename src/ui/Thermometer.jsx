// -----------------------------------------------------------------------------
// Thermometer: Röhre mit Kugel und Skala. Die Säule (level 0 = kalt … 1 = heiß) und
// ihre Farbe (kalt = blau … heiß = rot) folgen direkt der Temperatur im Store – ohne
// eigenen CSS-Übergang, damit sie exakt parallel zu Bild und Raumgefühl laufen.
// Der Wert ändert sich pro Bild, deshalb liest ihn nur diese kleine Komponente.
// transformBox/transformOrigin: Die Säule wächst von unten nach oben.
// -----------------------------------------------------------------------------

import { THERMO_COLD, THERMO_HOT } from '../config/scenes.js'
import { selectTemperature, useStore } from '../store/useStore.js'

// Zwei Hex-Farben mischen (t = 0 → a, t = 1 → b)
function mixColors(a, b, t) {
  const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const [ca, cb] = [channels(a), channels(b)]
  return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(', ')})`
}

export default function Thermometer() {
  const level = useStore(selectTemperature) ?? 0
  const fill = { fill: mixColors(THERMO_COLD, THERMO_HOT, level) }
  return (
    <div className="thermometer" role="img" aria-label={`Temperatur ${Math.round(level * 100)} %`}>
      <svg viewBox="0 0 64 128" width="64">
        {/* Umriss: Röhre + Kugel, die Naht dazwischen weiß übermalt */}
        <rect x="22" y="8" width="20" height="86" rx="10" className="thermo-outline" />
        <circle cx="32" cy="102" r="17" className="thermo-outline" />
        <rect x="24.5" y="82" width="15" height="14" fill="#fff" />
        {/* Füllung: Kugel + Säule */}
        <circle cx="32" cy="102" r="11" style={fill} />
        <rect
          x="28"
          y="14"
          width="8"
          height="88"
          rx="4"
          style={{
            ...fill,
            transform: `scaleY(${level})`,
            transformBox: 'fill-box',
            transformOrigin: '50% 100%',
          }}
        />
        {/* Skala */}
        {[22, 34, 46, 58, 70].map((y) => (
          <line key={y} x1="48" y1={y} x2="58" y2={y} className="thermo-tick" />
        ))}
      </svg>
    </div>
  )
}
