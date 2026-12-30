// DIRECTOR DE SENSACIONES ("game feel", fase 3). Escucha los eventos del combate DESPUÉS de cada paso de la
// simulación y los convierte en: efectos del pool, temblor/zoom de cámara, reacción del modelo, sonido reactivo,
// vibración y avisos del HUD. Todo sale de datos (data/effects.js → Feel/Effects/Sounds), así que un golpe o
// luchador nuevo se siente bien sin escribir código.
// Aislamiento: cada canal (vfx, camera, audio, hud, rumble) pasa por guard.run(): si uno falla, se apaga solo
// y el combate (que ya ha avanzado su frame antes de llegar aquí) no se entera.
// El hitstop (parón del impacto) lo hace la SIMULACIÓN (determinista); aquí solo se "vende" visualmente:
// el que recibe tiembla en el sitio mientras dura el parón, como en los juegos de lucha clásicos.
import { Feel, Moves } from '../core/content.js';

export class FeelDirector {
  constructor({ vfx, camera, audio, hud, bridge, guard, rigs, fighters }) {
    Object.assign(this, { vfx, camera, audio, hud, bridge, guard }); this.rigs = rigs; this.fighters = fighters;
    this.reset();
  }
  reset() {
    this.prevState = ['', '']; this.prevMeter = [0, 0]; this.firstHit = false; this.shakeSide = -1; this.koFocusX = null; this.koT = 0;
    this._v = null;
  }
  setFighters(defs) { this.fighters = defs; this.reset(); }
  tint(side) { const r = this.rigs()[side], d = this.fighters[side]; return (d.vfx && d.vfx.tint) || (r && r.look.aura) || '#ffd23a'; }
  trailColor(side) { const r = this.rigs()[side], d = this.fighters[side]; return (d.vfx && d.vfx.trail) || (r && r.look.aura) || '#ffffff'; }
  pan(xm) { return Math.max(-0.8, Math.min(0.8, (xm - this.camera.x) / 4)); }

