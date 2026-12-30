// AUDITORÍA DE MEMORIA WebGL / Three.js (fase 4) — en el ordenador, con Playwright (como mobile-check.mjs):
//   node ak3d/dev/memory-check.mjs              banco de pruebas /ak3d/dev/ (rápido)
//   GAME=1 node ak3d/dev/memory-check.mjs       dentro del juego completo: además prueba las transiciones con el 2D
//   CYCLES=30 node ak3d/dev/memory-check.mjs    más ciclos (por defecto 16)
// Qué mide (y por qué no basta con renderer.info.memory, que solo cuenta geometrías y texturas):
//  - OBJETOS VIVOS EN LA GPU contados en la propia API WebGL: buffers (incluidos los de InstancedMesh, que
//    renderer.info NO ve), texturas, programas, framebuffers y VAOs. Tras muchos combates deben volver a su nivel.
//  - CONTEXTOS WebGL vivos: al salir del 3D el contexto se libera; nunca debe haber 2 a la vez.
//  - RENDERERS RETENIDOS: tras salir y forzar el recolector, el WebGLRenderer viejo tiene que desaparecer de la
//    memoria (antes, la caché de materiales compartidos lo mantenía vivo y se acumulaba uno por cada visita).
//  - ESCUCHADORES de eventos en window/document y nodos del DOM: no deben crecer al entrar y salir.
//  - Ciclos: cambiar luchador/paleta/escenario en el lobby, combate, REVANCHA, pausa → lobby, cambiar calidad,
//    salir y volver a entrar. Con GAME=1, además: salir del 3D hacia otras pantallas del 2D (online, menú,
//    opciones), entrar y salir en mitad de la carga (carrera), y que el 2D sigue funcionando.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const ROOT = resolve(process.argv[2] || '.');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  if (p === '/favicon.ico' || p === '/sw.js') { res.writeHead(404); return res.end(); }   // sin service worker en la prueba
  const f = join(ROOT, p); if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try { const b = await readFile(f); res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(0);
const GAME = process.env.GAME === '1';
const CYCLES = +(process.env.CYCLES || 16);
const URL0 = `http://localhost:${server.address().port}/` + (GAME ? '' : 'ak3d/dev/');

const { chromium } = await import('playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
const ctx = await browser.newContext({ viewport: { width: 780, height: 360 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' });

// Contador de objetos WebGL por contexto (se instala antes de que cargue la página)
await ctx.addInitScript(() => {
  const ctxs = []; window.__glctx = ctxs;
  const K = [['createBuffer', 'deleteBuffer', 'buf'], ['createTexture', 'deleteTexture', 'tex'], ['createProgram', 'deleteProgram', 'prog'],
    ['createFramebuffer', 'deleteFramebuffer', 'fbo'], ['createRenderbuffer', 'deleteRenderbuffer', 'rbo'], ['createVertexArray', 'deleteVertexArray', 'vao']];
  const reg = gl => { if (!gl.__ak) { gl.__ak = { buf: 0, tex: 0, prog: 0, fbo: 0, rbo: 0, vao: 0 }; ctxs.push(new WeakRef(gl)); } return gl.__ak; };
  for (const P of [window.WebGL2RenderingContext && WebGL2RenderingContext.prototype, window.WebGLRenderingContext && WebGLRenderingContext.prototype]) {
    if (!P) continue;
    for (const [c, d, k] of K) {
      const c0 = P[c], d0 = P[d]; if (!c0 || !d0) continue;
      P[c] = function (...a) { const o = c0.apply(this, a); if (o) { o.__akLive = true; reg(this)[k]++; } return o; };
      P[d] = function (o) { if (o && o.__akLive) { o.__akLive = false; reg(this)[k]--; } return d0.call(this, o); };
    }
  }
  const g0 = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, ...a) { const r = g0.call(this, t, ...a); if (r && /webgl/.test(t)) reg(r); return r; };
  // objetos vivos en contextos NO perdidos (un contexto perdido ya liberó todo lo suyo)
  window.__glLive = () => {
    const out = { contexts: 0, buf: 0, tex: 0, prog: 0, fbo: 0, rbo: 0, vao: 0 };
    for (const w of ctxs) { const gl = w.deref(); if (!gl || gl.isContextLost()) continue; const c = gl.__ak; if (!c.buf && !c.tex && !c.prog) continue; out.contexts++; for (const k in c) out[k] += c[k]; }
    return out;
  };
});

const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
const errors = [];
const NET = /^Failed to load resource|status of 404|WebSocket connection|bad HTTP response code \(404\)|ERR_|supabase/i;   // red/servidor: no son fallos del 3D
page.on('console', m => { if (m.type() === 'error' && !NET.test(m.text())) errors.push(m.text()); });
page.on('pageerror', e => errors.push('EXCEPCIÓN ' + e.message));
let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.error('✗ ' + msg); } else console.log('✓ ' + msg); };
const gc = async () => { for (let i = 0; i < 3; i++) { await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(120); } };
const listeners = async () => {
  const n = async expr => { const { result } = await cdp.send('Runtime.evaluate', { expression: expr }); const r = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId }); return r.listeners.length; };
  return { win: await n('window'), doc: await n('document') };
};
const snap = async () => { await gc(); return page.evaluate(() => ({ gl: window.__glLive(), dom: document.getElementsByTagName('*').length, heap: performance.memory ? performance.memory.usedJSHeapSize : 0 })); };

