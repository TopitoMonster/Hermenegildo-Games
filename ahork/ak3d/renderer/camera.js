// CÁMARA DINÁMICA de combate (fase 3): sigue el punto medio, se aleja/acerca según la distancia, sube con los
// saltos, se ajusta a la forma de la pantalla y no enseña más allá de las paredes. Encima:
//  - temblor por "trauma" (sube con cada impacto, baja solo; temblor = trauma², con tope) y DIRECCIONAL
//    (empuja hacia donde va el golpe), + giro leve en golpes fuertes. "Reducir movimiento" lo baja al 35 %.
//  - zoom de impacto (kick: cierra el FOV un momento) y acercamiento en súper / K.O. (focus).
// Solo render: nunca afecta a la simulación.
import * as THREE from '../lib/three.js';

const BASE_FOV = 30, MAX_SHAKE = 0.16, MAX_ROLL = 0.035;

export class FightCamera {
  constructor() {
    this.cam = new THREE.PerspectiveCamera(BASE_FOV, 16 / 9, 0.1, 200);
    this.x = 0; this.y = 1.25; this.dist = 9; this.trauma = 0; this.shakeT = 0; this.push = 0; this.pushV = 0;
    this.fovK = 0; this.roll = 0; this.motion = 1; this._look = new THREE.Vector3(); this._fov = BASE_FOV;
    this.cam.position.set(0, 1.6, 9);
  }
  setAspect(a) { this.cam.aspect = a; this.cam.updateProjectionMatrix(); }
  /** Reducir movimiento (accesibilidad / mareo): 1 normal, 0.35 suave. */
  setMotion(k) { this.motion = k; }
  /** Compatibilidad fase 2: shake(metros) → trauma. */
  shake(amount) { this.addTrauma(Math.min(1, amount / 0.2)); }
  /** Impacto: trauma 0..1, dir (-1/1) hacia donde va el golpe, kick = grados de zoom, roll = grados de giro. */
  addTrauma(t, dir = 0, kick = 0, roll = 0) {
    this.trauma = Math.min(1, this.trauma + t * this.motion);
    if (dir) this.pushV += dir * t * 0.09 * this.motion;
    if (kick) this.fovK = Math.max(this.fovK, kick * (0.5 + 0.5 * this.motion));
    if (roll) this.roll += (Math.random() < 0.5 ? -1 : 1) * roll * Math.PI / 180 * this.motion;
  }
  reset(x = 0) { this.x = x; this.y = 1.25; this.dist = 9; this.trauma = 0; this.push = this.pushV = 0; this.fovK = 0; this.roll = 0; }
  /** ax, bx, ay, by en metros. bounds en metros. focusX: x del que hace la súper / del K.O. (o null). */
  update(dt, ax, ay, bx, by, bounds, focusX, focusK) {
    // zoom de impacto (FOV) con vuelta suave
    this.fovK *= Math.exp(-dt * 7); if (this.fovK < 0.02) this.fovK = 0;
    const fovNow = BASE_FOV - this.fovK;
    if (Math.abs(fovNow - this._fov) > 0.01) { this._fov = fovNow; this.cam.fov = fovNow; this.cam.updateProjectionMatrix(); }
    const fov = BASE_FOV * Math.PI / 180, tanH = Math.tan(fov / 2) * this.cam.aspect;
    const half = Math.max(Math.abs(bx - ax) / 2 + 1.5, 2.9);
    const topY = Math.max(ay, by) + 2.1;
    let dist = Math.min(15, Math.max(5.2, half / tanH, (topY / 2 + 0.3) / Math.tan(fov / 2)));
    if (this.cam.aspect < 1.2) dist = Math.min(18, dist * 1.08);
    let tx = (ax + bx) / 2, ty = Math.max(1.2, topY / 2 - 0.15);
    if (focusX != null) { tx = tx + (focusX - tx) * focusK; dist = dist + (4.2 - dist) * focusK; ty = ty + (1.15 - ty) * focusK; }
    const visHalf = dist * tanH;
    const lo = bounds[0] + visHalf * 0.82, hi = bounds[1] - visHalf * 0.82;
    tx = lo < hi ? Math.min(hi, Math.max(lo, tx)) : (bounds[0] + bounds[1]) / 2;
    const k = 1 - Math.exp(-dt * 7);
    this.x += (tx - this.x) * k; this.y += (ty - this.y) * k; this.dist += (dist - this.dist) * (1 - Math.exp(-dt * 4));
    // empujón direccional (muelle amortiguado) + temblor por trauma
    this.pushV += -this.push * dt * 160; this.pushV *= Math.exp(-dt * 14); this.push += this.pushV * dt * 60;
    let sx = 0, sy = 0;
    if (this.trauma > 0.001) {
      const s = this.trauma * this.trauma * MAX_SHAKE; this.shakeT += dt * 60;
      sx = Math.sin(this.shakeT * 2.1) * s; sy = Math.cos(this.shakeT * 2.7) * s * 0.6;
      this.trauma = Math.max(0, this.trauma - dt * 1.8);
    }
    this.roll *= Math.exp(-dt * 9); const r = Math.max(-MAX_ROLL, Math.min(MAX_ROLL, this.roll));
    const px = this.x + sx + this.push;
    this.cam.position.set(px, this.y + 0.42 + sy, this.dist);
    this._look.set(px - sx * 0.5, this.y + sy * 0.5, 0);
    this.cam.up.set(Math.sin(r), Math.cos(r), 0);
    this.cam.lookAt(this._look);
  }
}
