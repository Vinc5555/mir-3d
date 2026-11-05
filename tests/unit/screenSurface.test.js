// Unit-Tests: Oberfläche der leeren Leinwand (weiß, fein gelocht)

import { describe, expect, it } from 'vitest'
import { MeshStandardMaterial, ShaderLib } from 'three'
import { SCREEN_SURFACE } from '../../src/config/look.js'
import { applyScreenSurface, extendScreenShader } from '../../src/scene/lib/screenSurface.js'

describe('Einstellungen der Leinwand', () => {
  const { dotSpacing, dotRadius, dotStrength } = SCREEN_SURFACE

  it('Punkte berühren sich nicht', () => {
    expect(2 * dotRadius).toBeLessThan(dotSpacing / Math.SQRT2)
  })

  it('bleibt im Mittel weiß: Die Punkte dunkeln die Fläche um weniger als 3 % ab', () => {
    const holeShare = (2 * Math.PI * dotRadius ** 2) / dotSpacing ** 2 // 2 Punkte je Rasterfeld
    expect(holeShare * dotStrength).toBeLessThan(0.03)
  })
})

describe('Shader der Leinwand', () => {
  // Schlägt fehl, wenn ein Three.js-Update die Ankerpunkte ändert – die Leinwand wäre
  // sonst ohne Fehlermeldung wieder grau.
  it('findet seine Ankerpunkte in den echten Shadern von Three.js', () => {
    const { vertexShader, fragmentShader } = extendScreenShader(
      ShaderLib.physical.vertexShader,
      ShaderLib.physical.fragmentShader,
    )
    expect(vertexShader).toContain('vScreenPosition = uv * screenSize')
    expect(fragmentShader).toContain('gl_FragColor.rgb = mix(gl_FragColor.rgb, screenColor, screenAmount)')
  })

  it('übergibt Größe des Wandstreifens und Raummitte an den Shader', () => {
    const material = new MeshStandardMaterial()
    const roomCenter = { x: 0, y: 1.25, z: 0 }
    Object.assign(material.userData, { stripWidth: 12, stripHeight: 2.5, roomCenter })
    applyScreenSurface(material)
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' }
    material.onBeforeCompile(shader)
    expect(shader.uniforms.screenSize.value).toEqual({ x: 12, y: 2.5 })
    expect(shader.uniforms.screenCenter.value).toBe(roomCenter)
  })
})
