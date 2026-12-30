// Animaciones por poses (data-driven). Cada pose se escribe en METROS para un luchador de 1,75 m
// mirando a la derecha, con el origen entre los pies. El rig resuelve brazos y piernas solo (IK):
//   hip  = altura de la cadera        lean = inclinación del tronco (grados, + = hacia delante)
//   twist = giro del tronco (grados)   head = cabeza (+ = mirar abajo)   roll = girar todo el cuerpo (tumbado = 88)
//   ly = elevar todo el cuerpo (m)     hF/hB = mano delantera/trasera [x, y]   fF/fB = pie delantero/trasero [x, y]
// Lo que no pongas se toma de la pose base (STANCE o la "base" de la animación).
// Tipos: loop (keys + period en frames) · clip (keys con f = frame) · strike (chamber → strike, va al ritmo del movimiento).
import { Anims } from '../core/content.js';

export const STANCE = { hip: 0.86, lean: 8, twist: 10, head: -4, roll: 0, ly: 0, hF: [0.30, 1.30], hB: [0.16, 1.24], fF: [0.22, 0], fB: [-0.22, 0] };
const CROUCH = { hip: 0.55, lean: 20, head: 4, hF: [0.34, 0.98], hB: [0.20, 0.92], fF: [0.30, 0], fB: [-0.26, 0] };
const JUMP = { hip: 0.95, lean: 0, hF: [0.25, 1.45], hB: [0.05, 1.40], fF: [0.20, 0.40], fB: [-0.10, 0.32] };
const DOWN = { roll: 88, ly: 0.14, hip: 0.92, lean: 0, twist: 0, head: 0, hF: [0.06, 0.95], hB: [-0.04, 0.95], fF: [0.08, 0], fB: [-0.06, 0] };