await page.goto(URL0);
const enter3D = async () => {
  if (GAME) {
    await page.evaluate(() => { if (UI.cur !== 'modes') UI.show('modes'); });
    await page.waitForFunction(() => UI.cur === 'modes' && !UI.busy, null, { timeout: 10000 });   // la cortinilla del 2D tarda ~0,6 s
    await page.evaluate(() => document.querySelector('[data-act=a3d]').click());
  } else await page.evaluate(() => { if (!AK3D.current()) AK3D.boot(document.getElementById('app3d'), { gameVer: 'dev' }, { dev: true }); });
  await page.waitForFunction(() => window.AK3D && AK3D.current && AK3D.current() && AK3D.current().active, null, { timeout: 30000 });
};
const leave3D = async (to = 'modes') => {
  if (GAME) { await page.evaluate(t => UI.show(t), to); await page.waitForFunction(t => UI.cur === t && !UI.busy, to, { timeout: 10000 }); }
  else await page.evaluate(() => AK3D.stop());
  await page.waitForTimeout(300);
};
if (GAME) { await page.waitForFunction(() => document.querySelector('[data-act=a3d]'), null, { timeout: 20000 }); await page.waitForTimeout(1500); }
await enter3D();

// bot que aporrea (igual que mobile-check) para que haya golpes, proyectiles, súper y partículas
await page.evaluate(() => {
  const B = { U: 1, D: 2, L: 4, R: 8, P: 16, K: 32, S: 64 };
  const SEQ = [[B.P, 2], [0, 2], [B.K, 2], [0, 3], [B.D, 2], [B.D | B.R, 2], [B.R | B.P, 2], [0, 8], [B.R, 2], [0, 2], [B.R, 6], [0, 2], [B.S, 2], [0, 10], [B.R | B.S, 2], [0, 10]];
  const flat = []; for (const [b, n] of SEQ) for (let i = 0; i < n; i++) flat.push(b);
  window.__botI = 0;
  window.__patch = () => {
    const G = AK3D.current(); if (!G || G.__patched) return; G.__patched = true;
    const s0 = G.input.sample.bind(G.input);
    G.input.sample = out => { s0(out); if (G.state && G.mode === 'match') { const f = G.state.f[0]; let b = flat[window.__botI++ % flat.length];
      if (f.facing < 0) b = (b & ~(B.L | B.R)) | (b & B.R ? B.L : 0) | (b & B.L ? B.R : 0); out[0] = b; if (G.state.frame % 200 === 0) f.meter = 1000; } return out; };
  };
});
const info = await page.evaluate(() => ({ fighters: AK3D.current().fighterIds, stages: AK3D.content.Stages.list(s => !s.hidden).map(s => s.id) }));
console.log(`luchadores ${info.fighters.length} · escenarios ${info.stages.length} · ciclos ${CYCLES}`);

