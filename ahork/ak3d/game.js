// ORQUESTADOR del modo 3D: une simulación (combat/), render (renderer/), entrada (input/), interfaz (ui/)
// y puente (network/). No contiene datos de luchadores, golpes ni escenarios: todo sale de los registros.
import * as C from './core/content.js';
import { EventBus, HOOKS } from './core/events.js';
import { FixedLoop } from './core/loop.js';
import { buildContext, createState, step, hurtbox, hitbox } from './combat/sim.js';
import { aiInput } from './combat/ai.js';
import { Renderer3D } from './renderer/renderer.js';
import { Quality, detectDevice, MODES, PROFILES } from './renderer/quality.js';
import { FighterRig, lookWithPalette } from './renderer/rig.js';
import { VFXManager } from './renderer/vfx.js';
import { Guard } from './renderer/guard.js';
import { FeelDirector } from './feel/director.js';
import { AudioFX } from './audio/audio.js';
import { FX } from './renderer/fx.js';
import { InputManager } from './input/input.js';
import { HUD } from './ui/hud.js';
import { Menus } from './ui/menus.js';
import { registerHostRoster } from './data/index.js';

const LEVELS = [{ id: '1', label: 'FÁCIL' }, { id: '2', label: 'NORMAL' }, { id: '3', label: 'DIFÍCIL' }, { id: '4', label: 'LEYENDA' }];
const pick = a => a[Math.floor(Math.random() * a.length)];

