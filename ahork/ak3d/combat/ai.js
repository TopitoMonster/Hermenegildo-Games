// CPU determinista: decide con el aleatorio del propio estado (state.rng), así que una partida contra
// la CPU también se puede repetir frame a frame. Devuelve los mismos bits que un mando.
import { BTN } from './commands.js';
import { rnd } from '../core/rng.js';
import { canAct } from './sim.js';

export const AI_LEVELS = {
  1: { react: 22, block: 0.2, aa: 0.1, aggr: 0.3, wait: [24, 50], combo: 0.1 },
  2: { react: 14, block: 0.5, aa: 0.35, aggr: 0.5, wait: [14, 36], combo: 0.35 },
  3: { react: 9, block: 0.72, aa: 0.6, aggr: 0.62, wait: [8, 24], combo: 0.6 },
  4: { react: 5, block: 0.88, aa: 0.85, aggr: 0.72, wait: [4, 14], combo: 0.8 },
};

export function aiInput(s, ctx, side, level = 2) {
  const L = { ...AI_LEVELS[level] || AI_LEVELS[2], ...(ctx.fighters[side].ai || {}) };
  const mem = s.ai[side], me = s.f[side], op = s.f[1 - side];
  if (s.phase !== 'fight') { mem.plan.length = 0; return 0; }
  const F = me.facing > 0 ? BTN.R : BTN.L, B = me.facing > 0 ? BTN.L : BTN.R;
  const { U, D, P, K, S } = BTN;
  if (mem.plan.length) { const v = mem.plan.shift(); return v === -1 ? 0 : v; }
  const dx = Math.abs(op.x - me.x);

  // en guardia mientras dura el bloqueo
  if (me.state === 'blockstun') return B | (me.crouchBlock ? D : 0);
  if (!canAct(me) && me.state !== 'jump') return 0;

  // ¿amenaza? (golpe del rival o proyectil que viene)
  const om = op.state === 'attack' ? ctx.moves.get(op.move) : null;
  const threat = (om && om.damage > 0 && dx < om.hitbox[1] * 1.4 + 80) || s.proj.some(p => p.on && p.side !== side && Math.abs(p.x - me.x) < 260 && Math.sign(me.x - p.x) === Math.sign(p.vx));
  if (threat && !me.air) {
    const key = om ? op.move + ':' + (s.frame - op.mt) : 'p' + (s.frame >> 4);
    if (mem.seen !== key) { mem.seen = key; mem.blockUntil = rnd(s) < L.block ? s.frame + 30 : 0; mem.reactAt = s.frame + L.react; }
    if (mem.blockUntil > s.frame && s.frame >= mem.reactAt) return B | (om && om.guard === 'low' ? D : 0);
  }
  // antiaéreo
  if (op.air && op.vy < 2 && dx < 190 && !me.air && canAct(me)) {
    if (mem.lastJ !== op.st - s.frame) {
      mem.lastJ = op.st - s.frame;
      if (rnd(s) < L.aa) return plan(mem, [D | S]);
    }
  }
  if (mem.holdT > 0) { mem.holdT--; return mem.hold === 1 ? F : mem.hold === -1 ? B : mem.hold === 2 ? D : 0; }
  if (mem.wait > 0) { mem.wait--; return 0; }
  mem.wait = Math.round(L.wait[0] + rnd(s) * (L.wait[1] - L.wait[0]));
  const r = rnd(s), full = me.meter >= 1000;
  if (full && dx < 330 && r < 0.35) return plan(mem, [S]);
  if (dx > 380) {
    if (r < 0.3 && ctx.fighters[side].slots.special === 'fireball') return plan(mem, [S]);
    if (r < 0.45 * (1 + L.aggr)) { mem.hold = 1; mem.holdT = 20 + (rnd(s) * 30 | 0); return F; }
    if (r < 0.85) return plan(mem, [U | F, U | F]);
    return 0;
  }
  if (dx > 190) {
    if (r < 0.25 * L.aggr + 0.15) return plan(mem, [F, 0, 0, F]);             // dash
    if (r < 0.45) return plan(mem, [F | S]);                                  // embestida
    if (r < 0.75) { mem.hold = 1; mem.holdT = 12 + (rnd(s) * 20 | 0); return F; }
    if (r < 0.88) return plan(mem, [U | F, U | F]);
    mem.hold = -1; mem.holdT = 14; return B;
  }
  // cuerpo a cuerpo
  if (r < L.combo * 0.6) return plan(mem, [P, -1, -1, -1, -1, P, -1, -1, -1, -1, S]);     // directo, directo, especial
  if (r < 0.35) return plan(mem, [P]);
  if (r < 0.55) return plan(mem, [K]);
  if (r < 0.68) return plan(mem, [D, D | K]);
  if (r < 0.76) return plan(mem, [D, D | P]);
  if (r < 0.86) { mem.hold = -1; mem.holdT = 16; return B; }
  return plan(mem, [U, U]);
}
function plan(mem, seq) { mem.plan.length = 0; for (let i = 1; i < seq.length; i++) mem.plan.push(seq[i]); return seq[0] === -1 ? 0 : seq[0]; }
