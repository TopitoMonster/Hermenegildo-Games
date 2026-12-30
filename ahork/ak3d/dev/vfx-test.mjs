// Prueba automática del sistema de efectos SIN navegador:  node ak3d/dev/vfx-test.mjs
// Comprueba que el pool de partículas NUNCA pasa su presupuesto (partículas y área/overdraw) aunque se lancen
// ráfagas absurdas, que los impactos tienen prioridad sobre el ambiente, que todas las recetas de data/effects.js
// funcionan y cuánto cuesta actualizar el pool lleno. Pasadlo siempre que añadáis efectos.
import * as C from '../core/content.js';
import '../data/index.js';
import '../renderer/parts.js';
import '../renderer/props.js';
import { ParticlePool } from '../core/particles.js';

let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.error('✗ ' + msg); } else console.log('✓ ' + msg); };
const PROFILES = { bajo: { cap: 70, areaBudget: 12, density: 0.55 }, medio: { cap: 130, areaBudget: 22, density: 0.8 }, alta: { cap: 220, areaBudget: 34, density: 1 } };

ok(C.checkContent().length === 0, 'contenido (efectos, sonidos, sensaciones, escenarios) sin referencias rotas');
const fx = C.Effects.list();
ok(fx.length >= 15, `${fx.length} efectos registrados`);
for (const [name, B] of Object.entries(PROFILES)) {
  const P = new ParticlePool({ cap: 220 }); P.setBudget(B);
  let maxN = 0, maxA = 0;
  for (let f = 0; f < 60 * 20; f++) {                 // 20 s de combos absurdos: 3 efectos por frame + ambiente
    P.spawn(C.Effects.get('snow'), { x: 0, y: 3 });
    if (f % 2 === 0) P.spawn(C.Effects.get('hit_heavy'), { x: 0, y: 1.2, color: '#ff2bd6', intensity: 2 });
    P.spawn(C.Effects.get(fx[f % fx.length].id), { x: 0, y: 1, color: '#2bf3ff', intensity: 1 + (f % 3) * 0.5, scale: 1 + (f % 2) });
    P.update(1); maxN = Math.max(maxN, P.n); maxA = Math.max(maxA, P.area);
  }
  ok(maxN <= B.cap, `${name}: nunca más de ${B.cap} partículas (máx. ${maxN})`);
  ok(maxA <= B.areaBudget + 1e-6, `${name}: área en pantalla nunca más de ${B.areaBudget} m² (máx. ${maxA.toFixed(2)}) → overdraw acotado`);
  ok(P.stats.dropped > 0 || P.stats.evicted > 0, `${name}: bajo presión recorta (descartadas ${P.stats.dropped}, expulsadas ${P.stats.evicted})`);
}
{ // prioridades: el ambiente llena el pool y un impacto igualmente sale
  const P = new ParticlePool({ cap: 40, areaBudget: 100 });
  for (let i = 0; i < 200; i++) P.spawn(C.Effects.get('snow'), { x: 0, y: 3 });
  ok(P.n === 40, 'el ambiente puede llenar el pool');
  const made = P.spawn(C.Effects.get('hit_heavy'), { x: 0, y: 1 });
  ok(made >= 5, `un impacto expulsa ambiente para salir (${made} partículas)`);
  const before = P.n, m2 = P.spawn(C.Effects.get('snow'), { x: 0, y: 3 });
  ok(m2 === 0 && P.n === before, 'el ambiente nunca expulsa a nadie');
}
{ // todas las recetas sueltas: nacen, se mueven y mueren solas
  const P = new ParticlePool({ cap: 220, areaBudget: 50 });
  const A = new Float32Array(220 * 4), B = new Float32Array(220 * 4), Cc = new Float32Array(220 * 3);
  let bad = [];
  for (const e of fx) { P.clear(); const n = P.spawn(e, { x: 0, y: 1, color: '#ff0000' }); P.update(1); P.write(A, B, Cc); if (!n || A.slice(0, P.n * 4).some(v => !isFinite(v))) bad.push(e.id); for (let k = 0; k < 400; k++) P.update(1); if (P.n) bad.push(e.id + '(no muere)'); }
  ok(!bad.length, 'todas las recetas nacen con números válidos y se apagan solas' + (bad.length ? ': ' + bad.join(', ') : ''));
}
{ // coste
  const P = new ParticlePool({ cap: 220, areaBudget: 1000 });
  const A = new Float32Array(220 * 4), B = new Float32Array(220 * 4), Cc = new Float32Array(220 * 3);
  while (P.n < 200) P.spawn(C.Effects.get('snow'), { x: 0, y: 3 });
  const t0 = performance.now(); for (let i = 0; i < 2000; i++) { P.update(0.001); P.write(A, B, Cc); } const us = (performance.now() - t0) / 2000 * 1000;
  ok(us < 200, `actualizar 200 partículas: ${us.toFixed(1)} µs por frame (presupuesto 16 600 µs)`);
}
console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); process.exit(fails ? 1 : 0);
