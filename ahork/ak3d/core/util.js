// Utilidades puras (sin DOM, sin Three). Las usan datos, simulación y render.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sign = v => (v > 0 ? 1 : v < 0 ? -1 : 0);
export const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Mezcla profunda: los objetos se combinan, los arrays y valores se sustituyen. No toca los originales. */
export function deepMerge(base, patch) {
  if (!isObj(base)) return clone(patch);
  const out = clone(base);
  if (!isObj(patch)) return out;
  for (const k of Object.keys(patch)) out[k] = isObj(patch[k]) && isObj(out[k]) ? deepMerge(out[k], patch[k]) : clone(patch[k]);
  return out;
}
export function clone(v) {
  if (Array.isArray(v)) return v.map(clone);
  if (isObj(v)) { const o = {}; for (const k of Object.keys(v)) o[k] = clone(v[k]); return o; }
  return v;
}
export function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const k of Object.keys(o)) deepFreeze(o[k]);
  }
  return o;
}
/** Hash de texto estable (FNV-1a) para elegir cosas "al azar" pero siempre igual por id. */
export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
export const HEX = /^#[0-9a-fA-F]{6}$/;
/** '#rrggbb' → [r, g, b] en 0..1 (sin Three: sirve también en Node). */
export function hexRgb(h, out = [0, 0, 0]) {
  const n = parseInt(String(h).slice(1), 16) || 0;
  out[0] = ((n >> 16) & 255) / 255; out[1] = ((n >> 8) & 255) / 255; out[2] = (n & 255) / 255; return out;
}
/** Gira el tono de un color (grados) manteniendo luz y saturación. Para paletas alternativas automáticas. */
export function hueShift(hex, deg) {
  if (!HEX.test(String(hex))) return hex;
  const [r, g, b] = hexRgb(hex), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (d < 0.08) return hex;                                    // grises/negros/blancos: igual
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + deg + 720) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [R, G, B] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to = v => Math.round(Math.min(1, Math.max(0, v + m)) * 255).toString(16).padStart(2, '0');
  return '#' + to(R) + to(G) + to(B);
}
/** Color "alternativo" para la paleta automática de espejos: gira el tono; los grises/negros/blancos se invierten
 *  (negro ↔ gris claro) para que dos luchadores iguales SIEMPRE se distingan. */
export function altColor(hex) {
  if (!HEX.test(String(hex))) return hex;
  const [r, g, b] = hexRgb(hex), mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx - mn < 0.08) return (mx + mn) / 2 < 0.5 ? '#d9dae2' : '#2a2b33';
  return hueShift(hex, 150);
}
