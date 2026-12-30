// Materiales compartidos. Toon (aspecto de cómic, barato) + texturas generadas por código una sola vez.
import * as THREE from '../lib/three.js';

let _grad = null;
export function toonGradient() {
  if (_grad) return _grad;
  const d = new Uint8Array([90, 170, 255]);
  _grad = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); _grad.userData.shared = true;
  _grad.minFilter = _grad.magFilter = THREE.NearestFilter; _grad.generateMipmaps = false; _grad.needsUpdate = true;
  return _grad;
}
const cache = new Map();
/** Material compartido (escenario). NO usar para luchadores: ellos llevan los suyos (destello al recibir). */
export function sharedMat(color, kind = 'toon', extra = {}) {
  const key = kind + color + JSON.stringify(extra);
  let m = cache.get(key);
  if (!m) {
    m = kind === 'basic' ? new THREE.MeshBasicMaterial({ color, ...extra })
      : kind === 'lambert' ? new THREE.MeshLambertMaterial({ color, ...extra })
      : new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(), ...extra });
    m.userData.shared = true;                       // fase 4: disposeTree NO lo libera al cambiar de escenario (se reutiliza)
    cache.set(key, m);
  }
  return m;
}
// ---- RIM LIGHT (fase 3) ----
// Borde de luz en los luchadores: separa la figura del fondo en pantallas pequeñas. Es un término de Fresnel
// añadido al material toon (0 texturas, 0 luces extra, 0 llamadas de dibujo). Los uniforms son COMPARTIDOS:
// el escenario cambia el color/intensidad de todos los luchadores a la vez y todos usan el MISMO programa.
export const RIM = { color: { value: new THREE.Color('#9fc4ff') }, strength: { value: 0.55 }, power: { value: 2.6 } };
export function setRim(color, strength = 0.55) { RIM.color.value.set(color || '#9fc4ff'); RIM.strength.value = strength; }
function addRim(m, perColor) {
  const own = perColor ? { value: new THREE.Color(perColor) } : null;
  m.onBeforeCompile = sh => {
    sh.uniforms.rimColor = own || RIM.color; sh.uniforms.rimStrength = RIM.strength; sh.uniforms.rimPower = RIM.power;
    sh.fragmentShader = 'uniform vec3 rimColor; uniform float rimStrength; uniform float rimPower;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
      `#include <opaque_fragment>
      { vec3 vd = normalize(vViewPosition); float fr = 1.0 - clamp(dot(normal, vd), 0.0, 1.0);
        float up = 0.65 + 0.35 * clamp(normal.y + 0.4, 0.0, 1.0);
        gl_FragColor.rgb += rimColor * (pow(fr, rimPower) * rimStrength * up); }`);
  };
  m.customProgramCacheKey = () => 'ak3d-rim';
  return m;
}
/** Material de luchador: toon + rim light. rim = color propio (opcional; por defecto el del escenario). */
export function fighterMat(color, { rim = true, rimColor = '' } = {}) {
  const m = new THREE.MeshToonMaterial({ color, gradientMap: toonGradient() });
  return rim ? addRim(m, rimColor) : m;
}

export function canvasTex(w, h, draw, { repeat = null, srgb = true, shared = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  if (shared) t.userData.shared = true;           // textura compartida (caché): solo la libera releaseShared()
  return t;
}
let _glow = null, _blob = null, _star = null;
export function glowTex() {
  return _glow || (_glow = canvasTex(64, 64, (g, w) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  }, { shared: true }));
}
export function blobTex() {
  return _blob || (_blob = canvasTex(64, 64, (g, w) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  }, { shared: true }));
}
export function starTex() {
  return _star || (_star = canvasTex(64, 64, (g) => {
    g.translate(32, 32); g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 9 : 31; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill();
  }, { shared: true }));
}
// ---- LIBERAR LO COMPARTIDO (fase 4) ----
// Materiales y texturas en caché sobreviven a los cambios de escenario/luchador (así no se recompilan shaders ni
// se resuben texturas en cada toque del lobby). Pero al SALIR del 3D hay que liberarlos: cada material/textura que
// ya se usó guarda un escuchador "dispose" del WebGLRenderer que lo dibujó, y eso mantenía VIVO en memoria el
// renderer viejo (uno más por cada visita al 3D). releaseShared() los libera y vacía las cachés; la próxima
// partida los vuelve a crear. Otros módulos con cachés propias se apuntan con onRelease(fn).
const releasers = [];
export function onRelease(fn) { releasers.push(fn); }
export function disposeShared() { for (const m of cache.values()) m.dispose(); cache.clear(); }
export function releaseShared() {
  disposeShared();
  for (const t of [_grad, _glow, _blob, _star]) if (t) t.dispose();
  _grad = _glow = _blob = _star = null;
  for (const fn of releasers) { try { fn(); } catch (e) { console.warn('[ak3d] releaseShared', e); } }
}
