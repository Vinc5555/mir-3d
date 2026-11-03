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
        .then((response) => {
          // z.B. 404: sonst würde die Fehlerseite als Ton dekodiert (unverständlicher Fehler)
          if (!response.ok) throw new Error(`HTTP ${response.status} beim Laden von ${url}`)
          return response.arrayBuffer()
        })
        .then((data) => audioContext.decodeAudioData(data))
        .catch((error) => {
          buffers.delete(url) // beim nächsten Mal neuer Versuch
          throw error
        }),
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

// Darf schon Ton abgespielt werden? Browser erlauben das erst, nachdem der Nutzer
// mindestens einmal geklickt, getippt oder eine Taste gedrückt hat (Scrollen zählt
// nicht) – oder wenn der Browser die Seite von sich aus freigibt (dann läuft der
// AudioContext sofort, z.B. bei häufig besuchten Seiten).
export function audioAllowed() {
  audioContext ??= new AudioContext() // Erzeugen ist immer erlaubt, ggf. noch pausiert
  return audioContext.state === 'running' || (navigator.userActivation?.hasBeenActive ?? false)
}

// Ruft callback auf, sobald der Nutzer zum ersten Mal klickt, tippt oder eine Taste
// drückt – das schaltet den Ton frei. Rückgabe: Funktion zum Abmelden.
// (capture = true: Ereignis wird abgefangen, bevor andere Elemente es verarbeiten)
export function onAudioUnlock(callback) {
  const events = ['pointerdown', 'keydown', 'touchend']
  const unsubscribe = () => events.forEach((type) => window.removeEventListener(type, handler, true))
  const handler = () => {
    unsubscribe()
    audioContext?.resume() // muss direkt im Ereignis passieren, damit der Browser es erlaubt
    callback()
  }
  events.forEach((type) => window.addEventListener(type, handler, true))
  return unsubscribe
}

// AudioContext (einmalig) erzeugen bzw. aufwecken und Hall vorbereiten
async function getContext() {
  audioContext ??= new AudioContext()
  if (audioContext.state === 'suspended') await audioContext.resume()
  reverbBuffer ??= createReverb(audioContext)
  return audioContext
}

// Gemeinsamer Anfang jeder Wiedergabe: Quelle → Mono, plus gemeinsamer Hall
function createSource(ctx, buffer, output) {
  const source = new AudioBufferSourceNode(ctx, { buffer })
  // Stereo-Datei zu Mono zusammenmischen – die Richtung entsteht erst im Panner
  const mono = new GainNode(ctx, { channelCount: 1, channelCountMode: 'explicit', channelInterpretation: 'speakers' })
  const reverb = new ConvolverNode(ctx, { buffer: reverbBuffer })
  source.connect(mono)
  reverb.connect(output)
  return { source, mono, reverb }
}

// Spielt die Datei url so ab, dass sie von einem oder mehreren Lautsprechern kommt.
// sources: { x, y, z } oder Liste von { x, y, z, gain } (Position relativ zum Hörer,
// gain = Lautstärke-Anteil 0…1, z.B. für Phantomquellen über mehrere Boxen).
// Muss durch eine Nutzeraktion (z.B. Klick) ausgelöst werden – vorher erlauben
// Browser keinen Ton. Daher wird der AudioContext erst hier erzeugt.
export async function playSpatialSound(url, sources) {
  const ctx = await getContext()
  const { source, mono, reverb } = createSource(ctx, await loadBuffer(url), ctx.destination)
  for (const speaker of [sources].flat()) connectSpeaker(ctx, mono, reverb, ctx.destination, speaker)
  source.start()
}

// Wandernder Sound: Die Datei url läuft über ALLE übergebenen Lautsprecher, deren
// Lautstärke sich während des Abspielens ändert.
// speakers:   Liste von { key, x, y, z } (Position relativ zum Hörer)
// weightsAt:  Funktion progress (0…1) → Map key → Anteil (fehlende Boxen = stumm)
// Umsetzung: Für jede Box wird vorab ein Lautstärke-Verlauf (60 Werte/Sekunde)
// berechnet und per setValueCurveAtTime exakt zeitgesteuert abgespielt.
// Rückgabe: { progress(), stop() } – progress liefert den aktuellen Fortschritt 0…1.
export async function playMovingSound(url, speakers, weightsAt) {
  const ctx = await getContext()
  const buffer = await loadBuffer(url)
  const duration = buffer.duration

  // Gesamtlautstärke – zum sanften Ausblenden beim Stoppen
  const master = new GainNode(ctx)
  master.connect(ctx.destination)
  const { source, mono, reverb } = createSource(ctx, buffer, master)

  // Lautstärke-Verläufe aller Boxen vorberechnen
  const steps = Math.ceil(duration * 60) + 1
  const curves = new Map(speakers.map(({ key }) => [key, new Float32Array(steps)]))
  for (let i = 0; i < steps; i++) {
    for (const [key, weight] of weightsAt(i / (steps - 1))) curves.get(key)[i] = weight
  }

  const startTime = ctx.currentTime + 0.1 // kurzer Vorlauf, damit alles rechtzeitig verkabelt ist
  for (const speaker of speakers) {
    const amp = new GainNode(ctx, { gain: 0 })
    amp.gain.setValueCurveAtTime(curves.get(speaker.key), startTime, duration)
    mono.connect(amp)
    connectSpeaker(ctx, amp, reverb, master, speaker)
  }
  source.start(startTime)

  return {
    progress: () => clamp01((ctx.currentTime - startTime) / duration),
    stop: () => {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.15) // ca. 0,5 s ausblenden
      source.stop(ctx.currentTime + 0.6)
    },
  }
}

