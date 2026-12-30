// Bus de eventos / hooks. La simulación NO llama a nadie: deja eventos en una cola y el juego los reparte
// después de cada paso. Así un listener lento o roto nunca altera el combate (determinismo intacto).
export const HOOKS = Object.freeze([
  'onRoundStart',   // { round }
  'onHit',          // { attacker, defender, move, damage, combo, counter, x, y }
  'onBlock',        // { attacker, defender, move, chip, x, y }
  'onSpecial',      // { side, move }   (especiales y súper al empezar)
  'onSuper',        // { side, move }   (solo súper)
  'onProjectile',   // { side, projectile }
  'onKO',           // { winner, loser, round }
  'onTimeUp',       // { round }
  'onRoundEnd',     // { round, winner (-1 empate), reason: 'ko'|'time' }
  'onMatchEnd',     // { winner, wins:[a,b] }
]);

export class EventBus {
  constructor() { this.h = new Map(); }
  on(name, fn) {
    if (!this.h.has(name)) this.h.set(name, []);
    this.h.get(name).push(fn);
    return () => this.off(name, fn);
  }
  once(name, fn) { const off = this.on(name, p => { off(); fn(p); }); return off; }
  off(name, fn) { const a = this.h.get(name); if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } }
  emit(name, payload) {
    const a = this.h.get(name); if (!a || !a.length) return;
    for (const fn of a.slice()) { try { fn(payload); } catch (e) { console.error(`[ak3d] hook ${name}`, e); } }
  }
  clear() { this.h.clear(); }
}
