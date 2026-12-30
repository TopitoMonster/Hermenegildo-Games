// SIMULACIÓN DE COMBATE DETERMINISTA
// - step(state, ctx, inputs) avanza 1 frame (1/60 s). Sin DOM, sin Three, sin Date ni Math.random:
//   con el mismo estado inicial y las mismas entradas, el resultado es SIEMPRE idéntico (repeticiones,
//   online con rollback en una fase futura, tests automáticos).
// - El estado es un objeto plano (se puede copiar con structuredClone / JSON → snapshot()/restore()).
// - No llama a nadie: deja eventos en state.events (onHit, onBlock, onKO...) que el juego reparte después.
// Unidades: cm y frames. x = posición horizontal, y = altura de los pies.
import { readInput, findCommand, consume, digitOf, isDown, isUp, isBack, compileCommands, HIST } from './commands.js';
import { rnd } from '../core/rng.js';

export const INTRO_T = 80, ROUND_END_T = 160, MAX_SEP = 760, JUGGLE_MAX = 4;
const ACTIONABLE = { idle: 1, walkF: 1, walkB: 1, crouch: 1 };
const RESET_COMBO = { idle: 1, walkF: 1, walkB: 1, crouch: 1, jump: 1, land: 1, jumpsquat: 1, dash: 1, backdash: 1, attack: 1 };
const BLOCKABLE = { idle: 1, walkF: 1, walkB: 1, crouch: 1, blockstun: 1 };
const NO_HURT = { down: 1, getup: 1, ko: 1, intro: 1, win: 1 };

/** Prepara todo lo que la simulación necesita leer (definiciones congeladas). */
export function buildContext(C, { p1, p2, mode, stage }) {
  const fighters = [C.Fighters.require(p1), C.Fighters.require(p2)];
  const modeDef = C.Modes.require(mode), stageDef = C.Stages.require(stage);
  return {
    fighters, mode: modeDef, stage: stageDef, moves: C.Moves, projectiles: C.Projectiles,
    commands: fighters.map(d => compileCommands(d, C.Movesets, C.Moves)),
    mechanics: modeDef.mechanics.map(id => C.Mechanics.get(id)).filter(Boolean),
  };
}

function mkFighter(side, def) {
  return {
    side, hpMax: def.stats.hp, hp: def.stats.hp, meter: 0, wins: 0,
    x: side ? 170 : -170, y: 0, vx: 0, vy: 0, air: false, facing: side ? -1 : 1, pushX: 0,
    state: 'intro', st: 0, move: null, mt: 0, hitsDone: 0, connected: false, airAttacked: false,
    stun: 0, combo: 0, comboDmg: 0, juggle: 0, kd: false, inv: 0, invMove: false, landLag: 0, jumpDir: 0,
    crouchHit: false, crouchBlock: false, hitConfirm: false, motionOn: false, refillT: 0, flash: 0, lastHit: '', maxCombo: 0, dmgDone: 0,
    held: 0, prev: 0, buf: [0, 0, 0], hist: new Array(HIST).fill(5), hi: 0,
  };
}

