// =============================================================================
// spatialSound.js – Sound aus einer bestimmten Richtung abspielen
//
// Nutzt die Web Audio API des Browsers (keine zusätzliche Bibliothek nötig).
// Gedacht für Kopfhörer: Man hört so, als stünde man in der Raummitte.
//
// Damit die Richtung deutlich wahrnehmbar ist, werden mehrere Hörhinweise
// kombiniert (und bewusst übertrieben):
//   links/rechts/oben/unten – HRTF-Panner (simuliert Kopf und Ohrmuscheln)
//   hinten                  – Klang wird dumpfer (Kopf schirmt Höhen ab)
//   oben                    – mehr Höhen, unten weniger (Ohr verbindet hell mit oben)
//   Entfernung              – leiser, dumpfer und mehr Raumhall
//
// Koordinaten (wie in Web Audio üblich, aus Sicht des Hörers):
//   x = rechts (+) / links (−),  y = oben (+) / unten (−),  z = hinten (+) / vorne (−)
// =============================================================================

// ---------- Stellschrauben ----------
const ELEVATION_BOOST = 2 // Höhenunterschiede verstärken (1 = realistisch)
const STEREO_PAN = 0.35 // zusätzlicher Pegelunterschied links/rechts (0 … 1)
const REAR_CUTOFF = 1800 // Hz – so dumpf klingt eine Quelle direkt hinter einem
const HEIGHT_SHELF_DB = 10 // dB mehr Höhen ganz oben (bzw. weniger ganz unten)
// Entfernungsbereich der Lautsprecher im Raum (in Modell-Einheiten):
// NEAR klingt nah und trocken, FAR entfernt, leiser, dumpfer und hallig
const NEAR = 2
const FAR = 3.3
const FAR_GAIN = 0.3 // Lautstärke in der Ferne (1 = wie nah)
const FAR_CUTOFF = 3500 // Hz – Luftdämpfung in der Ferne
const REVERB_NEAR = 0.08 // Hallanteil nah
const REVERB_FAR = 0.7 // Hallanteil fern

let audioContext = null
let reverbBuffer = null
const buffers = new Map() // URL → Promise<AudioBuffer> (jede Datei wird nur einmal geladen)

// Audiodatei laden und dekodieren (Ergebnis wird zwischengespeichert)
function loadBuffer(url) {
  if (!buffers.has(url)) {
    buffers.set(
      url,
      fetch(url)
        .then((response) => response.arrayBuffer())
        .then((data) => audioContext.decodeAudioData(data)),
    )
  }
  return buffers.get(url)
}

// Künstlicher Raumhall: Rauschen, das exponentiell abklingt (1,5 s).
// Wird einmal erzeugt und für alle Sounds wiederverwendet.
function createReverb(context, seconds = 1.5) {
  const length = Math.floor(context.sampleRate * seconds)
  const buffer = context.createBuffer(2, length, context.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3)
    }
  }
  return buffer
}

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const lerp = (a, b, t) => a + (b - a) * t

// Spielt die Datei url so ab, dass sie von Position (x, y, z) relativ zum Hörer kommt.
// Muss durch eine Nutzeraktion (z.B. Klick) ausgelöst werden – vorher erlauben
// Browser keinen Ton. Daher wird der AudioContext erst hier erzeugt.
export async function playSpatialSound(url, { x, y, z }) {
  audioContext ??= new AudioContext()
  if (audioContext.state === 'suspended') await audioContext.resume()
  reverbBuffer ??= createReverb(audioContext)
  const ctx = audioContext

  // --- Richtung und Entfernung bestimmen ---
  const distance = Math.hypot(x, y, z) || 1
  const dx = x / distance
  const dy = Math.max(-1, Math.min(1, (y / distance) * ELEVATION_BOOST))
  const dz = z / distance
  const far = clamp01((distance - NEAR) / (FAR - NEAR)) // 0 = nah … 1 = fern
  const behind = clamp01(dz) // 0 = vorne/seitlich … 1 = direkt hinten

  // --- Signalkette aufbauen ---
  const source = new AudioBufferSourceNode(ctx, { buffer: await loadBuffer(url) })

  // Stereo-Datei zu Mono zusammenmischen – die Richtung entsteht erst im Panner
  const mono = new GainNode(ctx, { channelCount: 1, channelCountMode: 'explicit', channelInterpretation: 'speakers' })

  // Dumpfer bei Quellen hinten und in der Ferne (der stärkere Effekt gewinnt)
  const muffle = new BiquadFilterNode(ctx, {
    type: 'lowpass',
    frequency: Math.min(lerp(20000, REAR_CUTOFF, behind), lerp(20000, FAR_CUTOFF, far)),
  })

  // Höhen anheben (oben) bzw. absenken (unten)
  const height = new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 5000, gain: dy * HEIGHT_SHELF_DB })

  // HRTF: Richtung als Einheitsvektor (Entfernung regeln wir selbst, daher rolloffFactor 0)
  const panner = new PannerNode(ctx, {
    panningModel: 'HRTF',
    rolloffFactor: 0,
    positionX: dx,
    positionY: dy,
    positionZ: dz,
  })

  // Etwas zusätzlicher Pegelunterschied links/rechts
  const stereo = new StereoPannerNode(ctx, { pan: dx * STEREO_PAN })

  // Lautstärke nach Entfernung
  const direct = new GainNode(ctx, { gain: lerp(1, FAR_GAIN, far) })

  // Hall: ungerichteter Raumanteil – je weiter weg, desto mehr Hall im Verhältnis
  const reverbSend = new GainNode(ctx, { gain: lerp(REVERB_NEAR, REVERB_FAR, far) })
  const reverb = new ConvolverNode(ctx, { buffer: reverbBuffer })

  // Direkter Weg:  Quelle → Mono → dumpf → Höhen → HRTF → Stereo → Lautstärke → Ausgang
  source.connect(mono).connect(muffle).connect(height).connect(panner).connect(stereo).connect(direct)
  direct.connect(ctx.destination)
  // Hall-Weg:      Mono → Hallanteil → Hall → Ausgang
  mono.connect(reverbSend).connect(reverb).connect(ctx.destination)

  source.start()
}
