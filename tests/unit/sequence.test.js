// Unit-Tests: Abfolge nach dem Video – Abschnitte der Timeline und daraus abgeleitete Werte

import { afterEach, describe, expect, it } from 'vitest'
import { sequencePhases } from '../../src/timelines/videoSequence.js'
import {
  selectHasVideo,
  selectSequenceFade,
  selectSequenceScreen,
  selectTemperature,
  selectThermometerOn,
  useStore,
} from '../../src/store/useStore.js'
import { sections } from '../../src/config/sections.js'

const STEPS = [
  { scene: 'desert', temperatureFrom: 0.35, temperature: 0.9, climate: 'warm', transition: 4, hold: 4 },
  { scene: 'winter', temperature: 0.15, climate: 'cold', transition: 6, hold: 4 },
]

describe('sequencePhases', () => {
  const [videoOut, desert, winter] = sequencePhases(STEPS, 1.5)

  it('blendet zuerst das Video aus, ohne schon etwas Neues zu zeigen', () => {
    expect(videoOut.duration).toBe(1.5)
    expect(videoOut.view).toEqual({ screenFrom: 1, screenTo: 0 })
  })

  it('erster Schritt: Bild blendet ein, Temperatur steigt, Raumgefühl kommt dazu', () => {
    expect(desert.view).toMatchObject({
      scene: 'desert',
      fading: false,
      screenFrom: 0,
      screenTo: 1,
      temperatureFrom: 0.35,
      temperatureTo: 0.9,
      climateFrom: null,
      climateTo: 'warm',
    })
  })

  it('weiterer Schritt: Überblendung, Temperatur und Raumgefühl starten beim vorigen Wert', () => {
    expect(winter.view).toMatchObject({
      scene: 'winter',
      fading: true,
      screenFrom: 1,
      screenTo: 1,
      temperatureFrom: 0.9,
      temperatureTo: 0.15,
      climateFrom: 'warm',
      climateTo: 'cold',
    })
  })
})

describe('Werte aus dem gemeinsamen Fortschritt', () => {
  const taktil = sections.findIndex((section) => section.id === 'taktil')
  const { showInSequence, endSequence, goToSection } = useStore.getState()
  const [videoOut, desert, winter] = sequencePhases(STEPS, 1.5)

  const startSequence = () => {
    goToSection(taktil)
    useStore.setState({ sequence: { section: 'taktil', steps: STEPS, fadeOut: 1.5 } })
  }

  afterEach(() => {
    endSequence()
    goToSection(0)
  })

  it('Temperatur folgt dem Fortschritt', () => {
    startSequence()
    showInSequence(desert.view)
    useStore.setState({ sequenceMix: 0.5 })
    expect(selectTemperature(useStore.getState())).toBeCloseTo(0.625)
    expect(selectThermometerOn(useStore.getState())).toBe(true)
  })

  it('Video blendet aus: Sichtbarkeit fällt, nichts überblendet', () => {
    startSequence()
    showInSequence(videoOut.view)
    useStore.setState({ sequenceMix: 0.25 })
    expect(selectSequenceScreen(useStore.getState())).toBeCloseTo(0.75)
    expect(selectSequenceFade(useStore.getState())).toBeNull()
  })

  it('Überblendung: Bild bleibt sichtbar, das bisherige wird durchlässiger', () => {
    startSequence()
    showInSequence(winter.view)
    useStore.setState({ sequenceMix: 0.25 })
    expect(selectSequenceScreen(useStore.getState())).toBe(1)
    expect(selectSequenceFade(useStore.getState())).toBeCloseTo(0.75)
  })

  it('ohne Abfolge gibt sie nichts vor (andere Abschnitte bleiben unverändert)', () => {
    goToSection(taktil)
    expect(selectSequenceScreen(useStore.getState())).toBeNull()
    expect(selectSequenceFade(useStore.getState())).toBeNull()
  })

  it('kein Thermometer, solange nur das Video ausblendet', () => {
    startSequence()
    showInSequence({ screenFrom: 1, screenTo: 0 })
    expect(selectThermometerOn(useStore.getState())).toBe(false)
  })

  it('während das Video ausblendet, gilt die Szene nicht mehr als abspielbares Video', () => {
    goToSection(taktil)
    expect(selectHasVideo(useStore.getState())).toBe(true)
    startSequence()
    expect(selectHasVideo(useStore.getState())).toBe(false)
  })
})
