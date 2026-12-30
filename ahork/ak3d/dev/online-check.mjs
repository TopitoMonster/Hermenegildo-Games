import { chromium, devices } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
// Prueba del online 2 (v127): bots de relleno, relevos y emparejamiento entre dos personas, sin Supabase
// (un Supabase falso con BroadcastChannel hace de servidor de tiempo real entre las dos pestañas).
// Uso, desde la carpeta de la web: node ak3d/dev/online-check.mjs   (necesita Playwright, como memory-check)
import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.argv[2] || path.resolve(HERE, '../..'); const OUT = process.argv[3] || path.resolve(process.cwd(), 'online-check-capturas');
const FAKE_SB = `(() => {
  const bcs = new Set();
  const mkChan = (name) => {
    const bc = new BroadcastChannel('fake-' + name); let cb = null;
    bc.onmessage = (m) => { cb && cb({ payload: m.data }); };
    const ch = {
      on(t, f, c) { cb = c; return ch; },
      subscribe(s) { setTimeout(() => s && s('SUBSCRIBED'), 30); return ch; },
      send(m) { bc.postMessage(m.payload); return Promise.resolve('ok'); },
      _close() { bc.close(); }
    };
    return ch;
  };
  const noop = () => Promise.resolve({ data: { session: null, user: null, subscription: { unsubscribe() {} } }, error: null });
  const auth = new Proxy({}, { get: (_, k) => k === 'onAuthStateChange' ? () => ({ data: { subscription: { unsubscribe() {} } } }) : noop });
  const client = { auth, channel: (n) => mkChan(n), removeChannel: (c) => { try { c._close(); } catch (_) {} },
    rpc: (n, x) => Promise.resolve(window.__rpc ? window.__rpc(n, x) : { data: null, error: { message: 'offline test' } }),
    from: () => new Proxy({}, { get: () => () => Promise.resolve({ data: null, error: { message: 'x' } }) }),
    functions: { invoke: () => Promise.resolve({ data: null, error: { message: 'x' } }) } };
  const fake = { createClient: () => client };
  Object.defineProperty(window, 'supabase', { get: () => fake, set() {}, configurable: false });
})();
`;
fs.mkdirSync(OUT, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/json', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8765);
const fails = []; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) fails.push(m); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'], serviceWorkers: 'block' });
await ctx.addInitScript({ content: FAKE_SB });
await ctx.route(/^(?!http:\/\/localhost:8765).*/, (r) => r.abort());
const errs = [];
const open = async () => { const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => {  if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8765/index.html'); await p.waitForFunction(() => window.AKOnline && typeof UI !== 'undefined'); await p.waitForTimeout(500); return p; };
const W = (p, ms) => p.waitForTimeout(ms);
const A = await open();
ok(await A.evaluate(() => GAME_VER >= 127 && AKOnline.VER), 'versión 127+ y módulo cargado');
// nombres
const names = await A.evaluate(() => { const s = new Set(); for (let i = 0; i < 300; i++) s.add(AKOnline.BotNames.next()); return [...s]; });
ok(names.length === 300 && names.every((n) => /^[A-Za-z0-9_.]{3,16}$/.test(n)), '300 nombres de bot distintos y válidos: ' + names.slice(0, 12).join(', '));
// menú
await A.evaluate(() => { Store.set('ahork_on_pick', null); document.querySelector('#nb-close, .nb-close')?.click(); UI.show('online'); });
await W(A, 1500);
await A.evaluate(() => { document.querySelectorAll('.overlay:not([hidden])').forEach(o=>{o.hidden=true}); });
ok(await A.evaluate(() => OnlineUI.tab === 'quick' && !document.querySelector('#on-quick').hidden && document.querySelectorAll('.ol-mode').length === 4), 'menú nuevo: 4 tarjetas y PARTIDA RÁPIDA por defecto');
await A.screenshot({ path: OUT + '/1-menu-sin-luchador.png' });
await A.evaluate((s) => document.querySelector(s).click(), '#oq-go'); await W(A, 300);
ok(await A.evaluate(() => !AKOnline.Quick.searching), 'sin luchador no busca (pide elegir)');
await A.evaluate((s) => document.querySelector(s).click(), '#on-grid .card:nth-child(3)'); await W(A, 400);
ok(await A.evaluate(() => Store.get('ahork_on_pick') === OnlineUI.pick), 'luchador guardado');
await A.evaluate((s) => document.querySelector(s).click(), '.ol-mode.m-relay'); await W(A, 400);
await A.screenshot({ path: OUT + '/2-menu-relevos.png' });
// --- bot 1v1
await A.evaluate((s) => document.querySelector(s).click(), '.ol-mode.m-quick'); await W(A, 200);
await A.evaluate((s) => document.querySelector(s).click(), '#oq-go'); await W(A, 2500);
ok(await A.evaluate(() => AKOnline.Quick.searching), 'buscando');
await A.screenshot({ path: OUT + '/3-buscando.png' });
await A.waitForFunction(() => AKOnline.Quick.cur && AKOnline.Quick.cur.bot, null, { timeout: 15000 });
await W(A, 300); await A.screenshot({ path: OUT + '/4-encontrado-bot.png' });
await A.waitForFunction(() => UI.cur === 'game', null, { timeout: 8000 });
await W(A, 900); await A.screenshot({ path: OUT + '/5-vs-bot.png' });
const c1 = await A.evaluate(() => ({ mode: G.cfg.mode, lvl: G.cfg.level, bot: G.cfg.bot, vsi: VSI.mode, pad: G.f[1].pad === Pads.cpu, acc: VSI.acc }));
ok(c1.mode === 'cpu' && c1.lvl === 4 && c1.bot && c1.pad, 'bot 1v1 en LEYENDA: ' + JSON.stringify(c1));
ok(c1.vsi === 'PARTIDA RÁPIDA' && c1.acc[1].un === c1.bot.un, 'presentación online con el nombre del bot');
// acabar: KO al bot dos rondas
for (let r = 0; r < 2; r++) {
  await A.waitForFunction(() => G.phase === 'fight', null, { timeout: 15000 });
  await A.evaluate(() => { G.f[1].hp = 0; G.onKO(G.f[0], G.f[1]); });
  await A.waitForFunction(() => G.phase !== 'ko' , null, { timeout: 15000 });
}
await A.waitForFunction(() => !document.querySelector('#result').hidden, null, { timeout: 15000 });
await W(A, 600); await A.screenshot({ path: OUT + '/6-resultado-bot.png' });
const r1 = await A.evaluate(() => ({ again: document.querySelector('#rs-again').textContent, st: document.querySelector('#res-stats').textContent }));
ok(/BUSCAR OTRA/.test(r1.again) && /HAS GANADO/.test(r1.st) && /XP/.test(r1.st), 'resultado: ' + JSON.stringify(r1));
// buscar otra
await A.evaluate(() => { const b = document.querySelector('#rs-again'); const r = b.getBoundingClientRect(); const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); b.click(); }); await W(A, 1800);
{ const d = await A.evaluate(() => ({ cur: UI.cur, s: AKOnline.Quick.searching, qc: AKOnline.Quick.cur, picked: OnlineUI.picked, tab: OnlineUI.tab })); ok(d.cur === 'online' && d.s, 'BUSCAR OTRA vuelve a la cola ' + JSON.stringify(d)); }
await A.evaluate(() => document.querySelector('#oq-cancel').click()); await W(A, 300);
ok(await A.evaluate(() => !AKOnline.Quick.searching && !AKOnline.Quick.mm), 'cancelar sale de la cola');
// --- bot 2v2 (salgo segundo)
await A.evaluate((s) => document.querySelector(s).click(), '.ol-mode.m-relay'); await W(A, 200);
await A.evaluate((s) => document.querySelector(s).click(), '#oq-ord [data-ord="1"]'); await A.evaluate((s) => document.querySelector(s).click(), '#oq-go');
await A.waitForFunction(() => UI.cur === 'game' && G.cfg.relay, null, { timeout: 20000 });
await A.waitForFunction(() => G.phase === 'fight', null, { timeout: 15000 });
await W(A, 1500); await A.screenshot({ path: OUT + '/7-relevos-bot.png' });
let s = await A.evaluate(() => ({ who: G.cfg.relay.who, b0: G.f[0]._bot, pad0: G.f[0].pad.bot, x0: G.f[0].x, hud: !document.querySelector('#rly-hud').hidden }));
ok(s.b0 && s.pad0 && s.hud && s.who[0][0] === 'bot', 'relevos: abre mi compañero bot con su mando propio: ' + JSON.stringify(s));
await A.evaluate(() => { G.f[0].hp = 0; G.onKO(G.f[1], G.f[0]); window._hp1 = G.f[1].hp; });
await A.waitForFunction(() => G.cfg.relay.idx[0] === 1, null, { timeout: 15000 });
s = await A.evaluate(() => ({ idx: G.cfg.relay.idx, me: !G.f[0]._bot && G.f[0].pad === Pads.p1, hp1: G.f[1].hp, was: window._hp1, round: G.round }));
ok(s.me && s.hp1 === Math.min(1000, s.was + 120), 'relevo: entro yo con Pads.p1 y el rival conserva vida (+120): ' + JSON.stringify(s));
await A.waitForFunction(() => G.phase === 'fight', null, { timeout: 15000 });
await A.evaluate(() => { G.f[1].hp = 0; G.onKO(G.f[0], G.f[1]); });
await A.waitForFunction(() => G.cfg.relay.idx[1] === 1, null, { timeout: 15000 });
await A.waitForFunction(() => G.phase === 'fight', null, { timeout: 15000 });
await A.evaluate(() => { G.f[1].hp = 0; G.onKO(G.f[0], G.f[1]); });
await A.waitForFunction(() => !document.querySelector('#result').hidden, null, { timeout: 15000 });
await W(A, 600); await A.screenshot({ path: OUT + '/8-resultado-relevos.png' });
ok(await A.evaluate(() => /GANA TU EQUIPO/.test(document.querySelector('#res-title').textContent) && G.champSide === 0), 'relevos: gana mi equipo');
// --- humanos: 2 páginas, 2v2
await A.evaluate(() => UI.show('online')); await W(A, 1200);
const B = await open();
await B.evaluate(() => { Store.set('ahork_on_pick', 'bou'); UI.show('online'); }); await W(B, 1500);
for (const P of [A, B]) await P.evaluate(() => document.querySelectorAll('.overlay:not([hidden])').forEach(o=>{o.hidden=true}));
await A.evaluate((s) => document.querySelector(s).click(), '.ol-mode.m-relay'); await B.evaluate((s) => document.querySelector(s).click(), '.ol-mode.m-relay');
await A.evaluate(() => { AKOnline.Quick.ord = 0; }); await B.evaluate(() => { AKOnline.Quick.ord = 0; });
await A.evaluate((s) => document.querySelector(s).click(), '#oq-go'); await W(A, 400); await B.evaluate((s) => document.querySelector(s).click(), '#oq-go');
await Promise.all([A, B].map((P) => P.waitForFunction(() => UI.cur === 'game' && G.cfg && G.cfg.relay, null, { timeout: 25000 })));
const hs = await Promise.all([A, B].map((P) => P.evaluate(() => ({ net: G.net, bot: !!G.cfg.bot, who: G.cfg.relay.who, names: G.cfg.relay.names, ids: G.cfg.relay.teams.map(t => t.map(a => a.id)), vsi: VSI.mode }))));
ok(hs[0].net && hs[1].net && hs[0].net !== hs[1].net && !hs[0].bot, 'dos personas emparejadas (no bot): ' + JSON.stringify(hs));
ok(JSON.stringify(hs[0].ids) === JSON.stringify(hs[1].ids) && JSON.stringify(hs[0].names) === JSON.stringify(hs[1].names), 'los dos móviles ven los mismos equipos');
const H = hs[0].net === 'h' ? A : B, Gs = H === A ? B : A;
await H.waitForFunction(() => G.phase === 'fight', null, { timeout: 15000 });
await W(H, 600); await Gs.screenshot({ path: OUT + '/9-relevos-humanos-invitado.png' });
await H.evaluate(() => { G.f[0].hp = 0; G.onKO(G.f[1], G.f[0]); });
await H.waitForFunction(() => G.cfg.relay.idx[0] === 1, null, { timeout: 15000 });
await Gs.waitForFunction(() => G.cfg.relay.idx[0] === 1, null, { timeout: 8000 }).catch(() => {});
const g2 = await Gs.evaluate(() => ({ idx: G.cfg.relay.idx, a0: G.f[0].app.id }));
const h2 = await H.evaluate(() => ({ idx: G.cfg.relay.idx, a0: G.f[0].app.id, bot0: G.f[0]._bot, pad: G.f[0].pad.bot }));
ok(g2.idx[0] === 1 && g2.a0 === h2.a0 && h2.bot0 && h2.pad, 'relevo sincronizado anfitrión→invitado (entra el bot del anfitrión): ' + JSON.stringify([h2, g2]));
await H.waitForFunction(() => G.phase === 'fight', null, { timeout: 15000 });
await W(H, 1500);
const moved = await H.evaluate(() => new Promise(r => { const x = G.f[0].x; setTimeout(() => r(Math.abs(G.f[0].x - x) + (G.f[0].state !== 'idle' ? 1 : 0)), 1500); }));
ok(moved > 0, 'el bot compañero se mueve solo en el anfitrión');
// --- puntos de partida rápida (SQL v7 simulado en la página): con cuenta, ganar al bot da puntos; abandonar quita
const C = await open();
await C.evaluate(() => {
  window.__calls = [];
  window.__rpc = (n, x) => {
    window.__calls.push([n, x]);
    if (n === 'ak_bot_start') return { data: { ok: true, id: 'm' + window.__calls.length }, error: null };
    if (n === 'ak_bot_report') { const d = x.p_won ? 7 : -5; return { data: { done: true, delta: d, me: { mmr: Cloud.me.mmr + d } }, error: null }; }
    return { data: null, error: { message: 'offline test' } };
  };
  Cloud.setMe({ id: '00000000-0000-0000-0000-0000000000aa', username: 'tester', mmr: 1200, wins: 3, losses: 2, games: 12 });
  Store.set('ahork_on_pick', 'marc'); UI.show('online');
});
await W(C, 1500);
await C.evaluate(() => document.querySelectorAll('.overlay:not([hidden])').forEach(o => { o.hidden = true; }));
ok(await C.evaluate(() => /5 y 10 puntos/.test(document.querySelector('#oq-d').textContent)), 'el menú explica los puntos (5-10)');
await C.evaluate(() => { AKOnline.Quick.search('1v1'); });
await C.waitForFunction(() => UI.cur === 'game' && G.cfg && G.cfg.bot, null, { timeout: 20000 });
for (let r = 0; r < 2; r++) {
  await C.waitForFunction(() => G.phase === 'fight', null, { timeout: 15000 });
  await C.evaluate(() => { G.f[1].hp = 0; G.onKO(G.f[0], G.f[1]); });
  await C.waitForFunction(() => G.phase !== 'ko', null, { timeout: 15000 });
}
await C.waitForFunction(() => /PUNTOS/.test(document.querySelector('#rr-t').textContent), null, { timeout: 15000 });
await W(C, 500); await C.screenshot({ path: OUT + '/10-puntos-bot.png' });
const p1 = await C.evaluate(() => ({ t: document.querySelector('#rr-t').textContent, box: !document.querySelector('#res-rank').hidden, mmr: Cloud.me.mmr, calls: window.__calls.map(c => c[0] + ':' + JSON.stringify(c[1])) }));
ok(p1.box && /\+7 PUNTOS/.test(p1.t) && p1.mmr === 1207 && p1.calls.some(c => /ak_bot_start:\{"p_mode":"1v1"\}/.test(c)) && p1.calls.some(c => /ak_bot_report:.*"p_won":true/.test(c)), 'victoria contra bot: +7 del servidor: ' + JSON.stringify(p1));
await C.evaluate(() => document.querySelector('#rs-again').click());
await C.waitForFunction(() => UI.cur === 'game' && G.cfg && G.cfg.bot && G.phase === 'fight', null, { timeout: 30000 });
await C.evaluate(() => { window.__calls = []; UI.show('online'); });
await C.waitForFunction(() => window.__calls.some(c => c[0] === 'ak_bot_report'), null, { timeout: 10000 }).catch(() => {});
const p2 = await C.evaluate(() => ({ calls: window.__calls.map(c => c[0] + ':' + JSON.stringify(c[1])), mmr: Cloud.me.mmr }));
ok(p2.calls.some(c => /ak_bot_report:.*"p_won":false/.test(c)) && p2.mmr === 1202, 'salir a mitad contra bot = derrota (-5): ' + JSON.stringify(p2));
ok(errs.filter(e => !/offline test|Failed to load|net::|supabase|ERR_|404/.test(e)).length === 0, 'sin errores JS: ' + errs.slice(0, 5).join(' | '));
await browser.close(); srv.close();
console.log(fails.length ? 'FALLOS: ' + fails.length : 'TODO OK');
process.exit(fails.length ? 1 : 0);