  /** Perfil del impacto: el del movimiento si lo define; si no, por daño. */
  hitFeel(e) {
    const m = Moves.get(e.move);
    if (m && m.feel) return Feel.get(m.feel);
    if (e.kind === 'super' || (m && m.kind === 'super')) return Feel.get('super');
    const heavy = e.damage >= 85 || (m && (m.knockdown || m.launch));
    return Feel.get(heavy ? 'heavy' : e.damage >= 55 ? 'medium' : 'light');
  }
  /** Dispara un perfil de Feel completo. */
  fire(F, { x, y, side = 0, dir = 0, color, scale = 1, intensity = 1, vfxId = null, pitch = 1, rumble = true } = {}) {
    if (!F) return;
    const G = this.guard;
    G.run('vfx', () => { const id = vfxId || F.vfx; if (id) this.vfx.spawn(id, { x, y, dir, color, scale, intensity }); });
    G.run('camera', () => { if (F.shake || F.kick || F.roll) this.camera.addTrauma(F.shake * intensity, dir, F.kick, F.roll); });
    G.run('audio', () => {
      if (F.host) this.audio.host(F.host[0], (F.host[1] || 1) * Math.min(1.6, intensity));
      for (const id of F.synth || []) this.audio.play(id, { gain: Math.min(1.5, 0.7 + 0.3 * intensity), pitch: pitch * (0.97 + Math.random() * 0.06), pan: this.pan(x) });
    });
    if (rumble && F.vib) G.run('rumble', () => this.bridge.vibrate(Math.round(F.vib * Math.min(1.5, intensity))));
  }
  onEvent(e, s) {
    const f = s.f;
    switch (e.type) {
      case 'onRoundStart': this.firstHit = false; this.koFocusX = null; break;
      case 'onHit': {
        const x = e.x / 100, y = e.y / 100, dir = f[e.attacker].facing, d = this.fighters[e.attacker];
        const F = this.hitFeel(e), m = Moves.get(e.move);
        const intensity = Math.min(2, 0.75 + e.damage / 110 + (e.counter ? 0.25 : 0));
        const vfxId = (m && m.vfx) || (d.vfx && d.vfx.hit) || null;
        const me = e.attacker === 0 || e.defender === 0;
        this.fire(F, { x, y, side: e.attacker, dir, color: this.tint(e.attacker), intensity, vfxId, pitch: 1 + Math.min(0.25, (e.combo - 1) * 0.025), rumble: me });
        if (e.counter) this.fire(Feel.get('counter'), { x, y, dir, color: '#ff3a3a', rumble: me });
        this.guard.run('rig', () => { const r = this.rigs()[e.defender]; if (r) r.impulse(F.impulse || 0.4); });
        this.shakeSide = e.defender;
        this.guard.run('hud', () => {
          if (e.counter) this.hud.tag(e.attacker, '¡CONTRA!', 'counter');
          else if (!this.firstHit) this.hud.tag(e.attacker, 'PRIMER GOLPE', 'first');
        });
        this.firstHit = true;
        break;
      }
      case 'onBlock': {
        const x = e.x / 100, y = e.y / 100, dir = f[e.attacker].facing, d = this.fighters[e.defender];
        this.fire(Feel.get('block'), { x, y, dir, vfxId: d.vfx && d.vfx.block, intensity: 0.8 + (e.chip || 0) / 40, rumble: e.defender === 0 });
        this.guard.run('rig', () => { const r = this.rigs()[e.defender]; if (r) r.impulse(0.15); });
        this.shakeSide = e.defender;
        break;
      }
      case 'onClash': this.fire(Feel.get('clash'), { x: e.x / 100, y: e.y / 100 }); break;
      case 'onSpecial': {
        if (e.kind === 'super') break;                         // la súper tiene su propio evento
        const r = f[e.side], d = this.fighters[e.side];
        this.fire(Feel.get('special'), { x: r.x / 100, y: r.y / 100 + 1.1, dir: r.facing, color: this.tint(e.side), vfxId: d.vfx && d.vfx.special, rumble: false });
        break;
      }
      case 'onSuper': {
        const r = f[e.side];
        this.fire(Feel.get('superStart'), { x: r.x / 100, y: r.y / 100 + 1.0, dir: r.facing, color: this.tint(e.side), rumble: e.side === 0 });
        break;
      }
      case 'onKO': {
        const L = e.loser >= 0 ? f[e.loser] : f[1];
        this.fire(Feel.get('ko'), { x: L.x / 100, y: L.y / 100 + 1.1, dir: e.winner >= 0 ? f[e.winner].facing : 1, color: e.winner >= 0 ? this.tint(e.winner) : '#ffffff' });
        this.koFocusX = L.x / 100; this.koT = 1;
        break;
      }
    }
  }
  /** Una vez por frame dibujado: estelas, polvo, temblor del que recibe durante el parón, aviso de súper lista. */
  frame(s, dt) {
    const rigs = this.rigs(), G = this.guard;
    for (let i = 0; i < 2; i++) {
      const f = s.f[i], r = rigs[i]; if (!r) continue;
      // temblor en el sitio durante el hitstop (solo el que recibe)
      r.shakeX = s.hitstop > 0 && this.shakeSide === i ? Math.sin(s.hitstop * 2.4) * 0.035 * Math.min(1, s.hitstop / 6) : 0;
      if (this.vfx.trails) G.run('vfx', () => {
        const tip = s.hitstop > 0 ? null : r.trailTip(f); if (tip) this.vfx.spawn('trail', { x: tip.x, y: tip.y, z: tip.z, color: this.trailColor(i) });
      });
      if (f.state !== this.prevState[i]) {
        const st = f.state;
        if (st === 'dash' || st === 'backdash') G.run('vfx', () => this.vfx.spawn('dash_dust', { x: f.x / 100, y: 0.05, dir: st === 'dash' ? f.facing : -f.facing }));
        else if (st === 'land') G.run('vfx', () => this.vfx.spawn('land_dust', { x: f.x / 100, y: 0.04 }));
        this.prevState[i] = st;
      }
      if (f.meter >= 1000 && this.prevMeter[i] < 1000) G.run('hud', () => { this.hud.tag(i, 'SÚPER LISTA', 'super'); if (i === 0) this.audio.play('shield', { gain: 0.6, pitch: 1.5 }); });
      this.prevMeter[i] = f.meter;
    }
    if (this.koT > 0) { this.koT = s.hitstop > 0 ? 1 : this.koT - dt * 1.5; if (this.koT <= 0) this.koFocusX = null; }
  }
  /** Acercamiento de cámara al K.O. (0..1) */
  koFocus() { return this.koFocusX == null ? null : { x: this.koFocusX, k: Math.min(1, this.koT) * 0.55 }; }
}
