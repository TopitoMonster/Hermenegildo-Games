// TODOS los registros de contenido del juego 3D, con sus valores por defecto y validación.
// Los datos (carpeta data/) se registran aquí; el motor (combat/, renderer/, ui/) solo lee.
import { Registry } from './registry.js';
import { HEX } from './util.js';

const num = (d, k, errs, min = -1e9, max = 1e9) => { if (typeof d[k] !== 'number' || !isFinite(d[k]) || d[k] < min || d[k] > max) errs.push(`${k} debe ser un número entre ${min} y ${max}`); };
const box = (b, name, errs) => { if (!Array.isArray(b) || b.length !== 4 || b.some(v => typeof v !== 'number') || b[0] > b[1] || b[2] > b[3]) errs.push(`${name} debe ser [xMin, xMax, yMin, yMax] (cm, x hacia delante)`); };

/* ---------- MOVIMIENTOS ----------
   Unidades: 1 = 1 cm. Tiempos en frames (60 por segundo). x positivo = hacia donde mira el luchador. */
export const Moves = new Registry('movimiento', {
  defaults: {
    name: '', kind: 'normal',        // normal | special | super  (para cancelaciones y hooks)
    stance: 'stand',                 // stand | crouch | air
    anim: null,                      // id de animación (Anims); por defecto el mismo id del movimiento
    startup: 5, active: 3, recovery: 10,
    damage: 50, chip: 0, hitstun: 14, blockstun: 9, knockback: 5, guard: 'mid', // mid | low | high | unblockable
    hitbox: [20, 80, 100, 140], hits: 1, hitEvery: 0,
    knockdown: false, launch: 0,     // launch = velocidad vertical que da al rival al golpear
    meter: 6, cost: 0,               // cost: medidor (0..1000) que gasta al empezar
    motion: [],                      // tramos de movimiento propio: [{from, to, vx, vy}] (vx/vy por frame)
    projectile: null,                // id de Projectiles que lanza al empezar el frame activo
    invuln: null,                    // [desde, hasta] frames invulnerable
    superFreeze: 0,                  // frames de "pantalla congelada" al empezar (súper)
    cancel: [],                      // a qué kinds puede cancelar si conecta: ['special','super']
    hitstop: 0, landLag: 4, sfx: 'hit',
    feel: null,                      // fase 3 (solo render): perfil de Feel a usar al golpear ('light'|'medium'|'heavy'|...) — por defecto según daño
    vfx: null,                       // fase 3 (solo render): id de Effects para el impacto en vez del del perfil
    trail: 'auto',                   // fase 3 (solo render): estela 'auto' | 'hand' | 'foot' | 'none'
  },
  validate(d) {
    const e = [];
    if (!['normal', 'special', 'super'].includes(d.kind)) e.push('kind: normal | special | super');
    if (!['stand', 'crouch', 'air'].includes(d.stance)) e.push('stance: stand | crouch | air');
    if (!['mid', 'low', 'high', 'unblockable'].includes(d.guard)) e.push('guard: mid | low | high | unblockable');
    num(d, 'startup', e, 1, 120); num(d, 'active', e, 1, 120); num(d, 'recovery', e, 0, 180);
    num(d, 'damage', e, 0, 1000); num(d, 'hits', e, 1, 20); num(d, 'cost', e, 0, 1000);
    box(d.hitbox, 'hitbox', e);
    return e;
  },
});

/* ---------- PROYECTILES ---------- */
export const Projectiles = new Registry('proyectil', {
  defaults: {
    speed: 9, life: 90, size: [40, 40], y: 125, // y = altura del centro (cm); size = [ancho, alto]
    damage: 70, chip: 10, hitstun: 18, blockstun: 12, knockback: 6, guard: 'mid', hits: 1, hitEvery: 6,
    knockdown: false, meter: 8, visual: { type: 'orb', scale: 1, color: 'aura' },
  },
  validate(d) { const e = []; num(d, 'speed', e, 0, 60); num(d, 'life', e, 1, 600); num(d, 'damage', e, 0, 1000); return e; },
});

/* ---------- MOVESETS ----------
   Lista de comandos en orden de prioridad (el primero que encaja gana).
   input: notación numérica (mirando a la derecha): 2=abajo 6=delante 4=atrás 8=arriba, 3/1/9/7 diagonales.
          Botones: P (puño) K (patada) S (especial). Ej.: 'P', '2K', '236P', 'S', '66' (dash), '44'.
   move:  id de movimiento, '$slot' para el hueco del luchador ($special, $super, $antiair...) o '@dash' / '@backdash'. */