export function createState(ctx, seed = 1) {
  const s = {
    v: 1, frame: 0, seed: seed >>> 0, rng: seed >>> 0,
    phase: 'intro', phaseT: 0, round: 1, timerMax: ctx.mode.timer * 60, timer: ctx.mode.timer * 60,
    hitstop: 0, freeze: 0, freezeOwner: -1, bounds: ctx.stage.bounds.slice(), roundsToWin: ctx.mode.rounds,
    roundWinner: -1, winner: -1, over: false, endReason: '',
    f: [mkFighter(0, ctx.fighters[0]), mkFighter(1, ctx.fighters[1])],
    proj: Array.from({ length: 8 }, () => ({ on: false, side: 0, id: '', x: 0, y: 0, vx: 0, w: 0, h: 0, life: 0, hitsDone: 0, cd: 0, t: 0 })),
    ai: [{ plan: [], wait: 20, hold: 0, holdT: 0, seen: -1, blockUntil: 0, lastJ: -1 }, { plan: [], wait: 20, hold: 0, holdT: 0, seen: -1, blockUntil: 0, lastJ: -1 }],
    events: [],
  };
  s.f[0].opp = 1; s.f[1].opp = 0;
  for (const m of ctx.mechanics) if (m.init) m.init(s, ctx);
  return s;
}
export const snapshot = s => JSON.stringify(s);
export const restore = str => JSON.parse(str);
/** Huella del estado (para comprobar determinismo / desincronías). */
export function hashState(s) {
  let h = 2166136261 >>> 0;
  const mix = v => { h ^= (v * 1000) | 0; h = Math.imul(h, 16777619) >>> 0; };
  mix(s.frame); mix(s.timer); mix(s.rng);
  for (const f of s.f) { mix(f.x); mix(f.y); mix(f.vx); mix(f.vy); mix(f.hp); mix(f.meter); mix(f.st); mix(f.mt); mix(f.facing); }
  for (const p of s.proj) if (p.on) { mix(p.x); mix(p.life); }
  return h >>> 0;
}

const emit = (s, type, data) => { s.events.push({ type, frame: s.frame, ...data }); };

function setState(f, st) {
  if (RESET_COMBO[st] && f.combo) { f.combo = 0; f.comboDmg = 0; f.juggle = 0; }
  f.state = st; f.st = 0;
  if (st !== 'attack') { f.move = null; f.invMove = false; }
}

/* ------------------------------ PASO ------------------------------ */
export function step(s, ctx, inputs) {
  s.events.length = 0;
  s.frame++;
  for (const m of ctx.mechanics) if (m.preStep) m.preStep(s, ctx, inputs);
  const frozen = s.hitstop > 0 || s.freeze > 0;
  for (let i = 0; i < 2; i++) readInput(s.f[i], inputs[i] | 0, frozen);
  for (const f of s.f) if (f.flash > 0) f.flash--;

  if (s.freeze > 0) { s.freeze--; return post(s, ctx); }       // súper: todo quieto menos el aura
  if (s.hitstop > 0) { s.hitstop--; return post(s, ctx); }       // impacto: parón de golpe

  if (s.phase === 'intro') {
    if (++s.phaseT === 1) emit(s, 'onRoundStart', { round: s.round });
    if (s.phaseT >= INTRO_T) { s.phase = 'fight'; s.phaseT = 0; for (const f of s.f) setState(f, 'idle'); }
  } else if (s.phase === 'fight') {
    if (s.timerMax > 0 && --s.timer <= 0) { s.timer = 0; timeUp(s); }
  } else if (s.phase === 'ko' || s.phase === 'time') {
    s.phaseT++;
    if (s.phaseT === 70) poseEnd(s);
    if (s.phaseT >= ROUND_END_T) endRound(s, ctx);
  } else if (s.phase === 'over') s.phaseT++;

  const control = s.phase === 'fight';
  for (const f of s.f) updateFighter(s, ctx, f, s.f[f.opp], control);
  updateProjectiles(s, ctx);
  separate(s, ctx);
  resolveHits(s, ctx);
  for (const f of s.f) faceOpponent(f, s.f[f.opp]);
  if (s.phase === 'fight') checkKO(s);
  return post(s, ctx);
}
function post(s, ctx) { for (const m of ctx.mechanics) if (m.postStep) m.postStep(s, ctx); return s; }

/* ------------------------------ LUCHADOR ------------------------------ */
function stanceOf(f) { return f.air ? 'air' : isDown(f.hist[f.hi]) ? 'crouch' : 'stand'; }

function tryCommands(s, ctx, f, kinds) {
  const c = findCommand(f, ctx.commands[f.side], stanceOf(f), kinds);
  if (!c) return false;
  if (c.move === '@dash' || c.move === '@backdash') { setState(f, c.move === '@dash' ? 'dash' : 'backdash'); return true; }
  const m = ctx.moves.get(c.move);
  if (m.stance === 'air' && f.airAttacked) return false;
  if (f.air !== (m.stance === 'air')) return false;
  consume(f, c.mask);
  startMove(s, ctx, f, c.move, m);
  return true;
}

