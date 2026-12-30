/* Ahor-K Fighters · gestor de red y ciclo de vida móvil (Fase 1).
   Va DESPUÉS del script principal (usa Cloud, Ranked, Pulse, Sync, Release, UI, GAME_VER). En la build se mete inline
   justo antes de </body>; también funciona como fichero aparte (script src="ak-lifecycle.js") en ese mismo sitio.
   No cambia nada del juego: solo envuelve llamadas y escucha eventos del sistema. Si algo falla, el juego sigue igual.

   1) Toda llamada a Supabase tiene tiempo máximo (una petición colgada tras bloquear la pantalla ya no congela
      el ping, el ranking ni el reporte) y sin red falla al instante en vez de esperar.
   2) Al volver de segundo plano o recuperar la red: ping de presencia, reenviar reportes pendientes (UNA sola cola,
      nunca dos envíos a la vez) y guardar progreso. ak_report es idempotente en el servidor (SQL v6), así que un
      reintento nunca suma puntos dos veces.
   3) Versiones: el service worker se registra como sw.js?v=GAME_VER. Cuando hay una versión nueva lista se enseña
      la barra de "nueva actualización" (nunca en mitad de un combate) y se busca actualización al volver a la app. */
(() => {
  'use strict';
  try {
    if (typeof Cloud === 'undefined' || typeof Ranked === 'undefined') return;
    const LOG = (...a) => { try { console.info('[ak-life]', ...a); } catch (_) { } };
    const S = { hiddenAt: 0, lastUpd: 0, newVer: 0, offlineToast: false, resumeT: null, bannerT: null,
      hadCtrl: !!(navigator.serviceWorker && navigator.serviceWorker.controller) };
    const online = () => navigator.onLine !== false;
    // fase 4: un combate de ARENA 3D también es "en combate" (ni banners de versión ni comprobaciones pesadas encima)
    const inFight = () => { try { if (UI.cur === 'game') return true; const g = UI.cur === 'a3d' && window.AK3D && AK3D.current && AK3D.current(); return !!(g && g.mode === 'match'); } catch (_) { return false; } };

    // ---------- 1) RPC con tiempo máximo ----------
    const RPC_MS = { ak_ping: 8000, ak_fight: 8000, ak_rk_start: 8000, ak_report: 10000, ak_top: 10000 };
    Cloud.rpc = async function (fn, args) {
      const c = this.client();
      if (!c) throw new Error('offline');
      if (!online()) throw new Error('offline: network down');
      const ac = typeof AbortController === 'function' ? new AbortController() : null;
      const t = ac ? setTimeout(() => ac.abort(), RPC_MS[fn] || 15000) : 0;
      try {
        let q = c.rpc(fn, args || {});
        if (ac && q && typeof q.abortSignal === 'function') q = q.abortSignal(ac.signal);
        const { data, error } = await q;
        if (error) { if (ac && ac.signal.aborted) throw new Error('network timeout (' + fn + ')'); throw error; }
        return data;
      } finally { clearTimeout(t); }
    };

    // ---------- 2) una sola cola de reportes ----------
    const flush0 = Ranked.flush.bind(Ranked);
    let flushP = null;
    Ranked.flush = function () {
      if (!online() || document.hidden) return Promise.resolve();
      if (!flushP) flushP = Promise.resolve().then(flush0).catch(e => LOG('flush', e)).finally(() => { flushP = null; });
      return flushP;
    };

    const resume = why => {
      clearTimeout(S.resumeT);
      // un respiro para que supabase-js renueve la sesión al volver (lo hace solo en visibilitychange)
      S.resumeT = setTimeout(() => {
        if (document.hidden || !online()) return;
        LOG('resume', why);
        try { Pulse.busy = false; Pulse.ping(true); } catch (_) { }
        try { Ranked.flush(); } catch (_) { }
        try { if (typeof Sync !== 'undefined' && Sync.flush) Sync.flush(); } catch (_) { }
        swUpdate(false);
        try { if (Date.now() - S.hiddenAt > 30 * 60e3 && S.hiddenAt && !inFight()) Release.check(); } catch (_) { }
      }, 1200);
    };

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        S.hiddenAt = Date.now();
        try { if (typeof Sync !== 'undefined' && Sync.flush) Sync.flush(); } catch (_) { }
      } else resume('visible');
    });
    document.addEventListener('freeze', () => { S.hiddenAt = S.hiddenAt || Date.now(); });
    document.addEventListener('resume', () => resume('resume'));
    window.addEventListener('pageshow', e => { if (e.persisted) resume('bfcache'); });   // volver con "atrás" en iOS/Android
    window.addEventListener('online', () => {
      if (S.offlineToast) { try { UI.toast('📶 Conexión recuperada', 1800); } catch (_) { } }
      S.offlineToast = false;
      resume('online');
    });
    window.addEventListener('offline', () => {
      if (S.offlineToast) return;
      S.offlineToast = true;
      try { UI.toast(inFight() ? '📵 Sin conexión: los puntos se guardan cuando vuelva' : '📵 Sin conexión', 2600); } catch (_) { }
    });

    // ---------- 3) versiones nuevas ----------
    function showBanner() {
      clearTimeout(S.bannerT);
      if (!S.newVer || S.newVer <= GAME_VER) return;
      try { Release.latest = Math.max(+Release.latest || 0, S.newVer); } catch (_) { }
      if (inFight() || document.hidden) { S.bannerT = setTimeout(showBanner, 4000); return; }   // nunca en mitad de un combate
      try { Release.banner(); } catch (_) { }
    }
    function newVersion(v, why) {
      v = +v; if (!(v > GAME_VER) || v <= S.newVer) return;
      S.newVer = v; LOG('nueva versión', v, why); showBanner();
    }
    async function swUpdate(force) {
      if (!('serviceWorker' in navigator)) return;
      if (!force && Date.now() - S.lastUpd < 60e3) return;
      S.lastUpd = Date.now();
      try { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update(); } catch (_) { }
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', e => {
        const d = e.data || {};
        if (d.type === 'ak-sw') newVersion(d.ver, d.ask ? 'sw actual' : 'sw nuevo');
        if (d.type === 'ak-sw-open') { if (d.ver) newVersion(d.ver, 'aviso'); else swUpdate(true); }
      });
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!S.hadCtrl) { S.hadCtrl = true; return; }   // primera instalación: no es una versión nueva
        navigator.serviceWorker.controller && navigator.serviceWorker.controller.postMessage({ type: 'ak-sw-ver' });
      });
      navigator.serviceWorker.ready.then(r => { r.active && r.active.postMessage({ type: 'ak-sw-ver' }); }).catch(() => { });
    }
    // el aviso de "versión nueva" del servidor (Release.check) ahora también busca el service worker nuevo
    try {
      const check0 = Release.check.bind(Release);
      Release.check = async function () { await check0(); if (+this.latest > GAME_VER) swUpdate(true); };
    } catch (_) { }
    LOG('listo', GAME_VER);
  } catch (e) { try { console.warn('[ak-life] desactivado', e); } catch (_) { } }
})();
