// Unit-Tests: Wahl des Seitenhintergrunds über die Adresse

import { describe, expect, it } from 'vitest'
import { BACKGROUNDS, DEFAULT_BACKGROUND, backgroundFromSearch } from '../../src/config/backgrounds.js'

describe('backgroundFromSearch', () => {
  it('ohne oder mit unbekannter Angabe gilt der eigene Hintergrund', () => {
    expect(DEFAULT_BACKGROUND).toMatch(/hintergrund\.svg$/)
    expect(backgroundFromSearch('')).toBe(DEFAULT_BACKGROUND)
    expect(backgroundFromSearch('?bg=gibtsnicht')).toBe(DEFAULT_BACKGROUND)
    expect(backgroundFromSearch('?bg=constructor')).toBe(DEFAULT_BACKGROUND)
  })

  it('liefert das Bild der genannten Backup-Variante', () => {
    expect(backgroundFromSearch('?bg=netz')).toBe(BACKGROUNDS.netz)
    expect(backgroundFromSearch('?perf&bg=flaechen')).toBe(BACKGROUNDS.flaechen)
  })

  it('?bg=weiss zeigt die Seite ohne Bild', () => {
    expect(backgroundFromSearch('?bg=weiss')).toBeNull()
  })
})