function startMove(s, ctx, f, id, m) {
  if (m.cost) f.meter = Math.max(0, f.meter - m.cost);
  setState(f, 'attack');
  f.move = id; f.mt = 0; f.hitsDone = 0; f.connected = false;
  if (f.air) f.airAttacked = true; else f.vx = 0;
  if (m.kind !== 'normal') emit(s, 'onSpecial', { side: f.side, move: id, kind: m.kind });
  if (m.kind === 'super') emit(s, 'onSuper', { side: f.side, move: id });
  if (m.superFreeze) { s.freeze = m.superFreeze; s.freezeOwner = f.side; }
}

function updateFighter(s, ctx, f, o, control) {
  const S = ctx.fighters[f.side].stats;
  const g = f.hist[f.hi];
  f.st++;
  if (f.inv > 0) f.inv--;
  switch (f.state) {
    case 'intro': case 'win': case 'lose': case 'ko': f.vx *= 0.8; break;
    case 'idle': case 'walkF': case 'walkB': case 'crouch': {
      if (!control) { if (f.state !== 'idle') setState(f, 'idle'); f.vx = 0; break; }
      if (tryCommands(s, ctx, f, null)) break;
      if (isUp(g)) { setState(f, 'jumpsquat'); f.jumpDir = g === 9 ? 1 : g === 7 ? -1 : 0; f.vx = 0; }
      else if (isDown(g)) { if (f.state !== 'crouch') setState(f, 'crouch'); f.vx = 0; }
      else if (g === 6) { if (f.state !== 'walkF') setState(f, 'walkF'); f.vx = S.walk * f.facing; }
      else if (g === 4) { if (f.state !== 'walkB') setState(f, 'walkB'); f.vx = -S.back * f.facing; }
      else { if (f.state !== 'idle') setState(f, 'idle'); f.vx = 0; }
      break;
    }
    case 'jumpsquat':
      if (f.st >= 4) { f.air = true; f.airAttacked = false; f.vy = S.jump; f.vx = f.jumpDir * S.jumpX * f.facing; setState(f, 'jump'); }
      break;
    case 'jump':
      if (control && !f.airAttacked) tryCommands(s, ctx, f, null);
      break;
    case 'land':
      if (f.st >= f.landLag) { setState(f, 'idle'); if (control) tryCommands(s, ctx, f, null); }
      break;
    case 'dash': f.vx = f.facing * S.dash * Math.max(0, 1 - f.st / 16); if (f.st >= 16) setState(f, 'idle'); break;
    case 'backdash':
      f.inv = f.st < 6 ? 1 : 0; f.vx = -f.facing * S.dash * 0.9 * Math.max(0, 1 - f.st / 20);
      if (f.st >= 20) setState(f, 'idle'); break;
    case 'attack': advanceMove(s, ctx, f, control); break;
    case 'hitstun': case 'blockstun':
      if (--f.stun <= 0) setState(f, isDown(g) ? 'crouch' : 'idle');
      break;
    case 'down':
      f.vx *= 0.8;
      if (f.st >= 40) { setState(f, 'getup'); f.inv = 30; }
      break;
    case 'getup': if (f.st >= 26) { setState(f, 'idle'); f.inv = 4; } break;
  }
  // física
  if (f.pushX) { const d = f.pushX * 0.3; f.x += d; f.pushX -= d; if (Math.abs(f.pushX) < 0.5) f.pushX = 0; }
  if (f.air) {
    f.vy -= S.gravity; f.y += f.vy; f.x += f.vx;
    if (f.y <= 0) land(s, ctx, f);
  } else {
    f.x += f.vx;
    const moving = f.state === 'walkF' || f.state === 'walkB' || f.state === 'dash' || f.state === 'backdash' || (f.state === 'attack' && f.motionOn);
    if (!moving) { f.vx *= 0.82; if (Math.abs(f.vx) < 0.05) f.vx = 0; }
  }
}

