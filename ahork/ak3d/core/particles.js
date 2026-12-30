// POOL DE PARTÍCULAS PURO (sin Three ni DOM: se prueba en Node con dev/vfx-test.mjs).
// - Capacidad FIJA reservada al crear (Float32Array). En combate nunca se reserva memoria: solo se escriben números.
// - Presupuesto doble: nº máximo de partículas vivas (cap) y "área" máxima en pantalla (overdraw: lo que más
//   calienta un móvil son muchas transparencias grandes superpuestas, no el número de partículas).
// - Prioridades: un impacto (2) puede expulsar adornos (1) o ambiente (0); el ambiente nunca expulsa a nadie.
// - Las partículas muertas se compactan (swap con la última): recorrer = solo las vivas, sin huecos.
// Solo es RENDER: usa Math.random a propósito (no toca la simulación determinista).
import { hexRgb } from './util.js';

const CELL = { glow: 0, star: 1, ring: 2, streak: 3 };
const D2R = Math.PI / 180;
const rr = v => (Array.isArray(v) ? v[0] + Math.random() * (v[1] - v[0]) : v);
const WHITE = [1, 1, 1];

export class ParticlePool {
  /** cap: partículas máx · areaBudget: suma máx de tamaños² (m²) · density: 0..1 multiplica cuántas nacen */
  constructor({ cap = 128, areaBudget = 10, density = 1 } = {}) {
    this.cap = cap; this.areaBudget = areaBudget; this.density = density; this.n = 0; this.area = 0;
    const F = () => new Float32Array(cap);
    this.px = F(); this.py = F(); this.pz = F(); this.vx = F(); this.vy = F(); this.vz = F();
    this.t = F(); this.life = F(); this.s0 = F(); this.s1 = F(); this.a0 = F(); this.a1 = F();
    this.rot = F(); this.spin = F(); this.str = F(); this.cell = F(); this.cr = F(); this.cg = F(); this.cb = F();
    this.grav = F(); this.drag = F(); this.ar = F(); this.al = new Uint8Array(cap); this.pr = new Uint8Array(cap);
    this.stats = { spawned: 0, dropped: 0, evicted: 0, peak: 0, peakArea: 0 };
    this._tint = [1, 1, 1]; this._col = [1, 1, 1];
  }
  /** Cambiar presupuesto en caliente (al cambiar la calidad): nunca supera la capacidad reservada. */
  setBudget({ cap, areaBudget, density }) {
    if (cap != null) { this.limit = Math.min(this.cap, cap); while (this.n > this.limit) this.kill(this.n - 1); }
    if (areaBudget != null) this.areaBudget = areaBudget;
    if (density != null) this.density = density;
  }
  get max() { return this.limit ?? this.cap; }
  clear() { this.n = 0; this.area = 0; }

