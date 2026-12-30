/* Ahor-K Fighters · puerta al modo ARENA 3D (Fase 2; fase 3: host.audio para el sonido reactivo; fase 4: sin 3D fantasma).
   Va DESPUÉS del script principal y de ak-lifecycle.js (usa UI, Sound, Roster, Cloud, Stick, BG, Perf, GAME_VER).
   En la build se mete inline justo antes de </body>; también funciona como fichero aparte (script src="ak3d-host.js").
   - Añade el botón ARENA 3D en Modos → SIN CONEXIÓN y la pantalla #s-a3d.
   - El motor 3D (carpeta ak3d/, Three.js incluido) se descarga SOLO al entrar: el juego 2D no carga ni un byte más.
   - Mientras el 3D está abierto, el fondo animado del menú 2D y su medidor de rendimiento se paran (ahorro de batería).
   - Si algo falla (sin WebGL, sin red, navegador viejo), se avisa y se vuelve a Modos: el juego 2D sigue igual. */
(function () {
  'use strict';
  const LOG = (...a) => { try { console.info('[ak3d-host]', ...a); } catch (_) { } };
  try {
    const hasGL = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (_) { return false; } })();
    const modes = document.querySelector('#s-modes .modes');
    const anyScreen = document.querySelector('#s-modes');
    if (!modes || !anyScreen || typeof UI === 'undefined') return LOG('sin pantalla de modos: 3D desactivado');

    const css = document.createElement('style');
    css.textContent = '#s-a3d{padding:0!important;gap:0!important;overflow:hidden!important}' +
      '#a3d-root{position:absolute;inset:0}' +
      '#a3d-load{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:#070608;color:#fff;font-family:var(--f-display);font-size:min(7vh,40px);letter-spacing:.04em;z-index:9}' +
      '#a3d-load i{width:min(40vw,260px);height:8px;border:2px solid #ffd23a;position:relative;overflow:hidden}#a3d-load i:after{content:"";position:absolute;inset:0;width:40%;background:#ffd23a;animation:a3dl 1s linear infinite}' +
      '@keyframes a3dl{from{transform:translateX(-100%)}to{transform:translateX(260%)}}' +
      '.mode.a3d-mode{position:relative;overflow:hidden;background:radial-gradient(circle at 50% 35%,rgba(43,243,255,.28),transparent 60%),linear-gradient(180deg,#120826,#05030c)}' +
      '.a3d-badge{display:block;font-family:var(--f-display);font-size:min(16vh,92px);line-height:1;color:#2bf3ff;text-shadow:0 0 18px #2bf3ff,4px 4px 0 #ff2bd6;transform:skewX(-10deg);margin:auto 0 4px}' +
      '.a3d-beta{position:absolute;top:8px;right:8px;background:#ffd23a;color:#1a0f00;font-size:12px;padding:1px 6px;letter-spacing:.1em}';
    document.head.appendChild(css);

    const sec = document.createElement('section');
    sec.id = 's-a3d'; sec.className = 'screen'; sec.setAttribute('aria-label', 'Arena 3D');
    sec.innerHTML = '<div id="a3d-root"></div><div id="a3d-load" hidden><span>CARGANDO 3D…</span><i></i></div>';
    anyScreen.parentNode.appendChild(sec);

    const btn = document.createElement('button');
    btn.className = 'mode a3d-mode'; btn.style.cssText = '--mc:#2bf3ff;--i:4'; btn.dataset.act = 'a3d';
    btn.innerHTML = '<span class="a3d-beta">BETA</span><span class="a3d-badge">3D</span><b>ARENA 3D</b><small>El nuevo motor en 3D</small>';
    modes.appendChild(btn);
    if (!hasGL) btn.hidden = true;

    let M = null, opening = false;
    const loadEl = sec.querySelector('#a3d-load'), root = sec.querySelector('#a3d-root');
    const ver = typeof GAME_VER !== 'undefined' ? GAME_VER : Date.now();
    const host = {
      gameVer: ver,
      roster: () => (typeof Roster !== 'undefined' && Roster.list ? Roster.list : []),
      account: () => { try { return Cloud.cached(); } catch (_) { return null; } },
      sfx: (n, k) => { try { Sound.play(n, k); } catch (_) { } },
      music: k => { try { Sound.startMusic(k); } catch (_) { } },
      vibrate: ms => { try { if (typeof Stick !== 'undefined' && Stick.vib && navigator.vibrate) navigator.vibrate(ms); } catch (_) { } },
      toast: m => { try { UI.toast(m); } catch (_) { } },
      exit: () => { if (UI.cur === 'a3d') UI.show('modes'); },
      rpc: (n, a) => Cloud.rpc(n, a),
      // fase 3: el 3D suma sus capas de sonido al MISMO mezclador del 2D (respeta SONIDO: SÍ/NO)
      audio: () => { try { return Sound.ctx && Sound.sfx ? { ctx: Sound.ctx, out: Sound.sfx, on: () => !!Sound.sfxOn } : null; } catch (_) { return null; } },
    };
    async function open() {
      if (opening) return; opening = true;
      try { Sound.init(); Sound.play('select'); } catch (_) { }
      try { Mobile.goFull(); } catch (_) { }
      loadEl.hidden = false;
      UI.show('a3d');
      try {
        M = M || await import('./ak3d/main.js?v=' + ver);
        await new Promise(r => setTimeout(r, 320));       // que termine la cortinilla
        if (UI.cur !== 'a3d') return;
        await M.boot(root, host);
        // fase 4: si mientras cargaba se fue a otra pantalla (notificación, atrás, invitación online), no dejar un 3D fantasma
        if (UI.cur !== 'a3d') { try { M.stop(); } catch (_) { } }
      } catch (e) {
        console.error('[ak3d-host]', e);
        try { UI.toast('No se pudo abrir el modo 3D. Comprueba la conexión e inténtalo otra vez.', 3200); } catch (_) { }
        if (UI.cur === 'a3d') UI.show('modes');
      } finally { loadEl.hidden = true; opening = false; }
    }
    // el botón tiene clase .mode (estilo), pero su clic NO debe llegar al manejador de modos del 2D
    modes.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-act=a3d]'); if (!b) return;
      e.stopPropagation(); e.preventDefault(); open();
    }, true);

    // al salir de la pantalla 3D (botón SALIR, Esc en el lobby, ir a otra pantalla): liberar memoria y GPU
    const enter0 = UI.enter.bind(UI);
    UI.enter = function (e, t) {
      enter0(e, t);
      if (e === 'a3d') document.body.classList.add('ingame', 'a3d-on');
      if (t === 'a3d' && e !== 'a3d') { document.body.classList.remove('a3d-on'); try { M && M.stop(); } catch (x) { console.error(x); } }
    };
    // mientras el 3D está abierto, el 2D no dibuja su fondo ni mide rendimiento (el 3D tiene el suyo)
    try { const d0 = BG.draw; BG.draw = function () { if (UI.cur !== 'a3d') return d0.apply(this, arguments); }; } catch (_) { }
    try { const s0 = Perf.sample; Perf.sample = function () { if (UI.cur !== 'a3d') return s0.apply(this, arguments); }; } catch (_) { }
    LOG('listo', ver, hasGL ? 'WebGL OK' : 'sin WebGL (botón oculto)');
  } catch (e) { try { console.warn('[ak3d-host] desactivado', e); } catch (_) { } }
})();
