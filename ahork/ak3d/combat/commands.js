// Lectura de comandos: botones con búfer, direcciones en notación numérica relativa a donde mira el
// luchador, movimientos de joystick (236, 623, 214...) y dobles toques (66 / 44).
// Todo es determinista y sin reservar memoria por frame.
export const BTN = Object.freeze({ U: 1, D: 2, L: 4, R: 8, P: 16, K: 32, S: 64 });
export const BUTTONS = ['P', 'K', 'S'];
export const BUFFER = 8;          // frames que un botón pulsado "espera" a poder salir
export const HIST = 32;           // frames de historial de direcciones
export const MOTION_WINDOW = 18;  // frames para completar un 236 / 623...

/** 1..9 (notación numérica) relativa a donde mira: 6 = delante, 4 = atrás, 2 = abajo, 8 = arriba. */
export function digitOf(bits, facing) {
  const l = bits & BTN.L, r = bits & BTN.R, u = bits & BTN.U, d = bits & BTN.D;
  const h = (r && !l ? 1 : l && !r ? -1 : 0) * facing;
  const v = u && !d ? 1 : d && !u ? -1 : 0;
  return 5 + h + v * 3;
}
export const isDown = g => g === 1 || g === 2 || g === 3;
export const isUp = g => g === 7 || g === 8 || g === 9;
export const isBack = g => g === 1 || g === 4 || g === 7;
const DIAG = { 1: [2, 4], 3: [2, 6], 7: [8, 4], 9: [8, 6] };
const isDiag = g => g === 1 || g === 3 || g === 7 || g === 9;
function holdMatch(g, want) { return g === want || (!isDiag(want) && DIAG[g] && DIAG[g].includes(want)); }

/** Convierte '236P' → { motion:[2,3,6], buttons:['P'] }, '6S' → { hold:6 }, '66' → { tap:6 } */
export function parseInput(str) {
  const m = /^([1-9]*)([PKS]*)$/.exec(String(str).toUpperCase());
  if (!m) return null;
  const digits = m[1].split('').map(Number), buttons = m[2].split('');
  const out = { motion: null, hold: 0, tap: 0, buttons, mask: 0 };
  for (const b of buttons) out.mask |= BTN[b];
  if (!buttons.length) { if (digits.length === 2 && digits[0] === digits[1]) out.tap = digits[0]; else return null; }
  else if (digits.length >= 2) out.motion = digits;
  else if (digits.length === 1) out.hold = digits[0];
  return out;
}

/** Compila los comandos de un luchador: los propios primero, luego los del moveset; resuelve $slots. */
export function compileCommands(def, Movesets, Moves) {
  const base = (Movesets.get(def.moveset) || Movesets.get('base') || { commands: [] }).commands;
  const out = [];
  for (const c of [...(def.commands || []), ...base]) {
    const p = parseInput(c.input); if (!p) { console.warn('[ak3d] comando inválido', c.input); continue; }
    let move = c.move;
    if (move[0] === '$') { move = def.slots && def.slots[move.slice(1)]; if (!move) continue; }
    if (move[0] !== '@' && !Moves.has(move)) { console.warn(`[ak3d] ${def.id}: movimiento "${move}" no existe`); continue; }
    out.push({ ...p, input: c.input, stance: c.stance || 'any', meter: c.meter || 0, move, kind: move[0] === '@' ? 'move' : Moves.get(move).kind });
  }
  return out;
}

/** Lee la entrada de este frame: flancos, búfer e historial. frozen = parón (no envejece el búfer). */
export function readInput(f, bits, frozen) {
  const pressed = bits & ~f.prev;
  f.prev = bits; f.held = bits;
  for (let i = 0; i < 3; i++) {
    const b = 16 << i;                       // P=16 K=32 S=64
    if (pressed & b) f.buf[i] = BUFFER; else if (!frozen && f.buf[i] > 0) f.buf[i]--;
  }
  if (!frozen) { f.hi = (f.hi + 1) % HIST; f.hist[f.hi] = digitOf(bits, f.facing); }
}
const bufOK = (f, mask) => (!(mask & 16) || f.buf[0] > 0) && (!(mask & 32) || f.buf[1] > 0) && (!(mask & 64) || f.buf[2] > 0);
export function consume(f, mask) { if (mask & 16) f.buf[0] = 0; if (mask & 32) f.buf[1] = 0; if (mask & 64) f.buf[2] = 0; }

function matchMotion(f, seq) {
  let j = seq.length - 1;
  for (let k = 0; k < MOTION_WINDOW && j >= 0; k++) {
    const g = f.hist[(f.hi - k + HIST) % HIST];
    if (g === seq[j]) j--;
    else if (isDiag(seq[j]) && j > 0 && g === seq[j - 1]) j -= 2;     // la diagonal es opcional (táctil)
  }
  return j < 0;
}
function matchTap(f, dir) {
  const H = f.hist, cur = H[f.hi], prev = H[(f.hi - 1 + HIST) % HIST];
  if (cur !== dir || prev === dir) return false;
  let gap = false;
  for (let k = 1; k < 14; k++) {
    const g = H[(f.hi - k + HIST) % HIST];
    if (g !== dir) gap = true; else if (gap) return true;
  }
  return false;
}

/** Devuelve el primer comando que encaja (o null). stanceNow: 'stand' | 'crouch' | 'air'. */
export function findCommand(f, cmds, stanceNow, kinds) {
  const g = f.hist[f.hi];
  for (let i = 0; i < cmds.length; i++) {
    const c = cmds[i];
    if (c.stance !== 'any') {
      if (c.stance === 'ground') { if (stanceNow === 'air') continue; }
      else if (c.stance !== stanceNow) continue;
    }
    if (kinds && !kinds.includes(c.kind)) continue;
    if (c.meter && f.meter < c.meter) continue;
    if (c.mask && !bufOK(f, c.mask)) continue;
    if (c.hold && !holdMatch(g, c.hold)) continue;
    if (c.motion && !matchMotion(f, c.motion)) continue;
    if (c.tap && !matchTap(f, c.tap)) continue;
    return c;
  }
  return null;
}
