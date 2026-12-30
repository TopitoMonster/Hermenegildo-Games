// Prueba de CONTENIDO PARCIAL y FALLBACKS (fase 4), sin navegador:  node ak3d/dev/content-test.mjs
// Simula lo que pasará al ir metiendo contenido poco a poco: luchadores sin moveset propio, sin especial o súper,
// con animaciones que aún no existen, marcados 'wip'; escenarios con props o ambiente desconocidos; modos online /
// ranked / con premios antes de que exista el netcode o el SQL v7; modos con mecánicas que faltan.
// Todo tiene que: (1) no romper el combate, (2) quedarse fuera del lobby cuando toca, (3) dar avisos claros en checkContent().
import * as C from '../core/content.js';
import '../data/index.js';
import '../renderer/parts.js';
import '../renderer/props.js';
import { buildContext, createState, step, hashState } from '../combat/sim.js';
import { aiInput } from '../combat/ai.js';

let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.error('✗ ' + msg); } else console.log('✓ ' + msg); };
const quiet = fn => { const w = console.warn, e = console.error, i = console.info; console.warn = console.error = console.info = () => { }; try { return fn(); } finally { console.warn = w; console.error = e; console.info = i; } };

// ---- luchadores a medias ----
quiet(() => C.Fighters.registerAll([
  { id: 't_sin_moveset', name: 'SIN MOVESET', moveset: 'no_existe' },                                   // → usa 'base'
  { id: 't_sin_especial', name: 'SIN ESPECIAL', slots: { special: null, super: 'no_existe', antiair: 'uppercut' } },
  { id: 't_anim_rota', name: 'ANIM ROTA', anims: { idle: 'idle_que_no_existe', jab: 'tampoco' } },     // → animación por defecto
  { id: 't_wip', name: 'A MEDIAS', status: 'wip' },
  { id: 't_malo', name: 'COLOR MAL', look: { top: 'rojo' } },                                          // inválido → se ignora
]));
ok(!C.Fighters.has('t_malo'), 'un luchador con datos inválidos se ignora (no entra a medias)');
ok(C.fighterUsable(C.Fighters.get('t_sin_moveset')), 'luchador sin moveset propio: utilizable (usa el moveset base)');

function fight(p1, p2, stage = 'dojo', mode = 'arcade', frames = 3000) {
  const ctx = buildContext(C, { p1, p2, mode, stage }), s = createState(ctx, 7), inp = [0, 0];
  for (let i = 0; i < frames && !s.over; i++) { inp[0] = aiInput(s, ctx, 0, 4); inp[1] = aiInput(s, ctx, 1, 4); step(s, ctx, inp); }
  return { s, ctx };
}
let r;
try { r = quiet(() => fight('t_sin_moveset', 't_sin_especial')); ok(r.s.frame > 1000 && isFinite(hashState(r.s)), `combate con luchadores a medias: ${r.s.frame} frames sin errores`); }
catch (e) { ok(false, 'combate con luchadores a medias: ' + e.message); }
ok(r && r.ctx.commands[0].length > 5, `sin moveset propio → ${r && r.ctx.commands[0].length} comandos del moveset base`);
ok(r && !r.ctx.commands[1].some(c => c.input === 'S' && !c.meter && c.move === undefined), 'sin especial → su comando se ignora (no hay movimiento "undefined")');
try { quiet(() => fight('t_anim_rota', 'proto_azul', 'dojo', 'arcade', 600)); ok(true, 'animaciones que no existen: el combate sigue (el render usa idle)'); }
catch (e) { ok(false, 'animaciones que no existen: ' + e.message); }

// ---- escenarios a medias ----
quiet(() => C.Stages.register({ id: 't_stage', name: 'A MEDIAS', props: [{ type: 'prop_que_no_existe' }], far: [{ type: 'tampoco' }], ambient: { effect: 'no_existe', rate: 5 }, status: 'wip' }));
try { quiet(() => fight('proto_rojo', 'proto_azul', 't_stage', 'arcade', 600)); ok(true, 'escenario con props/ambiente desconocidos: el combate sigue'); }
catch (e) { ok(false, 'escenario a medias: ' + e.message); }

// ---- modos futuros / a medias ----
quiet(() => C.Modes.registerAll([
  { id: 't_online', name: 'ONLINE 3D', p2: 'remote', net: 'online' },
  { id: 't_ranked', name: 'CLASIFICATORIA 3D', p2: 'remote', net: 'ranked', rewards: true },
  { id: 't_premios', name: 'ARCADE CON PREMIOS', rewards: true },
  { id: 't_mecanica', name: 'MECÁNICA QUE FALTA', mechanics: ['no_existe'] },
  { id: 't_remote_malo', name: 'REMOTO SIN NET', p2: 'remote' },                                       // inválido
  { id: 't_wip_modo', name: 'A MEDIAS', status: 'wip' },
]));
const env = { dev: false, touch: true, backend: true };
ok(!C.Modes.has('t_remote_malo'), 'un modo "remote" sin net se rechaza al registrarlo');
ok(!C.modeReady(C.Modes.get('t_online'), env) && !C.modeReady(C.Modes.get('t_ranked'), env), 'online/ranked 3D ocultos mientras Features.netplay = false');
ok(!C.modeReady(C.Modes.get('t_premios'), env), 'modo con premios oculto mientras Features.rewards = false (falta SQL v7)');
ok(!C.modeReady(C.Modes.get('t_mecanica'), env), 'modo con una mecánica que falta: oculto');
ok(!C.modeReady(C.Modes.get('t_wip_modo'), env) && C.modeReady(C.Modes.get('t_wip_modo'), { ...env, dev: true }), "modo 'wip': oculto en el juego, visible en /ak3d/dev/");
ok(!C.modeReady(C.Modes.get('versus'), env) && C.modeReady(C.Modes.get('versus'), { ...env, touch: false }), 'VERSUS LOCAL solo con teclado/mando');
ok(C.modeReady(C.Modes.get('arcade'), env) && C.modeReady(C.Modes.get('training'), env), 'ARCADE y ENTRENAMIENTO disponibles');
C.Features.rewards = true;
ok(C.modeReady(C.Modes.get('t_premios'), env) && !C.modeReady(C.Modes.get('t_premios'), { ...env, backend: false }), 'con Features.rewards y backend → el modo con premios aparece (sin backend, no)');
C.Features.rewards = false;

// ---- avisos ----
const probs = C.checkContent().join('\n');
for (const [re, what] of [[/t_sin_moveset: usa el moveset 'base'/, 'moveset de reserva'], [/t_sin_especial: sin slot special/, 'slot vacío'],
  [/t_anim_rota: anim idle/, 'animación rota'], [/t_wip: status 'wip'/, 'luchador wip'], [/t_stage: prop "prop_que_no_existe"/, 'prop desconocido'],
  [/t_stage: ambiente "no_existe"/, 'ambiente desconocido'], [/modo t_online: necesita netplay/, 'modo online'], [/modo t_mecanica: mecánica "no_existe"/, 'mecánica que falta']])
  ok(re.test(probs), `checkContent avisa: ${what}`);

console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK');
process.exit(fails ? 1 : 0);