function advanceMove(s, ctx, f, control) {
  const m = ctx.moves.get(f.move);
  f.mt++;
  f.motionOn = false;
  for (const seg of m.motion) {
    if (f.mt >= seg.from && f.mt < seg.to) {
      if (seg.vx != null) { f.vx = seg.vx * f.facing; f.motionOn = true; }
      if (seg.vy != null && f.mt === seg.from) { f.vy = seg.vy; f.air = true; }
    }
  }
  f.invMove = !!(m.invuln && f.mt >= m.invuln[0] && f.mt <= m.invuln[1]);
  if (m.projectile && f.mt === m.startup + 1) spawnProjectile(s, ctx, f, m.projectile);
  if (m.hits > 1 && m.hitEvery > 0 && f.mt > m.startup + 1 && (f.mt - m.startup - 1) % m.hitEvery === 0 && f.hitsDone < m.hits) f.connected = false;
  // cancelar en especial/súper si ha conectado
  if (control && f.hitConfirm && m.cancel.length && f.mt <= m.startup + m.active + 8 && tryCommands(s, ctx, f, m.cancel)) return;
  if (f.mt >= m.startup + m.active + m.recovery) {
    f.hitConfirm = false;
    if (f.air) setState(f, 'jump');
    else setState(f, isDown(f.hist[f.hi]) && m.stance === 'crouch' ? 'crouch' : 'idle');
  }
}

function land(s, ctx, f) {
  f.y = 0; f.vy = 0; f.air = false;
  if (f.state === 'airhit') {
    if (f.hp <= 0) setState(f, 'ko');
    else if (f.kd) { setState(f, 'down'); f.kd = false; }
    else { setState(f, 'land'); f.landLag = 6; }
    f.vx *= 0.4;
  } else if (f.state === 'attack') {
    const m = ctx.moves.get(f.move);
    f.landLag = m ? m.landLag : 4; setState(f, 'land'); f.vx = 0;
  } else if (f.state === 'jump') { f.landLag = 3; setState(f, 'land'); f.vx = 0; }
  else if (f.state === 'ko' || f.state === 'win' || f.state === 'lose') f.vx = 0;
  f.airAttacked = false;
}

function faceOpponent(f, o) {
  if (f.air) return;
  if (ACTIONABLE[f.state] || f.state === 'land' || f.state === 'jumpsquat' || f.state === 'intro') {
    const d = o.x - f.x; if (d > 1) f.facing = 1; else if (d < -1) f.facing = -1;
  }
}

/* ------------------------------ PROYECTILES ------------------------------ */
function spawnProjectile(s, ctx, f, id) {
  const P = ctx.projectiles.get(id); if (!P) return;
  const p = s.proj.find(q => !q.on); if (!p) return;
  const k = ctx.fighters[f.side].body.height;
  p.on = true; p.side = f.side; p.id = id; p.x = f.x + 60 * f.facing; p.y = f.y + P.y * k; p.vx = P.speed * f.facing;
  p.w = P.size[0] / 2; p.h = P.size[1] / 2; p.life = P.life; p.hitsDone = 0; p.cd = 0; p.t = 0;
  emit(s, 'onProjectile', { side: f.side, projectile: id });
}

