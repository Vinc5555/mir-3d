// =============================================================================
// sounds.js – Sounds der 3D-Szene (Beep der Lautsprecher, Surround-Einspielung).
// Sounds zu Bildern/Videos stehen in scenes.js.
// =============================================================================

import { asset } from './assets.js'

// Sounds (liegen in public/sound/)
export const SPEAKER_SOUND = asset('sound/ElevenLabs_Alert_beep_notification.mp3') // Klick auf eine Box
export const SURROUND_SOUND = asset('sound/mir_soundsystem.wav') // Rundum-Einspielung beim Betreten
