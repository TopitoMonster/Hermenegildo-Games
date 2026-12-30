// AUDIO REACTIVO del 3D (fase 3).
// - Base: los sonidos del juego 2D (bridge.sfx → Sound.play), así el 3D suena "a Ahor-K" y respeta el SONIDO: SÍ/NO.
// - Capas extra sintetizadas con WebAudio (data/effects.js → Sounds): golpe sordo, crujido, silbido, carga…
//   Se enchufan al MISMO mezclador del 2D si el juego lo presta (host.audio), o a uno propio en /ak3d/dev/.
// - Reactivo: volumen según el daño, tono que sube con el combo, panorama según dónde está el golpe en pantalla.
// - Presupuesto fijo: máx. 8 voces a la vez, enfriamiento por sonido, ruido pregenerado una vez (nada en el bucle).
// - Nunca bloquea: todo va en try/catch; si el audio falla, el combate sigue.
import { Sounds } from '../core/content.js';

const MAX_VOICES = 8;

export class AudioFX {
  constructor(bridge) {
    this.b = bridge; this.ctx = null; this.out = null; this.own = false; this.voices = 0; this.last = new Map(); this.noise = null; this.enabled = true;
  }
  /** Prepara el contexto (lo llama el juego tras un toque/tecla, nunca antes: los móviles lo exigen). */
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => { }); return true; }
    try {
      const hostHas = !!(this.b.host && this.b.host.audio), h = hostHas ? this.b.audio() : null;
      if (h && h.ctx && h.out) { this.ctx = h.ctx; this.out = h.out; this.isOn = h.on || (() => true); }
      else if (hostHas) return false;                 // el juego tiene mezclador pero aún no está listo: no inventar otro
      else {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
        this.ctx = new AC(); this.own = true; this.out = this.ctx.createGain(); this.out.gain.value = 0.6; this.out.connect(this.ctx.destination);
        this.isOn = () => !/nosound/.test(location.search);
      }
      const n = Math.floor(this.ctx.sampleRate * 0.6), buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf; return true;
    } catch (e) { console.warn('[ak3d] audio no disponible', e); this.enabled = false; return false; }
  }
  /** Sonido del juego 2D (base). */
  host(name, k = 1) { this.b.sfx(name, k); }
  /** Capa sintetizada. opts: gain (0..2), pitch (0.5..2), pan (-1..1). */
  play(id, { gain = 1, pitch = 1, pan = 0 } = {}) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running' || !this.isOn()) return;
    const S = Sounds.get(id); if (!S) return;
    const now = this.ctx.currentTime, t0 = this.last.get(id) || -1;
    if ((now - t0) * 1000 < S.cooldown || this.voices >= MAX_VOICES) return;
    this.last.set(id, now);
    try {
      const c = this.ctx, bus = c.createGain(); bus.gain.value = Math.min(2, gain);
      let node = bus;
      if (c.createStereoPanner && pan) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); bus.connect(p); p.connect(this.out); }
      else bus.connect(this.out);
      let end = now;
      for (const L of S.layers) {
        const t = now + (L.delay || 0), dur = L.dur || 0.1, g = c.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.001, L.gain || 0.3), t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(node);
        let src;
        if (L.type === 'noise') {
          src = c.createBufferSource(); src.buffer = this.noise; src.playbackRate.value = pitch;
          const f = c.createBiquadFilter(); f.type = L.filter || 'lowpass'; f.Q.value = L.q || 0.8;
          f.frequency.setValueAtTime((L.freq || 1000) * pitch, t); if (L.freq2) f.frequency.exponentialRampToValueAtTime(L.freq2 * pitch, t + dur);
          src.connect(f); f.connect(g);
        } else {
          src = c.createOscillator(); src.type = L.wave || 'sine';
          src.frequency.setValueAtTime((L.f0 || 220) * pitch, t); if (L.f1) src.frequency.exponentialRampToValueAtTime(Math.max(20, L.f1 * pitch), t + dur);
          src.connect(g);
        }
        src.start(t); src.stop(t + dur + 0.02); end = Math.max(end, t + dur + 0.02);
      }
      this.voices++;
      setTimeout(() => { this.voices--; try { bus.disconnect(); } catch (_) { } }, (end - now) * 1000 + 60);
    } catch (e) { console.warn('[ak3d] audio', e); }
  }
  dispose() { if (this.own && this.ctx) { try { this.ctx.close(); } catch (_) { } } this.ctx = null; }
}
