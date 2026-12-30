// Perfiles gráficos y ajuste automático. AUTO empieza según el aparato y baja un escalón si los FPS caen
// de forma SOSTENIDA (no por un tirón suelto); solo vuelve a subir tras mucho rato estable y nunca por
// encima de donde ya tuvo que bajar (evita el "sube-baja" que calienta el móvil).
export const PROFILES = {
  // PRESUPUESTO TÉRMICO FIJO por perfil (fase 3). Nada del contenido puede pasarse de esto:
  //  vfxMax = partículas vivas · vfxArea = m² de transparencias a la vez (overdraw; la pantalla de combate mide ~55 m²) · vfxDensity = cuántas nacen
  //  ambient = partículas de ambiente (0 = ninguna) · trails = estelas · shadowEvery = sombras 1 de cada N frames
  //  calls / tris = llamadas de dibujo y triángulos objetivo (el guardián avisa en /ak3d/dev/ si se pasan)
  bajo: { id: 'bajo', label: 'BAJO', level: 0, dprCap: 1, shadows: false, shadowSize: 0, fx: 10, decor: 0, segs: 6,
    vfxMax: 70, vfxArea: 12, vfxDensity: 0.55, ambient: 0, trails: false, shadowEvery: 0, rim: true, calls: 110, tris: 70000 },
  medio: { id: 'medio', label: 'MEDIO', level: 1, dprCap: 1.25, shadows: true, shadowSize: 512, fx: 18, decor: 1, segs: 8,
    vfxMax: 130, vfxArea: 22, vfxDensity: 0.8, ambient: 0.6, trails: true, shadowEvery: 2, rim: true, calls: 150, tris: 130000 },
  alta: { id: 'alta', label: 'ALTA', level: 2, dprCap: 1.5, shadows: true, shadowSize: 1024, fx: 28, decor: 2, segs: 10,
    vfxMax: 220, vfxArea: 34, vfxDensity: 1, ambient: 1, trails: true, shadowEvery: 1, rim: true, calls: 200, tris: 220000 },
};
export const ORDER = ['bajo', 'medio', 'alta'];
export const MODES = ['auto', 'bajo', 'medio', 'alta'];
export const MOBILE_DPR_MAX = 1.5;

export function detectDevice() {
  let coarse = false; try { coarse = matchMedia('(pointer: coarse)').matches; } catch (_) { }
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const mobile = coarse || ios || /Android|Mobi/i.test(ua);
  const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
  const weak = mobile && !ios && (cores <= 4 || mem <= 3);
  return { mobile, ios, weak, coarse, dpr: window.devicePixelRatio || 1 };
}

export class Quality {
  constructor({ mode = 'auto', device = detectDevice(), onChange = null } = {}) {
    this.device = device; this.onChange = onChange;
    this.guess = device.weak ? 'bajo' : device.mobile ? 'medio' : 'alta';
    this.ceiling = 2; this.scale = 1; this.renderEvery = 1;
    this.setMode(MODES.includes(mode) ? mode : 'auto', false);
    this._win = 0; this._frames = 0; this._slowWins = 0; this._fastT = 0;
  }
  get profile() { return PROFILES[this.cur]; }
  /** Resolución interna: nunca más de 1,5 en móvil aunque el perfil diga otra cosa. */
  get pixelRatio() {
    const cap = Math.min(this.profile.dprCap * (this.device.mobile ? 1 : 1.34), this.device.mobile ? MOBILE_DPR_MAX : 2);
    return Math.max(0.5, Math.min(this.device.dpr, cap) * this.scale);
  }
  setMode(mode, notify = true) {
    this.mode = mode; this.scale = 1; this.renderEvery = 1; this._slowWins = 0; this._fastT = 0;
    this.cur = mode === 'auto' ? this.guess : mode;
    this.ceiling = mode === 'auto' ? (this.device.mobile ? 1 : 2) : 2;
    if (notify && this.onChange) this.onChange(this.profile, 'mode');
  }
  cycle() { this.setMode(MODES[(MODES.indexOf(this.mode) + 1) % MODES.length]); return this.mode; }
  label() { return this.mode === 'auto' ? `AUTO (${this.profile.label})` : this.profile.label; }
  /** Llamar 1 vez por frame dibujado con el tiempo real del frame (ms). */
  sample(dt) {
    if (this.mode !== 'auto' || document.hidden || dt <= 0 || dt > 250) return;
    this._win += dt; this._frames++;
    if (this._win < 2000) return;
    const fps = this._frames * 1000 / this._win; this._win = 0; this._frames = 0; this.fps = fps;
    if (fps < 48) {
      if (++this._slowWins >= 2) {                         // 4 s seguidos por debajo
        this._slowWins = 0; this._fastT = 0;
        const lv = this.profile.level;
        if (lv > 0) { this.cur = ORDER[lv - 1]; this.ceiling = lv - 1; this._emit('down'); }
        else if (this.scale > 0.75) { this.scale = 0.75; this._emit('scale'); }
        else if (fps < 34 && this.renderEvery === 1) { this.renderEvery = 2; this._emit('fps30'); }   // último recurso: dibujar a 30
      }
    } else {
      this._slowWins = 0;
      if (fps >= 57) {
        this._fastT += 2000;
        if (this._fastT >= 16000) {
          this._fastT = 0;
          if (this.renderEvery > 1) { this.renderEvery = 1; this._emit('fps60'); }
          else if (this.scale < 1) { this.scale = 1; this._emit('scale'); }
          else if (this.profile.level < this.ceiling) { this.cur = ORDER[this.profile.level + 1]; this._emit('up'); }
        }
      } else this._fastT = 0;
    }
  }
  _emit(why) { if (this.onChange) this.onChange(this.profile, why); }
}