export const Movesets = new Registry('moveset', {
  defaults: { commands: [] },
  validate(d) {
    const e = [];
    if (!Array.isArray(d.commands)) e.push('commands debe ser una lista');
    else d.commands.forEach((c, i) => { if (!c || typeof c.input !== 'string' || typeof c.move !== 'string') e.push(`commands[${i}] necesita input y move`); });
    return e;
  },
});

/* ---------- LUCHADORES ---------- */
export const Fighters = new Registry('luchador', {
  defaults: {
    name: 'LUCHADOR', nick: '', quote: '', hidden: false, tags: [],
    status: 'ready',                  // fase 4: 'ready' | 'wip' (a medias: solo sale en /ak3d/dev/ para probarlo)
    stats: { hp: 1000, walk: 4.6, back: 3.4, jump: 19, jumpX: 4.6, gravity: 1.0, dash: 10, damage: 1, defense: 1, weight: 1 },
    body: { height: 1, build: 1, arms: 1, legs: 1, head: 1, shoulders: 1, torso: 1, hands: 1 },
    look: {
      skin: '#e0ac7e', hair: '#2a1a10', hairStyle: 'short', top: '#e8132f', topStyle: 'gi', pants: '#1c1c24',
      belt: '#111111', shoes: '#f0f0f0', gloves: '#c81e1e', band: '', aura: '#ffd23a', beard: 'none', glasses: 'none', parts: [],
      rim: '',                        // fase 3: color del borde de luz (vacío = el del escenario)
    },
    palettes: [],                     // fase 3: colores alternativos: [{ name, top, pants, gloves, aura... }] (solo cambian el look)
    vfx: {},                          // fase 3: { tint, trail, hit: idEfecto, block: idEfecto } (solo render)
    moveset: 'base',
    commands: [],                     // comandos propios (van ANTES que los del moveset)
    slots: { special: 'fireball', super: 'super_orb', antiair: 'uppercut' },
    anims: {},                        // sustituciones: { idle: 'idle_boxer', jab: 'jab_alt' }
    ai: {},                           // ajustes de la CPU para este luchador
    sfx: {},
  },
  validate(d) {
    const e = [];
    if (typeof d.name !== 'string' || !d.name.trim()) e.push('name vacío');
    for (const k of ['skin', 'hair', 'top', 'pants', 'belt', 'shoes', 'gloves', 'aura']) if (!HEX.test(d.look[k])) e.push(`look.${k} debe ser un color #rrggbb`);
    if (d.look.band && !HEX.test(d.look.band)) e.push('look.band debe ser "" o un color');
    num(d.stats, 'hp', e, 100, 5000); num(d.body, 'height', e, 0.7, 1.4); num(d.body, 'build', e, 0.7, 1.5);
    for (const k of ['arms', 'legs', 'head', 'shoulders', 'torso', 'hands']) num(d.body, k, e, 0.6, 1.6);
    if (!Array.isArray(d.palettes)) e.push('palettes debe ser una lista');
    else d.palettes.forEach((p, i) => { for (const [k, v] of Object.entries(p || {})) if (k !== 'name' && typeof v === 'string' && v && !HEX.test(v) && k !== 'hairStyle' && k !== 'topStyle' && k !== 'beard' && k !== 'glasses') e.push(`palettes[${i}].${k} debe ser un color #rrggbb`); });
    if (d.look.rim && !HEX.test(d.look.rim)) e.push('look.rim debe ser "" o un color');
    if (!['ready', 'wip'].includes(d.status)) e.push('status: ready | wip');
    return e;
  },
});

/* ---------- ANIMACIONES ----------
   Poses en metros (luchador de 1,75 m mirando a la derecha, origen = entre los pies).
   Tipos: 'loop' (keys + period), 'clip' (keys con f = frame), 'strike' (chamber → strike, sincronizado con el movimiento). */
export const Anims = new Registry('animación', {
  defaults: { type: 'clip', keys: [], period: 60, smooth: 22 },
  validate(d) {
    const e = [];
    if (!['loop', 'clip', 'strike'].includes(d.type)) e.push('type: loop | clip | strike');
    if (d.type === 'strike' && (!d.strike)) e.push('strike necesita "strike" (y opcional "chamber")');
    if (d.type !== 'strike' && (!Array.isArray(d.keys) || !d.keys.length)) e.push('keys vacío');
    return e;
  },
});

