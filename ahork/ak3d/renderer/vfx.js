// GESTOR CENTRAL DE VFX (fase 3). Todas las partículas del juego (chispas, estelas, ondas, destellos de
// bloqueo/especial, polvo, ambiente) salen de UN pool fijo y se pintan en UNA sola llamada de dibujo
// (InstancedMesh + atlas 2×2 + shader propio con billboard). Coste constante pase lo que pase en pantalla.
//   vfx.spawn('hit_heavy', { x, y, dir, color, scale, intensity })
// El presupuesto (máx. partículas, área máx. = overdraw, densidad) sale del perfil de calidad.
import * as THREE from '../lib/three.js';
import { ParticlePool } from '../core/particles.js';
import { Effects } from '../core/content.js';
import { canvasTex, onRelease } from './materials.js';

const VS = `
attribute vec4 iA; attribute vec4 iB; attribute vec3 iC;
varying vec2 vUv; varying vec4 vCol;
void main() {
  vec4 mv = modelViewMatrix * vec4(iA.xyz, 1.0);
  float c = cos(iB.x), s = sin(iB.x);
  vec2 q = position.xy * vec2(iA.w * (1.0 + iB.w), iA.w);
  mv.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  gl_Position = projectionMatrix * mv;
  float cell = iB.z;
  vUv = vec2(mod(cell, 2.0), 1.0 - floor(cell / 2.0)) * 0.5 + uv * 0.5;
  vCol = vec4(iC, iB.y);
}`;
const FS = `
uniform sampler2D map; varying vec2 vUv; varying vec4 vCol;
void main() {
  vec4 t = texture2D(map, vUv);
  float a = t.a * vCol.a;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vCol.rgb * t.rgb * a, a);
}`;

let _atlas = null;
/** Atlas 256×256 con 4 celdas (glow, star, ring, streak), dibujado por código una sola vez. */
export function vfxAtlas() {
  if (_atlas) return _atlas;
  _atlas = canvasTex(256, 256, (g) => {
    const C = 128, m = 6;
    const cell = (ix, iy, fn) => { g.save(); g.translate(ix * C + C / 2, iy * C + C / 2); fn(C / 2 - m); g.restore(); };
    cell(0, 0, r => { const k = g.createRadialGradient(0, 0, 0, 0, 0, r); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(0.3, 'rgba(255,255,255,.6)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(-r, -r, 2 * r, 2 * r); });
    cell(1, 0, r => {
      const k = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.45); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(-r, -r, 2 * r, 2 * r);
      g.fillStyle = '#fff'; g.beginPath();
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr = i % 2 ? r * 0.16 : r * (i % 4 ? 0.7 : 1); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      g.closePath(); g.fill();
    });
    cell(0, 1, r => { g.lineWidth = r * 0.16; g.strokeStyle = 'rgba(255,255,255,1)'; g.shadowColor = '#fff'; g.shadowBlur = r * 0.18; g.beginPath(); g.arc(0, 0, r * 0.78, 0, 7); g.stroke(); });
    cell(1, 1, r => { const k = g.createLinearGradient(-r, 0, r, 0); k.addColorStop(0, 'rgba(255,255,255,0)'); k.addColorStop(0.7, 'rgba(255,255,255,1)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.beginPath(); g.ellipse(0, 0, r, r * 0.22, 0, 0, 7); g.fill(); });
  }, { srgb: false, shared: true });
  _atlas.generateMipmaps = false; _atlas.minFilter = THREE.LinearFilter; _atlas.wrapS = _atlas.wrapT = THREE.ClampToEdgeWrapping;
  return _atlas;
}
onRelease(() => { if (_atlas) { _atlas.dispose(); _atlas = null; } });

export class VFXManager {
  /** cap = capacidad reservada (la máxima de todos los perfiles); el perfil activo pone el límite real. */
  constructor(scene, quality, { cap = 220 } = {}) {
    this.scene = scene; this.pool = new ParticlePool({ cap });
    this.A = new Float32Array(cap * 4); this.B = new Float32Array(cap * 4); this.C = new Float32Array(cap * 3);
    const geo = new THREE.PlaneGeometry(1, 1);
    const mk = (name, arr, n) => { const a = new THREE.InstancedBufferAttribute(arr, n); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
    this.aA = mk('iA', this.A, 4); this.aB = mk('iB', this.B, 4); this.aC = mk('iC', this.C, 3);
    this.mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { map: { value: vfxAtlas() } },
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, premultipliedAlpha: true, fog: false });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, cap);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.mesh.matrixAutoUpdate = false;
    scene.add(this.mesh);
    this.ambient = null; this._ambAcc = 0; this.enabled = true;
    this.applyProfile(quality.profile);
  }
  applyProfile(P) {
    this.pool.setBudget({ cap: P.vfxMax, areaBudget: P.vfxArea, density: P.vfxDensity });
    this.ambientK = P.ambient; this.trails = P.trails;
  }
  /** Lanza un efecto por id. Seguro: un id que no existe o un fallo no rompen nada. */
  spawn(id, p) { if (!this.enabled) return 0; const fx = typeof id === 'string' ? Effects.get(id) : id; return fx ? this.pool.spawn(fx, p) : 0; }
  /** Ambiente del escenario: { effect, rate (por segundo), color } y la zona visible (la da la cámara). */
  setAmbient(def) { this.ambient = def && def.effect ? def : null; this._ambAcc = 0; }
  update(dtFrames, camX = 0, camY = 1.3) {
    const P = this.pool;
    if (this.ambient && this.ambientK > 0 && this.enabled) {
      this._ambAcc += (this.ambient.rate || 6) * this.ambientK * dtFrames / 60;
      const fx = Effects.get(this.ambient.effect);
      while (this._ambAcc >= 1 && fx) {
        this._ambAcc -= 1;
        const up = this.ambient.from === 'bottom';
        P.spawn(fx, { x: camX + (Math.random() - 0.5) * 12, y: up ? Math.random() * 0.8 : camY + 1.5 + Math.random() * 2.5, z: -1.5 + Math.random() * 3, color: this.ambient.color });
      }
      if (this._ambAcc > 4) this._ambAcc = 0;
    }
    P.update(dtFrames);
    const n = P.write(this.A, this.B, this.C);
    this.mesh.count = n;
    if (n) {
      for (const [a, k] of [[this.aA, 4], [this.aB, 4], [this.aC, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * k); a.needsUpdate = true; }
    }
  }
  clear() { this.pool.clear(); this.mesh.count = 0; }
  stats() { const P = this.pool; return { live: P.n, max: P.max, area: +P.area.toFixed(2), areaMax: P.areaBudget, ...P.stats }; }
  dispose() { this.pool.clear(); this.mesh.removeFromParent(); this.mesh.dispose(); this.mesh.geometry.dispose(); this.mat.dispose(); }
}
