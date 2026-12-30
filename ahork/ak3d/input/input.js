// Capa de entrada: une teclado, mandos (Gamepad API) y táctil en los mismos bits que lee la simulación.
// Cada jugador = un número de 7 bits (U D L R P K S). Lo que se pulsa y suelta entre dos frames no se
// pierde ("latch"); el búfer de 8 frames de los movimientos está en la simulación (commands.js).
import { BTN } from '../combat/commands.js';
import { Controls } from '../core/content.js';
import { TouchControls } from './touch.js';

const ZERO = [0, 0];
const ACT = { up: BTN.U, down: BTN.D, left: BTN.L, right: BTN.R, P: BTN.P, K: BTN.K, S: BTN.S };

export class InputManager {
  constructor(root, { onPause, onPress } = {}) {
    this.onPause = onPause;
    const kb = Controls.get('keyboard'); this.pad = Controls.get('gamepad');
    this.codes = new Map();
    ['p1', 'p2'].forEach((p, i) => { for (const [a, list] of Object.entries(kb[p] || {})) for (const c of list) this.codes.set(c, [i, ACT[a]]); });
    this.pauseKeys = new Set(kb.pause || []);
    this.held = [0, 0]; this.latch = [0, 0]; this.enabled = false; this.padPrev = [0, 0]; this.p1Pad = 0;
    this.touch = new TouchControls(root, Controls.get('touch'), { onPress });
    this.kd = e => {
      if (this.pauseKeys.has(e.code)) {          // Esc/P: si el 3D lo usa (pausa), el juego 2D no se entera
        if (!e.repeat && this.onPause && this.onPause() !== false) { e.preventDefault(); e.stopImmediatePropagation(); }
        return;
      }
      if (!this.enabled) return;
      const m = this.codes.get(e.code); if (!m) return;
      e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
      this.latch[m[0]] |= m[1]; this.held[m[0]] |= m[1];
    };
    this.ku = e => { const m = this.codes.get(e.code); if (m) this.held[m[0]] &= ~m[1]; };
    this.blur = () => this.releaseAll();
    addEventListener('keydown', this.kd, true); addEventListener('keyup', this.ku, true); addEventListener('blur', this.blur);
  }
  enable(on) { this.enabled = on; if (!on) this.releaseAll(); }
  showTouch(on) { this.touch.show(on); }
  pollPads() {
    const out = this._pads || (this._pads = [0, 0]); out[0] = out[1] = 0; if (!navigator.getGamepads) return out;
    const P = this.pad; let n = 0;
    for (const g of navigator.getGamepads()) {
      if (!g || !g.connected || n > 1) continue;
      let b = 0; const pr = i => g.buttons[i] && g.buttons[i].pressed;
      const dz = P.deadzone, ax = g.axes[0] || 0, ay = g.axes[1] || 0;
      if (pr(P.dpad.up) || ay < -dz) b |= BTN.U; if (pr(P.dpad.down) || ay > dz) b |= BTN.D;
      if (pr(P.dpad.left) || ax < -dz) b |= BTN.L; if (pr(P.dpad.right) || ax > dz) b |= BTN.R;
      for (const k of ['P', 'K', 'S']) for (const i of P.buttons[k]) if (pr(i)) b |= BTN[k];
      const pause = P.buttons.pause.some(pr);
      if (pause && !(this.padPrev[n] & 128) && this.onPause) this.onPause();
      this.padPrev[n] = b | (pause ? 128 : 0);
      out[n++] = b;
    }
    return out;
  }
  /** Llamar 1 vez por paso de simulación. Devuelve [bitsJ1, bitsJ2]. */
  sample(out) {
    const pads = this.enabled ? this.pollPads() : ZERO;
    for (let i = 0; i < 2; i++) { out[i] = this.enabled ? (this.held[i] | this.latch[i] | pads[i]) : 0; this.latch[i] = 0; }
    if (this.enabled) out[0] |= this.touch.read(); else this.touch.read();
    return out;
  }
  releaseAll() { this.held = [0, 0]; this.latch = [0, 0]; this.touch.releaseAll(); }
  dispose() { removeEventListener('keydown', this.kd, true); removeEventListener('keyup', this.ku, true); removeEventListener('blur', this.blur); this.touch.dispose(); }
}
