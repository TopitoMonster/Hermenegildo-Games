// PUENTE con el juego 2D y el backend (Supabase). El motor 3D nunca toca Supabase directamente ni desde
// el bucle de juego: pide cosas al puente y el puente las hace FUERA del frame, con tiempo máximo.
// El "host" lo da quien arranca el 3D (el cargador inline de index.html, o dev/index.html para pruebas):
//   host = { gameVer, roster(), account(), sfx(name,k), music(kind), vibrate(ms), toast(msg), exit(), rpc(name,args), audio() }
// Todo es opcional: sin host, el 3D funciona solo (luchadores plantilla, sin sonido, sin red).
const LS = 'ak3d_';
export function createBridge(host = {}) {
  const safe = (fn, d) => (...a) => { try { return fn ? fn(...a) : d; } catch (e) { console.warn('[ak3d] host', e); return d; } };
  const q = []; let busy = false;
  const B = {
    host,
    gameVer: host.gameVer || 0,
    online: () => navigator.onLine !== false,
    roster: safe(host.roster, []),
    account: safe(host.account, null),
    sfx: safe(host.sfx),
    music: safe(host.music),
    vibrate: safe(host.vibrate),
    toast: safe(host.toast),
    audio: safe(host.audio, null),       // fase 3: { ctx, out, on() } mezclador de sonido del 2D (opcional)
    exit: safe(host.exit),
    /** Ejecuta trabajo fuera del frame actual (nunca dentro de requestAnimationFrame). */
    later(fn, delay = 0) { setTimeout(() => { const run = () => { try { fn(); } catch (e) { console.error('[ak3d] later', e); } }; window.requestIdleCallback ? requestIdleCallback(run, { timeout: 1500 }) : run(); }, delay); },
    /** Llamada al backend con tiempo máximo; en cola de una en una; sin red falla al momento. */
    rpc(name, args, { timeoutMs = 8000 } = {}) {
      if (!host.rpc) return Promise.reject(new Error('sin backend'));
      if (!B.online()) return Promise.reject(new Error('sin conexión'));
      return new Promise((ok, ko) => { q.push({ name, args, timeoutMs, ok, ko }); pump(); });
    },
    load(k, d) { try { const v = localStorage.getItem(LS + k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
    save(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (_) { } },
    /** Estadísticas locales del 3D (se guardan al acabar el combate, fuera del bucle). */
    recordMatch(sum) {
      B.later(() => {
        const st = B.load('stats', { played: 0, wins: 0, byFighter: {} });
        st.played++; if (sum.won) st.wins++;
        const f = st.byFighter[sum.p1] || (st.byFighter[sum.p1] = { p: 0, w: 0 }); f.p++; if (sum.won) f.w++;
        st.last = { ...sum, at: Date.now() };
        B.save('stats', st);
        // Fase futura: si el modo tiene rewards:true, aquí se llamaría a una RPC (p. ej. 'ak3d_result') con B.rpc().
      });
    },
  };
  function pump() {
    if (busy || !q.length) return; busy = true;
    const j = q.shift();
    let t;
    Promise.race([Promise.resolve().then(() => host.rpc(j.name, j.args)), new Promise((_, ko) => { t = setTimeout(() => ko(new Error('tiempo agotado')), j.timeoutMs); })])
      .then(j.ok, j.ko).finally(() => { clearTimeout(t); busy = false; pump(); });
  }
  return B;
}
