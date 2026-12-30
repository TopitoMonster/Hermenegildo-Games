// Modelo 3D de un luchador generado por código a partir de su definición (colores, complexión, pelo...),
// y su animador: elige la animación según el estado de la simulación, mezcla poses y resuelve brazos
// y piernas con IK de 2 huesos. Todo se crea al montar el combate; por frame solo se mueven números.
import * as THREE from '../lib/three.js';
import { Anims, Parts, Moves } from '../core/content.js';
import { fighterMat, blobTex, glowTex } from './materials.js';
import { STANCE } from '../data/anims.js';

// ---- poses compiladas a Float32Array (sin objetos por frame) ----
const CH = ['hip', 'lean', 'twist', 'head', 'roll', 'ly', 'hFx', 'hFy', 'hBx', 'hBy', 'fFx', 'fFy', 'fBx', 'fBy'];
const N = CH.length;
function toArr(pose, base) {
  const a = new Float32Array(N);
  const get = (k, i) => { if (k in pose) return Array.isArray(pose[k]) ? pose[k][i] : pose[k]; return null; };
  const src = { hip: 'hip', lean: 'lean', twist: 'twist', head: 'head', roll: 'roll', ly: 'ly', hFx: ['hF', 0], hFy: ['hF', 1], hBx: ['hB', 0], hBy: ['hB', 1], fFx: ['fF', 0], fFy: ['fF', 1], fBx: ['fB', 0], fBy: ['fB', 1] };
  CH.forEach((c, i) => { const s = src[c]; const v = Array.isArray(s) ? get(s[0], s[1]) : get(s); a[i] = v == null ? base[i] : v; });
  return a;
}
const STANCE_A = toArr(STANCE, new Float32Array(N));
const compiled = new Map();
function compile(id) {
  if (compiled.has(id)) return compiled.get(id);
  const d = Anims.get(id); if (!d) return null;
  let base = STANCE_A;
  if (d.base) { const b = compile(d.base); if (b) base = b.keys ? b.keys[0].p : b.base; }
  let out;
  if (d.type === 'strike') {
    const chamber = toArr(d.chamber || {}, base);
    out = { type: 'strike', base, chamber, strike: toArr(d.strike, chamber), smooth: d.smooth || 40 };
  } else {
    let prev = base;
    const keys = d.keys.map((k, i) => { const pose = k.pose || k; const p = toArr(pose, i === 0 ? base : prev); prev = p; return { f: k.f ?? i, p }; });
    out = { type: d.type, period: d.period, keys, smooth: d.smooth || 22 };
  }
  compiled.set(id, out); return out;
}
Anims.onRegister(d => compiled.delete(d.id));
const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
function blend(out, a, b, t) { for (let i = 0; i < N; i++) out[i] = a[i] + (b[i] - a[i]) * t; }

const STATE_ANIM = { intro: 'intro', idle: 'idle', walkF: 'walkF', walkB: 'walkB', crouch: 'crouch', jumpsquat: 'jumpsquat', jump: 'jump', land: 'land',
  dash: 'dash', backdash: 'backdash', down: 'down', getup: 'getup', ko: 'ko', win: 'win', lose: 'lose', airhit: 'airhit' };

// ---- Estelas: qué extremo deja estela en cada golpe ('auto' = el que más se mueve en la animación) ----
const trailCache = new Map();
function trailLimb(moveId) {
  if (trailCache.has(moveId)) return trailCache.get(moveId);
  const m = Moves.get(moveId); let r = 'none';
  if (m) {
    if (m.trail && m.trail !== 'auto') r = m.trail;
    else { const A = compile(m.anim || m.id); if (A && A.type === 'strike') {
      const d = (i) => Math.hypot(A.strike[i] - A.chamber[i], A.strike[i + 1] - A.chamber[i + 1]);
      const h = d(6), f = d(10); r = Math.max(h, f) < 0.15 ? 'none' : f > h ? 'foot' : 'hand';
    } }
  }
  trailCache.set(moveId, r); return r;
}
Anims.onRegister(() => trailCache.clear()); Moves.onRegister(() => trailCache.clear());

/** Look final de un luchador con su paleta (0 = la normal). Solo afecta al render, nunca a la simulación. */
export function lookWithPalette(def, pal = 0) {
  const P = (def.palettes || [])[pal - 1];
  return P ? { ...def.look, ...P } : def.look;
}

