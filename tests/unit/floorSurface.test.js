// Unit-Tests: Oberfläche von Boden (Linoleum) und Bodenplatte (Teppich)

import { describe, expect, it } from 'vitest'
import { MeshStandardMaterial, ShaderLib } from 'three'
import { FLOOR_SURFACE, PLATE_SURFACE } from '../../src/config/look.js'
import { applyFloorSurface, extendSurfaceShader } from '../../src/scene/lib/floorSurface.js'

describe('Shader von Boden und Bodenplatte', () => {
  // Schlägt fehl, wenn ein Three.js-Update die Ankerpunkte ändert – Boden und Platte
  // wären sonst ohne Fehlermeldung wieder einfarbig.
  it('findet seine Ankerpunkte in den echten Shadern von Three.js', () => {
    const { vertexShader, fragmentShader } = extendSurfaceShader(
      ShaderLib.physical.vertexShader,
      ShaderLib.physical.fragmentShader,
    )
    expect(vertexShader).toContain('vSurfacePosition = position;')
    expect(fragmentShader).toContain('diffuseColor.rgb *= surfaceShade(vSurfacePosition);')
  })

  it('macht das Material matt, setzt Farbe und Muster', () => {
    const material = new MeshStandardMaterial({ metalness: 1 })
    applyFloorSurface(material, PLATE_SURFACE)
    expect(material.metalness).toBe(0)
    expect(material.roughness).toBe(PLATE_SURFACE.roughness)
    expect(material.color.equals(PLATE_SURFACE.color)).toBe(true)
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' }
    material.onBeforeCompile(shader)
    expect(shader.uniforms.surfacePattern.value).toEqual({
      x: PLATE_SURFACE.cloudSize,
      y: PLATE_SURFACE.cloudStrength,
      z: PLATE_SURFACE.grainSize,
      w: PLATE_SURFACE.grainStrength,
    })
  })
})

describe('Einstellungen von Boden und Bodenplatte', () => {
  // Wolken und Körnung zusammen dürfen die Fläche höchstens um 40 % aufhellen/abdunkeln,
  // sonst wirkt sie fleckig statt wie ein Material
  it.each([
    ['Boden', FLOOR_SURFACE],
    ['Bodenplatte', PLATE_SURFACE],
  ])('%s: Muster bleibt dezent', (_, look) => {
    expect(look.cloudStrength + look.grainStrength).toBeLessThanOrEqual(0.4)
    expect(look.grainSize).toBeLessThan(look.cloudSize)
  })
})