// ---------- 1) muchos combates seguidos dentro del 3D ----------
const cycle = async k => {
  const F = info.fighters, S = info.stages;
  await page.evaluate(([k, F, S]) => {
    const G = AK3D.current(); window.__patch();
    const pal = String(k % 3), gfx = ['bajo', 'medio', 'alta'][k % 3];
    // lobby: el jugador toca varias opciones (cada toque reconstruye la vista previa)
    G.lobby();
    for (const [key, v] of [['p1', F[k % F.length]], ['pal', pal], ['p2', F[(k * 5 + 1) % F.length]], ['stage', S[k % S.length]]]) { G.sel[key] = v; G.preview(); }
    G.quality.setMode(gfx);
    G.startMatch();
  }, [k, F, S]);
  await page.waitForTimeout(900);
  await page.evaluate(() => { const G = AK3D.current(); G.startMatch(true); });                 // REVANCHA
  await page.waitForTimeout(700);
  await page.evaluate(() => { const G = AK3D.current(); G.togglePause(); G.lobby(); });        // PAUSA → LOBBY
  await page.waitForTimeout(250);                                                              // que corran los "later" (recalidad)
};
await cycle(0); await cycle(1); await cycle(2);
const a0 = await snap();
for (let k = 3; k < CYCLES; k++) await cycle(k);
// volver a la MISMA combinación que la referencia para comparar
await cycle(2);
const a1 = await snap();
const d = k => a1.gl[k] - a0.gl[k];
console.log('   GPU tras 3 ciclos   ', JSON.stringify(a0.gl));
console.log(`   GPU tras ${CYCLES + 1} ciclos  `, JSON.stringify(a1.gl));
ok(d('buf') <= 2, `buffers de GPU estables tras ${CYCLES} combates+revanchas (${a0.gl.buf} → ${a1.gl.buf})`);
ok(d('tex') <= 1, `texturas estables (${a0.gl.tex} → ${a1.gl.tex})`);
ok(d('prog') <= 1, `programas de shader estables (${a0.gl.prog} → ${a1.gl.prog})`);
ok(d('fbo') <= 0 && d('vao') <= 2, `framebuffers/VAOs estables (${a0.gl.fbo}→${a1.gl.fbo}, ${a0.gl.vao}→${a1.gl.vao})`);
ok(a1.dom <= a0.dom + 5, `nodos del DOM estables (${a0.dom} → ${a1.dom})`);

// ---------- 1b) contenido a medias en el RENDER (fallbacks) ----------
const partial = await page.evaluate(async () => {
  const C = AK3D.content, G = AK3D.current(), w = console.warn, e = console.error; console.warn = console.error = () => { };
  try {
    C.Fighters.register({ id: 'mc_parcial', name: 'PARCIAL', moveset: 'no_existe', anims: { idle: 'no_existe' }, look: { parts: ['pieza_que_no_existe', { id: 'cape' }] } });
    C.Stages.register({ id: 'mc_stage', name: 'PARCIAL', props: [{ type: 'no_existe' }], ambient: { effect: 'no_existe' } });
    C.Modes.register({ id: 'mc_online', name: 'ONLINE 3D', p2: 'remote', net: 'online' });
  } finally { console.warn = w; console.error = e; }
  Object.assign(G.sel, { mode: 'mc_online', p1: 'mc_parcial', p2: 'mc_parcial', stage: 'mc_stage' });
  window.__patch(); G.startMatch();
  await new Promise(r => setTimeout(r, 1500));
  const res = { mode: G.ctx.mode.id, p1: G.ctx.fighters[0].id, stage: G.ctx.stage.id, off: [...G.guard.off], frame: G.state.frame };
  G.lobby(); res.lobbyHasOnline = !!document.querySelector('.a3-row[data-k=mode] [data-v=mc_online]');
  return res;
});
ok(partial.mode === 'arcade' && partial.p1 === 'mc_parcial' && partial.stage === 'mc_stage' && !partial.off.length && partial.frame > 30 && !partial.lobbyHasOnline,
  `contenido a medias: modo online → ARCADE, luchador y escenario parciales se dibujan, nada apagado (${JSON.stringify(partial)})`);

