// Bucle con paso fijo: la simulación avanza SIEMPRE a 60 pasos por segundo (determinista) y el render
// dibuja cuando puede, interpolando entre el paso anterior y el actual. dt se limita (si el móvil se
// atasca 2 s no se simulan 2 s de golpe) y hay un máximo de pasos por frame para no entrar en espiral.
export class FixedLoop {
  constructor({ hz = 60, maxSteps = 4, maxDt = 100, update, render, onFrame }) {
    this.stepMs = 1000 / hz; this.maxSteps = maxSteps; this.maxDt = maxDt;
    this.update = update; this.render = render; this.onFrame = onFrame;
    this.acc = 0; this.last = 0; this.raf = 0; this.running = false; this.renderEvery = 1; this._n = 0;
    this._tick = this._tick.bind(this);
  }
  start() { if (this.running) return; this.running = true; this.last = performance.now(); this.acc = 0; this.raf = requestAnimationFrame(this._tick); }
  stop() { this.running = false; if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; }
  _tick(now) {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this._tick);
    let dt = now - this.last; this.last = now;
    if (dt < 0) dt = 0; if (dt > this.maxDt) dt = this.maxDt;
    this.acc += dt;
    let steps = 0;
    while (this.acc >= this.stepMs && steps < this.maxSteps) { this.update(); this.acc -= this.stepMs; steps++; }
    if (steps === this.maxSteps && this.acc > this.stepMs) this.acc = 0;     // descartar atraso, no "acelerar"
    if (this.onFrame) this.onFrame(dt, steps);
    if (++this._n >= this.renderEvery) { this._n = 0; this.render(this.acc / this.stepMs, dt); }
  }
}
