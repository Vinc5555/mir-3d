// =============================================================================
// floorSurface.js – Oberfläche von Boden (Linoleum) und Bodenplatte (Teppich)
//
// Ein Muster aus zwei Schichten Rauschen, direkt im Shader berechnet:
//   Wolken – große, weiche Hell-Dunkel-Flecken (Marmorierung des Linoleums)
//   Körnung – sehr feine Punkte (Fasern des Teppichs)
// Die Einstellungen (config/look.js) mischen beide unterschiedlich stark.
//
// Warum im Shader und nicht als Bild: wie bei der Leinwand (screenSurface.js) –
// ein wiederholtes Bild bräuchte Bildstufen (Mipmaps), und die machen auf manchen
// Grafiktreibern Flächen schwarz (siehe projections.js).
//
// Warum das Muster die Grundfarbe ändert (vor der Beleuchtung): Licht, Raumgefühl
// (Climate) und das orange Leuchten der Bodenplatte (Highlights: Grundfarbe → schwarz,
// Eigenleuchten → orange) wirken so unverändert weiter. Beim Leuchten verschwindet das
// Muster von selbst, weil Schwarz mal Muster schwarz bleibt.
//
// Warum Modell-Koordinaten (position): Das Modell ist in Metern ohne Skalierung
// gebaut. Das Muster sitzt fest auf der Fläche – auch wenn die Platte vibriert oder
// das Modell sich dreht.
// =============================================================================

const VERTEX_ANCHOR = '#include <begin_vertex>'
const FRAGMENT_ANCHOR = '#include <color_fragment>'

const VERTEX_HEAD = /* glsl */ `
varying vec3 vSurfacePosition;
`

const VERTEX_BODY = /* glsl */ `
vSurfacePosition = position;
`

const FRAGMENT_HEAD = /* glsl */ `
uniform vec4 surfacePattern; // Wolkengröße, Wolkenstärke, Korngröße, Kornstärke (Meter)
varying vec3 vSurfacePosition;

float surfaceHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// Weiches Rauschen 0 … 1: Zufallswerte an Gitterpunkten, dazwischen weich gemischt
float surfaceNoise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  vec2 w = f * f * (3.0 - 2.0 * f);
  float a = surfaceHash(cell);
  float b = surfaceHash(cell + vec2(1.0, 0.0));
  float c = surfaceHash(cell + vec2(0.0, 1.0));
  float d = surfaceHash(cell + vec2(1.0, 1.0));
  return mix(mix(a, b, w.x), mix(c, d, w.x), w.y);
}

// Helligkeit des Musters um 1 herum (1 = Grundfarbe)
float surfaceShade(vec3 position) {
  // Waagerechte Fläche: x/z; die Seiten der Platte bekommen über y ebenfalls Muster
  vec2 p = position.xz + position.y * vec2(0.7, 1.3);
  vec2 cloudP = p / surfacePattern.x;
  float cloud = 0.65 * surfaceNoise(cloudP) + 0.35 * surfaceNoise(cloudP * 2.3 + 17.0);
  vec2 grainP = p / surfacePattern.z;
  float grain = surfaceNoise(grainP);
  // Ist ein Bildpunkt größer als ein Korn, blendet die Körnung aus, statt zu flimmern
  float pixel = length(fwidth(grainP));
  grain = mix(grain, 0.5, smoothstep(0.3, 1.0, pixel));
  return 1.0 + surfacePattern.y * (cloud - 0.5) * 2.0 + surfacePattern.w * (grain - 0.5) * 2.0;
}
`

const FRAGMENT_BODY = /* glsl */ `
diffuseColor.rgb *= surfaceShade(vSurfacePosition);
`

// Shader-Texte ergänzen (eigene Funktion, damit ein Test sie an den echten Shadern
// von Three.js prüfen kann: fehlt ein Ankerpunkt nach einem Update, fällt das auf)
export function extendSurfaceShader(vertexShader, fragmentShader) {
  return {
    vertexShader: VERTEX_HEAD + vertexShader.replace(VERTEX_ANCHOR, `${VERTEX_ANCHOR}\n${VERTEX_BODY}`),
    fragmentShader: FRAGMENT_HEAD + fragmentShader.replace(FRAGMENT_ANCHOR, `${FRAGMENT_ANCHOR}\n${FRAGMENT_BODY}`),
  }
}

// Material matt machen, Farbe setzen und Muster einbauen. look = FLOOR_SURFACE oder
// PLATE_SURFACE. Das Material aus dem Modell ist voll metallisch – Metall ohne Umgebung
// zum Spiegeln zeigt seine Farbe kaum (wie bei den Boxen, siehe useModel.js).
export function applyFloorSurface(material, look) {
  const { color, roughness, cloudSize, cloudStrength, grainSize, grainStrength } = look
  material.color.copy(color)
  material.metalness = 0
  material.roughness = roughness
  const pattern = { x: cloudSize, y: cloudStrength, z: grainSize, w: grainStrength }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.surfacePattern = { value: pattern }
    Object.assign(shader, extendSurfaceShader(shader.vertexShader, shader.fragmentShader))
  }
}
