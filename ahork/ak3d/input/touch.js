// Controles táctiles multitáctiles:
// - Joystick dinámico: aparece donde pones el pulgar en la zona izquierda y te sigue si te pasas.
// - Botones a la derecha con zona de toque más grande que el dibujo; puedes DESLIZAR de un botón a otro
//   sin levantar el dedo (y pulsar dos a la vez con dos dedos).
// - Todo sale de data/controls.js (posición, tamaño, acción): añadir un botón no requiere tocar este archivo.
// - Respeta las zonas seguras (notch) y bloquea scroll/zoom/menú contextual sobre la capa.
import { BTN } from '../combat/commands.js';

export class TouchControls {
  constructor(root, cfg, { onPress } = {}) {
    this.cfg = cfg; this.onPress = onPress;
    this.el = document.createElement('div'); this.el.className = 'a3-touch';
    this.el.innerHTML = '<div class="a3-stick"><i class="a3-knob"></i></div>';
    this.stickEl = this.el.firstChild; this.knob = this.stickEl.firstChild;
    this.btns = cfg.buttons.map(b => {
      const e = document.createElement('div'); e.className = 'a3-tb ' + (b.cls || ''); e.textContent = b.label; e.dataset.id = b.id;
      const sc = cfg.scale || 1;
      e.style.cssText = `width:${b.r * 2 * sc}px;height:${b.r * 2 * sc}px;right:calc(${(b.x - b.r) * sc}px + env(safe-area-inset-right,0px));bottom:calc(${(b.y - b.r) * sc}px + env(safe-area-inset-bottom,0px))`;
      this.el.appendChild(e);
      let mask = 0; for (const ch of b.action) mask |= BTN[ch] || 0;
      return { def: b, el: e, mask, cx: 0, cy: 0, r: b.r * sc, on: false };
    });
    root.appendChild(this.el);
    this.ptr = new Map();       // pointerId → { kind:'stick'|'btn', id }
    this.stick = null; this.dirBits = 0; this.btnBits = 0; this.latch = 0;
    const opt = { passive: false };
    this.el.addEventListener('pointerdown', e => this.down(e), opt);
    this.el.addEventListener('pointermove', e => this.move(e), opt);
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) this.el.addEventListener(t, e => this.up(e), opt);
    this.el.addEventListener('contextmenu', e => e.preventDefault());
    this.el.addEventListener('touchstart', e => e.preventDefault(), opt);   // sin zoom/scroll ni doble toque
    this.layout = this.layout.bind(this);
    addEventListener('resize', this.layout); setTimeout(this.layout, 60);
  }
  layout() { for (const b of this.btns) { const r = b.el.getBoundingClientRect(); b.cx = r.left + r.width / 2; b.cy = r.top + r.height / 2; } }
  show(on) { this.el.hidden = !on; if (on) this.layout(); else this.releaseAll(); }
  hitBtn(x, y) {
    let best = null, bd = 1e9; const pad = this.cfg.hitPad || 1.3;
    for (const b of this.btns) { const d = Math.hypot(x - b.cx, y - b.cy); if (d < b.r * pad && d < bd) { bd = d; best = b; } }
    return best;
  }
  down(e) {
    e.preventDefault();
    try { this.el.setPointerCapture(e.pointerId); } catch (_) { }
    const W = this.el.clientWidth || innerWidth;
    if (e.clientX < W * this.cfg.stick.zone && !this.stick) {
      const rect = this.el.getBoundingClientRect();
      this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, rect };
      this.ptr.set(e.pointerId, { kind: 'stick' });
      this.stickEl.style.transform = `translate(${e.clientX - rect.left}px,${e.clientY - rect.top}px)`;
      this.stickEl.classList.add('on'); this.knob.style.transform = '';
      return;
    }
    const b = this.hitBtn(e.clientX, e.clientY);
    this.ptr.set(e.pointerId, { kind: 'btn', id: b ? b.def.id : null });
    this.recalcBtns();
  }
  move(e) {
    const p = this.ptr.get(e.pointerId); if (!p) return;
    e.preventDefault();
    if (p.kind === 'stick') {
      const s = this.stick, R = this.cfg.stick.radius * (this.cfg.scale || 1);
      let dx = e.clientX - s.ox, dy = e.clientY - s.oy; const d = Math.hypot(dx, dy);
      if (d > R && this.cfg.stick.follow) { const k = (d - R) / d; s.ox += dx * k; s.oy += dy * k; dx = e.clientX - s.ox; dy = e.clientY - s.oy; this.stickEl.style.transform = `translate(${s.ox - s.rect.left}px,${s.oy - s.rect.top}px)`; }
      const m = Math.min(1, Math.hypot(dx, dy) / R);
      this.knob.style.transform = `translate(${dx}px,${dy}px)`;
      let bits = 0;
      if (m > this.cfg.stick.dead) {
        const nx = dx / (Math.hypot(dx, dy) || 1), ny = -dy / (Math.hypot(dx, dy) || 1);
        if (nx > 0.383) bits |= BTN.R; else if (nx < -0.383) bits |= BTN.L;
        if (ny > 0.5) bits |= BTN.U; else if (ny < -0.42) bits |= BTN.D;     // saltar cuesta un poco más (menos saltos sin querer)
      }
      this.latch |= bits & ~this.dirBits; this.dirBits = bits;
    } else {
      const b = this.hitBtn(e.clientX, e.clientY);
      const id = b ? b.def.id : null;
      if (id !== p.id) { p.id = id; this.recalcBtns(); }
    }
  }
  up(e) {
    const p = this.ptr.get(e.pointerId); if (!p) return;
    this.ptr.delete(e.pointerId);
    if (p.kind === 'stick') { this.stick = null; this.dirBits = 0; this.stickEl.classList.remove('on'); this.knob.style.transform = ''; }
    else this.recalcBtns();
  }
  recalcBtns() {
    let bits = 0; const on = new Set();
    for (const p of this.ptr.values()) if (p.kind === 'btn' && p.id) on.add(p.id);
    for (const b of this.btns) {
      const v = on.has(b.def.id);
      if (v) bits |= b.mask;
      if (v !== b.on) { b.on = v; b.el.classList.toggle('on', v); if (v && this.onPress) this.onPress(b.def); }
    }
    this.latch |= bits & ~this.btnBits; this.btnBits = bits;
  }
  /** Bits de este frame (lo pulsado + lo que se pulsó y soltó entre dos frames). */
  read() { const v = this.dirBits | this.btnBits | this.latch; this.latch = 0; return v; }
  releaseAll() {
    this.ptr.clear(); this.stick = null; this.dirBits = this.btnBits = this.latch = 0;
    this.stickEl.classList.remove('on'); for (const b of this.btns) { b.on = false; b.el.classList.remove('on'); }
  }
  setSpecialLabel(t, ready) { const b = this.btns.find(x => x.def.action === 'S'); if (b && b.el.textContent !== t) { b.el.textContent = t; b.el.classList.toggle('ready', !!ready); } }
  dispose() { removeEventListener('resize', this.layout); this.el.remove(); }
}
