// Luchadores 3D.
// 1) PLANTILLAS: dos luchadores definidos al 100 % en datos (sirven de ejemplo para crear los nuevos).
// 2) ADAPTADOR: convierte automáticamente los luchadores del juego 2D (Roster) a 3D con sus colores,
//    complexión y tipo de especial/súper. Así todo el roster actual aparece en 3D sin escribir nada.
import { Fighters } from '../core/content.js';
import { hashStr, HEX, altColor } from '../core/util.js';

Fighters.registerAll([
  {
    id: 'proto_rojo', name: 'PROTO ROJO', nick: 'La plantilla', quote: 'Cópiame para crear a alguien nuevo.', hidden: true, tags: ['plantilla'],
    stats: { hp: 1000, walk: 4.6, back: 3.4, jump: 19, dash: 10, damage: 1, defense: 1 },
    body: { height: 1, build: 1 },
    look: { skin: '#e0ac7e', hair: '#1d120c', hairStyle: 'spiky', top: '#e8132f', topStyle: 'gi', pants: '#f4f1ea', belt: '#111111',
      shoes: '#1a1a1a', gloves: '#b01628', band: '#ffffff', aura: '#ffb02e' },
    slots: { special: 'fireball', super: 'super_orb', antiair: 'uppercut', rush: 'rush' },
    // fase 3: paletas alternativas (en el lobby: COLOR; en espejo el P2 coge otra sola) y efectos teñidos
    palettes: [
      { name: 'NEGRO', top: '#1a1a22', pants: '#2a2a33', gloves: '#e8132f', band: '#e8132f', aura: '#ff3a3a' },
      { name: 'BLANCO', top: '#f4f1ea', pants: '#1a1a22', gloves: '#1f6fff', band: '#1f6fff', aura: '#7fd6ff' },
    ],
    vfx: { tint: '', trail: '' },          // vacíos = usa el aura
  },
  {
    id: 'proto_azul', extends: 'proto_rojo', name: 'PROTO AZUL', nick: 'Más alto y más lento', quote: 'Hereda de Proto Rojo y cambia lo justo.',
    stats: { walk: 4.0, back: 3.0, damage: 1.08, defense: 1.05 },
    body: { height: 1.08, build: 1.15, shoulders: 1.15, torso: 1.05, hands: 1.15 },   // fase 3: hombros, torso y manos (solo render)
    look: { top: '#1f6fff', topStyle: 'tee', pants: '#14213d', hair: '#f2d06b', hairStyle: 'short', band: '', gloves: '#0d3ea8', aura: '#4fd2ff', beard: 'full',
      parts: ['shoulderpads', 'wristband', { id: 'cape', color: '#0d1f4a' }] },
    palettes: [{ name: 'ROJO', top: '#b3121f', pants: '#2a0a0e', gloves: '#5a0a12', aura: '#ff8a3a', parts: ['shoulderpads', 'wristband', { id: 'cape', color: '#ffd23a' }] }],
    slots: { super: 'super_rush' },
  },
]);

// ---------- Adaptador del roster 2D → 3D ----------
const SPECIAL_MAP = { ball: 'fireball', soccer: 'fireball', burger: 'fireball', cus: 'fireball', panchino: 'fireball', bow: 'fireball', foot: 'fireball',
  debate: 'fireball', brawl: 'fireball', sprint: 'rush', cape: 'rush', twin: 'rush', goat: 'rush', sword: 'rush', bar: 'rush', carabiner: 'rush', hand: 'rush', brush: 'rush', arrows: 'rush', atay: 'fireball', monte: 'rush', cuenta: 'fireball' };
const RUSH_SUPERS = new Set(['ring', 'giant', 'stampede', 'bike', 'cyber', 'milei', 'hatesword', 'fase4', 'artesa', 'leash', 'atlas', 'jordin']);
const HAIR_MAP = { short: 'short', crop: 'short', fade: 'short', xcrop: 'short', swept: 'short', kiwi: 'buzz', curly: 'curly', wavy: 'curly', mop: 'curly',
  shag: 'curly', waves: 'curly', bowl: 'bowl' };
const TOP_MAP = { gi: 'gi', jacket: 'jacket', shirtless: 'none', tee: 'tee', puffer: 'jacket', track: 'jacket', suit: 'jacket', armor: 'jacket', bomber: 'jacket', wind: 'jacket' };
const col = (v, d) => (HEX.test(String(v)) ? v : d);

/** Convierte un luchador del juego 2D (normalizeFighter) en definición 3D. */
export function fromHost2D(a) {
  const h = hashStr(String(a.id));
  const n = (v, lo, hi, d) => (isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
  return {
    id: 'h2d_' + a.id, hostId: a.id, name: String(a.name || 'LUCHADOR').slice(0, 16), nick: String(a.nick || ''), quote: String(a.quote || ''),
    tags: ['roster2d'],
    stats: { hp: 1000, walk: 4.6 * n(a.spd, 0.8, 1.25, 1), back: 3.4 * n(a.spd, 0.8, 1.25, 1) },
    body: { height: n(a.height, 0.85, 1.12, 1), build: n(a.build, 0.85, 1.25, 1) },
    look: {
      skin: col(a.skin, '#e0ac7e'), hair: col(a.hair, '#1d120c'), hairStyle: HAIR_MAP[a.hairStyle] || 'short',
      top: col(a.top, col(a.chest, '#e8132f')), topStyle: TOP_MAP[a.topStyle] || 'tee', sleeve: col(a.sleeve, ''),
      pants: col(a.pants, '#1c1c24'), belt: col(a.belt, '#111111'), shoes: col(a.shoes, '#f0f0f0'), gloves: col(a.gloves, '#c81e1e'),
      band: a.bandOn ? col(a.band, '') : '', aura: col(a.aura, '#ffd23a'),
      beard: a.beard && a.beard !== 'none' ? (a.beard === 'mustache' || a.beard === 'light' ? 'mustache' : 'full') : 'none',
      glasses: a.glasses && a.glasses !== 'none' ? (a.glasses === 'shades' ? 'shades' : 'frames') : 'none',
    },
    // fase 3: una paleta alternativa automática (tono girado) para los espejos, sin tocar el 2D
    palettes: [{ name: 'ALT', top: altColor(col(a.top, col(a.chest, '#e8132f'))), pants: altColor(col(a.pants, '#1c1c24')), gloves: altColor(col(a.gloves, '#c81e1e')),
      aura: altColor(col(a.aura, '#ffd23a')), sleeve: altColor(col(a.sleeve, '')), band: a.bandOn ? altColor(col(a.band, '')) : '' }],
    slots: {
      special: SPECIAL_MAP[a.specialType] || (h & 1 ? 'fireball' : 'rush'),
      super: a.superType === 'orb' || a.superType === 'kafka' ? 'super_orb' : RUSH_SUPERS.has(a.superType) ? 'super_rush' : (h & 2 ? 'super_orb' : 'super_rush'),
      antiair: 'uppercut', rush: 'rush',
    },
  };
}

/** Registra el roster del juego 2D (lo llama el puente al arrancar). Devuelve los ids 3D. */
export function registerHostRoster(list) {
  const ids = [];
  for (const a of list || []) {
    try { const d = Fighters.register(fromHost2D(a), { silent: true }); if (d) ids.push(d.id); } catch (e) { console.error('[ak3d] roster 2D', a && a.id, e); }
  }
  return ids;
}
