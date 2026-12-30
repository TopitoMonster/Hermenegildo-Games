// Proyectiles y cajas de depuración con POOLS: todo se crea al empezar y en el bucle solo se reutiliza.
// Nunca se crea ni destruye nada pesado dentro de requestAnimationFrame. (Las partículas: renderer/vfx.js)
import * as THREE from '../lib/three.js';
import { glowTex } from './materials.js';
import { Projectiles } from '../core/content.js';

const WHITE = new THREE.Color('#ffffff');


export class FX {
  // Fase 3: las chispas/anillos ya no viven aquí: los pinta el gestor central (renderer/vfx.js) desde su pool.
  // FX conserva los proyectiles (uno por hueco de la simulación) y las cajas de depuración.
  constructor(scene, quality, vfx = null) {
    this.scene = scene; this.vfx = vfx; this._trailT = 0;
    // proyectiles (uno por hueco de la simulación)
    this.proj = [];
    const core = this.core = new THREE.SphereGeometry(0.2, 12, 8);
    for (let k = 0; k < 8; k++) {
      const g = new THREE.Group();
      const m = new THREE.Mesh(core, new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      glow.scale.set(1.1, 1.1, 1); g.add(m, glow); g.visible = false; scene.add(g);
      this.proj.push({ g, m, glow, id: '', col: '#ffffff', sc: 1 });
    }
    this.debug = null;
  }
  /** Compatibilidad con la fase 2: spawn(x, y, kind, color) → efecto del pool. */
  spawn(x, y, kind, color) { if (this.vfx) this.vfx.spawn(kind === 'super' ? 'hit_super' : kind === 'block' ? 'block' : 'hit_medium', { x, y, color }); }
  /** Muestra todo una vez para que la GPU compile sus shaders ANTES del combate (sin tirones en el primer golpe). */
  prewarm(on) { for (const v of this.proj) v.g.visible = on; }
  syncProjectiles(state, fighters, t) {
    this._trailT ^= 1;
    for (let k = 0; k < 8; k++) {
      const p = state.proj[k], v = this.proj[k];
      if (!p.on) { if (v.g.visible) v.g.visible = false; continue; }
      if (v.id !== p.id + p.side) {
        v.id = p.id + p.side; const P = Projectiles.get(p.id), vis = (P && P.visual) || {}, sc = vis.scale || 1;
        const col = vis.color === 'aura' || !vis.color ? fighters[p.side].look.aura : vis.color;
        v.m.material.color.set(col).lerp(WHITE, 0.45); v.glow.material.color.set(col);
        v.g.scale.setScalar(sc); v.col = col; v.sc = sc;
      }
      v.g.position.set(p.x / 100, p.y / 100, 0.1); v.g.visible = true;
      if (this.vfx && this.vfx.trails && (k + this._trailT) % 2 === 0) this.vfx.spawn('proj_trail', { x: p.x / 100 - Math.sign(p.vx) * 0.15 * v.sc, y: p.y / 100, z: 0.05, color: v.col, scale: v.sc });
      v.glow.material.rotation = t * 3; const pul = 1.05 + Math.sin(t * 25) * 0.12; v.glow.scale.set(pul * 1.1, pul * 1.1, 1);
    }
  }
  // ---- cajas de golpe (depuración / entrenamiento) ----
  enableDebug(on) {
    if (on && !this.debug) {
      const box = new THREE.BoxGeometry(1, 1, 0.02), geo = this.debugGeo = new THREE.EdgesGeometry(box); box.dispose();
      const mk = c => { const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: c, depthTest: false, transparent: true })); l.renderOrder = 20; l.visible = false; this.scene.add(l); return l; };
      this.debug = { hurt: [mk('#3cff6a'), mk('#3cff6a')], hit: [mk('#ff3a3a'), mk('#ff3a3a')], proj: Array.from({ length: 8 }, () => mk('#ffd23a')) };
    }
    if (this.debug) for (const g of Object.values(this.debug)) for (const l of g) l.visible = false;
    this.debugOn = on;
  }
  syncDebug(boxes) {
    if (!this.debugOn || !this.debug) return;
    const put = (l, b) => { if (!b) { l.visible = false; return; } l.visible = true; l.position.set((b.x1 + b.x2) / 200, (b.y1 + b.y2) / 200, 0.5); l.scale.set(Math.max(0.01, (b.x2 - b.x1) / 100), Math.max(0.01, (b.y2 - b.y1) / 100), 1); };
    for (let i = 0; i < 2; i++) { put(this.debug.hurt[i], boxes.hurt[i]); put(this.debug.hit[i], boxes.hit[i]); }
    for (let k = 0; k < 8; k++) put(this.debug.proj[k], boxes.proj[k]);
  }
  dispose() {
    for (const v of this.proj) { v.g.removeFromParent(); v.m.material.dispose(); v.glow.material.dispose(); }
    if (this.debug) for (const g of Object.values(this.debug)) for (const l of g) { l.removeFromParent(); l.material.dispose(); }
    this.core.dispose(); if (this.debugGeo) this.debugGeo.dispose();     // fase 4: también las geometrías
    this.debug = null; this.proj = [];
  }
}