/* ---------- ESCENARIOS ---------- */
export const Stages = new Registry('escenario', {
  defaults: {
    name: 'ESCENARIO', bounds: [-700, 700], hidden: false,
    status: 'ready',                  // fase 4: 'ready' | 'wip' (solo en /ak3d/dev/)
    sky: { top: '#0b0b1a', bottom: '#3a1830' }, fog: { color: '#1a0f20', near: 14, far: 42 },
    light: { hemiSky: '#c8d6ff', hemiGround: '#3a2a2a', hemi: 0.9, sun: '#fff1dd', sunI: 1.6, sunDir: [-0.5, 1, 0.7] },
    floor: { color: '#4a3324', color2: '#3d2a1d', pattern: 'planks', size: [40, 16], tile: 1 },
    props: [], music: 'fight',
    // fase 3 · plantilla por capas: cielo → lejos (far, sin luz) → medio (props) → suelo → ambiente (partículas del pool)
    far: [],                          // siluetas lejanas: baratas (sin luz ni sombras), se tiñen con la niebla
    rim: { color: '#9fc4ff', strength: 0.55 },   // borde de luz de los luchadores en este escenario (contraste figura/fondo)
    ambient: null,                    // { effect: 'snow', rate: 8 } partículas de ambiente (por segundo; las limita la calidad)
    grade: { exposure: 1 },
  },
  validate(d) {
    const e = [];
    if (!Array.isArray(d.bounds) || d.bounds.length !== 2 || d.bounds[1] - d.bounds[0] < 600) e.push('bounds = [izq, der] en cm, separados al menos 600');
    if (!Array.isArray(d.props)) e.push('props debe ser lista');
    if (!Array.isArray(d.far)) e.push('far debe ser lista');
    if (d.rim && d.rim.color && !HEX.test(d.rim.color)) e.push('rim.color debe ser un color');
    if (!['ready', 'wip'].includes(d.status)) e.push('status: ready | wip');
    return e;
  },
});

/* ---------- MODOS ---------- */
export const Modes = new Registry('modo', {
  defaults: {
    name: 'MODO', desc: '', hidden: false, touchOnly: false, desktopOnly: false,
    status: 'ready',                  // fase 4: 'ready' | 'wip' (solo en /ak3d/dev/)
    net: null,                        // fase 4 (futuro): 'online' | 'ranked' → solo sale cuando Features.netplay sea true
    rounds: 2,                        // rondas para ganar (2 = al mejor de 3)
    timer: 99,                        // segundos por ronda (0 = sin tiempo)
    p2: 'cpu',                        // cpu | human | dummy | remote (futuro online: requiere net y Features.netplay)
    cpuLevel: 2,                      // 1..4
    mechanics: [],                    // ids de Mechanics que se enchufan al combate
    rules: {},                        // libre: lo leen las mecánicas
    rewards: false,                   // fase futura: XP/premios vía backend
    hitboxes: false,                  // ver cajas al empezar
  },
  validate(d) {
    const e = []; if (!['cpu', 'human', 'dummy', 'remote'].includes(d.p2)) e.push('p2: cpu | human | dummy | remote');
    if (d.p2 === 'remote' && !d.net) e.push('p2 "remote" necesita net: "online" | "ranked"');
    if (d.net && !['online', 'ranked'].includes(d.net)) e.push('net: null | "online" | "ranked"');
    if (!['ready', 'wip'].includes(d.status)) e.push('status: ready | wip');
    num(d, 'rounds', e, 1, 9); num(d, 'timer', e, 0, 999); return e;
  },
});

/* ---------- FASE 4 · INTERRUPTORES DE FUNCIONES FUTURAS ----------
   Mientras una pieza grande no exista, los modos que la necesitan NO salen en el lobby (no rompen nada):
   netplay → modos con net 'online'/'ranked' (network/netplay.js) · rewards → modos con rewards:true (requiere SQL v7). */
export const Features = { netplay: false, rewards: false };

/** ¿Se puede elegir este modo ahora? env = { dev, touch, backend }. Fallback del lobby: si no, se usa 'arcade'. */
export function modeReady(m, env = {}) {
  if (!m) return false;
  if (m.status === 'wip' && !env.dev) return false;
  if (m.desktopOnly && env.touch) return false;
  if (m.touchOnly && !env.touch) return false;
  if ((m.net || m.p2 === 'remote') && !Features.netplay) return false;
  if (m.rewards && !(Features.rewards && env.backend)) return false;
  return m.mechanics.every(id => Mechanics.has(id));
}
/** ¿Se puede montar este luchador? (tiene moveset o el 'base', y la animación idle existe). */
export function fighterUsable(f) { return !!f && (Movesets.has(f.moveset) || Movesets.has('base')) && Anims.has('idle'); }

