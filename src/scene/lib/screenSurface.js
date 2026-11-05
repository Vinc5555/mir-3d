// =============================================================================
// screenSurface.js – Oberfläche der leeren Leinwand: cremeweiß und fein gelocht
//
// Warum die Punkte im Shader berechnet werden und nicht aus einer Textur kommen:
// Ein kleines, wiederholtes Bild bräuchte Bildstufen (Mipmaps), sonst flimmert das
// Raster. Genau solche Bildstufen machen die Rückwand auf manchen Grafiktreibern
// schwarz (siehe projections.js). Ohne Textur gibt es das Problem nicht, die Punkte
// bleiben in jedem Abstand scharf und es wird kein Grafikspeicher belegt.
//
// Warum das Weiß nicht vom Licht kommt: Das Material aus dem Modell ist metallisch und
// wirkt unter dem Licht der Szene grau. Die Leinwand soll aber weiß sein, ohne dass
// sich dafür das Licht auf Boxen, Boden und Decke ändert.
//
// Die Außenseite ist zunächst ebenfalls weiß: Zusammen mit dem Seitenhintergrund
// (ui/PageBackground.jsx) wird geprüft, ob sich der Raum damit noch abhebt.
//
// Warum nur bei deckenden Wänden: Durchlässig (Soundsystem) bleiben sie grau, sonst wären
// sie auf der hellen Seite kaum noch zu sehen.
//
// Warum nichts weiter umgeschaltet werden muss: Screens dunkelt die Wandfarbe (diffuse)
// beim Einblenden eines Bildes auf Schwarz ab. Die Oberfläche folgt diesem Wert, liegt
// also nie auf Bildern oder Videos.
// =============================================================================

import { SCREEN_SURFACE } from '../../config/look.js'

const VERTEX_ANCHOR = '#include <uv_vertex>'
const FRAGMENT_ANCHOR = '#include <tonemapping_fragment>'

const VERTEX_HEAD = /* glsl */ `
uniform vec2 screenSize;
varying vec2 vScreenPosition;
`

const VERTEX_BODY = /* glsl */ `
vScreenPosition = uv * screenSize; // Position auf dem Wandstreifen, in Metern
`

const FRAGMENT_HEAD = /* glsl */ `
#define SCREEN_MIN_OPACITY 0.25 // durchlässige Wände (Walls.jsx) bleiben grau, siehe oben
uniform vec3 screenTone; // Grundton der Leinwand
uniform vec4 screenDots; // Abstand, Radius, Stärke der Punkte; Abdunklung schräger Wände
varying vec2 vScreenPosition;

// Anteil eines Lochs an diesem Bildpunkt (0 … 1). Das Raster ist versetzt wie im Foto:
// zwei gegeneinander verschobene Gitter. Kantenglättung über die Größe eines Bildpunkts
// (pixel); wird er größer als die Rasterweite, blendet das Raster aus, statt zu flimmern.
float screenHole(vec2 position) {
  float spacing = screenDots.x;
  vec2 first = mod(position, spacing) - 0.5 * spacing;
  vec2 second = mod(position + 0.5 * spacing, spacing) - 0.5 * spacing;
  float distanceToHole = min(length(first), length(second));
  float pixel = length(fwidth(position));
  float hole = 1.0 - smoothstep(screenDots.y - pixel, screenDots.y + pixel, distanceToHole);
  return hole * (1.0 - smoothstep(0.35 * spacing, 0.7 * spacing, pixel));
}
`

// Nach der Farbumrechnung (tonemapping), sonst käme das Weiß dort nur als Hellgrau an.
const FRAGMENT_BODY = /* glsl */ `
float screenFacing = abs(normalize(normal).z); // schräg gesehene Wände etwas dunkler: Ecken bleiben erkennbar
vec3 screenColor = screenTone * mix(screenDots.w, 1.0, screenFacing) * (1.0 - screenDots.z * screenHole(vScreenPosition));
float screenAmount = diffuse.g * smoothstep(SCREEN_MIN_OPACITY, 1.0, opacity);
gl_FragColor.rgb = mix(gl_FragColor.rgb, screenColor, screenAmount);
`

// Shader-Texte ergänzen (eigene Funktion, damit ein Test sie an den echten Shadern von
// Three.js prüfen kann: fehlt ein Ankerpunkt nach einem Update, fällt das sofort auf)
export function extendScreenShader(vertexShader, fragmentShader) {
  return {
    vertexShader: VERTEX_HEAD + vertexShader.replace(VERTEX_ANCHOR, `${VERTEX_ANCHOR}\n${VERTEX_BODY}`),
    fragmentShader: FRAGMENT_HEAD + fragmentShader.replace(FRAGMENT_ANCHOR, `${FRAGMENT_ANCHOR}\n${FRAGMENT_BODY}`),
  }
}

// wallMaterial nach splitWalls: stripWidth/stripHeight = Größe des Wandstreifens in Metern
export function applyScreenSurface(wallMaterial) {
  const { stripWidth, stripHeight } = wallMaterial.userData
  const { color, dotSpacing, dotRadius, dotStrength, sideShade } = SCREEN_SURFACE
  wallMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.screenSize = { value: { x: stripWidth, y: stripHeight } }
    shader.uniforms.screenTone = { value: color }
    shader.uniforms.screenDots = { value: { x: dotSpacing, y: dotRadius, z: dotStrength, w: sideShade } }
    Object.assign(shader, extendScreenShader(shader.vertexShader, shader.fragmentShader))
  }
}
