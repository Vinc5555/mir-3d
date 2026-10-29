// Unit-Tests: Konfiguration (sections.js, scenes.js) und Medienpfade.
// Fangen Tippfehler ab, die sonst nur still zu "undefined" bzw. schwarzen Wänden führen.

import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'
import { sections } from '../../src/config/sections.js'
import { CLIMATES, PROJECTIONS, isVideoScene, sceneEntry } from '../../src/config/scenes.js'
import { asset } from '../../src/config/assets.js'
import { loadModelViewInternals } from '../helpers/modelViewInternals.js'

const PUBLIC = fileURLToPath(new URL('../../public/', import.meta.url))
// Pfad aus asset() → Datei in public/ (Basis-Pfad abschneiden)
const publicFile = (url) => PUBLIC + url.slice(import.meta.env.BASE_URL.length)

let mv
beforeAll(async () => {
  mv = await loadModelViewInternals()
})

describe('asset() – Medienpfade mit Basis-Pfad', () => {
  it('setzt den Basis-Pfad davor und entfernt einen führenden Schrägstrich', () => {
    expect(asset('scenes/x.webp')).toBe(`${import.meta.env.BASE_URL}scenes/x.webp`)
    expect(asset('/scenes/x.webp')).toBe(`${import.meta.env.BASE_URL}scenes/x.webp`)
  })
})

describe('Mediendateien existieren', () => {
  it.each(Object.entries(PROJECTIONS))('Szene "%s"', (name) => {
    const entry = sceneEntry(name)
    expect(existsSync(publicFile(entry.src)), entry.src).toBe(true)
    if (entry.sound) expect(existsSync(publicFile(entry.sound.src)), entry.sound.src).toBe(true)
  })

  it.each(['MODEL_PATH', 'SPEAKER_SOUND', 'SURROUND_SOUND'])('%s (ModelView.jsx)', (name) => {
    expect(existsSync(publicFile(mv[name])), mv[name]).toBe(true)
  })
})

describe('sceneEntry / isVideoScene', () => {
  it('macht aus Text-Einträgen ein Objekt { src }', () => {
    expect(sceneEntry('forest')).toEqual({ src: PROJECTIONS.forest })
  })
  it('liefert null für unbekannte Namen', () => {
    expect(sceneEntry('gibt-es-nicht')).toBeNull()
  })
  it('erkennt Videos', () => {
    expect(isVideoScene('rocket')).toBe(true)
    expect(isVideoScene('forest')).toBe(false)
  })
})

describe('sections.js verweist nur auf vorhandene Einträge', () => {
  it('hat 6 Abschnitte mit eindeutiger id', () => {
    expect(sections).toHaveLength(6)
    expect(new Set(sections.map((s) => s.id)).size).toBe(sections.length)
  })

  it.each(sections.map((s) => [s.id, s]))('Abschnitt "%s"', (_, section) => {
    if (section.view) expect(mv.VIEWS, `view "${section.view}"`).toHaveProperty(section.view)
    if (section.highlight) expect(mv.HIGHLIGHT_GROUPS, `highlight "${section.highlight}"`).toHaveProperty(section.highlight)
    for (const name of section.projections ?? []) {
      expect(PROJECTIONS, `projection "${name}"`).toHaveProperty(name)
    }
    expect(['intro', 'text', 'info']).toContain(section.layout)
  })
})

describe('Abfolgen nach Videos (after) sind vollständig', () => {
  const withAfter = Object.keys(PROJECTIONS).filter((name) => sceneEntry(name).after)

  it.each(withAfter)('Szene "%s"', (name) => {
    for (const step of sceneEntry(name).after) {
      if (step.scene) expect(PROJECTIONS, `scene "${step.scene}"`).toHaveProperty(step.scene)
      if (step.climate) expect(CLIMATES, `climate "${step.climate}"`).toHaveProperty(step.climate)
      if (step.temperature !== undefined) {
        expect(step.temperature).toBeGreaterThanOrEqual(0)
        expect(step.temperature).toBeLessThanOrEqual(1)
      }
      expect(step.duration).toBeGreaterThan(0)
    }
  })
})
