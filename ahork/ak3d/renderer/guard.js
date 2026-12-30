// GUARDIÁN WEBGL PARA MÓVIL (fase 3). Tres trabajos:
// 1) AISLAR: cada subsistema visual/sonoro (vfx, feel, audio, hud, render) se ejecuta con run(nombre, fn).
//    Si falla, se apunta; si falla 5 veces en 10 s se DESACTIVA solo (cortacircuitos) y el combate sigue.
//    La simulación nunca pasa por aquí: un fallo gráfico jamás puede parar ni cambiar un combate.
// 2) PRESUPUESTO: mide llamadas de dibujo, triángulos, texturas, geometrías y partículas contra el perfil de
//    calidad (quality.js) y avisa en /ak3d/dev/ si un luchador/escenario nuevo se pasa (para arreglarlo antes de subir).
// 3) PRECALENTAR: compila todos los shaders antes del combate (sin tirones en el primer golpe o la primera súper)
//    y vigila fugas de memoria al cambiar de luchador/escenario (geometrías/texturas deben volver a su nivel).
export class Guard {
  constructor({ dev = false } = {}) { this.dev = dev; this.err = new Map(); this.off = new Set(); this.warned = new Set(); this.over = 0; }
  run(name, fn) {
    if (this.off.has(name)) return undefined;
    try { return fn(); } catch (e) {
      const now = performance.now(), list = (this.err.get(name) || []).filter(t => now - t < 10000); list.push(now); this.err.set(name, list);
      console.error(`[ak3d] ${name} falló (${list.length}/5)`, e);
      if (list.length >= 5) { this.off.add(name); console.warn(`[ak3d] ${name} DESACTIVADO para proteger el combate`); }
      return undefined;
    }
  }
  isOn(name) { return !this.off.has(name); }
  reset() { this.err.clear(); this.off.clear(); }
  /** Estadísticas del último frame dibujado + presupuesto del perfil. */
  stats(gl, profile, vfx) {
    const r = gl.info.render, m = gl.info.memory, v = vfx ? vfx.stats() : null;
    const s = { calls: r.calls, tris: r.triangles, geo: m.geometries, tex: m.textures, progs: gl.info.programs ? gl.info.programs.length : 0,
      vfx: v ? v.live : 0, vfxMax: v ? v.max : 0, area: v ? v.area : 0, budgetCalls: profile.calls, budgetTris: profile.tris };
    s.ok = s.calls <= profile.calls && s.tris <= profile.tris;
    return s;
  }
  /** Llamar de vez en cuando (no cada frame). Avisa una vez por combinación si se pasa del presupuesto. */
  check(gl, profile, vfx, key) {
    const s = this.stats(gl, profile, vfx);
    if (!s.ok) {
      this.over++;
      const k = key + profile.id;
      if (this.dev && !this.warned.has(k)) { this.warned.add(k); console.warn(`[ak3d] PRESUPUESTO ${profile.label} superado en ${key}: ${s.calls}/${s.budgetCalls} llamadas, ${s.tris}/${s.budgetTris} triángulos`); }
    }
    return s;
  }
  /** Compila shaders de todo lo que hay en escena (también lo oculto que se pasa en show). */
  prewarm(gl, scene, cam, show = () => { }) {
    try { show(true); gl.compile(scene, cam); } catch (e) { console.warn('[ak3d] precalentado', e); } finally { show(false); }
  }
}
