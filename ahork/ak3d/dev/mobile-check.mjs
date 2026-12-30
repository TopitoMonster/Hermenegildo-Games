// VALIDACIÓN EN MÓVIL SIMULADO (fase 3) — opcional, en el ordenador, con Playwright:
//   npm i -D playwright && npx playwright install chromium        (una sola vez)
//   node ak3d/dev/mobile-check.mjs                                (desde la carpeta de la web)
//   CHROME=/ruta/a/chrome node ak3d/dev/mobile-check.mjs          (para usar un Chrome ya instalado)
// Abre el banco de pruebas en un "móvil" (780×360, pantalla ×3, táctil, CPU frenada ×4) y para cada calidad:
//  - juega combates con COMBOS RÁPIDOS, ESPECIALES y SÚPER metidos por código (el P1 "aporrea" botones y comandos)
//  - CAMBIA de luchador, paleta y escenario sin salir (todos los escenarios, mezclando luchadores)
//  - mide llamadas de dibujo, triángulos, partículas y área frente al presupuesto del perfil
//  - comprueba que la memoria de GPU vuelve a su nivel tras los cambios (sin fugas)
//  - simula PÉRDIDA DEL CONTEXTO WebGL (lo que pasa en móviles al cambiar de app) y que se recupera
//  - falla si sale cualquier error en consola o si el guardián tuvo que apagar algún subsistema
// No sustituye a probar en un móvil de verdad (FPS y temperatura reales): eso es la checklist de la guía.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const ROOT = resolve(process.argv[2] || '.');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  if (p === '/favicon.ico') { res.writeHead(204); return res.end(); }
  const f = join(ROOT, p); if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try { const b = await readFile(f); res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(0);
// GAME=1 → prueba dentro del juego completo (index.html: roster 2D entero convertido a 3D, sonido del 2D, botón ARENA 3D)
const GAME = process.env.GAME === '1';
const URL0 = `http://localhost:${server.address().port}/` + (GAME ? '' : 'ak3d/dev/');

const { chromium } = await import('playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 780, height: 360 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
const errors = [];
const netErr = [];   // fallos de RED (p. ej. Supabase sin internet): se avisan aparte, no son fallos del 3D
page.on('console', m => { if (m.type() === 'error') (/^Failed to load resource: net::/.test(m.text()) ? netErr : errors).push(m.text()); });
page.on('pageerror', e => errors.push('EXCEPCIÓN ' + e.message));
await page.goto(URL0);
if (GAME) {                                   // entrar como un jugador: Modos → Sin conexión → ARENA 3D
  await page.waitForFunction(() => document.querySelector('[data-act=a3d]'), null, { timeout: 20000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => document.querySelector('[data-act=a3d]').click());
}
await page.waitForFunction(() => window.AK3D && AK3D.current && AK3D.current(), null, { timeout: 30000 });

// "Jugador" que aporrea: combos de normales, 236P, 623P, 214P, dashes, ESP y súper (barra llena cada 4 s)
await page.evaluate(() => {
  const B = { U: 1, D: 2, L: 4, R: 8, P: 16, K: 32, S: 64 };
  const SEQ = [[0, 4], [B.P, 2], [0, 2], [B.P, 2], [0, 2], [B.K, 2], [0, 3], [B.D, 2], [B.D | B.R, 2], [B.R | B.P, 2], [0, 8],
    [B.R, 2], [0, 2], [B.R, 6], [0, 2], [B.D, 2], [B.D | B.P, 2], [0, 2], [B.D | B.K, 2], [0, 6], [B.R, 2], [B.D, 2], [B.D | B.R | B.P, 2], [0, 10],
    [B.S, 2], [0, 10], [B.R | B.S, 2], [0, 10], [B.P, 2], [0, 1], [B.P, 2], [0, 1], [B.P, 2], [0, 6]];
  const flat = []; for (const [b, n] of SEQ) for (let i = 0; i < n; i++) flat.push(b);
  window.__bot = { on: false, i: 0 };
  const g = () => AK3D.current();
  const patch = () => {
    const G = g(); if (G.__patched) return; G.__patched = true;
    const s0 = G.input.sample.bind(G.input);
    G.input.sample = out => { s0(out); if (window.__bot.on && G.state) { const f = G.state.f[0]; let b = flat[window.__bot.i++ % flat.length];
      if (f.facing < 0) b = (b & ~(B.L | B.R)) | (b & B.R ? B.L : 0) | (b & B.L ? B.R : 0);
      out[0] = b; if (G.state.frame % 240 === 0) f.meter = 1000; } return out; };
  };
  window.__start = (mode, p1, p2, stage, pal, gfx) => {
    const G = g(); patch(); G.quality.setMode(gfx); Object.assign(G.sel, { mode, p1, p2, stage, pal, level: '4' }); G.startMatch(); window.__bot.on = true; window.__mx = { calls: 0, tris: 0, vfx: 0, area: 0, frames: 0 };
    const d0 = G.draw.bind(G);
    if (!G.__dpatched) { G.__dpatched = true; G.draw = (a, dt) => { d0(a, dt); const r = G.renderer.gl.info.render, m = window.__mx; if (m) { m.frames++; m.calls = Math.max(m.calls, r.calls); m.tris = Math.max(m.tris, r.triangles); const v = G.vfx.stats(); m.vfx = Math.max(m.vfx, v.live); m.area = Math.max(m.area, v.area); } }; }
  };
});

const all = await page.evaluate(() => ({ fighters: AK3D.current().fighterIds, stages: AK3D.content.Stages.list(s => !s.hidden).map(s => s.id), pals: AK3D.current().fighterIds.map(id => (AK3D.content.Fighters.get(id).palettes || []).length) }));
const report = []; let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.error('✗ ' + msg); } else console.log('✓ ' + msg); };
const SECS = +(process.env.SECS || 6);
let mem0 = null;
for (const gfx of ['bajo', 'medio', 'alta']) {
  const prof = await page.evaluate(g => { const G = AK3D.current(); G.quality.setMode(g); return G.quality.profile; }, gfx);
  for (let k = 0; k < all.stages.length; k++) {
    const st = all.stages[k], p1 = all.fighters[k % all.fighters.length], p2 = all.fighters[(k * 3 + 1) % all.fighters.length];
    const pal = String(k % ((all.pals[k % all.fighters.length] || 0) + 1));
    await page.evaluate(a => window.__start(...a), ['arcade', p1, p2, st, pal, gfx]);
    await page.waitForTimeout(SECS * 1000);
    const m = await page.evaluate(() => ({ ...window.__mx, off: [...AK3D.current().guard.off], mem: { ...AK3D.current().renderer.gl.info.memory }, ev: AK3D.current().vfx.stats() }));
    report.push({ gfx, stage: st, p1, p2, pal, ...m });
    const tag = `${gfx.toUpperCase()} · ${st} · ${p1} vs ${p2} (color ${pal})`;
    ok(m.calls <= prof.calls, `${tag}: llamadas de dibujo máx. ${m.calls}/${prof.calls}`);
    ok(m.tris <= prof.tris, `${tag}: triángulos máx. ${m.tris}/${prof.tris}`);
    ok(m.vfx <= prof.vfxMax && m.area <= prof.vfxArea + 1e-3, `${tag}: partículas máx. ${m.vfx}/${prof.vfxMax}, área máx. ${m.area}/${prof.vfxArea} m² (lanzadas ${m.ev.spawned}, recortadas ${m.ev.dropped + m.ev.evicted})`);
    ok(!m.off.length, `${tag}: ningún subsistema apagado por errores` + (m.off.length ? ' → ' + m.off.join(', ') : ''));
    console.log(`   ${m.frames} frames dibujados en ${SECS}s (CPU ×4 frenada + GPU por software: los FPS reales se miran en el móvil)`);
    if (gfx === 'medio' && k === 0) mem0 = m.mem;
  }
}
// fugas: volver a la combinación inicial en MEDIO y comparar memoria de GPU
await page.evaluate(a => window.__start(...a), ['arcade', all.fighters[0], all.fighters[1 % all.fighters.length], all.stages[0], '0', 'medio']);
await page.waitForTimeout(2500);
const mem1 = await page.evaluate(() => ({ ...AK3D.current().renderer.gl.info.memory }));
ok(mem1.geometries <= mem0.geometries + 4 && mem1.textures <= mem0.textures + 2, `sin fugas tras ${report.length} cambios: geometrías ${mem0.geometries}→${mem1.geometries}, texturas ${mem0.textures}→${mem1.textures}`);
// pérdida de contexto WebGL y recuperación
const lost = await page.evaluate(async () => {
  const G = AK3D.current(), ext = G.renderer.gl.getContext().getExtension('WEBGL_lose_context'); if (!ext) return 'sin extensión';
  ext.loseContext(); await new Promise(r => setTimeout(r, 800)); const paused = G.paused;
  ext.restoreContext(); await new Promise(r => setTimeout(r, 1500));
  const f0 = window.__mx.frames; await new Promise(r => setTimeout(r, 1200));
  return { paused, drawing: window.__mx.frames > f0, lostFlag: G.renderer.lost };
});
ok(lost && lost.paused && lost.drawing && !lost.lostFlag, 'pérdida de contexto WebGL: pausa el combate, se recupera y vuelve a dibujar ' + JSON.stringify(lost));
await page.screenshot({ path: 'ak3d-mobile-check.jpg', quality: 70 });
if (netErr.length) console.log(`   (nota: ${netErr.length} peticiones de red fallidas, normal sin internet / sin backend)`);
ok(!errors.length, 'sin errores en consola' + (errors.length ? ':\n   ' + errors.slice(0, 8).join('\n   ') : ''));
console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK  (captura: ak3d-mobile-check.jpg)');
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
