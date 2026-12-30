// HUD limpio en DOM (más nítido y barato que dibujarlo en WebGL). Solo toca el DOM cuando un valor
// CAMBIA (nada de reescribir textos 60 veces por segundo).
// Escalones del contador de combos (fase 3): golpes mínimos, texto, clase CSS (color).
const COMBO_TIERS = [[12, '¡AHOR-K!', 't4'], [8, '¡BRUTAL!', 't3'], [5, '¡GENIAL!', 't2'], [3, '¡BIEN!', 't1']];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class HUD {
  constructor(root) {
    this.el = document.createElement('div'); this.el.className = 'a3-hud'; this.el.hidden = true;
    const side = i => `<div class="a3-side p${i + 1}"><div class="a3-name"></div><div class="a3-bar"><i class="tr"></i><i class="fi"></i></div><div class="a3-pips"></div></div>`;
    this.el.innerHTML = `<div class="a3-top">${side(0)}<div class="a3-timer">99</div>${side(1)}</div>
      <div class="a3-meters"><div class="a3-meter p1"><i></i><b>SÚPER</b></div><div class="a3-meter p2"><i></i><b>SÚPER</b></div></div>
      <div class="a3-combo p1"></div><div class="a3-combo p2"></div><div class="a3-tag p1"></div><div class="a3-tag p2"></div><div class="a3-ann"></div><div class="a3-flash"></div>
      <button type="button" class="a3-pausebtn" aria-label="Pausa">II</button><div class="a3-info"></div>`;
    root.appendChild(this.el);
    const q = s => this.el.querySelector(s);
    this.sides = [0, 1].map(i => ({ name: q(`.p${i + 1} .a3-name`), fi: q(`.p${i + 1} .fi`), tr: q(`.p${i + 1} .tr`), pips: q(`.p${i + 1} .a3-pips`), meter: q(`.a3-meter.p${i + 1}`), mfill: q(`.a3-meter.p${i + 1} i`), combo: q(`.a3-combo.p${i + 1}`), tag: q(`.a3-tag.p${i + 1}`), tagT: 0 }));
    this.timer = q('.a3-timer'); this.ann = q('.a3-ann'); this.flash = q('.a3-flash'); this.pauseBtn = q('.a3-pausebtn'); this.info = q('.a3-info');
    this.c = {}; this.annT = 0; this.comboT = [0, 0];
  }
  show(on) { this.el.hidden = !on; }
  setup(defs, state) {
    defs.forEach((d, i) => { this.sides[i].name.textContent = d.name; });
    const pipN = state.roundsToWin > 5 ? 0 : state.roundsToWin;
    this.sides.forEach(s => { s.pips.innerHTML = '<i></i>'.repeat(pipN); });
    this.timer.hidden = state.timerMax === 0;
    this.c = {}; this.say('', 0);
    this.sides.forEach(S => { S.tagT = 0; S.tag.classList.remove('on'); });
  }
  set(key, v, fn) { if (this.c[key] !== v) { this.c[key] = v; fn(v); } }
  update(s, dtFrames) {
    for (let i = 0; i < 2; i++) {
      const f = s.f[i], S = this.sides[i];
      const hp = Math.round(f.hp / f.hpMax * 1000) / 1000;
      this.set('hp' + i, hp, v => { S.fi.style.transform = `scaleX(${v})`; S.tr.style.transform = `scaleX(${v})`; S.fi.classList.toggle('low', v < 0.25); });
      const m = Math.floor(f.meter / 10) / 100;
      this.set('m' + i, m, v => { S.mfill.style.transform = `scaleX(${v})`; S.meter.classList.toggle('full', v >= 1); });
      this.set('w' + i, f.wins, v => { [...S.pips.children].forEach((p, k) => p.classList.toggle('on', k < v)); });
      // combo del atacante = golpes seguidos que lleva el rival
      const opp = s.f[1 - i];
      if (opp.combo >= 2) { this.comboT[i] = 70; this.set('cb' + i, opp.combo, v => {
        const tier = COMBO_TIERS.find(t => v >= t[0]) || null;
        S.combo.className = `a3-combo p${i + 1}` + (tier ? ' ' + tier[2] : '');
        S.combo.innerHTML = `<b>${v}</b> GOLPES${tier ? `<em>${tier[1]}</em>` : ''}<small>${opp.comboDmg} daño</small>`; void S.combo.offsetWidth; S.combo.classList.add('pop'); }); }
      else if (this.comboT[i] > 0 && (this.comboT[i] -= dtFrames) <= 0) { this.c['cb' + i] = 0; S.combo.classList.remove('pop'); }
    }
    if (s.timerMax) this.set('t', Math.ceil(s.timer / 60), v => { this.timer.textContent = v; this.timer.classList.toggle('low', v <= 10); });
    if (this.annT > 0 && (this.annT -= dtFrames) <= 0) this.ann.classList.remove('on');
    for (const S of this.sides) if (S.tagT > 0 && (S.tagT -= dtFrames) <= 0) S.tag.classList.remove('on');
  }
  say(text, frames = 70, cls = '') {
    this.ann.className = 'a3-ann ' + cls; this.ann.innerHTML = esc(text).replace(/\n/g, '<br>');
    if (text) { void this.ann.offsetWidth; this.ann.classList.add('on'); this.annT = frames; } else this.annT = 0;
  }
  /** Aviso corto bajo la barra de un jugador (CONTRA, PRIMER GOLPE, SÚPER LISTA…). Fase 3. */
  tag(side, text, cls = '', frames = 60) {
    const S = this.sides[side]; if (!S) return;
    S.tag.className = `a3-tag p${side + 1} ${cls}`; S.tag.textContent = text; void S.tag.offsetWidth; S.tag.classList.add('on'); S.tagT = frames;
  }
  flashScreen(cls = 'white') { this.flash.className = 'a3-flash ' + cls; void this.flash.offsetWidth; this.flash.classList.add('go'); }
  setInfo(t) { if (this.info.textContent !== t) this.info.textContent = t; }
  dispose() { this.el.remove(); }
}
