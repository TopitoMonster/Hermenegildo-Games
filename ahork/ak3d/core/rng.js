// Aleatorio determinista (mulberry32). El estado vive DENTRO del estado del combate (state.rng),
// así una repetición o una partida online con la misma semilla da exactamente lo mismo.
export function rnd(state) {
  let t = (state.rng = (state.rng + 0x6D2B79F5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rint = (state, a, b) => a + Math.floor(rnd(state) * (b - a + 1));