  /** Lanza un efecto (receta de Effects). p = { x, y, z, dir (1/-1), color, scale, intensity }. Devuelve cuántas nacieron. */
  spawn(fx, p = {}) {
    if (!fx) return 0;
    const sc = p.scale || 1, it = Math.max(0.3, Math.min(2, p.intensity || 1)), dir = p.dir || 1;
    const prio = fx.priority ?? 1, tint = p.color ? hexRgb(p.color, this._tint) : WHITE;
    let made = 0;
    for (const L of fx.layers) {
      let want = rr(L.count ?? 1) * (L.count === 1 || L.count == null ? 1 : this.density) * (L.scaleCount === false ? 1 : Math.sqrt(it));
      want = Math.max(L.min ?? (L.count === 1 || L.count == null ? 1 : 0), Math.round(want));
      const col = L.color === 'white' ? WHITE : L.color && L.color !== 'tint' ? hexRgb(L.color, this._col) : tint;
      const mix = L.mix || 0;
      for (let k = 0; k < want; k++) {
        const size = rr(L.size ? Math.max(L.size[0], L.size[1]) : 1) * sc * (0.85 + 0.15 * it);
        // área media en pantalla (m²): tamaño medio² × 0,6 (las texturas son degradados) × estiramiento
        const sm = L.size ? size * (L.size[0] + L.size[1]) / (2 * Math.max(L.size[0], L.size[1])) : size;
        const area = sm * sm * 0.6 * (1 + (L.stretch || 0) * 0.35);
        const i = this.alloc(prio, area); if (i < 0) { this.stats.dropped += want - k; break; }
        const life = Math.max(1, rr(L.life ?? 12));
        const ang = ((L.dir || 0) + (Math.random() - 0.5) * (L.spread ?? 360)) * D2R;
        const sp = rr(L.speed ?? 0) * sc * (L.inward ? -1 : 1);
        const cx = Math.cos(ang) * dir, cy = Math.sin(ang), rad = (L.radius || 0) * sc, j = (L.jitter || 0) * sc;
        this.px[i] = (p.x || 0) + cx * rad + (Math.random() - 0.5) * j;
        this.py[i] = (p.y || 0) + cy * rad + (Math.random() - 0.5) * j;
        this.pz[i] = (p.z ?? 0.35) + (Math.random() - 0.5) * (L.depth || 0) * sc;
        this.vx[i] = cx * sp; this.vy[i] = cy * sp + (L.rise || 0) * sc; this.vz[i] = 0;
        if (L.inward) { this.vx[i] = -cx * Math.abs(sp); this.vy[i] = -cy * Math.abs(sp); }
        this.t[i] = 0; this.life[i] = life;
        const k0 = L.size ? L.size[0] / Math.max(1e-6, Math.max(L.size[0], L.size[1])) : 1, k1 = L.size ? L.size[1] / Math.max(1e-6, Math.max(L.size[0], L.size[1])) : 1;
        this.s0[i] = size * k0; this.s1[i] = size * k1;
        const a = L.alpha || [1, 0]; this.a0[i] = a[0] * Math.min(1, 0.55 + 0.45 * it); this.a1[i] = a[1];
        this.rot[i] = L.align ? 0 : Math.random() * 6.283; this.spin[i] = rr(L.spin ?? 0) * (Math.random() < 0.5 ? -1 : 1);
        this.str[i] = L.stretch || 0; this.cell[i] = CELL[L.tex] ?? 0; this.al[i] = L.align ? 1 : 0;
        this.cr[i] = col[0] + (1 - col[0]) * mix; this.cg[i] = col[1] + (1 - col[1]) * mix; this.cb[i] = col[2] + (1 - col[2]) * mix;
        this.grav[i] = (L.gravity || 0) * sc; this.drag[i] = L.drag ?? 1; this.ar[i] = area; this.pr[i] = prio;
        made++; this.stats.spawned++;
      }
    }
    if (this.n > this.stats.peak) this.stats.peak = this.n;
    if (this.area > this.stats.peakArea) this.stats.peakArea = this.area;
    return made;
  }
  /** Hueco para una partícula nueva respetando cap y área. -1 si no cabe. */
  alloc(prio, area) {
    let guard = 4;
    while ((this.n >= this.max || this.area + area > this.areaBudget) && guard-- > 0) {
      if (prio < 2) return -1;                                  // adornos y ambiente: si no cabe, no sale
      const v = this.victim(prio); if (v < 0) return -1;         // impactos: echan a la menos importante y más vieja
      this.kill(v); this.stats.evicted++;
    }
    if (this.n >= this.max || this.area + area > this.areaBudget) return -1;
    this.area += area; return this.n++;
  }
  victim(prio) {
    let best = -1, bk = -1;
    for (let i = 0; i < this.n; i++) {
      if (this.pr[i] >= prio) continue;
      const k = (2 - this.pr[i]) * 10 + this.t[i] / this.life[i];
      if (k > bk) { bk = k; best = i; }
    }
    return best;
  }
  kill(i) {
    const l = --this.n; this.area -= this.ar[i]; if (this.area < 1e-6) this.area = 0;
    if (i === l) return;
    for (const a of [this.px, this.py, this.pz, this.vx, this.vy, this.vz, this.t, this.life, this.s0, this.s1, this.a0, this.a1, this.rot, this.spin, this.str, this.cell, this.cr, this.cg, this.cb, this.grav, this.drag, this.ar, this.al, this.pr]) a[i] = a[l];
  }
  /** Avanza dt (en frames de 60 Hz). */
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      this.t[i] += dt;
      if (this.t[i] >= this.life[i]) { this.kill(i); i--; continue; }
      const d = this.drag[i]; if (d !== 1) { const k = Math.pow(d, dt); this.vx[i] *= k; this.vy[i] *= k; }
      this.vy[i] -= this.grav[i] * dt;
      this.px[i] += this.vx[i] * dt; this.py[i] += this.vy[i] * dt; this.pz[i] += this.vz[i] * dt;
      this.rot[i] += this.spin[i] * dt;
    }
  }
  /** Vuelca las vivas a los buffers de instancias. A: x,y,z,size · B: rot,alpha,cell,stretch · C: r,g,b */
  write(A, B, C) {
    for (let i = 0; i < this.n; i++) {
      const k = this.t[i] / this.life[i], e = 1 - (1 - k) * (1 - k);          // ease-out del tamaño
      const fade = k < 0.08 ? k / 0.08 : 1;
      const j4 = i * 4, j3 = i * 3;
      A[j4] = this.px[i]; A[j4 + 1] = this.py[i]; A[j4 + 2] = this.pz[i]; A[j4 + 3] = this.s0[i] + (this.s1[i] - this.s0[i]) * e;
      B[j4] = this.al[i] ? Math.atan2(this.vy[i], this.vx[i]) : this.rot[i];
      B[j4 + 1] = (this.a0[i] + (this.a1[i] - this.a0[i]) * k) * fade; B[j4 + 2] = this.cell[i];
      B[j4 + 3] = this.al[i] ? this.str[i] * Math.min(1, Math.hypot(this.vx[i], this.vy[i]) * 8) : this.str[i];
      C[j3] = this.cr[i]; C[j3 + 1] = this.cg[i]; C[j3 + 2] = this.cb[i];
    }
    return this.n;
  }
}
