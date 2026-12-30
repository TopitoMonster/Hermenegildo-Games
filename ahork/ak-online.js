/* Ahor-K Fighters · ONLINE 2 (v127): partida rápida con bots de relleno, 2VS2 por relevos y menú online nuevo.
   Va DESPUÉS del script principal, de ak-lifecycle.js y de ak3d-host.js (usa Net, Ranked, OnlineUI, G, UI, VSI, Pulse,
   Roster, Cloud, SbNet, makeSbRoom, startMatch, setPause, aiUpdate, Fighter, Pad, Pads, altColors…).
   En la build se mete inline justo antes de </body>; también funciona como fichero aparte (script src="ak-online.js").

   - PARTIDA RÁPIDA (1 VS 1) y 2VS2 RELEVOS: primero se busca gente de verdad en la cola (Supabase Realtime, canal
     "ak-q1-<modo>"). Si en 6-12 s no aparece nadie, entra un bot con nombre aleatorio y dificultad máxima (LEYENDA).
     Mientras haya otra persona en la cola, nunca se elige un bot.
   - 2VS2 RELEVOS: cada equipo son 2 luchadores (tú + compañero). Pelea uno de cada equipo; el que cae deja paso a su
     compañero y el que gana sigue con la vida que le quede (+120). Pierde el equipo que se queda sin luchadores.
     Entre dos personas: el anfitrión simula todo (también los bots compañeros) y el invitado lo ve por la red.
   - PUNTOS: la partida rápida (contra bots o personas, igual) da 5-10 puntos de rango por victoria y quita 5 por
     derrota o abandono. Los sortea y limita el SERVIDOR (SQL v7: ak_bot_start / ak_bot_report, tope diario, duración
     mínima, abandono = derrota). Sin el SQL v7 se juega igual, sin puntos. La CLASIFICATORIA sigue solo con personas.
   - Todo es reversible: si este script no carga, el online de la v126 sigue funcionando igual. */
