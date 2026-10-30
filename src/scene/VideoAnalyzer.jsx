// =============================================================================
// VideoAnalyzer.jsx – Vibrationsstärke beim Video messen (taktile Wahrnehmung)
//
// Automatische Basserkennung: Die Tonspur wird live ausgewertet (tiefe Frequenzen
// bis ca. 150 Hz). Starker Bass → Bodenplatte wackelt und leuchtet kräftiger –
// wie die Körperschallwandler im echten MIR, die vom Bass angesteuert werden.
// Zusätzlich zählt das Ruckeln im Videobild (scene/lib/motion.js).
// Rechnet nur, zeigt nichts: Ergebnis ist rumble (0…1) im Store – Platte, Raum,
// Kamera und Leuchten richten sich danach.
//
// Braucht: videoState (Ref, von ScreenVideo gefüllt: Video, Bass-Analyser,
// Szenen-Sound, ob es im Vibrations-Zeitfenster läuft).
// =============================================================================

import { useFrame } from '@react-three/fiber'
import { MathUtils } from 'three'
import { bassLevel } from '../spatialSound.js'
import { useStore } from '../store/useStore.js'
import { FRAME_ORDER } from './frameOrder.js'
import { measureMotion } from './lib/motion.js'

const BASS_THRESHOLD = 0.45 // ab diesem Basspegel (0…1) beginnt die Vibration
const VIDEO_BASE_SHAKE = 0.5 // Grundvibration, solange das Video läuft (0…1); Bass/Ruckeln verstärken
const SHAKE_RISE = 0.6 // Anteil, um den die Vibration pro Bild zum höheren Wert springt
const SHAKE_FADE = 5 // Abklingen während das Video läuft
const SHAKE_FADE_OUT = 3.5 // wie schnell die Vibration nach dem Video ausklingt (kleiner = langsamer, 1.2 ≈ 3 s)

// Vibrationsstärke: Solange das Video läuft, mindestens VIDEO_BASE_SHAKE (Dauer-
// vibration); Basspegel (über BASS_THRESHOLD) und Ruckeln im Videobild (motion)
// verstärken – der stärkste Wert gewinnt. Ohne Video: Ruhe.
// Schnell ansteigen, langsamer abklingen – wirkt wie ein nachschwingender Boden.
function updateShake(state, playing, bass, motion, delta) {
  const fromBass = MathUtils.clamp((bass - BASS_THRESHOLD) / (1 - BASS_THRESHOLD), 0, 1)
  const target = playing ? Math.max(VIDEO_BASE_SHAKE, fromBass, motion) : 0
  const fadeRate = playing ? SHAKE_FADE : SHAKE_FADE_OUT // nach dem Video langsam ausklingen
  state.level = target > state.level ? MathUtils.lerp(state.level, target, SHAKE_RISE) : MathUtils.damp(state.level, target, fadeRate, delta)
  return state.level
}

export default function VideoAnalyzer({ videoState }) {
  // Pro Bild, nach dem Zeitplan des Videos und vor Kamera/Drehteller (frameOrder.js)
  useFrame((_, delta) => {
    const vid = videoState.current
    const running = vid.running ?? false
    // Bass aus dem Videoton und aus dem Szenen-Sound – der lautere zählt
    const bass = running
      ? Math.max(vid.analyser ? bassLevel(vid.analyser) : 0, vid.sound ? bassLevel(vid.sound.analyser) : 0)
      : 0
    const motion = running ? measureMotion((vid.probe ??= {}), vid.video) : 0
    const rumble = updateShake(vid, running, bass, motion, delta)
    if (useStore.getState().rumble !== rumble) useStore.setState({ rumble })
  }, FRAME_ORDER.analyzer)

  return null
}