// Signalweg für EINEN Lautsprecher an Position (x, y, z) mit Lautstärke gain
function connectSpeaker(ctx, input, reverb, output, { x, y, z, gain = 1 }) {
  // --- Richtung und Entfernung bestimmen ---
  const distance = Math.hypot(x, y, z) || 1
  const dx = x / distance
  const dy = Math.max(-1, Math.min(1, (y / distance) * ELEVATION_BOOST))
  const dz = z / distance
  const far = clamp01((distance - NEAR) / (FAR - NEAR)) // 0 = nah … 1 = fern
  const behind = clamp01(dz) // 0 = vorne/seitlich … 1 = direkt hinten

  // --- Signalkette aufbauen ---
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

  // Lautstärke nach Entfernung × Anteil dieses Lautsprechers
  const direct = new GainNode(ctx, { gain: lerp(1, FAR_GAIN, far) * gain })

  // Hall: ungerichteter Raumanteil – je weiter weg, desto mehr Hall im Verhältnis
  const reverbSend = new GainNode(ctx, { gain: lerp(REVERB_NEAR, REVERB_FAR, far) * gain })

  // Direkter Weg:  Eingang → dumpf → Höhen → HRTF → Stereo → Lautstärke → Ausgang
  input.connect(muffle).connect(height).connect(panner).connect(stereo).connect(direct)
  direct.connect(output)
  // Hall-Weg:      Eingang → Hallanteil → Hall (gemeinsam für alle Lautsprecher)
  input.connect(reverbSend).connect(reverb)
}

// ---------- Videoton + Basserkennung ----------

const videoAudio = new WeakMap() // <video> → Analyser (pro Element nur einmal verbinden!)

// Ton eines <video>-Elements über die Web Audio API abspielen und gleichzeitig
// analysieren. Muss nach einer Nutzeraktion (Klick auf "Abspielen") aufgerufen werden.
// Rückgabe: AnalyserNode, aus dem bassLevel den Basspegel liest.
export function connectVideoAudio(video) {
  audioContext ??= new AudioContext()
  audioContext.resume()
  if (!videoAudio.has(video)) {
    const source = audioContext.createMediaElementSource(video) // Ton läuft ab jetzt hierüber
    const analyser = new AnalyserNode(audioContext, { fftSize: 2048, smoothingTimeConstant: 0.3 })
    source.connect(audioContext.destination) // hören
    source.connect(analyser) // messen
    videoAudio.set(video, analyser)
  }
  return videoAudio.get(video)
}

// Basspegel 0 … 1: Durchschnitt der Frequenzanteile von ca. 20 bis 150 Hz
// (Rumpeln, Schritte, Explosionen). Die Frequenzanalyse (FFT) teilt das Spektrum
// in Bereiche ("Bins") auf – hier werden die untersten davon gemittelt.
export function bassLevel(analyser) {
  const data = (analyser.userData ??= new Uint8Array(analyser.frequencyBinCount))
  analyser.getByteFrequencyData(data)
  const binWidth = analyser.context.sampleRate / analyser.fftSize // Hz pro Bin
  const from = Math.max(1, Math.floor(20 / binWidth))
  const to = Math.max(from + 1, Math.ceil(150 / binWidth))
  let sum = 0
  for (let i = from; i < to; i++) sum += data[i]
  return sum / (to - from) / 255
}

// ---------- Einfacher Sound mit Ausblenden (z.B. Raketenstart) ----------

// Sound schon beim Seitenstart laden und dekodieren (Preloader) – ohne den Ton
// freizuschalten: Dekodieren geht auch, solange der Browser noch keinen Ton erlaubt
export function prefetchSound(url) {
  audioContext ??= new AudioContext()
  return loadBuffer(url)
}

// Sound schon vorab laden und dekodieren, damit er später ohne Verzögerung startet
export async function preloadSound(url) {
  await getContext()
  return loadBuffer(url)
}

// Spielt url ohne Richtung (normales Stereo) ab und blendet am Ende aus:
//   length – nach so vielen Sekunden ist der Sound zu Ende (Standard: ganze Datei)
//   fade   – so viele Sekunden davor beginnt das Ausblenden
// Zusätzlich hängt ein Analyser dran – so kann die Basserkennung (bassLevel)
// auch diesen Sound auswerten.
// Rückgabe: { analyser, stop() } – stop blendet vorzeitig in 0,8 s aus.
export async function playSoundClip(url, { length, fade = 0 } = {}) {
  const ctx = await getContext()
  const buffer = await loadBuffer(url)
  const source = new AudioBufferSourceNode(ctx, { buffer })
  const volume = new GainNode(ctx)
  const analyser = new AnalyserNode(ctx, { fftSize: 2048, smoothingTimeConstant: 0.3 })
  source.connect(volume).connect(ctx.destination)
  volume.connect(analyser)

  // Lautstärke-Verlauf: voll bis (Ende − fade), dann linear auf 0
  const start = ctx.currentTime
  const end = Math.min(length ?? buffer.duration, buffer.duration)
  volume.gain.setValueAtTime(1, start + Math.max(0, end - fade))
  volume.gain.linearRampToValueAtTime(0, start + end)
  source.start(start)
  source.stop(start + end + 0.05)

  return {
    analyser,
    stop() {
      const now = ctx.currentTime
      volume.gain.cancelScheduledValues(now)
      volume.gain.setValueAtTime(volume.gain.value, now)
      volume.gain.linearRampToValueAtTime(0, now + 0.8)
      source.stop(now + 0.85)
    },
  }
}