Anims.registerAll([
  { id: 'stance', type: 'clip', keys: [{ f: 0, pose: STANCE }] },
  { id: 'idle', type: 'loop', period: 70, keys: [STANCE, { hip: 0.84, lean: 9, hF: [0.30, 1.27], hB: [0.16, 1.21] }] },
  { id: 'intro', type: 'loop', period: 46, keys: [{ hip: 0.86, twist: 25 }, { hip: 0.80, twist: 25, hF: [0.26, 1.22] }] },
  { id: 'walkF', type: 'loop', period: 34, keys: [
    { fF: [0.28, 0], fB: [-0.18, 0] }, { hip: 0.88, fF: [0.22, 0.07], fB: [-0.24, 0] },
    { fF: [0.26, 0], fB: [-0.12, 0.06] }, { hip: 0.88, fF: [0.20, 0], fB: [-0.20, 0] }] },
  { id: 'walkB', type: 'loop', period: 38, keys: [
    { fF: [0.26, 0], fB: [-0.12, 0.06], lean: 2 }, { hip: 0.88, fF: [0.20, 0], fB: [-0.20, 0], lean: 2 },
    { fF: [0.28, 0], fB: [-0.18, 0], lean: 2 }, { hip: 0.88, fF: [0.22, 0.07], fB: [-0.24, 0], lean: 2 }] },
  { id: 'crouch', type: 'clip', keys: [{ f: 0, pose: CROUCH }] },
  { id: 'jumpsquat', type: 'clip', keys: [{ f: 0, pose: { hip: 0.72, lean: 14, fF: [0.24, 0], fB: [-0.24, 0] } }] },
  { id: 'jump', type: 'clip', keys: [{ f: 0, pose: JUMP }, { f: 22, pose: { ...JUMP, fF: [0.22, 0.20], fB: [-0.14, 0.12], hF: [0.30, 1.35] } }] },
  { id: 'land', type: 'clip', keys: [{ f: 0, pose: { hip: 0.68, lean: 16, fF: [0.26, 0], fB: [-0.24, 0] } }, { f: 4, pose: STANCE }] },
  { id: 'dash', type: 'clip', keys: [{ f: 0, pose: { hip: 0.80, lean: 26, hF: [0.42, 1.15], hB: [0.10, 1.10], fF: [0.36, 0.05], fB: [-0.36, 0.10] } }] },
  { id: 'backdash', type: 'clip', keys: [{ f: 0, pose: { hip: 0.90, lean: -12, hF: [0.24, 1.42], hB: [0.10, 1.36], fF: [0.30, 0.12], fB: [-0.12, 0] } }] },

  // ---- golpes (strike: base → chamber → strike; recovery vuelve a la base) ----
  { id: 'jab', type: 'strike', chamber: { hF: [0.22, 1.33] }, strike: { lean: 14, twist: -12, hF: [0.82, 1.40], hB: [0.14, 1.26] } },
  { id: 'kick', type: 'strike', chamber: { hip: 0.88, lean: -4, fF: [0.32, 0.50], hF: [0.22, 1.36] },
    strike: { hip: 0.92, lean: -14, fF: [0.88, 0.98], fB: [-0.18, 0], hF: [0.10, 1.32], hB: [-0.05, 1.20] } },
  { id: 'cjab', type: 'strike', base: 'crouch', chamber: { hF: [0.26, 1.0] }, strike: { lean: 26, twist: -10, hF: [0.74, 1.02] } },
  { id: 'sweep', type: 'strike', base: 'crouch', chamber: { hip: 0.50, fF: [0.30, 0.05] },
    strike: { hip: 0.42, lean: 30, fF: [1.02, 0.06], fB: [-0.30, 0], hF: [0.40, 0.70], hB: [0.0, 0.60] } },
  { id: 'jpunch', type: 'strike', base: 'jump', chamber: { hF: [0.20, 1.30] }, strike: { lean: 16, hF: [0.64, 1.04] } },
  { id: 'jkick', type: 'strike', base: 'jump', chamber: { fF: [0.30, 0.55] }, strike: { lean: -18, fF: [0.82, 0.40], fB: [-0.10, 0.45], hF: [0.18, 1.36] } },
  { id: 'fireball', type: 'strike', chamber: { lean: -4, twist: 32, hF: [-0.05, 1.10], hB: [-0.10, 1.05] },
    strike: { lean: 16, twist: -10, hF: [0.66, 1.28], hB: [0.62, 1.20], fF: [0.34, 0], fB: [-0.30, 0] } },
  { id: 'rush', type: 'strike', chamber: { lean: 20, hip: 0.80, hF: [0.20, 1.20] },
    strike: { lean: 28, hip: 0.78, hF: [0.84, 1.30], hB: [0.30, 1.10], fF: [0.40, 0.05], fB: [-0.38, 0.10] } },
  { id: 'uppercut', type: 'strike', base: 'crouch', chamber: { hip: 0.55, lean: 18, hF: [0.20, 0.86] },
    strike: { hip: 0.95, lean: -6, hF: [0.22, 2.02], hB: [0.05, 1.30], fF: [0.12, 0.25], fB: [-0.18, 0] } },
  { id: 'super_orb', type: 'strike', chamber: { hip: 0.70, lean: -8, twist: 40, hF: [-0.20, 1.00], hB: [-0.25, 0.95] },
    strike: { hip: 0.78, lean: 18, hF: [0.70, 1.20], hB: [0.68, 1.10], fF: [0.40, 0], fB: [-0.36, 0] } },
  { id: 'super_rush', type: 'strike', chamber: { hip: 0.74, lean: 22, twist: 30, hF: [0.10, 1.10] },
    strike: { lean: 30, hip: 0.76, hF: [0.86, 1.34], hB: [0.60, 1.10], fF: [0.42, 0.04], fB: [-0.40, 0.12] } },

  // ---- reacciones ----
  { id: 'hit', type: 'clip', keys: [{ f: 0, pose: { lean: -22, head: -25, hip: 0.84, hF: [0.10, 1.40], hB: [-0.05, 1.30] } },
    { f: 10, pose: { lean: -10, head: -10 } }, { f: 20, pose: STANCE }] },
  { id: 'chit', type: 'clip', keys: [{ f: 0, pose: { ...CROUCH, lean: -2, head: -20 } }, { f: 14, pose: CROUCH }] },
  { id: 'block', type: 'clip', keys: [{ f: 0, pose: { lean: -4, head: 6, hF: [0.24, 1.46], hB: [0.20, 1.40] } }] },
  { id: 'cblock', type: 'clip', keys: [{ f: 0, pose: { ...CROUCH, hF: [0.26, 1.08], hB: [0.20, 1.02] } }] },
  { id: 'airhit', type: 'clip', keys: [{ f: 0, pose: { roll: 28, lean: -10, head: -20, hF: [-0.10, 1.55], hB: [-0.20, 1.45], fF: [0.30, 0.25], fB: [0.05, 0.10] } }] },
  { id: 'down', type: 'clip', keys: [{ f: 0, pose: DOWN }] },
  { id: 'getup', type: 'clip', keys: [{ f: 0, pose: DOWN }, { f: 12, pose: { ...CROUCH, roll: 30, ly: 0.05 } }, { f: 26, pose: STANCE }] },
  { id: 'ko', type: 'clip', keys: [{ f: 0, pose: DOWN }] },
  { id: 'win', type: 'loop', period: 50, keys: [{ hip: 0.92, lean: -4, head: -10, hF: [0.18, 1.95], hB: [0.05, 1.90] }, { hip: 0.88, lean: -2, head: -6, hF: [0.20, 1.86], hB: [0.08, 1.82] }] },
  { id: 'lose', type: 'clip', keys: [{ f: 0, pose: { hip: 0.80, lean: 30, head: 30, hF: [0.15, 0.95], hB: [0.0, 0.90] } }] },
]);