// BASE COMÚN DE PERSONAJE 3D (fase 3): esqueleto de grupos articulados (pelvis → columna → cuello → cabeza,
// hombros → brazo → antebrazo → guante, cadera → muslo → espinilla → pie) con proporciones, paleta y accesorios
// configurables por datos. Materiales: uno por COLOR (no por pieza) con rim light compartido.
export class FighterRig {
  constructor(def, quality, { palette = 0 } = {}) {
    this.def = def; this.palette = palette; const B = def.body, L = lookWithPalette(def, palette), segs = quality.profile.segs;
    this.look = L;
    this.s = B.height;                                    // escala general (1 = 1,75 m)
    const s = this.s, bw = B.build;
    this.T = 0.5 * s * (B.torso || 1); this.UA = 0.29 * s * B.arms; this.FA = 0.27 * s * B.arms; this.TH = 0.45 * s * B.legs; this.SH = 0.45 * s * B.legs;
    this.mats = []; const cache = new Map(), rimOn = quality.profile.rim !== false;
    const mat = c => { const k = String(c).toLowerCase(); let m = cache.get(k); if (!m) { m = fighterMat(c, { rim: rimOn, rimColor: L.rim || '' }); cache.set(k, m); this.mats.push(m); } return m; };
    const shadows = quality.profile.shadows;
    const cap = (r, len, c) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.01, len - 2 * r), 2, segs), mat(c)); m.position.y = -len / 2; m.castShadow = shadows; return m; };
    const armTop = L.topStyle === 'none' || L.topStyle === 'tank' ? L.skin : (L.sleeve || L.top);
    const foreTop = L.topStyle === 'jacket' ? (L.sleeve || L.top) : L.skin;
    const torsoCol = L.topStyle === 'none' ? L.skin : L.top;

    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.pelvis = new THREE.Group(); this.body.add(this.pelvis);
    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.22 * bw * s, 0.2 * s, 0.32 * bw * s), mat(L.pants)); hips.castShadow = shadows; this.pelvis.add(hips);
    this.spine = new THREE.Group(); this.pelvis.add(this.spine);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.24 * bw * s, this.T * 0.9, 0.38 * bw * s * (0.85 + 0.15 * (B.shoulders || 1))), mat(torsoCol)); torso.position.y = this.T * 0.52; torso.castShadow = shadows; this.spine.add(torso);
    if (L.topStyle === 'gi' || L.belt) { const belt = new THREE.Mesh(new THREE.BoxGeometry(0.25 * bw * s, 0.05 * s, 0.39 * bw * s), mat(L.belt)); belt.position.y = 0.06 * s; this.spine.add(belt); }
    // cabeza
    this.neck = new THREE.Group(); this.neck.position.y = this.T; this.spine.add(this.neck);
    const hr = 0.115 * s * B.head;
    this.head = new THREE.Group(); this.head.position.y = 0.07 * s + hr; this.neck.add(this.head);
    const headM = new THREE.Mesh(new THREE.SphereGeometry(hr, segs + 2, segs), mat(L.skin)); headM.scale.set(0.95, 1.08, 0.9); headM.castShadow = shadows; this.head.add(headM);
    const eyeM = mat('#111111');
    for (const z of [-0.36, 0.36]) { const e = new THREE.Mesh(new THREE.BoxGeometry(hr * 0.1, hr * 0.2, hr * 0.16), eyeM); e.position.set(hr * 0.86, hr * 0.12, z * hr); this.head.add(e); }
    // brazos y piernas (F = delantero, cerca de cámara; B = trasero)
    const limb = (parent, y, z, a, b, r1, r2, c1, c2, endR, endC, foot) => {
      const j = new THREE.Group(); j.position.set(0, y, z); parent.add(j);
      j.add(cap(r1, a, c1));
      const k = new THREE.Group(); k.position.y = -a; j.add(k);
      k.add(cap(r2, b, c2));
      const end = foot ? new THREE.Mesh(new THREE.BoxGeometry(0.2 * s, 0.07 * s, 0.1 * s), mat(endC)) : new THREE.Mesh(new THREE.SphereGeometry(endR, segs, segs - 2), mat(endC));
      end.position.set(foot ? 0.05 * s : 0, -b - (foot ? 0.02 * s : 0), 0); end.castShadow = shadows; k.add(end);
      return { j, k, end };
    };
    const sw = 0.19 * bw * s * (B.shoulders || 1), hw = 0.1 * bw * s;
    const gl = 0.068 * s * bw * (B.hands || 1);
    this.armF = limb(this.spine, this.T * 0.92, sw, this.UA, this.FA, 0.058 * bw * s, 0.05 * bw * s, armTop, foreTop, gl, L.gloves);
    this.armB = limb(this.spine, this.T * 0.92, -sw, this.UA, this.FA, 0.058 * bw * s, 0.05 * bw * s, armTop, foreTop, gl, L.gloves);
    this.legF = limb(this.pelvis, -0.04 * s, hw, this.TH, this.SH, 0.08 * bw * s, 0.065 * bw * s, L.pants, L.pants, 0, L.shoes, true);
    this.legB = limb(this.pelvis, -0.04 * s, -hw, this.TH, this.SH, 0.08 * bw * s, 0.065 * bw * s, L.pants, L.pants, 0, L.shoes, true);
    // ---- piezas y ACCESORIOS en puntos de anclaje (fase 3) ----
    // Cada pieza dice dónde va: slot 'head' (por defecto) · 'chest' · 'back' · 'hip' · 'handF' 'handB' · 'footF' 'footB'
    // o slots: ['handF','handB'] para ponerla en varios. look.parts: ['cap', { id: 'cape', color: '#b3121f' }]
    const SLOTS = { head: this.head, chest: this.spine, back: this.spine, hip: this.pelvis,
      handF: this.armF.end, handB: this.armB.end, footF: this.legF.end, footB: this.legB.end };
    // matFlat: material SIN rim light, propio de la pieza (telas finas como la capa: el rim en un plano de canto la blanquea)
    const matFlat = c => { const m = fighterMat(c, { rim: false }); m.side = THREE.DoubleSide; this.mats.push(m); return m; };
    const pctx = { THREE, mat, matFlat, r: hr, segs, s, bw, T: this.T, shadows, slot: 'head' };
    const parts = ['hair.' + (L.hairStyle || 'short')];
    if (L.beard && L.beard !== 'none') parts.push('beard.' + L.beard);
    if (L.glasses && L.glasses !== 'none') parts.push('glasses.' + L.glasses);
    if (L.band) parts.push('band');
    for (const p of L.parts || []) parts.push(p);
    for (const item of parts) {
      const id = item.id || item, P = Parts.get(id); if (!P) continue;
      for (const slot of P.slots || [P.slot || 'head']) {
        const at = SLOTS[slot]; if (!at) continue;
        try { pctx.slot = slot; const o = P.build(pctx, L, typeof item === 'object' ? item : {}); if (o) { o.traverse(m => { if (m.isMesh) m.castShadow = shadows && !!m.castShadow; }); at.add(o); } }
        catch (e) { console.error('[ak3d] pieza', id, e); }
      }
    }
    // sombra falsa (siempre) y aura
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = 0.012;
    this.aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: L.aura, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
    this.aura.position.y = 0.9 * s; this.aura.scale.set(2.2 * s, 2.6 * s, 1);
    this.root.add(this.aura);
    this.cur = new Float32Array(STANCE_A); this.tgt = new Float32Array(N); this._tmp = new Float32Array(N);
    this.flashOn = false; this.overrides = def.anims || {};
    this.imp = 0; this.impV = 0; this.shakeX = 0; this._v = new THREE.Vector3();
  }
  /** Reacción física de RENDER al recibir (aplastamiento + empujón). k 0..1. No toca la simulación. */
  impulse(k) { this.imp = Math.max(this.imp, Math.min(1, k)); }
  /** Posición en el mundo de la punta que deja estela en el golpe actual (o null). */
  trailTip(f, out) {
    if (f.state !== 'attack' || !f.move) return null;
    const m = Moves.get(f.move); if (!m) return null;
    if (f.mt < m.startup - 2 || f.mt > m.startup + m.active + 1) return null;
    const which = trailLimb(f.move); if (which === 'none') return null;
    const limb = which === 'foot' ? this.legF : this.armF;
    return limb.end.getWorldPosition(out || this._v);
  }
  addTo(scene) { scene.add(this.root); scene.add(this.blob); }
  /** ¿Sirve este modelo para (def, paleta, calidad)? Si no, hay que reconstruirlo (fuera del frame). */
  matches(def, palette, level) { return this.def === def && this.palette === palette && this.level === level; }
  dispose() {
    if (this.disposed) return; this.disposed = true;      // fase 4: idempotente (lo pueden pedir lobby y salida a la vez)
    for (const o of [this.root, this.blob]) { o.removeFromParent(); o.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }
    for (const m of this.mats) m.dispose(); this.blob.material.dispose(); this.aura.material.dispose();
  }

  /** Pose objetivo según el estado de la simulación. */
  animFor(f) {
    if (f.state === 'attack') { const m = Moves.get(f.move); return this.overrides[f.move] || (m && m.anim) || f.move; }
    if (f.state === 'hitstun') return f.crouchHit ? 'chit' : 'hit';
    if (f.state === 'blockstun') return f.crouchBlock ? 'cblock' : 'block';
    const a = STATE_ANIM[f.state] || 'idle';
    return this.overrides[a] || a;
  }
  sample(f, frame) {
    const id = this.animFor(f), A = compile(id) || compile('idle'), t = this.tgt;
    if (A.type === 'strike') {
      const m = Moves.get(f.move) || { startup: 5, active: 3, recovery: 10 };
      const mt = f.mt;
      if (mt <= m.startup) { const k = mt / m.startup; if (k < 0.55) blend(t, A.base, A.chamber, ease(k / 0.55)); else blend(t, A.chamber, A.strike, ease((k - 0.55) / 0.45)); }
      else if (mt <= m.startup + m.active) t.set(A.strike);
      else blend(t, A.strike, A.base, ease((mt - m.startup - m.active) / Math.max(1, m.recovery)));
    } else if (A.type === 'loop') {
      const n = A.keys.length, x = ((frame % A.period) / A.period) * n, i = Math.floor(x) % n;
      blend(t, A.keys[i].p, A.keys[(i + 1) % n].p, ease(x - Math.floor(x)));
    } else {
      const K = A.keys, st = f.st;
      if (K.length === 1 || st <= K[0].f) t.set(K[0].p);
      else { let i = 0; while (i < K.length - 1 && st > K[i + 1].f) i++; if (i >= K.length - 1) t.set(K[K.length - 1].p); else blend(t, K[i].p, K[i + 1].p, ease((st - K[i].f) / Math.max(1, K[i + 1].f - K[i].f))); }
    }
    return A.smooth;
  }

  /** Actualiza el modelo. x,y en metros (ya interpolados). dt en segundos. */
  update(f, x, y, frame, dt, freezeAura) {
    const rate = this.sample(f, frame);
    const k = 1 - Math.exp(-dt * rate), c = this.cur, t = this.tgt;
    for (let i = 0; i < N; i++) c[i] += (t[i] - c[i]) * k;
    const s = this.s, D = Math.PI / 180;
    // impacto (solo visual): aplasta un poco y empuja hacia atrás, se recupera en ~0,2 s
    if (this.imp > 0.001) this.imp *= Math.exp(-dt * 11); else this.imp = 0;
    const im = this.imp;
    this.root.position.set(x - f.facing * im * 0.06 + this.shakeX, y, 0);
    this.root.scale.set(f.facing * (1 + im * 0.06), 1 - im * 0.07, 1 + im * 0.04); this.root.rotation.y = -0.32 * f.facing;
    this.body.position.y = c[5] * s; this.body.rotation.z = c[4] * D;
    const hip = c[0] * s, lean = c[1] * D;
    this.pelvis.position.y = hip;
    this.spine.rotation.z = -lean; this.spine.rotation.y = c[2] * D;
    this.head.rotation.z = -c[3] * D;
    // hombro en el plano lateral
    const shX = Math.sin(lean) * this.T * 0.92, shY = hip + Math.cos(lean) * this.T * 0.92;
    ik(this.armF, shX, shY, c[6] * s, c[7] * s, this.UA, this.FA, -1, lean);
    ik(this.armB, shX, shY, c[8] * s, c[9] * s, this.UA, this.FA, -1, lean);
    ik(this.legF, 0, hip - 0.04 * s, c[10] * s, c[11] * s + 0.035 * s, this.TH, this.SH, 1, 0);
    ik(this.legB, 0, hip - 0.04 * s, c[12] * s, c[13] * s + 0.035 * s, this.TH, this.SH, 1, 0);
    // sombra, destello, aura
    this.blob.position.x = x; const bs = Math.max(0.35, 1 - y * 0.35) * 0.95 * s; this.blob.scale.set(bs * 1.3, bs, 1);
    const fl = f.flash > 0;
    if (fl !== this.flashOn) { this.flashOn = fl; for (const m of this.mats) m.emissive.setRGB(fl ? 0.7 : 0, fl ? 0.7 : 0, fl ? 0.7 : 0); }
    const full = f.meter >= 1000;
    const a = freezeAura ? 0.95 : full ? 0.28 + 0.12 * Math.sin(frame * 0.2) : 0;
    if (Math.abs(this.aura.material.opacity - a) > 0.01) this.aura.material.opacity = a;
  }
}

// IK de 2 huesos en el plano lateral. bend: -1 codo hacia abajo/atrás, +1 rodilla hacia delante.
function ik(limb, bx, by, tx, ty, a, b, bend, parentRot) {
  let dx = tx - bx, dy = ty - by, d = Math.hypot(dx, dy);
  d = Math.min(Math.max(d, Math.abs(a - b) + 1e-3, 1e-3), a + b - 1e-3);
  const phi = Math.atan2(dy, dx);
  const cosA = Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d)));
  const up = phi + bend * Math.acos(cosA);
  const ex = bx + a * Math.cos(up), ey = by + a * Math.sin(up);
  const lo = Math.atan2(by + Math.sin(phi) * d - ey, bx + Math.cos(phi) * d - ex);
  const thU = up + Math.PI / 2, thL = lo + Math.PI / 2;
  limb.j.rotation.z = thU + parentRot;
  limb.k.rotation.z = thL - thU;
}
