// Prueba automática SIN navegador:  node ak3d/dev/sim-test.mjs
// 1) carga todo el contenido y lo valida (referencias rotas)  2) juega combates CPU vs CPU
// 3) comprueba DETERMINISMO (dos simulaciones iguales → misma huella) y snapshot/restore (base del rollback online).
import * as C from '../core/content.js';
import '../data/index.js';
import '../renderer/parts.js';
import '../renderer/props.js';
import { buildContext, createState, step, hashState, snapshot, restore } from '../combat/sim.js';
import { aiInput } from '../combat/ai.js';

let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.error('✗ ' + msg); } else console.log('✓ ' + msg); };

const problems = C.checkContent();
ok(problems.length === 0, 'contenido sin referencias rotas' + (problems.length ? ':\n   ' + problems.join('\n   ') : ''));

function play(p1, p2, stage, mode, seed, frames = 99 * 60 * 3 + 2000) {
  const ctx = buildContext(C, { p1, p2, mode, stage });
  const s = createState(ctx, seed);
  const counts = {};
  const inputs = [0, 0];
  for (let i = 0; i < frames && !s.over; i++) {
    inputs[0] = aiInput(s, ctx, 0, 3); inputs[1] = aiInput(s, ctx, 1, 2);
    step(s, ctx, inputs);
    for (const e of s.events) counts[e.type] = (counts[e.type] || 0) + 1;
  }
  return { s, ctx, counts };
}
const A = play('proto_rojo', 'proto_azul', 'dojo', 'arcade', 1234);
console.log('   eventos:', JSON.stringify(A.counts), '· frames:', A.s.frame, '· ganador:', A.s.winner, '· rondas:', A.s.f.map(f => f.wins).join('-'));
ok(A.s.over, 'el combate CPU vs CPU termina');
ok((A.counts.onHit || 0) > 5 && (A.counts.onRoundEnd || 0) >= 2, 'hay golpes y rondas');
const B = play('proto_rojo', 'proto_azul', 'dojo', 'arcade', 1234);
ok(hashState(A.s) === hashState(B.s) && A.s.frame === B.s.frame, 'determinismo: misma semilla → mismo resultado (' + hashState(A.s) + ')');
// Huella de referencia: los cambios de RENDER (fase 3: efectos, paletas, accesorios…) NO pueden cambiar el combate.
// Si cambiáis a propósito reglas/datos del combate (daños, cajas, frames), actualizad este número.
const GOLDEN = 852980074;
ok(hashState(A.s) === GOLDEN, `el combate de referencia sigue idéntico al de la fase 2 (huella ${GOLDEN})`);
const Cc = play('proto_rojo', 'proto_azul', 'dojo', 'arcade', 999);
ok(hashState(A.s) !== hashState(Cc.s), 'otra semilla → otro combate');

// snapshot / restore a mitad de combate
{
  const ctx = buildContext(C, { p1: 'proto_rojo', p2: 'proto_azul', mode: 'arcade', stage: 'plaza' });
  const s = createState(ctx, 77); const inp = [0, 0];
  for (let i = 0; i < 900; i++) { inp[0] = aiInput(s, ctx, 0, 3); inp[1] = aiInput(s, ctx, 1, 3); step(s, ctx, inp); }
  const snap = snapshot(s); const log = [];
  for (let i = 0; i < 600; i++) { inp[0] = aiInput(s, ctx, 0, 3); inp[1] = aiInput(s, ctx, 1, 3); log.push([inp[0], inp[1]]); step(s, ctx, inp); }
  const s2 = restore(snap); let same = true;
  for (const [a, b] of log) { const x = aiInput(s2, ctx, 0, 3), y = aiInput(s2, ctx, 1, 3); if (x !== a || y !== b) same = false; step(s2, ctx, [a, b]); }
  ok(same && hashState(s) === hashState(s2), 'snapshot/restore + repetir entradas = mismo estado (rollback listo)');
}
// comandos: 236P sale bola, 66 dash
{
  const ctx = buildContext(C, { p1: 'proto_rojo', p2: 'proto_azul', mode: 'training', stage: 'dojo' });
  const s = createState(ctx, 1);
  for (let i = 0; i < 90; i++) step(s, ctx, [0, 0]);
  const seq = [2, 2 | 8, 8, 8 | 16];
  let got = '';
  for (const b of seq) { step(s, ctx, [b, 0]); }
  for (let i = 0; i < 3; i++) { step(s, ctx, [0, 0]); if (s.f[0].move) got = s.f[0].move; }
  ok(got === 'fireball', '236P (abajo, abajo-delante, delante + P) → bola de energía (' + got + ')');
  for (let i = 0; i < 80; i++) step(s, ctx, [0, 0]);
  for (const b of [8, 0, 8]) step(s, ctx, [b, 0]);
  step(s, ctx, [8, 0]);
  ok(s.f[0].state === 'dash', '66 → dash (' + s.f[0].state + ')');
  for (let i = 0; i < 40; i++) step(s, ctx, [0, 0]);
  step(s, ctx, [2 | 64, 0]); step(s, ctx, [0, 0]);
  ok(s.f[0].move === 'super_orb', 'ESP con barra llena (entrenamiento) → súper (' + s.f[0].move + ')');
}
// rendimiento
{
  const ctx = buildContext(C, { p1: 'proto_rojo', p2: 'proto_azul', mode: 'arcade', stage: 'dojo' });
  const s = createState(ctx, 5); const inp = [0, 0];
  const t0 = performance.now(); let n = 0;
  while (n < 20000) { inp[0] = aiInput(s, ctx, 0, 4); inp[1] = aiInput(s, ctx, 1, 4); step(s, ctx, inp); n++; if (s.over) break; }
  const us = (performance.now() - t0) * 1000 / n;
  ok(us < 200, `coste de un paso de simulación: ${us.toFixed(1)} µs (presupuesto 16 600 µs)`);
}
console.log(fails ? `\n${fails} FALLO(S)` : '\nTODO OK');
process.exit(fails ? 1 : 0);