function updateProjectiles(s, ctx) {
  const [l, r] = s.bounds;
  for (const p of s.proj) {
    if (!p.on) continue;
    p.x += p.vx; p.t++; if (p.cd > 0) p.cd--;
    if (--p.life <= 0 || p.x < l - 300 || p.x > r + 300) p.on = false;
  }
  // choque entre proyectiles: se anulan (el de más golpes pierde uno)
  for (let i = 0; i < s.proj.length; i++) {
    const a = s.proj[i]; if (!a.on) continue;
    for (let j = i + 1; j < s.proj.length; j++) {
      const b = s.proj[j]; if (!b.on || b.side === a.side) continue;
      if (Math.abs(a.x - b.x) < a.w + b.w && Math.abs(a.y - b.y) < a.h + b.h) {
        const ha = ctx.projectiles.get(a.id).hits - a.hitsDone, hb = ctx.projectiles.get(b.id).hits - b.hitsDone;
        if (ha <= 1) a.on = false; else a.hitsDone++;
        if (hb <= 1) b.on = false; else b.hitsDone++;
        emit(s, 'onClash', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      }
    }
  }
}

/* ------------------------------ COLISIONES ------------------------------ */
export function hurtbox(f, ctx, out) {
  const B = ctx.fighters[f.side].body, H = 175 * B.height, w = 28 * B.build;
  if (NO_HURT[f.state]) return null;
  let y2 = H, y1 = 0;
  const m = f.state === 'attack' ? ctx.moves.get(f.move) : null;
  if (f.air) { y1 = 10; y2 = H * 0.85; }
  else if (f.state === 'crouch' || (m && m.stance === 'crouch') || (f.state === 'blockstun' && f.crouchBlock) || (f.state === 'hitstun' && f.crouchHit)) y2 = H * 0.66;
  let x1 = -w, x2 = w;
  if (m && m.kind === 'normal' && f.mt > m.startup) x2 = Math.max(x2, m.hitbox[1] * 0.55); // brazo/pierna extendidos también reciben
  out.x1 = f.x + Math.min(x1 * f.facing, x2 * f.facing); out.x2 = f.x + Math.max(x1 * f.facing, x2 * f.facing);
  out.y1 = f.y + y1; out.y2 = f.y + y2;
  return out;
}
export function hitbox(f, ctx, out) {
  if (f.state !== 'attack') return null;
  const m = ctx.moves.get(f.move);
  if (!m || m.damage <= 0 || f.connected || f.mt <= m.startup || f.mt > m.startup + m.active) return null;
  const k = ctx.fighters[f.side].body.height, b = m.hitbox;
  const a = f.x + b[0] * k * f.facing, c = f.x + b[1] * k * f.facing;
  out.x1 = Math.min(a, c); out.x2 = Math.max(a, c); out.y1 = f.y + b[2] * k; out.y2 = f.y + b[3] * k;
  return out;
}
const overlap = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
const _hb = [{}, {}], _hu = [{}, {}], _pb = {};

function canBeHit(d) { return !(d.inv > 0 || d.invMove || NO_HURT[d.state] || (d.state === 'airhit' && d.juggle >= JUGGLE_MAX) || d.hp <= 0); }

function resolveHits(s, ctx) {
  const pend = [null, null];
  for (let i = 0; i < 2; i++) {
    const a = s.f[i], d = s.f[1 - i];
    if (!canBeHit(d)) continue;
    const hb = hitbox(a, ctx, _hb[i]); if (!hb) continue;
    const hu = hurtbox(d, ctx, _hu[i]); if (!hu || !overlap(hb, hu)) continue;
    pend[i] = ctx.moves.get(a.move);
  }
  for (let i = 0; i < 2; i++) if (pend[i]) {
    const a = s.f[i], d = s.f[1 - i], m = pend[i], hb = _hb[i], hu = _hu[i];
    const cx = (Math.max(hb.x1, hu.x1) + Math.min(hb.x2, hu.x2)) / 2, cy = (Math.max(hb.y1, hu.y1) + Math.min(hb.y2, hu.y2)) / 2;
    a.connected = true; a.hitConfirm = true;
    const final = a.hitsDone + 1 >= m.hits;
    a.hitsDone++;
    applyHit(s, ctx, a, d, m, a.move, cx, cy, final, a.x < d.x ? 1 : -1, false);
  }
  // proyectiles
  for (const p of s.proj) {
    if (!p.on || p.cd > 0) continue;
    const d = s.f[1 - p.side]; if (!canBeHit(d)) continue;
    const hu = hurtbox(d, ctx, _hu[0]); if (!hu) continue;
    _pb.x1 = p.x - p.w; _pb.x2 = p.x + p.w; _pb.y1 = p.y - p.h; _pb.y2 = p.y + p.h;
    if (!overlap(_pb, hu)) continue;
    const P = ctx.projectiles.get(p.id);
    p.hitsDone++; p.cd = P.hitEvery;
    applyHit(s, ctx, s.f[p.side], d, P, p.id, p.x + (p.vx > 0 ? p.w : -p.w) * 0.5, p.y, p.hitsDone >= P.hits, p.vx > 0 ? 1 : -1, true);
    if (p.hitsDone >= P.hits) p.on = false;
  }
}

function applyHit(s, ctx, a, d, src, id, cx, cy, final, dir, isProj) {
  const A = ctx.fighters[a.side].stats, D = ctx.fighters[d.side].stats;
  const g = d.hist[d.hi];
  let blocked = false;
  if (!d.air && BLOCKABLE[d.state] && isBack(g) && src.guard !== 'unblockable' && s.phase === 'fight') {
    const low = g === 1;
    blocked = src.guard === 'mid' || (src.guard === 'low' && low) || (src.guard === 'high' && !low);
  }
  if (blocked) {
    const chip = Math.round(src.chip * A.damage / D.defense);
    d.hp = Math.max(src.kind === 'super' ? 0 : 1, d.hp - chip);
    setState(d, 'blockstun'); d.stun = src.blockstun; d.crouchBlock = g === 1; d.vx = dir * src.knockback * 0.9 / D.weight;
    a.meter = Math.min(1000, a.meter + (src.meter >> 1)); d.meter = Math.min(1000, d.meter + ((src.meter / 3) | 0));
    s.hitstop = 6;
    if (!isProj && atWall(s, d)) a.pushX = -dir * src.knockback * 3;
    emit(s, 'onBlock', { attacker: a.side, defender: d.side, move: id, chip, x: cx, y: cy, proj: isProj });
    if (d.hp <= 0) checkKO(s);
    return;
  }
  const counter = !isProj && d.state === 'attack' && (() => { const dm = ctx.moves.get(d.move); return dm && d.mt <= dm.startup + dm.active; })();
  const prorate = Math.max(0.4, 1 - d.combo * 0.1);
  const dmg = Math.max(1, Math.round(src.damage * prorate * A.damage / D.defense * (counter ? 1.2 : 1)));
  d.hp = Math.max(0, d.hp - dmg);
  d.combo++; d.comboDmg += dmg; d.flash = 4; d.lastHit = id;
  a.maxCombo = Math.max(a.maxCombo, d.combo); a.dmgDone += dmg;
  a.meter = Math.min(1000, a.meter + src.meter); d.meter = Math.min(1000, d.meter + Math.round(src.meter * 0.6));
  const crouching = !d.air && isDown(g);
  if (d.hp <= 0) {
    setState(d, 'airhit'); d.air = true; d.vy = Math.max(9, src.launch || 0); d.vx = dir * 4; d.kd = true;
  } else if (d.air || (final && (src.launch || src.knockdown))) {
    const wasAir = d.air;
    setState(d, 'airhit'); d.air = true; d.juggle++;
    d.vy = final && src.launch ? src.launch : wasAir ? 7 : 6;
    d.vx = dir * Math.max(2, src.knockback * 0.6) / D.weight;
    d.kd = d.kd || (final && !!src.knockdown) || !!src.launch;
  } else {
    setState(d, 'hitstun'); d.stun = src.hitstun + (counter ? 4 : 0); d.crouchHit = crouching;
    d.vx = dir * src.knockback / D.weight;
  }
  s.hitstop = (src.hitstop || Math.min(16, 7 + ((dmg / 20) | 0))) + (counter ? 3 : 0);
  if (!isProj && atWall(s, d)) a.pushX = -dir * src.knockback * 3;
  emit(s, 'onHit', { attacker: a.side, defender: d.side, move: id, damage: dmg, combo: d.combo, counter, x: cx, y: cy, proj: isProj, kind: src.kind || 'special' });
}
const atWall = (s, f) => f.x <= s.bounds[0] + 30 || f.x >= s.bounds[1] - 30;

function separate(s, ctx) {
  const a = s.f[0], b = s.f[1];
  const wa = 26 * ctx.fighters[0].body.build, wb = 26 * ctx.fighters[1].body.build;
  const dx = b.x - a.x, need = wa + wb;
  if (Math.abs(dx) < need && Math.abs(a.y - b.y) < 140 && a.state !== 'down' && b.state !== 'down' && a.state !== 'ko' && b.state !== 'ko') {
    const dirv = dx !== 0 ? Math.sign(dx) : a.facing;
    const o = (need - Math.abs(dx)) / 2;
    a.x -= dirv * o; b.x += dirv * o;
  }
  const [l, r] = s.bounds;
  for (const f of s.f) { if (f.x < l) f.x = l; if (f.x > r) f.x = r; }
  // tras la pared, el que empuja se aparta
  if (Math.abs(b.x - a.x) < need - 0.5 && Math.abs(a.y - b.y) < 140) {
    const dirv = b.x >= a.x ? 1 : -1;
    if (a.x <= l || a.x >= r) b.x = a.x + dirv * need; else if (b.x <= l || b.x >= r) a.x = b.x - dirv * need;
  }
  // separación máxima (lo que cabe en cámara)
  const sep = Math.abs(b.x - a.x);
  if (sep > MAX_SEP) { const e = (sep - MAX_SEP) / 2, d = b.x > a.x ? 1 : -1; a.x += e * d; b.x -= e * d; }
}

/* ------------------------------ RONDAS ------------------------------ */
function checkKO(s) {
  if (s.phase !== 'fight') return;
  const [a, b] = s.f;
  if (a.hp > 0 && b.hp > 0) return;
  s.phase = 'ko'; s.phaseT = 0; s.endReason = 'ko';
  s.roundWinner = a.hp <= 0 && b.hp <= 0 ? -1 : a.hp <= 0 ? 1 : 0;
  s.hitstop = 36;
  emit(s, 'onKO', { winner: s.roundWinner, loser: s.roundWinner < 0 ? -1 : 1 - s.roundWinner, round: s.round });
}
function timeUp(s) {
  const [a, b] = s.f, ra = a.hp / a.hpMax, rb = b.hp / b.hpMax;
  s.phase = 'time'; s.phaseT = 0; s.endReason = 'time';
  s.roundWinner = ra === rb ? -1 : ra > rb ? 0 : 1;
  emit(s, 'onTimeUp', { round: s.round });
}
function poseEnd(s) {
  for (const f of s.f) {
    if (f.air || f.hp <= 0) continue;
    if (s.roundWinner === f.side) setState(f, 'win'); else if (s.endReason === 'time') setState(f, 'lose');
  }
}
function endRound(s, ctx) {
  const w = s.roundWinner;
  if (w >= 0) s.f[w].wins++; else { s.f[0].wins++; s.f[1].wins++; }
  emit(s, 'onRoundEnd', { round: s.round, winner: w, reason: s.endReason });
  const [a, b] = s.f, need = s.roundsToWin;
  if (a.wins >= need || b.wins >= need) {
    s.phase = 'over'; s.phaseT = 0; s.over = true;
    s.winner = a.wins >= need && b.wins >= need ? -1 : a.wins >= need ? 0 : 1;
    for (const f of s.f) if (f.hp > 0 && !f.air) setState(f, s.winner === f.side ? 'win' : 'lose');
    emit(s, 'onMatchEnd', { winner: s.winner, wins: [a.wins, b.wins] });
    return;
  }
  s.round++; s.phase = 'intro'; s.phaseT = 0; s.timer = s.timerMax; s.roundWinner = -1;
  for (const p of s.proj) p.on = false;
  for (const f of s.f) {
    Object.assign(f, { hp: f.hpMax, x: f.side ? 170 : -170, y: 0, vx: 0, vy: 0, air: false, facing: f.side ? -1 : 1, pushX: 0,
      move: null, stun: 0, combo: 0, comboDmg: 0, juggle: 0, kd: false, inv: 0, invMove: false, connected: false, hitConfirm: false });
    setState(f, 'intro');
  }
}

/** Para la CPU y herramientas: ¿puede actuar ya este luchador? */
export const canAct = f => !!ACTIONABLE[f.state];
export { rnd };
