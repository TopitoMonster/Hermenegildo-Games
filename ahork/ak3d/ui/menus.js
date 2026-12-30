// Menús del modo 3D (lobby, pausa, resultado) generados desde datos: una opción nueva = una fila más.
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Menus {
  constructor(root, { sfx } = {}) {
    this.root = root; this.sfx = sfx || (() => { });
    this.lobbyEl = this.mk('a3-lobby'); this.overEl = this.mk('a3-over');
    this.lobbyEl.hidden = true; this.overEl.hidden = true;
    this.lobbyEl.addEventListener('click', e => this.onLobbyClick(e));
    this.overEl.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b && this.overCb) { this.sfx('select'); this.overCb(b.dataset.b); } });
  }
  mk(cls) { const e = document.createElement('div'); e.className = cls; this.root.appendChild(e); return e; }

  /* ---------- LOBBY ---------- */
  lobby(cfg) {
    this.L = cfg;
    this.lobbyEl.innerHTML = `<div class="a3-panel"><div class="a3-head"><button type="button" class="a3-back" data-a="back">← SALIR</button><h2>ARENA <span>3D</span> <em>BETA</em></h2></div>
      <div class="a3-rows"></div></div>
      <div class="a3-vs"><b class="n1"></b><i>VS</i><b class="n2"></b><small class="a3-st"></small></div>
      <button type="button" class="a3-go" data-a="go">¡A LUCHAR!</button>
      <div class="a3-help">${esc(cfg.help || '')}</div>`;
    this.renderRows(); this.lobbyEl.hidden = false; this.hideOver();
  }
  renderRows() {
    const rows = this.lobbyEl.querySelector('.a3-rows'); const L = this.L;
    rows.innerHTML = L.rows.filter(r => !r.hidden).map(r => `<div class="a3-row" data-k="${r.k}"><label>${esc(r.label)}</label><div class="a3-chips">${
      r.options.map(o => `<button type="button" class="a3-chip${o.id === r.value ? ' on' : ''}" data-v="${esc(o.id)}"${o.color ? ` style="--c:${o.color}"` : ''}>${o.color ? '<i></i>' : ''}${esc(o.label)}</button>`).join('')
    }</div></div>`).join('');
    rows.querySelectorAll('.a3-chip.on').forEach(c => c.scrollIntoView({ block: 'nearest', inline: 'center' }));
    this.paintVS();
  }
  paintVS() { const v = this.L.vs ? this.L.vs() : {}; const q = s => this.lobbyEl.querySelector(s); q('.n1').textContent = v.a || ''; q('.n2').textContent = v.b || ''; q('.a3-st').textContent = v.stage || ''; }
  onLobbyClick(e) {
    const a = e.target.closest('[data-a]');
    if (a) { this.sfx('select'); if (a.dataset.a === 'go') this.L.onGo(); else this.L.onBack(); return; }
    const chip = e.target.closest('.a3-chip'); if (!chip) return;
    const k = chip.closest('.a3-row').dataset.k, row = this.L.rows.find(r => r.k === k);
    this.sfx('move'); row.value = chip.dataset.v; this.L.onChange(k, row.value);
    chip.parentNode.querySelectorAll('.a3-chip').forEach(c => c.classList.toggle('on', c === chip));
    this.paintVS();
  }
  updateRow(k, patch) { const r = this.L && this.L.rows.find(x => x.k === k); if (r) { Object.assign(r, patch); this.renderRows(); } }
  hideLobby() { this.lobbyEl.hidden = true; }

  /* ---------- PAUSA / RESULTADO ---------- */
  over(title, sub, buttons, cb, cls = '') {
    this.overCb = cb;
    this.overEl.className = 'a3-over ' + cls;
    this.overEl.innerHTML = `<div class="a3-box"><h3>${esc(title)}</h3>${sub ? `<p>${esc(sub)}</p>` : ''}<div class="a3-btns">${
      buttons.map(b => `<button type="button" class="a3-btn${b.main ? ' main' : ''}" data-b="${b.id}">${esc(b.label)}</button>`).join('')}</div></div>`;
    this.overEl.hidden = false;
  }
  hideOver() { this.overEl.hidden = true; this.overCb = null; }
  dispose() { this.lobbyEl.remove(); this.overEl.remove(); }
}
