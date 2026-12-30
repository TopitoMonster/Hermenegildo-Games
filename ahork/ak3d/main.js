// Ahor-K Fighters 3D · punto de entrada (módulo ES, se carga bajo demanda desde index.html).
//   const AK3D = await import('./ak3d/main.js?v=' + GAME_VER);
//   const game = AK3D.boot(contenedor, host);         // host: ver network/bridge.js
//   AK3D.on('onKO', e => ...)                          // hooks: onHit onBlock onSpecial onSuper onKO onRoundEnd onMatchEnd...
//   AK3D.content.Fighters.register({...})             // registrar contenido nuevo en caliente (consola / mods)
//   AK3D.check()                                       // lista referencias rotas del contenido
//   AK3D.fx('hit_heavy', { color: '#ff2bd6' })          // fase 3: lanza un efecto del pool en medio de la pantalla (probar recetas)
//   AK3D.budget()                                      // fase 3: llamadas de dibujo, triángulos, partículas vs presupuesto
import * as content from './core/content.js';
import './data/index.js';
import './renderer/parts.js';
import './renderer/props.js';
import { HOOKS } from './core/events.js';
import { createBridge } from './network/bridge.js';
import { Game } from './game.js';
import { REVISION } from './lib/three.js';
import { Features } from './core/content.js';

export const VERSION = '3d-0.4.0';     // fase 4: auditoría de memoria (dispose completo, sin renderers retenidos), fallbacks de modos/contenido
// (fase 3: VFX con pool, game feel, rim light, escenarios por capas, guardián móvil)
export { content, HOOKS };
let game = null, bootId = 0; const pending = [];

function loadCss() {
  if (document.getElementById('ak3d-css')) return Promise.resolve();
  return new Promise(ok => {
    const l = document.createElement('link'); l.id = 'ak3d-css'; l.rel = 'stylesheet';
    l.href = new URL('./ui/ak3d.css', import.meta.url).href;
    l.onload = l.onerror = () => ok(); document.head.appendChild(l);
  });
}
export async function boot(container, host = {}, opts = {}) {
  const my = ++bootId;                           // fase 4: si llaman a stop() (o a otro boot) mientras se carga, este se cancela
  await loadCss();
  if (my !== bootId) return null;
  if (game) game.destroy();
  const bridge = createBridge(host);
  game = new Game(container, bridge, opts);
  for (const [n, fn] of pending) game.on(n, fn);
  const probs = content.checkContent();
  if (probs.length) console.warn('[ak3d] contenido con problemas:\n - ' + probs.join('\n - '));
  console.info(`[ak3d] ${VERSION} · three r${REVISION} · ${game.fighterIds.length} luchadores · calidad ${game.quality.label()}`);
  return game;
}
/** Engancha un hook (sirve antes o después de arrancar). Devuelve la función para soltarlo. */
export function on(name, fn) {
  pending.push([name, fn]);
  const off = game ? game.on(name, fn) : null;
  return () => { const i = pending.findIndex(p => p[1] === fn); if (i >= 0) pending.splice(i, 1); if (off) off(); };
}
export function stop() { bootId++; if (game) { game.destroy(); game = null; } }
export function current() { return game; }
/** Fase 3: prueba un efecto en caliente (consola). */
export function fx(id, opts = {}) { if (!game) return 0; const c = game.renderer.camera; return game.vfx.spawn(id, { x: c.x, y: 1.2, ...opts }); }
/** Fase 3: estado del presupuesto gráfico. */
export function budget() { if (!game) return null; const b = game.guard.stats(game.renderer.gl, game.quality.profile, game.vfx); console.table(b); return b; }
export function check() { const p = content.checkContent(); console.log(p.length ? p.join('\n') : 'Contenido OK'); return p; }
/** Fase 4: memoria de la GPU y de la partida (consola). Para comprobar fugas a mano: AK3D.mem() antes y después de jugar. */
export function mem() {
  if (!game) return null;
  const i = game.renderer.gl.info, o = { geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs ? i.programs.length : 0,
    calls: i.render.calls, vfx: game.vfx.stats().live, rigs: game.rigs.filter(Boolean).length };
  console.table(o); return o;
}
export { Features };
if (typeof window !== 'undefined') window.AK3D = { boot, on, stop, current, check, fx, budget, mem, content, Features, HOOKS, VERSION };