export class Game {
  constructor(container, bridge, { dev = false } = {}) {
    this.root = container; this.bridge = bridge; this.dev = dev;
    container.classList.add('a3-root'); container.innerHTML = '';
    this.events = new EventBus();
    this.device = detectDevice();
    this.guard = new Guard({ dev });
    this.quality = new Quality({ mode: bridge.load('gfx', 'auto'), device: this.device, onChange: (p, why) => this.onQuality(p, why) });
    this.view = document.createElement('div'); this.view.className = 'a3-view'; container.appendChild(this.view);
    this.renderer = new Renderer3D(this.view, this.quality, {
      onContextLost: () => { this.loop.stop(); if (this.mode === 'match' && !this.paused) this.togglePause(); this.hud.say('Recuperando gráficos…', 600); },
      onContextRestored: () => { this.hud.say('', 0); this.loop.start(); },
    });
    this.hud = new HUD(container);
    this.menus = new Menus(container, { sfx: n => bridge.sfx(n) });
    this.input = new InputManager(container, { onPause: () => this.togglePause(), onPress: () => bridge.vibrate(8) });
    this.input.showTouch(false);
    this.hud.pauseBtn.addEventListener('click', () => this.togglePause());
    const rot = document.createElement('div'); rot.className = 'a3-rotate'; rot.innerHTML = '<b>↻</b>Gira el móvil para jugar'; container.appendChild(rot);

    const hostIds = registerHostRoster(bridge.roster());
    // en el juego: el roster 2D + luchadores 3D no ocultos; sin roster (o en dev): también las plantillas
    // fase 4: status 'wip' (contenido a medias) solo en /ak3d/dev/; y nunca un luchador que no se pueda montar
    this.fighterIds = C.Fighters.list(f => (!f.hidden || dev || !hostIds.length) && (f.status !== 'wip' || dev) && C.fighterUsable(f)).map(f => f.id);
    if (!this.fighterIds.length) this.fighterIds = C.Fighters.ids().slice(0, 1);
    // fase 4: escuchador con nombre para poder QUITARLO al salir (el contenedor sobrevive a la partida y lo retenía entera)
    this.onPtr = e => { if (e.pointerType === 'touch') this.usedTouch = true; if (this.audio) this.audio.ensure(); };
    container.addEventListener('pointerdown', this.onPtr, { passive: true });
    this.onKey = () => this.audio.ensure(); addEventListener('keydown', this.onKey);
    const sv = bridge.load('sel', {});
    const okF = id => this.fighterIds.includes(id);
    this.sel = {
      mode: this.modeOk(C.Modes.get(sv.mode)) ? sv.mode : 'arcade',
      p1: okF(sv.p1) ? sv.p1 : this.fighterIds[0],
      p2: sv.p2 === 'random' || okF(sv.p2) ? sv.p2 : 'random',
      stage: sv.stage === 'random' || this.stageIds().includes(sv.stage) ? sv.stage : (this.stageIds()[0] || 'dojo'),
      level: ['1', '2', '3', '4'].includes(sv.level) ? sv.level : '2',
      pal: typeof sv.pal === 'string' ? sv.pal : '0',
    };
    // fase 3: temblor de cámara normal/suave (respeta "reducir movimiento" del sistema)
    let rm = false; try { rm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { }
    this.motion = bridge.load('motion', rm ? 'suave' : 'normal');
    if (this.device.coarse && C.Modes.get(this.sel.mode).desktopOnly) this.sel.mode = 'arcade';

    this.loop = new FixedLoop({ update: () => this.tick(), render: (a, dt) => this.draw(a, dt) });
    this.inp = [0, 0]; this.prev = [[0, 0], [0, 0]]; this.renderFrame = 0; this.focusK = 0; this.showBoxes = false;
    this.boxes = { hurt: [null, null], hit: [null, null], proj: new Array(8).fill(null), _h: [{}, {}], _k: [{}, {}], _p: Array.from({ length: 8 }, () => ({})) };
    this.rigs = [null, null];
    // fase 3: gestor central de VFX (pool fijo) + director de sensaciones + audio reactivo, aislados con el guardián
    this.vfx = new VFXManager(this.renderer.scene, this.quality, { cap: 220 });
    this.fx = new FX(this.renderer.scene, this.quality, this.vfx);
    this.audio = new AudioFX(bridge);
    this.renderer.camera.setMotion(this.motion === 'suave' ? 0.35 : 1);
    this.feel = new FeelDirector({ vfx: this.vfx, camera: this.renderer.camera, audio: this.audio, hud: this.hud, bridge, guard: this.guard, rigs: () => this.rigs, fighters: [] });

    this.onVis = () => { if (document.hidden) this.background(); else this.foreground(); };
    this.onHide = () => this.background();
    this.onShow = () => { if (!document.hidden) this.foreground(); };
    this.onResize = () => { if (this.mode === 'match' && !this.paused && this.isPortrait()) this.togglePause(); };
    document.addEventListener('visibilitychange', this.onVis); addEventListener('pagehide', this.onHide); addEventListener('pageshow', this.onShow);
    document.addEventListener('freeze', this.onHide); addEventListener('resize', this.onResize);
    this.active = true;
    this.lobby();
    this.loop.start();
  }
  isPortrait() { return this.device.coarse && innerHeight > innerWidth; }
  /** Fase 4 · FALLBACKS: qué modos/escenarios se pueden elegir AHORA. Un modo con datos a medias (mecánica que falta,
   *  online/ranked sin netcode, premios sin backend) no sale en el lobby, en vez de romper al pulsar ¡A LUCHAR!. */
  modeOk(m) { return !!m && C.modeReady(m, { dev: this.dev, touch: this.device.coarse, backend: !!(this.bridge.host && this.bridge.host.rpc) }); }
  stageIds() { return C.Stages.list(x => !x.hidden && (x.status !== 'wip' || this.dev)).map(x => x.id); }
  on(name, fn) { if (!HOOKS.includes(name)) console.warn('[ak3d] hook desconocido', name); return this.events.on(name, fn); }

  /* ------------------------------ LOBBY ------------------------------ */
  resolvedSel() {
    const s = { ...this.sel };
    if (s.p2 === 'random') s.p2 = this.p2Pick && this.p2Pick !== s.p1 ? this.p2Pick : (this.p2Pick = pick(this.fighterIds.filter(id => id !== s.p1)) || s.p1);
    if (s.stage === 'random') s.stage = this.stagePick || (this.stagePick = pick(this.stageIds()) || 'dojo');
    // fase 4: si algo guardado ya no existe (contenido retirado o a medias) → valores seguros, nunca un error
    if (!C.Fighters.has(s.p1)) s.p1 = this.fighterIds[0];
    if (!C.Fighters.has(s.p2)) s.p2 = this.fighterIds.find(id => id !== s.p1) || s.p1;
    if (!C.Stages.has(s.stage)) s.stage = this.stageIds()[0] || 'dojo';
    if (!this.modeOk(C.Modes.get(s.mode))) s.mode = 'arcade';
    return s;
  }
  preview() {
    const s = this.resolvedSel(); this.ctxSel = s;
    this.ctx = buildContext(C, s); this.state = createState(this.ctx, 1);
    this.setRigs(); this.setStage(); this.renderer.camera.reset(0);
    this.syncPrev();
  }
  setStage() { this.renderer.setStage(this.ctx.stage); this.vfx.setAmbient(this.ctx.stage.ambient); }
  /** Paleta de cada lado: P1 la elegida; P2 la normal, salvo espejo con la misma paleta → la siguiente. */
  palettes(s = this.lastSel || this.resolvedSel()) {
    const d1 = C.Fighters.get(s.p1), n1 = (d1.palettes || []).length;
    const p1 = Math.min(+this.sel.pal || 0, n1);
    let p2 = 0;
    if (s.p1 === s.p2 && p2 === p1) p2 = n1 ? (p1 + 1) % (n1 + 1) : 0;
    return [p1, p2];
  }
  palOptions() {
    const d = C.Fighters.get(this.sel.p1);
    return [{ id: '0', label: 'NORMAL', color: d.look.top }, ...(d.palettes || []).map((p, i) => ({ id: String(i + 1), label: p.name || `COLOR ${i + 2}`, color: lookWithPalette(d, i + 1).top }))];
  }
  lobby() {
    this.mode = 'lobby'; this.paused = false; this.resultAt = 0;
    this.input.enable(false); this.input.showTouch(false); this.hud.show(false); this.fx.enableDebug(false);
    this.menus.hideOver();
    // fase 4: al volver al lobby desde PAUSA o RESULTADO no quedan partículas, temblor ni reacciones del combate anterior
    this.vfx.clear(); this.feel.reset(); for (const r of this.rigs) if (r) { r.shakeX = 0; r.imp = 0; }
    this.root.classList.remove('a3-playing');
    this.p2Pick = null; this.stagePick = null;
    this.preview();
    const F = id => C.Fighters.get(id);
    const modes = C.Modes.list(m => !m.hidden && this.modeOk(m));
    if (!modes.some(m => m.id === this.sel.mode)) this.sel.mode = 'arcade';
    const isCpu = () => C.Modes.get(this.sel.mode).p2 === 'cpu';
    const fOpts = this.fighterIds.map(id => ({ id, label: F(id).name, color: F(id).look.aura }));
    this.menus.lobby({
      help: this.device.coarse ? 'Joystick: izquierda · P puño · K patada · ESP especial (delante+ESP embestida, abajo+ESP gancho; con la barra llena: SÚPER)'
        : 'WASD moverse · F puño · G patada · H especial · ↓↘→+F bola · →↓↘+F gancho · Esc pausa · 2º jugador: flechas y , . /',
      rows: [
        { k: 'mode', label: 'MODO', value: this.sel.mode, options: modes.map(m => ({ id: m.id, label: m.name })) },
        { k: 'p1', label: 'TÚ', value: this.sel.p1, options: fOpts },
        { k: 'pal', label: 'COLOR', value: this.sel.pal, options: this.palOptions() },
        { k: 'p2', label: 'RIVAL', value: this.sel.p2, options: [{ id: 'random', label: '🎲 ALEATORIO' }, ...fOpts] },
        { k: 'stage', label: 'ESCENARIO', value: this.sel.stage, options: [{ id: 'random', label: '🎲 ALEATORIO' }, ...this.stageIds().map(id => ({ id, label: C.Stages.get(id).name }))] },
        { k: 'level', label: 'CPU', value: this.sel.level, options: LEVELS, hidden: !isCpu() },
        { k: 'gfx', label: 'GRÁFICOS', value: this.quality.mode, options: MODES.map(m => ({ id: m, label: m === 'auto' ? 'AUTO' : PROFILES[m].label })) },
      ],
      vs: () => { const s = this.resolvedSel(); return { a: F(s.p1).name, b: F(s.p2).name, stage: C.Stages.get(s.stage).name }; },
      onChange: (k, v) => {
        if (k === 'gfx') { this.quality.setMode(v); this.bridge.save('gfx', v); return; }
        this.sel[k] = v; this.bridge.save('sel', this.sel);
        if (k === 'mode') this.menus.updateRow('level', { hidden: !isCpu() });
        if (k === 'p1') { this.sel.pal = '0'; this.bridge.save('sel', this.sel); this.menus.updateRow('pal', { value: '0', options: this.palOptions() }); }
        if (k === 'p2') this.p2Pick = null; if (k === 'stage') this.stagePick = null;
        if (k === 'p1' || k === 'p2' || k === 'stage' || k === 'pal') this.preview();
      },
      onGo: () => this.startMatch(),
      onBack: () => this.exit(),
    });
  }
  setRigs() {
    const pals = this.palettes(this.ctxSel || this.resolvedSel()), lv = this.quality.profile.level;
    for (let i = 0; i < 2; i++) {
      const d = this.ctx.fighters[i];
      if (this.rigs[i] && this.rigs[i].matches(d, pals[i], lv)) continue;
      if (this.rigs[i]) this.rigs[i].dispose();
      this.rigs[i] = new FighterRig(d, this.quality, { palette: pals[i] }); this.rigs[i].level = lv; this.rigs[i].addTo(this.renderer.scene);
    }
    this.feel.setFighters(this.ctx.fighters);
  }
  syncPrev() { for (let i = 0; i < 2; i++) { this.prev[i][0] = this.state.f[i].x; this.prev[i][1] = this.state.f[i].y; } }

  /* ------------------------------ COMBATE ------------------------------ */
  startMatch(again = false) {
    const s = again && this.lastSel ? this.lastSel : this.resolvedSel();
    this.lastSel = s; this.ctxSel = s;
    this.ctx = buildContext(C, s);
    this.state = createState(this.ctx, (Date.now() ^ (Math.random() * 4294967296)) >>> 0);
    this.level = +this.sel.level || 2;
    this.setRigs(); this.setStage(); this.renderer.camera.reset(0); this.syncPrev();
    this.vfx.clear(); this.feel.reset(); this.guard.reset();
    // precalentar shaders (luchadores, escenario, proyectiles, partículas) ANTES del primer golpe
    const R = this.renderer;
    this.guard.prewarm(R.gl, R.scene, R.camera.cam, on => { this.fx.prewarm(on); this.vfx.mesh.count = on ? 1 : 0; });
    this.menus.hideLobby(); this.menus.hideOver();
    this.hud.setup(this.ctx.fighters, this.state); this.hud.show(true);
    if (!again) this.showBoxes = !!this.ctx.mode.hitboxes;
    this.fx.enableDebug(this.showBoxes);
    this.input.enable(true); this.input.showTouch(this.device.coarse || this.usedTouch);
    this.root.classList.add('a3-playing');
    this.mode = 'match'; this.paused = false; this.resultAt = 0; this.lastPhase = '';
    this.bridge.music(this.ctx.stage.music || 'fight'); this.bridge.sfx('gong');
  }
  tick() {
    if (this.mode !== 'match' || this.paused) return;
    const s = this.state, ctx = this.ctx;
    for (let i = 0; i < 2; i++) { this.prev[i][0] = s.f[i].x; this.prev[i][1] = s.f[i].y; }
    this.input.sample(this.inp);
    if (ctx.mode.p2 === 'cpu') this.inp[1] = aiInput(s, ctx, 1, this.level);
    else if (ctx.mode.p2 === 'dummy') this.inp[1] = 0;
    step(s, ctx, this.inp);
    if (s.phase !== this.lastPhase) { if (s.phase === 'fight') { this.hud.say('¡LUCHA!', 45, 'go'); this.bridge.sfx('confirm'); } this.lastPhase = s.phase; }
    for (const e of s.events) {
      this.guard.run('react', () => this.react(e));
      this.guard.run('feel', () => this.feel.onEvent(e, s));
      this.events.emit(e.type, e);
    }
    if (s.over && !this.resultAt) this.resultAt = s.frame + 110;
    if (this.resultAt && s.frame >= this.resultAt) { this.resultAt = Infinity; this.showResult(); }
  }
  react(e) {
    const F = this.ctx.fighters, hud = this.hud, B = this.bridge;
    switch (e.type) {
      case 'onRoundStart': hud.say(this.state.roundsToWin > 5 ? 'ENTRENAMIENTO' : `RONDA ${e.round}`, 70); break;
      // fase 3: chispas, temblor, sonido y vibración de golpes/bloqueos/especiales/K.O. → feel/director.js (por datos)
      case 'onProjectile': B.sfx(C.Projectiles.get(e.projectile).hits > 1 ? 'superfire' : 'fire'); break;
      case 'onSuper': hud.flashScreen('aura'); hud.say(`${F[e.side].name}\n${(C.Moves.get(e.move) || {}).name || 'SÚPER'}`, 50, 'super'); break;
      case 'onKO': hud.say('K.O.', 120, 'big'); hud.flashScreen('white'); break;
      case 'onTimeUp': hud.say('¡TIEMPO!', 90, 'big'); B.sfx('gong'); break;
      case 'onRoundEnd': {
        const w = e.winner;
        if (w < 0) hud.say('EMPATE', 80);
        else { const f = this.state.f[w]; hud.say(f.hp === f.hpMax ? `¡PERFECTO!\n${F[w].name}` : `${F[w].name}\nGANA LA RONDA`, 80); }
        break;
      }
      case 'onMatchEnd': {
        const s = this.lastSel, me = this.state.f[0];
        this.bridge.recordMatch({ mode: this.ctx.mode.id, p1: s.p1, p2: s.p2, stage: s.stage, won: e.winner === 0, wins: e.wins, maxCombo: me.maxCombo, dmg: me.dmgDone, ver: this.bridge.gameVer });
        break;
      }
    }
  }
  showResult() {
    const s = this.state, w = s.winner, F = this.ctx.fighters, me = s.f[0];
    this.input.enable(false);
    const title = w < 0 ? 'EMPATE' : `¡${F[w].name} GANA!`;
    const sub = (w >= 0 && F[w].quote ? `“${F[w].quote}”  ·  ` : '') + `Combo máx. ${me.maxCombo} · Daño ${me.dmgDone} · Rondas ${s.f[0].wins}-${s.f[1].wins}`;
    this.menus.over(title, sub, [{ id: 'again', label: 'REVANCHA', main: true }, { id: 'lobby', label: 'CAMBIAR LUCHADORES' }, { id: 'exit', label: 'SALIR' }], b => {
      if (b === 'again') this.startMatch(true); else if (b === 'lobby') this.lobby(); else this.exit();
    }, 'result');
  }
  togglePause() {
    if (this.mode !== 'match' || (this.state && this.state.over)) return false;
    this.paused = !this.paused;
    if (this.paused) { this.input.enable(false); this.paintPause(); this.bridge.sfx('select'); }
    else { this.menus.hideOver(); this.input.enable(true); }
    return true;
  }
  paintPause() {
    this.menus.over('PAUSA', this.isPortrait() ? 'Gira el móvil para seguir' : '', [
      { id: 'resume', label: 'CONTINUAR', main: true }, { id: 'restart', label: 'REINICIAR' },
      { id: 'boxes', label: 'VER CAJAS: ' + (this.showBoxes ? 'SÍ' : 'NO') }, { id: 'gfx', label: 'GRÁFICOS: ' + this.quality.label() },
      { id: 'motion', label: 'TEMBLOR: ' + (this.motion === 'suave' ? 'SUAVE' : 'NORMAL') },
      { id: 'lobby', label: 'LOBBY' }, { id: 'exit', label: 'SALIR DEL 3D' }], b => {
      if (b === 'resume') this.togglePause();
      else if (b === 'restart') this.startMatch(true);
      else if (b === 'boxes') { this.showBoxes = !this.showBoxes; this.fx.enableDebug(this.showBoxes); this.paintPause(); }
      else if (b === 'gfx') { this.bridge.save('gfx', this.quality.cycle()); this.paintPause(); }
      else if (b === 'motion') { this.motion = this.motion === 'suave' ? 'normal' : 'suave'; this.bridge.save('motion', this.motion); this.renderer.camera.setMotion(this.motion === 'suave' ? 0.35 : 1); this.paintPause(); }
      else if (b === 'lobby') this.lobby(); else this.exit();
    });
  }
  /* ------------------------------ CICLO DE VIDA ------------------------------ */
  background() {
    if (!this.active) return;
    if (this.mode === 'match' && !this.paused && !(this.state && this.state.over)) this.togglePause();
    this.input.releaseAll(); this.loop.stop();
  }
  foreground() { if (this.active && !this.loop.running) { this.renderer.resize(); this.loop.start(); } }
  onQuality(p, why) {
    this.renderer.applyProfile(); this.loop.renderEvery = this.quality.renderEvery; this.vfx.applyProfile(p);
    if (this.dev) console.info('[ak3d] calidad', this.quality.label(), why, 'pr', this.quality.pixelRatio.toFixed(2));
    // reconstruir escenario/modelos con el nuevo detalle FUERA del frame
    this.bridge.later(() => { if (!this.active || !this.ctx) return; this.setStage(); this.setRigs(); });
    if (this.mode === 'lobby') this.menus.updateRow('gfx', { value: this.quality.mode });
  }
  exit() { this.destroy(); this.bridge.exit(); }
  destroy() {
    if (!this.active) return; this.active = false;
    this.loop.stop();
    document.removeEventListener('visibilitychange', this.onVis); removeEventListener('pagehide', this.onHide); removeEventListener('pageshow', this.onShow);
    document.removeEventListener('freeze', this.onHide); removeEventListener('resize', this.onResize); removeEventListener('keydown', this.onKey);
    this.root.removeEventListener('pointerdown', this.onPtr, { passive: true });
    // fase 4: orden de liberación = lo que cuelga de la escena primero, el renderer (y las cachés compartidas) al final.
    // Cada paso va aislado: si uno falla, los demás se liberan igual.
    const G = this.guard, step = (n, fn) => { try { fn(); } catch (e) { console.error('[ak3d] destroy', n, e); } };
    step('vfx', () => this.vfx.dispose()); step('audio', () => this.audio.dispose());
    step('input', () => this.input.dispose()); step('hud', () => this.hud.dispose()); step('menus', () => this.menus.dispose()); step('fx', () => this.fx.dispose());
    step('rigs', () => { for (const r of this.rigs) if (r) r.dispose(); this.rigs = [null, null]; });
    step('renderer', () => this.renderer.dispose()); this.events.clear(); G.reset();
    this.root.classList.remove('a3-root', 'a3-playing'); this.root.innerHTML = '';
    this.state = null; this.ctx = null; this.feel = null;
  }

  /* ------------------------------ DIBUJO ------------------------------ */
  draw(alpha, dtMs) {
    const dt = Math.min(0.1, dtMs / 1000); this.renderFrame++;
    this.quality.sample(dtMs);
    const s = this.state; if (!s) return this.renderer.render(dt);
    const G = this.guard;
    const match = this.mode === 'match', a = match && !this.paused ? alpha : 1;
    const f0 = s.f[0], f1 = s.f[1];
    const x0 = (this.prev[0][0] + (f0.x - this.prev[0][0]) * a) / 100, y0 = (this.prev[0][1] + (f0.y - this.prev[0][1]) * a) / 100;
    const x1 = (this.prev[1][0] + (f1.x - this.prev[1][0]) * a) / 100, y1 = (this.prev[1][1] + (f1.y - this.prev[1][1]) * a) / 100;
    const animF = match ? s.frame : this.renderFrame;
    const frz = s.freeze > 0;
    if (match && !this.paused) G.run('feel', () => this.feel.frame(s, dt));
    G.run('rigs', () => {
      this.rigs[0].update(f0, x0, y0, animF, dt, frz && s.freezeOwner === 0);
      this.rigs[1].update(f1, x1, y1, animF, dt, frz && s.freezeOwner === 1);
    });
    this.focusK += ((frz ? 1 : 0) - this.focusK) * (1 - Math.exp(-dt * (frz ? 10 : 4)));
    const b = s.bounds;
    const cam = this.renderer.camera;
    G.run('camera', () => {
      const ko = match && !frz ? this.feel.koFocus() : null;
      if (match) cam.update(dt, x0, y0, x1, y1, [b[0] / 100, b[1] / 100], frz ? (s.freezeOwner ? x1 : x0) : ko ? ko.x : null, ko && !frz ? ko.k : this.focusK);
      else cam.update(dt, x0 - 0.6, y0, x1 + 0.6, y1, [b[0] / 100 - 3, b[1] / 100 + 3], null, 0);
    });
    this.renderer.followLight(cam.x);
    G.run('vfx', () => { this.vfx.update(this.paused ? 0 : dt * 60, cam.x, cam.y); this.fx.syncProjectiles(s, this.ctx.fighters, this.renderFrame / 60); });
    if (this.fx.debugOn) {
      const B = this.boxes;
      for (let i = 0; i < 2; i++) { B.hurt[i] = hurtbox(s.f[i], this.ctx, B._h[i]); B.hit[i] = hitbox(s.f[i], this.ctx, B._k[i]); }
      for (let k = 0; k < 8; k++) { const p = s.proj[k], o = B._p[k]; if (p.on) { o.x1 = p.x - p.w; o.x2 = p.x + p.w; o.y1 = p.y - p.h; o.y2 = p.y + p.h; B.proj[k] = o; } else B.proj[k] = null; }
      this.fx.syncDebug(B);
    }
    if (match) G.run('hud', () => {
      this.hud.update(s, dt * 60);
      const full = f0.meter >= 1000; this.input.touch.setSpecialLabel(full ? 'SÚPER' : 'ESP', full);
    });
    G.run('render', () => this.renderer.render(dt));
    // presupuesto: medir de vez en cuando (no cada frame)
    if (this.renderFrame % 30 === 0) {
      this.budget = G.check(this.renderer.gl, this.quality.profile, this.vfx, `${this.ctx.fighters[0].id}+${this.ctx.fighters[1].id}@${this.ctx.stage.id}`);
      if (this.dev && match) { const B = this.budget; this.hud.setInfo(`${this.quality.fps ? this.quality.fps.toFixed(0) : '--'} fps · ${this.quality.label()} · px ${this.quality.pixelRatio.toFixed(2)} · draw ${B.calls}/${B.budgetCalls} · tris ${(B.tris / 1000).toFixed(0)}k · vfx ${B.vfx}/${B.vfxMax} · ${s.f[0].state}/${s.f[1].state}`); }
    }
  }
}