// ---------- 2) salir y volver a entrar ----------
const l0 = await listeners();
await page.evaluate(() => { window.__oldR = []; });
for (let i = 0; i < 5; i++) {
  await page.evaluate(() => { const G = AK3D.current(); window.__oldR.push(new WeakRef(G.renderer.gl)); window.__oldG = (window.__oldG || []).concat(new WeakRef(G)); });
  await leave3D(i % 2 && GAME ? 'menu' : 'modes');
  await enter3D();
  await page.evaluate(() => { window.__patch(); const G = AK3D.current(); G.startMatch(); });
  await page.waitForTimeout(600);
}
await page.evaluate(() => AK3D.current().lobby());
const l1 = await listeners();
const b1 = await snap();
const retained = await page.evaluate(() => ({ r: window.__oldR.filter(w => w.deref()).length, g: window.__oldG.filter(w => w.deref()).length }));
ok(b1.gl.contexts <= (GAME ? 2 : 1), `contextos WebGL con objetos vivos: ${b1.gl.contexts} (1 del 3D${GAME ? ' + el del 2D si dibuja en WebGL' : ''})`);
ok(retained.r === 0, `renderers viejos liberados de la memoria tras 5 salidas (${retained.r} retenidos)`);
ok(retained.g === 0, `partidas 3D viejas liberadas (${retained.g} retenidas)`);
ok(l1.win <= l0.win && l1.doc <= l0.doc, `escuchadores estables al salir/entrar: window ${l0.win}→${l1.win}, document ${l0.doc}→${l1.doc}`);

// ---------- 3) transiciones con el juego 2D (solo GAME=1) ----------
if (GAME) {
  // a) una notificación / invitación lleva a otra pantalla en mitad del combate
  for (const to of ['online', 'opts', 'menu']) {
    await page.evaluate(() => { const G = AK3D.current(); window.__patch(); G.startMatch(); });
    await page.waitForTimeout(500);
    await leave3D(to);
    const st = await page.evaluate(() => ({ cur: UI.cur, g: !!AK3D.current(), on: document.body.classList.contains('a3d-on'), live: window.__glLive().contexts }));
    ok(st.cur === to && !st.g && !st.on, `combate 3D → pantalla "${to}": el 3D se cierra y libera (${JSON.stringify(st)})`);
    await enter3D();
  }
  // b) carrera: entrar y salir mientras se carga
  await leave3D('modes');
  await page.evaluate(() => { document.querySelector('[data-act=a3d]').click(); setTimeout(() => UI.show('menu'), 700); });   // sale justo cuando el 3D está cargando
  await page.waitForTimeout(2500);
  const race = await page.evaluate(() => ({ cur: UI.cur, g: !!AK3D.current(), live: window.__glLive().contexts }));
  ok(race.cur === 'menu' && !race.g, `salir durante la carga no deja un 3D fantasma (${JSON.stringify(race)})`);
  // c) el 2D sigue entero
  await page.evaluate(() => UI.show('modes')); await page.waitForTimeout(1200);
  const twoD = await page.evaluate(() => ({ modes: UI.cur === 'modes', btn: !!document.querySelector('[data-act=a3d]') }));
  ok(twoD.modes && twoD.btn, 'el juego 2D sigue navegable y el botón ARENA 3D sigue ahí');
} else await leave3D();

ok(!errors.length, 'sin errores en consola' + (errors.length ? ':\n   ' + errors.slice(0, 8).join('\n   ') : ''));
console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK');
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