(function () {
  'use strict';
  const VER = 'online-2.1';
  const LOG = (...a) => { try { console.info('[ak-online]', ...a); } catch (_) { } };
  try {
    if (typeof OnlineUI === 'undefined' || typeof Net === 'undefined' || typeof G === 'undefined' ||
        typeof Ranked === 'undefined' || !document.querySelector('#s-online')) return LOG('sin online: desactivado');

    const $1 = (s, r) => (r || document).querySelector(s);
    const rnd = (a, b) => a + Math.random() * (b - a);
    const ri = (a, b) => Math.floor(rnd(a, b + 1));
    const pk = (a) => a[Math.floor(Math.random() * a.length)];
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const BOT_LVL = 4;          // LEYENDA (la máxima): aiUpdate recibe 5, el tope de sus tablas
    const QV = 1;               // versión del protocolo de cola (si cambia, las versiones viejas no se mezclan)

    // =====================================================================================
    // 1) NOMBRES DE BOT: decenas de miles de combinaciones, sin repetir en la sesión
    // =====================================================================================
    const BotNames = {
      N: ['Lucas', 'Hugo', 'Martin', 'Leo', 'Mateo', 'Pablo', 'Daniel', 'Alvaro', 'Manu', 'Dani', 'Alex', 'Mario', 'Sergio',
        'Iker', 'Unai', 'Pol', 'Nil', 'Bruno', 'Thiago', 'Gael', 'Izan', 'Eric', 'Aaron', 'Rayan', 'Oliver', 'Biel', 'Arnau',
        'Lucia', 'Paula', 'Sara', 'Carla', 'Marta', 'Laura', 'Julia', 'Alba', 'Noa', 'Vega', 'Irene', 'Claudia', 'Nerea',
        'Ainhoa', 'Aitana', 'Ona', 'Abril', 'Chloe', 'Valeria', 'Elena', 'Lola', 'Candela', 'Rocio', 'Celia', 'Emma',
        'Toni', 'Rafa', 'Nacho', 'Kike', 'Jose', 'Juanma', 'Fran', 'Raul', 'Gonzalo', 'Victor', 'Jorge', 'Nico', 'Teo'],
      W: ['Sombra', 'Tigre', 'Lobo', 'Rayo', 'Fenix', 'Ninja', 'Dragon', 'Titan', 'Cobra', 'Halcon', 'Trueno', 'Puma',
        'Zorro', 'Kraken', 'Vortex', 'Pixel', 'Turbo', 'Nitro', 'Toro', 'Bestia', 'Ciclon', 'Furia', 'Golem', 'Yeti',
        'Samurai', 'Ronin', 'Shogun', 'Viking', 'Goblin', 'Panda', 'Koala', 'Pulpo', 'Churro', 'Croqueta', 'Patata',
        'Bocata', 'Tortilla', 'Kebab', 'Gamba', 'Mango', 'Kiwi', 'Papaya', 'Nube', 'Hielo', 'Lava', 'Plasma', 'Neon',
        'Glitch', 'Lag', 'Combo', 'Sniper', 'Tanque', 'Boss', 'Crack', 'Mago', 'Brujo', 'Pirata', 'Robot', 'Cyborg', 'Alien'],
      A: ['Loco', 'Feroz', 'Rapido', 'Oscuro', 'Dorado', 'Salvaje', 'Mortal', 'Epico', 'Letal', 'Supremo', 'Sigiloso',
        'Brutal', 'Cosmico', 'Toxico', 'Electrico', 'Infernal', 'Glorioso', 'Legendario', 'Silencioso', 'Picante',
        'Pro', 'Max', 'Ultra', 'Mega', 'Hyper', 'Neo', 'Dark', 'Mini', 'Big', 'Real'],
      T: ['xd', 'gg', 'yt', 'ttv', 'pro', 'hd', 'ok', 'lol', 'ez', 'uwu', 'mvp', 'god', 'king', 'xx', 'esp', 'bcn', 'mad', 'vlc', 'sev'],
      used: new Set(),
      num() { return pk([ri(1, 9), ri(10, 99), ri(10, 99), ri(2000, 2013), ri(100, 999), 7, 69, 77, 99, 123, 666, 777, 1000]); },
      one() {
        const n = pk(this.N), w = pk(this.W), a = pk(this.A), t = pk(this.T);
        switch (ri(0, 13)) {
          case 0: return w + a + (Math.random() < 0.6 ? this.num() : '');
          case 1: return 'xX' + w + 'Xx';
          case 2: return n.toLowerCase() + '_' + this.num();
          case 3: return n + w;
          case 4: return 'El' + w + (Math.random() < 0.5 ? this.num() : '');
          case 5: return pk(['La', 'El']) + w + a;
          case 6: return t.toUpperCase() + '_' + n;
          case 7: return n + '.' + t;
          case 8: return w + '_' + t;
          case 9: return n.slice(0, 3).toLowerCase() + w.toLowerCase() + this.num();
          case 10: return 'Mr' + w;
          case 11: return n + this.num();
          case 12: return w.toUpperCase() + this.num();
          default: return a + w;
        }
      },
      next() {
        for (let i = 0; i < 30; i++) {
          const s = String(this.one()).replace(/[^A-Za-z0-9_.]/g, '').slice(0, 16);
          if (s.length < 3 || this.used.has(s.toLowerCase())) continue;
          if (Cloud.me && s.toLowerCase() === String(Cloud.me.username || '').toLowerCase()) continue;
          this.used.add(s.toLowerCase());
          if (this.used.size > 400) this.used = new Set([...this.used].slice(-200));
          return s;
        }
        return 'Jugador' + ri(1000, 9999);
      },
      mmr() {   // rango creíble cerca del tuyo (solo se ve en la presentación; los bots no tienen puntos de verdad)
        const base = Cloud.me && +Cloud.me.mmr ? +Cloud.me.mmr : 1000;
        return Math.max(1000, Math.round(base + rnd(-140, 160)));
      }
    };

    const myName = () => {   // sin cuenta: un nombre de invitado fijo para que el rival vea algo con sentido
      if (Cloud.me && Cloud.me.username) return String(Cloud.me.username);
      let g = null; try { g = Store.get('ahork_on_guest', null); } catch (_) { }
      if (typeof g !== 'string' || !/^Invitado\d{4}$/.test(g)) { g = 'Invitado' + ri(1000, 9999); try { Store.set('ahork_on_guest', g); } catch (_) { } }
      return g;
    };
    const fighterPool = () => Roster.list.filter((f) => f && f.id && !f.hidden);
    const botFighterId = (avoid) => {
      const l = fighterPool().filter((f) => !avoid || f.id !== avoid);
      return (l.length ? pk(l) : Roster.list[0]).id;
    };
    // los bots salen con su aspecto base (sin los cosméticos de tu pase), igual en los dos móviles
    const botApp = (id) => (Roster.base && Roster.base(id)) || Roster.get(id);

    // =====================================================================================
    // 2) RELEVOS (motor): G.cfg.relay = { teams, who, names, idx, n }
    //    teams[s][i] = app crudo · who[s][i] = 'me' | 'h' | 'g' | 'bot' · idx[s] = luchador activo de cada lado
    // =====================================================================================
    const Relay = {
      bp: [null, null],
      on: () => !!(G.cfg && G.cfg.relay),
      R: () => G.cfg.relay,
      // app del luchador activo de un lado; si coincide con el rival activo, sale con otro color (igual en los dos móviles)
      appFor(s, other) {
        const R = this.R(), a = R.teams[s][R.idx[s]];
        const o = other || R.teams[1 - s][R.idx[1 - s]];
        return o && a && o.id === a.id ? altColors(a) : a;
      },
      firstApps(R) {
        const a0 = R.teams[0][R.idx[0]], a1 = R.teams[1][R.idx[1]];
        return [a0, a0.id === a1.id ? altColors(a1) : a1];
      },
      botPad(s) {
        if (!this.bp[s]) { this.bp[s] = new Pad(); this.bp[s].bot = true; }
        return this.bp[s];
      },
      padFor(s, who) {
        if (G.net === 'g') return s === 0 ? Pads.p1 : Pads.p2;   // el invitado no simula: da igual
        if (who === 'me' || who === 'h') return Pads.p1;
        if (who === 'g') return Pads.p2;
        if (G.cfg.mode === 'cpu' && s === 1) return Pads.cpu;     // el CPU de siempre (la IA de serie lo mueve)
        return this.botPad(s);
      },
      mark(s) {
        const R = this.R(), f = G.f[s], who = R.who[s][R.idx[s]];
        f._bot = who === 'bot';
        f.pad = this.padFor(s, who);
        f.pad.clear();
      },
      afterInit() {
        if (!this.on()) { this.hud(false); return; }
        this.mark(0); this.mark(1);
        this.hud(true);
      },
      put(s, i) {   // mete al luchador i del lado s (anfitrión, local o invitado)
        const R = this.R();
        R.idx[s] = i;
        const who = R.who[s][i];
        const f = new Fighter(this.appFor(s, G.f[1 - s] && G.f[1 - s].app), s, this.padFor(s, who), who === 'bot');
        f._bot = who === 'bot';
        f.pad.clear();
        G.f[s] = f;
        G.f[0].opp = G.f[1]; G.f[1].opp = G.f[0];
        return f;
      },
      // momento de decidir del final de ronda (phaseT 230): relevo o fin del combate
      decide() {
        const R = this.R(), w = G.roundWinner;
        const lose = [!w || w.side !== 0, !w || w.side !== 1];
        const nxt = [0, 1].map((s) => R.idx[s] + (lose[s] ? 1 : 0));
        const out = [0, 1].map((s) => nxt[s] >= R.teams[s].length);
        if (out[0] || out[1]) {
          const ws = out[0] && out[1] ? -1 : out[0] ? 1 : 0;
          const o = ws < 0 ? null : G.f[ws];
          G.phase = 'over'; G.running = false; G.champSide = o ? o.side : -1;
          R.done = true;
          this.paint();
          UI.showResult(o, G.f);
          return;
        }
        const keep = G.f.map((f) => ({ hp: f.hp, meter: f.meter }));
        for (const s of [0, 1]) if (lose[s]) this.put(s, nxt[s]);
        R.n = (R.n || 1) + 1;
        G.round++;
        G.resetRound();
        for (const s of [0, 1]) {
          const f = G.f[s];
          if (lose[s]) f.meter = Math.min(100, (keep[s].meter || 0) * 0.5 + 25);   // el que entra hereda media barra +25
          else { f.hp = f.dhp = f._php = Math.min(1000, keep[s].hp + 120); f.meter = keep[s].meter; }
        }
        this.paint();
      },
      // invitado: el anfitrión manda rl:[i0,i1] en cada foto
      sync(rl) {
        const R = this.R();
        for (const s of [0, 1]) {
          const i = Math.max(0, Math.min(R.teams[s].length - 1, rl[s] | 0));
          if (i !== R.idx[s]) { this.put(s, i); this.paint(); }
        }
      },
      // ---------- marcador de relevos (encima del combate) ----------
      el: null,
      hud(on) {
        if (!this.el) {
          const g = $1('#s-game'); if (!g) return;
          this.el = document.createElement('div');
          this.el.id = 'rly-hud'; this.el.hidden = true;
          this.el.setAttribute('aria-hidden', 'true');
          g.append(this.el);
        }
        this.el.hidden = !on;
        if (on) this.paint();
      },
      paint() {
        if (!this.el || !this.on()) return;
        const R = this.R(), mySide = G.net === 'g' ? 1 : 0;
        const side = (s) => R.teams[s].map((a, i) => {
          const st = i < R.idx[s] || (R.done && i === R.idx[s] && G.champSide !== s) ? 'ko' : i === R.idx[s] ? 'up' : 'wait';
          const nm = R.names[s][i];
          const me = R.who[s][i] === 'me' || (R.who[s][i] === 'h' && mySide === 0) || (R.who[s][i] === 'g' && mySide === 1);
          return `<span class="rh-p ${st}${me ? ' me' : ''}"><i style="background:${esc(a.aura || '#fff')}"></i>${esc(me ? 'TÚ' : nm)}</span>`;
        }).join('');
        const k = JSON.stringify([R.idx, R.done, G.champSide, mySide]);
        if (k === this._k) return; this._k = k;
        this.el.innerHTML = `<div class="rh-t a">${side(0)}</div><b class="rh-n">RELEVOS</b><div class="rh-t b">${side(1)}</div>`;
      }
    };

    // =====================================================================================
    // 3) COLA RÁPIDA: personas primero, bots de relleno después
    // =====================================================================================
    const Quick = {
      mode: '1v1', ord: 0, searching: false, since: 0, botAt: 0, mm: null, offer: null, cur: null, t: null,
      lastMode: '1v1',
      ch: (m) => 'q' + QV + '-' + m,
      acc() { return Cloud.me ? Cloud.me.id : 'inv-' + SbNet.myId; },
      async search(mode) {
        mode = mode === '2v2' ? '2v2' : '1v1';
        if (!OnlineUI.picked) return OnlineUI.needPick();
        if (this.searching || this.cur) return;
        if (Ranked.searching) Ranked.stop(true);
        if (Net.role) Net.leave();
        this.mode = this.lastMode = mode;
        this.searching = true; this.since = Date.now(); this.offer = null;
        this.botAt = this.since + rnd(6500, 12000);
        this.hardAt = this.since + 25000;      // por si la cola se atasca con alguien que no contesta
        this.mm = null;
        try {
          if (Cloud.client()) {
            const mm = this.mm = makeSbRoom(this.ch(mode));
            mm.presence({ q: mode, v: QV, acc: this.acc(), un: myName().slice(0, 16), mmr: Cloud.me ? +Cloud.me.mmr || 1000 : 1000,
              since: this.since, fid: OnlineUI.pick, ord: this.ord });
            mm.onPeers(() => this.pair());
            const h0 = mm.handle;
            mm.handle = (e) => {
              if (this.mm !== mm) return;
              if (e && e.t === 'qp' && e.to === SbNet.myId) return this.gotPair(e);
              if (e && e.t === 'qok' && e.to === SbNet.myId) return this.pairOk(e);
              return h0(e);
            };
          }
        } catch (e) { console.warn('[ak-online] cola', e); this.mm = null; }
        clearInterval(this.t);
        this.t = setInterval(() => this.tick(), 400);
        Menu.paint();
        try { Sound.play('confirm'); } catch (_) { }
      },
      stop(silent) {
        this.searching = false;
        clearInterval(this.t); this.t = null;
        clearTimeout(this.pairT); this.offer = null;
        if (this.mm) { try { this.mm.leave(); } catch (_) { } this.mm = null; }
        if (!silent) Menu.paint();
      },
      end() { this.cur = null; clearTimeout(this.joinT); clearTimeout(this.goT); },
      queue() {
        if (!this.mm) return [];
        const me = this.acc();
        return this.mm.peers()
          .filter((p) => p.presence && p.presence.q === this.mode && p.presence.v === QV && p.presence.acc && typeof p.presence.since === 'number')
          .filter((p) => p.sameTab || p.presence.acc !== me)
          .sort((a, b) => a.presence.since - b.presence.since || (a.peer < b.peer ? -1 : 1));
      },
      humans() { return Math.max(0, this.queue().length - 1); },
      tick() {
        if (!this.searching) return;
        this.pair();
        const now = Date.now();
        if (!this.offer && now >= this.botAt) {
          // si hay otra persona buscando, se espera a emparejar con ella (máx. 25 s por si no contesta)
          if (this.humans() > 0 && now < this.hardAt) this.botAt = now + 1500;
          else this.goBot();
        }
        Menu.paintSearch();
      },
      // mismo reparto que la clasificatoria: por orden de llegada, de dos en dos; el primero de cada pareja propone
      pair() {
        if (!this.searching || this.offer || !this.mm) return;
        const q = this.queue(), i = q.findIndex((p) => p.sameTab);
        if (i < 0 || i % 2 === 1) return;
        const o = q[i + 1];
        if (!o) return;
        const code = Math.random().toString(36).slice(2, 10).toUpperCase().replace(/[^A-Z0-9]/g, 'X').padEnd(8, 'Q');
        this.offer = { to: o.peer, code, opp: o.presence };
        this.mm.send({ t: 'qp', to: o.peer, code, acc: this.acc(), un: myName().slice(0, 16), mmr: Cloud.me ? +Cloud.me.mmr || 1000 : 1000, ord: this.ord, q: this.mode });
        clearTimeout(this.pairT);
        this.pairT = setTimeout(() => { this.offer = null; }, 3500);
      },
      gotPair(e) {
        if (!this.searching || this.offer || typeof e.code !== 'string' || !/^[A-Z0-9]{6,12}$/.test(e.code) || e.q !== this.mode || e.acc === this.acc()) return;
        this.mm.send({ t: 'qok', to: e.from, code: e.code });
        this.go('g', e.code, { un: String(e.un || 'RIVAL').slice(0, 16), mmr: +e.mmr || 1000, ord: e.ord ? 1 : 0 });
      },
      pairOk(e) {
        if (!this.offer || e.from !== this.offer.to || e.code !== this.offer.code) return;
        const o = this.offer.opp;
        this.go('h', this.offer.code, { un: String(o.un || 'RIVAL').slice(0, 16), mmr: +o.mmr || 1000, ord: o.ord ? 1 : 0 });
      },
      async go(role, code, opp) {
        const mode = this.mode;
        this.stop(true);
        this.cur = { human: true, mode, role, code, opp };
        if (mode === '2v2' && role === 'h') {
          // el anfitrión decide los bots compañeros (los dos móviles verán lo mismo)
          this.cur.rly = { v: QV, bots: [botFighterId(), botFighterId()], names: [BotNames.next(), BotNames.next()], ord: [this.ord, opp.ord] };
        }
        Menu.found({ human: true, opp });
        const ok = await Net.enterRoom(code, role, true);
        if (!ok || !this.cur || this.cur.code !== code) {
          if (this.cur && this.cur.code === code) this.cur = null;
          UI.toast('No se pudo conectar. Buscando otra vez…', 2000);
          return this.search(mode);
        }
        Net.r.wantRtc = true;
        clearTimeout(this.joinT);
        this.joinT = setTimeout(() => {
          if (this.cur && this.cur.code === code && UI.cur !== 'game') {
            Net.leave(); this.cur = null;
            UI.toast('El rival no responde. Buscando otra partida…', 2400);
            this.search(mode);
          }
        }, 15000);
      },
      goBot() {
        const mode = this.mode;
        this.stop(true);
        const me = Net.myApp();
        const stage = ri(0, STAGES.length - 1);
        let cfg, show;
        if (mode === '2v2') {
          const mate = botApp(botFighterId(me.id));
          const r1 = botApp(botFighterId()), r2 = botApp(botFighterId());
          const mateName = BotNames.next(), n1 = BotNames.next(), n2 = BotNames.next();
          const first = this.ord === 0;
          const R = {
            teams: [first ? [me, mate] : [mate, me], [r1, r2]],
            who: [first ? ['me', 'bot'] : ['bot', 'me'], ['bot', 'bot']],
            names: [first ? [myName(), mateName] : [mateName, myName()], [n1, n2]],
            mmr: [[0, 0], [BotNames.mmr(), BotNames.mmr()]],
            idx: [0, 0], n: 1
          };
          cfg = { apps: Relay.firstApps(R), mode: 'cpu', level: BOT_LVL, stage, quick: '2v2', bot: { un: n1, mmr: R.mmr[1][0] }, relay: R };
          show = { team: [R.names[0], R.names[1]], apps: [R.teams[0], R.teams[1]] };
        } else {
          const id = botFighterId();
          const opp = botApp(id);
          const un = BotNames.next();
          cfg = { apps: [me, me.id === opp.id ? altColors(opp) : opp], mode: 'cpu', level: BOT_LVL, stage, quick: '1v1', bot: { un, mmr: BotNames.mmr() } };
          show = { opp: { un, mmr: cfg.bot.mmr }, oppApp: opp };
        }
        this.cur = { bot: true, mode };
        Pts.start(cfg, mode);
        Menu.found(show);
        clearTimeout(this.goT);
        this.goT = setTimeout(() => {
          if (!this.cur || !this.cur.bot || UI.cur !== 'online') return;
          startMatch(cfg);
        }, 1900);
      },
      again() {
        const m = this.lastMode;
        try { Net.leave(); } catch (_) { }
        this.end();
        OnlineUI.tab = m === '2v2' ? 'relay' : 'quick';
        UI.show('online');
        setTimeout(() => { if (UI.cur === 'online') this.search(m); }, 900);
      },
      // relevos entre personas: se monta igual en los dos móviles a partir de lo que publicó el anfitrión
      buildOnline(e) {
        const role = G.net || e.role;
        const rly = role === 'h' ? this.cur && this.cur.rly : (Net.oppPresence() || {}).rly;
        if (!rly || !Array.isArray(rly.bots) || !Array.isArray(rly.names)) return null;
        const hostApp = role === 'h' ? Net.myApp() : Net.hostApp;
        const guestApp = role === 'h' ? Net.guestApp : Net.myApp();
        if (!hostApp || !guestApp) return null;
        const hostName = role === 'h' ? myName() : (this.cur && this.cur.opp.un) || 'RIVAL';
        const guestName = role === 'g' ? myName() : (this.cur && this.cur.opp.un) || 'RIVAL';
        const b0 = botApp(String(rly.bots[0])), b1 = botApp(String(rly.bots[1]));
        const n0 = String(rly.names[0] || 'Bot').slice(0, 16), n1 = String(rly.names[1] || 'Bot').slice(0, 16);
        const o0 = rly.ord && rly.ord[0] ? 1 : 0, o1 = rly.ord && rly.ord[1] ? 1 : 0;
        const side = (human, hn, who, bot, bn, ord) => ord === 0
          ? { t: [human, bot], w: [who, 'bot'], n: [hn, bn] }
          : { t: [bot, human], w: ['bot', who], n: [bn, hn] };
        const A = side(hostApp, hostName, 'h', b0, n0, o0), B = side(guestApp, guestName, 'g', b1, n1, o1);
        return { teams: [A.t, B.t], who: [A.w, B.w], names: [A.n, B.n], mmr: [[0, 0], [0, 0]], idx: [0, 0], n: 1 };
      }
    };


    // =====================================================================================
    // 3b) PUNTOS DE PARTIDA RÁPIDA (SQL v7): 5-10 por victoria, contra bots y entre personas por igual.
    //     El servidor abre la partida (ak_bot_start), sortea los puntos y pone los límites; el móvil solo dice si ganó.
    // =====================================================================================
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const Pts = {
      on: () => !!(Cloud.me && !Cloud.me.banned && Cloud.client()),
      start(cfg, mode) {
        if (!cfg || !this.on()) return;
        cfg.bmP = (async () => {
          try {
            await Cloud.session();
            const r = await Cloud.rpc('ak_bot_start', { p_mode: mode });
            if (r && r.ok && typeof r.id === 'string') cfg.bm = r.id;
          } catch (e) { console.warn('[ak-online] ak_bot_start', e && e.message); }   // sin SQL v7: se juega sin puntos
        })();
      },
      pend() { const l = Store.get('ahork_qpts_pend', []); return Array.isArray(l) ? l.filter((x) => x && typeof x.id === 'string' && Date.now() - (+x.t || 0) < 864e5) : []; },
      keep(x) { Store.set('ahork_qpts_pend', this.pend().filter((y) => y.id !== x.id).concat([x]).slice(-10)); },
      drop(id) { Store.set('ahork_qpts_pend', this.pend().filter((y) => y.id !== id)); },
      apply(s) { if (s && s.me) { s.me.progress = void 0; Cloud.setMe(Object.assign({}, Cloud.me, s.me)); } },
      async call(id, won) {
        try { return await Cloud.rpc('ak_bot_report', { p_match: id, p_won: !!won }); }
        catch (e) { if (/no valida/i.test(String(e && e.message))) { this.drop(id); return { done: true, gone: true }; } return null; }
      },
      // quiet: abandono (sin pantalla de resultado)
      async report(cfg, won, quiet) {
        if (!cfg || !cfg.bmP || cfg.bmDone) return;
        cfg.bmDone = true;
        const box = quiet ? null : $1('#res-rank');
        if (box) { box.hidden = false; $1('#rr-t').textContent = 'Calculando puntos…'; $1('#rr-t').className = ''; $1('#rr-d').textContent = ''; }
        await cfg.bmP;
        if (!cfg.bm) { if (box) box.hidden = true; return; }
        this.keep({ id: cfg.bm, won: !!won, t: Date.now() });
        const before = rankOf(Cloud.me.mmr, Cloud.me.games);
        let s = null;
        for (let i = 0; i < 8 && !(s && s.done); i++) { s = await this.call(cfg.bm, won); if (!(s && s.done)) await sleep(i < 3 ? 1500 : 4000); }
        if (!s || !s.done) { if (box) $1('#rr-t').textContent = 'Los puntos se guardarán en un momento'; return; }
        this.drop(cfg.bm);
        if (s.gone) { if (box) box.hidden = true; return; }
        this.apply(s);
        try { Top.refresh(true); } catch (_) { }
        const n = +s.delta || 0, l = rankOf(Cloud.me.mmr, Cloud.me.games);
        if (quiet) { if (n < 0) UI.toast(`Has abandonado: ${n} puntos`, 2600); return; }
        const t = $1('#rr-t');
        t.textContent = s.reason === 'tope' ? 'SIN PUNTOS: YA HAS GANADO MUCHAS HOY'
          : s.reason === 'rapida' ? 'SIN PUNTOS (COMBATE DEMASIADO CORTO)'
          : s.reason === 'vetado' ? 'SIN PUNTOS'
          : n > 0 ? `+${n} PUNTOS` : n < 0 ? `${n} PUNTOS` : won ? 'SIN PUNTOS' : 'NO BAJAS DE 0 PUNTOS';
        t.className = n > 0 ? 'up' : n < 0 ? 'down' : '';
        $1('#rr-d').textContent = rankLabel(l) + ' · ' + rkPts(Cloud.me.mmr) + ' pts';
        try { paintRank($1('#rr-c'), l); } catch (_) { }
        if (before && !l.place && (l.lvl > before.lvl || before.place)) setTimeout(() => { UI.toast(`⬆️ ¡SUBES A ${l.name}!`, 3600); try { Sound.play('ko'); } catch (_) { } }, 700);
      },
      // reportes que se quedaron a medias (sin red, app cerrada): se reintentan solos
      async flush() {
        if (this.flushing || !Cloud.me || !Cloud.client()) return;
        const l = this.pend(); if (!l.length) return;
        this.flushing = true;
        try { for (const x of l) { const s = await this.call(x.id, x.won); if (s && s.done) { this.drop(x.id); if (!s.gone) this.apply(s); } } }
        finally { this.flushing = false; }
      }
    };
    setInterval(() => { try { Pts.flush(); } catch (_) { } }, 30000);

    // =====================================================================================
    // 4) MENÚ ONLINE NUEVO: tarjetas de modo, búsqueda con radar y presentación del rival
    // =====================================================================================
    const MODES = {
      quick: { ic: '⚡', t: 'PARTIDA RÁPIDA', s: '1 VS 1', d: 'Te emparejamos en segundos con quien esté conectado. Con cuenta, cada victoria da entre 5 y 10 puntos de rango.' },
      relay: { ic: '👥', t: '2VS2 RELEVOS', s: 'Tú + compi', d: 'Equipos de dos. Cuando un luchador cae, entra su compañero; el que gana sigue con la vida que le quede. Gana el equipo que deja sin luchadores al otro.' },
      ranked: { ic: '🏆', t: 'CLASIFI\u00adCATORIA', s: 'Sube de rango', d: '' },
      casual: { ic: '🤝', t: 'CON AMIGOS', s: 'Con código', d: '' }
    };
    const Menu = {
      built: false,
      build() {
        if (this.built) return; this.built = true;
        const sec = $1('#s-online'), lobby = $1('#on-lobby');
        sec.classList.add('ol2');
        // contador de gente en el online, arriba a la derecha
        const head = $1('.sub-head', sec), pill = $1('#on-online');
        if (head && pill) { pill.classList.add('ol-pill'); head.append(pill); }
        const tabs = $1('.on-tabs', lobby); if (tabs) tabs.hidden = true;
        // tarjetas de modo
        const grid = document.createElement('div');
        grid.className = 'ol-modes'; grid.setAttribute('role', 'tablist');
        for (const k of ['quick', 'relay', 'ranked', 'casual']) {
          const m = MODES[k], b = document.createElement('button');
          b.type = 'button'; b.className = 'ol-mode m-' + k; b.dataset.om = k; b.setAttribute('role', 'tab');
          b.innerHTML = `<span class="ic">${m.ic}</span><b>${m.t}</b><small>${m.s}</small>${k === 'relay' ? '<em>NUEVO</em>' : ''}`;
          b.addEventListener('click', () => {
            if (Quick.searching || Quick.cur || Ranked.searching || Ranked.cur || Net.role) return UI.toast('Cancela la búsqueda para cambiar de modo', 1800);
            try { Sound.play('select'); } catch (_) { }
            OnlineUI.setTab(k);
          });
          grid.append(b);
        }
        lobby.prepend(grid);
        // panel de partida rápida / relevos
        const p = document.createElement('div');
        p.id = 'on-quick'; p.hidden = true;
        p.innerHTML =
          '<div class="oq-idle" id="oq-idle">' +
            '<div class="oq-desc"><b id="oq-t"></b><span id="oq-d"></span></div>' +
            '<div class="oq-ord" id="oq-ord" hidden><span>SALES</span><button type="button" class="chip" data-ord="0">PRIMERO</button><button type="button" class="chip" data-ord="1">SEGUNDO</button></div>' +
            '<button type="button" class="cta gold oq-go" id="oq-go">JUGAR</button>' +
            '<small class="oq-note" id="oq-note"></small>' +
          '</div>' +
          '<div class="oq-search" id="oq-search" hidden>' +
            '<div class="oq-radar"><i></i><i></i><i></i><span class="sw"></span></div>' +
            '<b id="oq-st">BUSCANDO JUGADORES</b><span id="oq-time">0:00</span><small id="oq-q"></small>' +
            '<button type="button" class="cta ghost" id="oq-cancel">CANCELAR</button>' +
          '</div>' +
          '<div class="oq-found" id="oq-found" hidden><b class="oq-ft">¡PARTIDA ENCONTRADA!</b><div class="oq-vs" id="oq-vs"></div><small id="oq-fs">Preparando el combate…</small></div>';
        const ranked = $1('#on-ranked');
        lobby.insertBefore(p, ranked);
        $1('#oq-go').addEventListener('click', () => Quick.search(OnlineUI.tab === 'relay' ? '2v2' : '1v1'));
        $1('#oq-cancel').addEventListener('click', () => { try { Sound.play('move'); } catch (_) { } Quick.stop(); });
        p.querySelectorAll('[data-ord]').forEach((b) => b.addEventListener('click', () => {
          Quick.ord = +b.dataset.ord ? 1 : 0;
          try { Store.set('ahork_on_ord', Quick.ord); Sound.play('select'); } catch (_) { }
          this.paint();
        }));
        try { Quick.ord = Store.get('ahork_on_ord', 0) ? 1 : 0; } catch (_) { }
        // la búsqueda de la clasificatoria también lleva radar
        const rs = $1('#rk-search .rk-spin'); if (rs) rs.classList.add('oq-radar', 'small'), rs.innerHTML = '<i></i><i></i><span class="sw"></span>';
      },
      paint() {
        if (!this.built) return;
        const tab = OnlineUI.tab;
        document.querySelectorAll('.ol-mode').forEach((b) => {
          const on = b.dataset.om === tab;
          b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        const qk = tab === 'quick' || tab === 'relay';
        const p = $1('#on-quick'); if (!p) return;
        p.hidden = !qk;
        if (!qk) return;
        const m = MODES[tab];
        $1('#oq-t').textContent = m.t.replace('\u00ad', '') + (tab === 'relay' ? ' · 2 VS 2' : ' · 1 VS 1');
        $1('#oq-d').textContent = m.d;
        $1('#oq-ord').hidden = tab !== 'relay';
        p.querySelectorAll('[data-ord]').forEach((b) => b.classList.toggle('on', +b.dataset.ord === Quick.ord));
        const go = $1('#oq-go');
        go.classList.toggle('ghost', !OnlineUI.picked);
        go.textContent = OnlineUI.picked ? (tab === 'relay' ? 'JUGAR 2VS2' : 'JUGAR') : 'ELIGE LUCHADOR PRIMERO';
        $1('#oq-note').textContent = tab === 'relay'
          ? 'Tu compañero y el otro equipo se asignan al momento. Si sales primero, abres tú el combate.'
          : Cloud.me ? 'Ganar da 5-10 puntos y perder quita 5. La clasificatoria da más.' : 'Sin cuenta también se puede jugar, pero sin puntos de rango.';
        const found = !!Quick.cur;
        $1('#oq-idle').hidden = Quick.searching || found;
        $1('#oq-search').hidden = !Quick.searching;
        $1('#oq-found').hidden = !found || Quick.searching;
        this.paintSearch();
      },
      paintSearch() {
        if (!Quick.searching || !$1('#oq-time')) return;
        const s = Math.floor((Date.now() - Quick.since) / 1000);
        $1('#oq-time').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        const h = Quick.humans();
        $1('#oq-st').textContent = Quick.offer ? 'CONECTANDO…' : Quick.mode === '2v2' ? 'BUSCANDO EQUIPOS' : 'BUSCANDO RIVAL';
        $1('#oq-q').textContent = h > 0 ? `${h + 1} jugadores en la cola` : s < 3 ? 'Mirando quién está conectado…' : 'Buscando el mejor rival para ti…';
      },
      card(app, name, me, cls) {
        const d = document.createElement('div');
        d.className = 'oq-card' + (me ? ' me' : '') + (cls ? ' ' + cls : '');
        const c = document.createElement('canvas'); c.width = 96; c.height = 96;
        const n = document.createElement('b'); n.textContent = me ? 'TÚ' : name;
        const f = document.createElement('small'); f.textContent = app ? app.name : '?';
        d.append(c, n, f);
        try { if (app) paintPortrait(c, app); } catch (_) { }
        return d;
      },
      found(info) {
        this.paint();
        const vs = $1('#oq-vs'); if (!vs) return;
        vs.innerHTML = '';
        const me = Net.myApp();
        const A = document.createElement('div'), B = document.createElement('div'), V = document.createElement('span');
        A.className = 'oq-team a'; B.className = 'oq-team b'; V.className = 'oq-v'; V.textContent = 'VS';
        if (info.team) {
          info.team[0].forEach((n, i) => A.append(this.card(info.apps[0][i], n, info.apps[0][i] === me)));
          info.team[1].forEach((n, i) => B.append(this.card(info.apps[1][i], n, false)));
        } else if (info.human) {
          A.append(this.card(me, myName(), true));
          B.append(this.card(null, info.opp.un, false, 'wait'));
          if (Quick.cur && Quick.cur.mode === '2v2') { A.append(this.card(null, 'Compañero', false, 'wait')); B.append(this.card(null, 'Compañero', false, 'wait')); }
        } else {
          A.append(this.card(me, myName(), true));
          B.append(this.card(info.oppApp, info.opp.un, false));
        }
        vs.append(A, V, B);
        $1('#oq-fs').textContent = info.human ? 'Conectando con tu rival…' : 'Preparando el combate…';
        try { Sound.play('confirm'); } catch (_) { }
      },
      result(w) {
        const c = G.cfg; if (!c || !c.quick) return;
        const again = $1('#rs-again'), sel = $1('#rs-select');
        if (again) { again.disabled = false; again.textContent = 'BUSCAR OTRA'; }
        if (sel) { sel.hidden = false; sel.textContent = '← ONLINE'; }
        const mySide = G.net === 'g' ? 1 : 0;
        if (c.relay) {
          const t = $1('#res-title');
          if (t) t.textContent = !w ? 'EMPATE' : w.side === mySide ? '¡GANA TU EQUIPO!' : 'GANA EL OTRO EQUIPO';
          const st = $1('#res-stats');
          if (st) st.textContent = st.textContent.replace(/ · Rondas \d+-\d+/, ' · Relevos ' + (c.relay.n || 1));
        } else if (c.bot && w) {
          const st = $1('#res-stats');
          if (st && !/HAS (GANADO|PERDIDO)/.test(st.textContent)) st.textContent += w.side === 0 ? ' · ¡HAS GANADO!' : ' · HAS PERDIDO';
        }
        Pts.report(c, !!w && w.side === mySide);
      }
    };

    // =====================================================================================
    // 5) PARCHES sobre el juego (todos envueltos: si algo falla, cae al comportamiento de la v126)
    // =====================================================================================
    const wrap = (o, k, fn) => { const f0 = o[k]; if (typeof f0 !== 'function') throw new Error('falta ' + k); o[k] = fn(f0); };

    // 5.1 motor: relevos al decidir la ronda, IA de los bots compañeros, sincronía con el invitado
    wrap(G, 'init', (f0) => function (e) { const r = f0.apply(this, arguments); try { Relay.afterInit(); } catch (x) { console.error(x); } return r; });
    wrap(G, 'endFlow', (f0) => function () {
      if (Relay.on() && this.phaseT === 230) { try { return Relay.decide(); } catch (x) { console.error(x); } }
      return f0.apply(this, arguments);
    });
    wrap(G, 'step', (f0) => function () {
      try {
        if (Relay.on() && this.hitstop <= 0 && this.phase === 'fight' && this.superT <= 0 && this.net !== 'g') {
          const lv = Math.min(5, ((this.cfg.level | 0) || 2) + 1);
          for (const f of this.f) if (f._bot && !(this.cfg.mode === 'cpu' && f.side === 1)) aiUpdate(f, this, lv);
        }
      } catch (x) { console.error(x); }
      return f0.apply(this, arguments);
    });
    wrap(G, 'snap', (f0) => function () { const s = f0.apply(this, arguments); try { if (Relay.on()) s.rl = Relay.R().idx.slice(0, 2); } catch (_) { } return s; });
    wrap(G, 'applySnap', (f0) => function (e) {
      try { if (Relay.on() && e && Array.isArray(e.rl)) Relay.sync(e.rl); } catch (x) { console.error(x); }
      return f0.apply(this, arguments);
    });
    // los letreros de ronda en relevos dicen quién pelea contra quién (el anfitrión los manda también al invitado)
    wrap(G, 'banner', (f0) => function (txt, o) {
      try {
        if (Relay.on() && /^RONDA (FINAL|\d+)$/.test(String(txt))) {
          const R = Relay.R(), mySide = this.net === 'g' ? 1 : 0;
          const nm = (s) => { const w = R.who[s][R.idx[s]]; return (w === 'me' || (w === 'h' && mySide === 0) || (w === 'g' && mySide === 1)) ? 'TÚ' : R.names[s][R.idx[s]]; };
          const last = R.idx[0] === R.teams[0].length - 1 && R.idx[1] === R.teams[1].length - 1;
          return f0.call(this, last ? 'ÚLTIMO RELEVO' : 'RELEVO ' + (R.n || 1), Object.assign({}, o, { sub: (nm(0) + ' VS ' + nm(1)).slice(0, 40) }));
        }
      } catch (x) { console.error(x); }
      return f0.apply(this, arguments);
    });

    // 5.2 empezar combate: las partidas rápidas entre personas llevan su modo (y el relevo, si es 2VS2)
    {
      const sm0 = startMatch;
      startMatch = function (e) {   // eslint-disable-line no-global-assign
        try {
          if (e && e.mode === 'online' && Quick.cur && Quick.cur.human) {
            e.quick = Quick.cur.mode; e.level = BOT_LVL;
            Pts.start(e, 'p' + Quick.cur.mode);
            if (Quick.cur.mode === '2v2') {
              const R = Quick.buildOnline(e);
              if (R) { e.relay = R; e.apps = Relay.firstApps(R); }
            }
          }
        } catch (x) { console.error(x); }
        return sm0.apply(this, arguments);
      };
    }
    // el anfitrión publica los bots compañeros justo antes de dar la salida
    wrap(Net, 'start', (f0) => function () {
      try { if (Quick.cur && Quick.cur.human && Quick.cur.mode === '2v2' && Quick.cur.rly && this.r) this.put(this.r, { rly: Quick.cur.rly }); } catch (x) { console.error(x); }
      return f0.apply(this, arguments);
    });
    // si el rival se va en mitad de una partida rápida, cuenta como victoria tuya
    wrap(Net, 'oppLeft', (f0) => function () { try { if (G.cfg && G.cfg.quick && G.phase !== 'over') G.cfg.oppGone = true; } catch (_) { } return f0.apply(this, arguments); });

    // 5.3 presentación (VS): las partidas rápidas se presentan como online, con los nombres de verdad o de bot
    wrap(VSI, 'show', (f0) => function (e) {
      if (!e || !e.quick) return f0.apply(this, arguments);
      const keep = Net.oppInfo;
      let cfg = e;
      try {
        if (e.mode === 'cpu') cfg = Object.assign({}, e, { mode: 'online', role: 'h' });
        if (e.bot) Net.oppInfo = { un: e.bot.un, mmr: e.bot.mmr };
      } catch (_) { }
      const r = f0.call(this, cfg);
      try {
        if (e.mode === 'cpu') Net.oppInfo = keep;
        this.mode = e.quick === '2v2' ? '2VS2 · RELEVOS' : 'PARTIDA RÁPIDA';
        if (e.relay) {
          const R = e.relay, mySide = e.role === 'g' ? 1 : 0;
          this.acc = [0, 1].map((s) => {
            const w = R.who[s][R.idx[s]];
            if (w === 'me' || (w === 'h' && mySide === 0) || (w === 'g' && mySide === 1))
              return Cloud.me ? { un: Cloud.me.username, mmr: Cloud.me.mmr, games: Cloud.me.games } : { un: 'TÚ' };
            return { un: R.names[s][R.idx[s]], mmr: (R.mmr && R.mmr[s] && R.mmr[s][R.idx[s]]) || BotNames.mmr(), games: 99 };
          });
          this.tag = [mySide === 0 ? 'TÚ' : '', mySide === 1 ? 'TÚ' : ''];
        }
      } catch (x) { console.error(x); }
      return r;
    });

    // 5.4 resultado, experiencia y estadísticas
    wrap(UI, 'showResult', (f0) => function (w) { const r = f0.apply(this, arguments); try { Menu.result(w); } catch (x) { console.error(x); } return r; });
    // contra bots se gana la experiencia de una partida online normal (ni más ni menos); nunca puntos de rango
    wrap(BP, 'award', (f0) => function (cfg, won) {
      if (cfg && cfg.bot && cfg.mode === 'cpu') return f0.call(this, Object.assign({}, cfg, { mode: 'online', level: 0 }), won);
      return f0.apply(this, arguments);
    });
    // estadística honesta para el admin: las partidas contra bot se apuntan como "bot1v1" / "bot2v2"
    wrap(Pulse, 'fight', (f0) => function (w, f) {
      const c = G.cfg;
      if (!c || !c.quick) return f0.apply(this, arguments);
      try {
        if (G.net === 'g' || !Cloud.client() || !f || !f[0] || !f[1]) return;
        const id = (x) => String((x.app && x.app.id) || 'x').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 32) || 'x';
        const mode = c.bot ? 'bot' + c.quick : c.quick === '2v2' ? 'relay' : 'quick';
        Cloud.rpc('ak_fight', { p_dev: this.id(), p_mode: mode, p_a: id(f[0]), p_b: id(f[1]), p_ha: true, p_hb: !c.bot, p_w: w ? w.side : -1 })
          .catch((x) => console.warn('ak_fight', x));
      } catch (x) { console.warn(x); }
    });
    // botones del resultado y de la pausa (se cogen antes que los de siempre)
    $1('#result').addEventListener('click', (ev) => {
      const c = G.cfg; if (!c || !c.quick) return;
      if (ev.target.closest('#rs-again')) { ev.stopImmediatePropagation(); ev.preventDefault(); try { Sound.play('confirm'); } catch (_) { } Quick.again(); }
      else if (ev.target.closest('#rs-select')) { ev.stopImmediatePropagation(); ev.preventDefault(); try { Net.leave(); } catch (_) { } Quick.end(); UI.show('online'); }
    }, true);
    const pz = $1('#pause');
    if (pz) pz.addEventListener('click', (ev) => {
      const c = G.cfg; if (!c || !c.bot) return;
      if (ev.target.closest('#pz-select')) { ev.stopImmediatePropagation(); ev.preventDefault(); Quick.end(); UI.show('online'); }
      else if (ev.target.closest('#pz-restart')) { ev.stopImmediatePropagation(); ev.preventDefault(); }
    }, true);
    {
      const sp0 = setPause;
      setPause = function (e) {   // eslint-disable-line no-global-assign
        const r = sp0.apply(this, arguments);
        try {
          const b = !!(G.cfg && G.cfg.bot), rs = $1('#pz-restart'), se = $1('#pz-select');
          if (rs) { if (b) { rs.hidden = true; rs.dataset.olh = '1'; } else if (rs.dataset.olh) { rs.hidden = false; delete rs.dataset.olh; } }
          if (se) { if (b) { se.dataset.olt = se.dataset.olt || se.textContent; se.textContent = 'SALIR AL ONLINE'; } else if (se.dataset.olt) { se.textContent = se.dataset.olt; delete se.dataset.olt; } }
        } catch (_) { }
        return r;
      };
    }

    // 5.5 pantallas: salir del online corta la cola; salir del combate cierra la partida rápida
    wrap(UI, 'enter', (f0) => function (e, t) {
      try {
        if (t === 'online' && e !== 'game') { Quick.stop(true); Quick.end(); }
        if (t === 'game') {
          const c = G.cfg;   // salir a mitad de una partida rápida con puntos = derrota (si se fue el rival, victoria)
          if (c && c.quick && c.bmP && !c.bmDone && G.phase !== 'over') Pts.report(c, !!c.oppGone, true);
          Quick.end(); Relay.hud(false);
        }
      } catch (x) { console.error(x); }
      return f0.apply(this, arguments);
    });
    wrap(OnlineUI, 'setTab', (f0) => function (e) {
      if (Quick.searching && e !== this.tab) Quick.stop(true);
      const r = f0.call(this, e === 'quick' || e === 'relay' ? 'casual' : e);
      this.tab = e;
      try {
        if (e === 'quick' || e === 'relay') { $1('#on-casual').hidden = true; $1('#on-ranked').hidden = true; }
        Menu.paint();
      } catch (x) { console.error(x); }
      return r;
    });
    // recuerda tu luchador: al volver al online ya está elegido
    wrap(OnlineUI, 'choose', (f0) => function (id) { const r = f0.apply(this, arguments); try { if (this.picked) Store.set('ahork_on_pick', id); } catch (_) { } return r; });
    wrap(OnlineUI, 'pickPaint', (f0) => function () { const r = f0.apply(this, arguments); try { Menu.paint(); } catch (_) { } return r; });
    wrap(OnlineUI, 'enter', (f0) => function () {
      try { Menu.build(); } catch (x) { console.error(x); }
      const r = f0.apply(this, arguments);
      try {
        if (!this.picked && !Net.role && !Ranked.cur) {
          const last = Store.get('ahork_on_pick', null);
          if (last && Roster.list.some((f) => f.id === last)) { this.picked = true; this.choose(last, true); this.pickPaint(); }
        }
        Menu.paint();
      } catch (x) { console.error(x); }
      return r;
    });
    // Escape cancela también la búsqueda rápida
    window.addEventListener('keydown', (ev) => { if (ev.code === 'Escape' && UI.cur === 'online' && Quick.searching) { ev.stopImmediatePropagation(); Quick.stop(); } }, true);
    // el modo por defecto al entrar es PARTIDA RÁPIDA
    OnlineUI.tab = 'quick';

    // =====================================================================================
    // 6) ESTILOS
    // =====================================================================================
    const css = document.createElement('style');
    css.id = 'ak-online-css';
    css.textContent = [
      '#s-online.ol2 .sub-head{position:relative}',
      '.ol-pill{margin-left:auto;padding:3px 10px 0;border:2px solid #2f8f55;border-radius:999px;background:rgba(20,60,35,.6);animation:olpulse 2.4s ease-in-out infinite}',
      '.ol-pill:empty{display:none}',
      '@keyframes olpulse{50%{box-shadow:0 0 14px rgba(143,255,176,.45)}}',
      '.ol-modes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}',
      '.ol-mode{position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:flex-start;gap:0;text-align:left;cursor:pointer;padding:8px 10px 6px;border:2px solid var(--line);background:linear-gradient(160deg,#21151a,#120c0e);color:var(--bone);transform:skewX(-6deg);transition:transform .15s,border-color .15s,box-shadow .15s;box-shadow:4px 4px 0 #000}',
      '.ol-mode>*{transform:skewX(6deg)}',
      '.ol-mode .ic{font-size:22px;line-height:1.1}',
      '.ol-mode b{font-family:var(--f-display);font-weight:400;font-size:16px;line-height:1.05;letter-spacing:.01em;hyphens:manual;max-width:100%}',
      '.ol-mode small{font-family:var(--f-ui);font-size:13px;color:var(--muted);letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}',
      '.ol-mode em{position:absolute;top:4px;right:4px;transform:skewX(6deg) rotate(4deg);font-style:normal;font-family:var(--f-ui);font-size:11px;line-height:1.2;letter-spacing:.1em;background:var(--red);color:#fff;padding:1px 5px 0;animation:olblink 1.6s steps(2) infinite}',
      '@keyframes olblink{50%{opacity:.55}}',
      '.ol-mode::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.14) 50%,transparent 70%);transform:translateX(-120%);pointer-events:none}',
      '.ol-mode:hover{transform:skewX(-6deg) translateY(-2px);border-color:var(--red)}',
      '.ol-mode.on{border-color:var(--gold);box-shadow:4px 4px 0 #000,0 0 0 2px rgba(255,196,61,.25),0 0 18px rgba(255,196,61,.25)}',
      '.ol-mode.on::after{animation:olshine 2.6s ease-in-out infinite}',
      '@keyframes olshine{60%,100%{transform:translateX(120%)}}',
      '.ol-mode.m-quick.on{background:linear-gradient(160deg,#4a1220,#1a0c10)}',
      '.ol-mode.m-relay.on{background:linear-gradient(160deg,#16294a,#0d1018)}',
      '.ol-mode.m-ranked.on{background:linear-gradient(160deg,#4a3a10,#17120a)}',
      '.ol-mode.m-casual.on{background:linear-gradient(160deg,#173d27,#0b140e)}',
      '#on-quick{display:flex;flex-direction:column;gap:10px}',
      '#on-quick[hidden]{display:none}',
      '.oq-idle{display:flex;flex-direction:column;gap:10px;animation:olin .35s ease-out}',
      '@keyframes olin{from{opacity:0;transform:translateY(8px)}}',
      '.oq-desc{display:flex;flex-direction:column;gap:2px}',
      '.oq-desc b{font-family:var(--f-display);font-weight:400;font-size:26px;line-height:1;color:var(--red-hot);transform:skewX(-8deg);transform-origin:left}',
      '.oq-desc span{font-size:15px;color:var(--bone);line-height:1.35}',
      '.oq-ord{display:flex;gap:8px;align-items:center;font-family:var(--f-ui);font-size:18px;letter-spacing:.1em;color:var(--muted)}',
      '.oq-ord .chip.on{background:#3d6bff;border-color:#3d6bff;color:#fff}',
      '.oq-go{font-size:30px!important;padding-top:12px!important;padding-bottom:8px!important;animation:olgo 1.8s ease-in-out infinite}',
      '.oq-go.ghost{animation:none}',
      '@keyframes olgo{50%{transform:scale(1.03);filter:brightness(1.12)}}',
      '.oq-note{font-size:13px;color:var(--muted);line-height:1.4}',
      '.oq-search{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;animation:olin .3s ease-out}',
      '.oq-search b{font-family:var(--f-display);font-weight:400;font-size:26px;letter-spacing:.04em}',
      '.oq-search span{font-family:var(--f-display);font-size:34px;color:var(--gold);line-height:1}',
      '.oq-search small{font-family:var(--f-ui);font-size:17px;letter-spacing:.08em;color:var(--muted);text-transform:uppercase}',
      '.oq-radar{position:relative;width:96px;height:96px;border-radius:50%;background:radial-gradient(circle,rgba(232,19,47,.25) 0,rgba(232,19,47,.05) 60%,transparent 70%);border:2px solid rgba(255,59,78,.5);overflow:hidden;margin:2px auto 4px}',
      '.oq-radar.small{width:70px;height:70px}',
      '.oq-radar i{position:absolute;inset:50%;border:2px solid rgba(255,196,61,.7);border-radius:50%;animation:olring 2.1s ease-out infinite}',
      '.oq-radar i:nth-child(2){animation-delay:.7s}.oq-radar i:nth-child(3){animation-delay:1.4s}',
      '@keyframes olring{from{inset:50%;opacity:1}to{inset:-6%;opacity:0}}',
      '.oq-radar .sw{position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 0deg,rgba(255,196,61,.55),transparent 28%);animation:olspin 1.4s linear infinite}',
      '@keyframes olspin{to{transform:rotate(360deg)}}',
      '.oq-found{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center}',
      '.oq-ft{font-family:var(--f-display);font-weight:400;font-size:28px;color:var(--gold);transform:skewX(-8deg);animation:olslam .45s cubic-bezier(.2,1.6,.4,1)}',
      '@keyframes olslam{from{transform:skewX(-8deg) scale(2.2);opacity:0}}',
      '.oq-found small{font-family:var(--f-ui);font-size:16px;letter-spacing:.08em;color:var(--muted);text-transform:uppercase}',
      '.oq-vs{display:flex;align-items:center;justify-content:center;gap:8px;width:100%}',
      '.oq-team{display:flex;gap:6px}',
      '.oq-team.a{animation:olL .5s ease-out}.oq-team.b{animation:olR .5s ease-out}',
      '@keyframes olL{from{transform:translateX(-60px);opacity:0}}@keyframes olR{from{transform:translateX(60px);opacity:0}}',
      '.oq-v{font-family:var(--f-display);font-size:34px;color:var(--red-hot);text-shadow:3px 3px 0 #000;animation:olslam .5s .15s both}',
      '.oq-card{display:flex;flex-direction:column;align-items:center;width:84px;padding:4px 4px 2px;border:2px solid var(--line);background:#160e11}',
      '.oq-card.me{border-color:var(--gold)}',
      '.oq-card canvas{width:64px;height:64px}',
      '.oq-card b{font-family:var(--f-ui);font-weight:600;font-size:16px;line-height:1.05;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.oq-card small{font-size:11px;color:var(--muted);text-transform:uppercase;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.oq-card.wait canvas{background:repeating-linear-gradient(45deg,#2a1b20 0 6px,#1a1114 6px 12px);animation:olblink 1s steps(2) infinite}',
      '#rly-hud{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 12.5%);transform:translateX(-50%);display:flex;align-items:center;gap:10px;pointer-events:none;z-index:4;font-family:var(--f-ui);font-size:14px;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap}',
      '#rly-hud[hidden]{display:none}',
      '#rly-hud .rh-t{display:flex;gap:4px}',
      '#rly-hud .rh-n{font-family:var(--f-display);font-weight:400;font-size:12px;color:var(--gold);letter-spacing:.1em;opacity:.8}',
      '#rly-hud .rh-p{display:flex;align-items:center;gap:4px;padding:1px 6px 0;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.15);color:#ddd;max-width:110px;overflow:hidden;text-overflow:ellipsis}',
      '#rly-hud .rh-p i{width:7px;height:7px;border-radius:50%;flex:none}',
      '#rly-hud .rh-p.up{border-color:var(--gold);color:#fff}',
      '#rly-hud .rh-p.ko{opacity:.4;text-decoration:line-through}',
      '#rly-hud .rh-p.me{color:var(--gold)}',
      '@media (max-height:500px){.ol-mode{padding:5px 8px 3px}.ol-mode .ic{font-size:17px}.ol-mode b{font-size:14px}.ol-mode small{font-size:12px}.oq-desc b{font-size:21px}.oq-desc span{font-size:13px}.oq-go{font-size:24px!important}.oq-radar{width:70px;height:70px}.oq-card{width:70px}.oq-card canvas{width:48px;height:48px}#rly-hud{font-size:12px}}',
      '@media (max-width:640px) and (min-height:501px){.ol-modes{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      '@media (prefers-reduced-motion:reduce){.ol-mode.on::after,.oq-go,.oq-radar i,.oq-radar .sw,.ol-pill{animation:none!important}}'
    ].join('\n');
    document.head.append(css);

    // la etiqueta del juego (consola): AKOnline.Quick, AKOnline.Relay… útil para pruebas
    window.AKOnline = { VER, Quick, Relay, BotNames, Menu, Pts };
    LOG('listo', VER);
  } catch (e) { try { console.warn('[ak-online] desactivado', e); } catch (_) { } }
})();