/* ---------- MECÁNICAS (plugins del combate) ----------
   { id, init(state, ctx), preStep(state, ctx, inputs), postStep(state, ctx) }  — deben ser deterministas. */
export const Mechanics = new Registry('mecánica', {
  validate(d) { return ['init', 'preStep', 'postStep'].some(k => typeof d[k] === 'function') ? [] : ['necesita init, preStep o postStep']; },
});

/* ---------- CONTROLES (teclado, mando y táctil) ---------- */
export const Controls = new Registry('controles');

/* ---------- PIEZAS DE MODELO y PROPS DE ESCENARIO (render) ----------
   { id, build(ctx, params) → Object3D }  — se llaman al montar el combate, nunca dentro del bucle. */
export const Parts = new Registry('pieza', { validate: d => (typeof d.build === 'function' ? [] : ['necesita build()']) });
export const Props = new Registry('prop', { validate: d => (typeof d.build === 'function' ? [] : ['necesita build()']) });

/* ---------- FASE 3 · EFECTOS VISUALES (recetas para el pool de partículas) ----------
   Un efecto = lista de capas. Cada capa crea N partículas del POOL FIJO (nunca se crean objetos nuevos).
   { id, priority (0 ambiente · 1 adorno · 2 impacto · 3 imprescindible), layers: [{
       tex: 'glow'|'star'|'ring'|'streak', count: n | [min,max], life: frames | [min,max],
       size: [inicio, fin] (m), alpha: [inicio, fin], color: 'tint'|'white'|'#rrggbb', mix: 0..1 (tint→blanco),
       speed: [min,max] (m/frame), spread: grados alrededor de la dirección, dir: grados (0 = hacia delante),
       radius: m (nacen en un círculo), inward: true (van hacia el centro), gravity, drag (0..1 por frame),
       spin: rad/frame, align: true (se estira en la dirección del movimiento), stretch: 0..6, jitter: m }] }
   Al lanzarlo se pasan parámetros: color (tinte), scale, intensity (0.5..2) → el mismo efecto sirve a todos. */
const TEX = ['glow', 'star', 'ring', 'streak'];
export const Effects = new Registry('efecto', {
  defaults: { priority: 1, layers: [] },
  validate(d) {
    const e = [];
    if (!Array.isArray(d.layers) || !d.layers.length) e.push('layers vacío');
    else d.layers.forEach((l, i) => {
      if (!TEX.includes(l.tex)) e.push(`layers[${i}].tex: ${TEX.join(' | ')}`);
      if (l.color && l.color !== 'tint' && l.color !== 'white' && !HEX.test(l.color)) e.push(`layers[${i}].color: 'tint' | 'white' | #rrggbb`);
    });
    num(d, 'priority', e, 0, 3);
    return e;
  },
});

/* ---------- FASE 3 · SONIDOS SINTETIZADOS (capas que se suman a los sonidos del juego 2D) ----------
   { id, cooldown: ms, layers: [ { type: 'noise', dur, gain, freq, freq2, filter: 'lowpass'|'highpass'|'bandpass', q }
                                 { type: 'tone', wave: 'sine'|'square'|'triangle'|'sawtooth', f0, f1, dur, gain, delay } ] }
   Se generan con WebAudio (0 KB de archivos). Volumen, tono y panorama los ajusta el juego según el golpe. */
export const Sounds = new Registry('sonido', {
  defaults: { cooldown: 40, layers: [] },
  validate(d) { return Array.isArray(d.layers) && d.layers.length ? [] : ['layers vacío']; },
});

/* ---------- FASE 3 · GAME FEEL (cómo se SIENTE cada tipo de golpe) ----------
   Perfiles por "peso" del impacto. El director de sensaciones elige el perfil según el evento y el daño
   (o el campo feel del movimiento) y dispara efectos, temblor, zoom, sonido, vibración y avisos del HUD.
   { id, vfx, shake (0..1 trauma), kick (zoom en grados), roll (grados), host: ['hit', vol], synth: [ids], vib: ms, impulse: 0..1, tag } */
