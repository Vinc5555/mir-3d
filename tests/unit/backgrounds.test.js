// Unit-Tests: Wahl des Seitenhintergrunds über die Adresse

import { describe, expect, it } from 'vitest'
import { BACKGROUNDS, backgroundFromSearch } from '../../src/config/backgrounds.js'

describe('backgroundFromSearch', () => {
  it('liefert das Bild der genannten Variante', () => {
    expect(backgroundFromSearch('?bg=netz')).toBe(BACKGROUNDS.netz)
    expect(backgroundFromSearch('?perf&bg=flaechen')).toBe(BACKGROUNDS.flaechen)
  })

  it('ohne oder mit unbekannter Angabe bleibt die Seite ohne Bild', () => {
    expect(backgroundFromSearch('')).toBeNull()
    expect(backgroundFromSearch('?bg=gibtsnicht')).toBeNull()
    expect(backgroundFromSearch('?bg=constructor')).toBeNull()
  })
})