export const Feel = new Registry('sensación', {
  defaults: { vfx: null, shake: 0, kick: 0, roll: 0, host: null, synth: [], vib: 0, impulse: 0, tag: '' },
  validate(d) { const e = []; num(d, 'shake', e, 0, 1); num(d, 'kick', e, 0, 8); return e; },
});

/* ---------- Comprobación cruzada (AK3D.check() en consola) ---------- */
export function checkContent() {
  const out = [];
  for (const f of Fighters.list()) {
    const ms = Movesets.get(f.moveset); if (!ms) out.push(`luchador ${f.id}: moveset "${f.moveset}" no existe`);
    for (const [slot, mv] of Object.entries(f.slots || {})) if (mv && !Moves.has(mv)) out.push(`luchador ${f.id}: slot ${slot} → movimiento "${mv}" no existe`);
    for (const [k, a] of Object.entries(f.anims || {})) if (!Anims.has(a)) out.push(`luchador ${f.id}: anim ${k} → "${a}" no existe`);
    for (const p of f.look.parts || []) if (!Parts.has(p.id || p)) out.push(`luchador ${f.id}: pieza "${p.id || p}" no existe`);
  }
  for (const m of Moves.list()) {
    if (m.projectile && !Projectiles.has(m.projectile)) out.push(`movimiento ${m.id}: proyectil "${m.projectile}" no existe`);
    if (!Anims.has(m.anim || m.id)) out.push(`movimiento ${m.id}: animación "${m.anim || m.id}" no existe`);
  }
  for (const ms of Movesets.list()) for (const c of ms.commands) if (!/^[$@]/.test(c.move) && !Moves.has(c.move)) out.push(`moveset ${ms.id}: "${c.move}" no existe`);
  for (const s of Stages.list()) for (const p of s.props) if (!Props.has(p.type)) out.push(`escenario ${s.id}: prop "${p.type}" no existe`);
  for (const m of Modes.list()) for (const id of m.mechanics) if (!Mechanics.has(id)) out.push(`modo ${m.id}: mecánica "${id}" no existe`);
  // fase 3: efectos, sonidos y sensaciones
  for (const s of Stages.list()) {
    for (const p of s.far || []) if (!Props.has(p.type)) out.push(`escenario ${s.id}: prop lejano "${p.type}" no existe`);
    if (s.ambient && s.ambient.effect && !Effects.has(s.ambient.effect)) out.push(`escenario ${s.id}: ambiente "${s.ambient.effect}" no existe`);
  }
  for (const f of Feel.list()) {
    if (f.vfx && !Effects.has(f.vfx)) out.push(`sensación ${f.id}: efecto "${f.vfx}" no existe`);
    for (const id of f.synth || []) if (!Sounds.has(id)) out.push(`sensación ${f.id}: sonido "${id}" no existe`);
  }
  for (const m of Moves.list()) {
    if (m.feel && !Feel.has(m.feel)) out.push(`movimiento ${m.id}: feel "${m.feel}" no existe`);
    if (m.vfx && !Effects.has(m.vfx)) out.push(`movimiento ${m.id}: vfx "${m.vfx}" no existe`);
  }
  for (const f of Fighters.list()) for (const k of ['hit', 'block', 'special']) if (f.vfx && f.vfx[k] && !Effects.has(f.vfx[k])) out.push(`luchador ${f.id}: vfx.${k} → "${f.vfx[k]}" no existe`);
  // fase 4: avisos de datos PARCIALES (no rompen: hay fallback, pero el luchador/modo queda cojo)
  for (const f of Fighters.list()) {
    if (f.status === 'wip') out.push(`luchador ${f.id}: status 'wip' (solo sale en /ak3d/dev/)`);
    if (!Movesets.has(f.moveset)) out.push(`luchador ${f.id}: usa el moveset 'base' como reserva`);
    for (const s of ['special', 'super']) if (!f.slots || !f.slots[s]) out.push(`luchador ${f.id}: sin slot ${s} (sus comandos se ignoran)`);
  }
  for (const m of Modes.list()) if (m.net || m.rewards) out.push(`modo ${m.id}: ${m.net ? 'necesita netplay' : 'necesita premios (SQL v7)'}: oculto hasta activar Features`);
  if (Effects.list().length && !['hit_light', 'hit_medium', 'hit_heavy', 'block', 'trail'].every(id => Effects.has(id))) out.push('faltan efectos base (hit_light, hit_medium, hit_heavy, block, trail)');
  return out;
}
