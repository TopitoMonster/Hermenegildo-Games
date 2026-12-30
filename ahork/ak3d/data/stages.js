// Escenarios. Posiciones de los props en METROS (x a lo largo del combate, z negativo = fondo, cámara en +z).
// bounds en cm: dónde están las paredes invisibles. q = calidad mínima para dibujar el prop (0 bajo, 1 medio, 2 alto):
// así en móviles flojos se quitan adornos sin tocar nada más.
// FASE 3 · plantilla por capas (ver renderer/stage.js): sky (+ sun, stars) → far (siluetas sin luz) → props (medio)
// → floor → ambient (partículas del pool) · rim = borde de luz de los luchadores (contraste con el fondo).
import { Stages } from '../core/content.js';

Stages.registerAll([
  {
    id: 'dojo', name: 'DOJO NOCTURNO', bounds: [-650, 650],
    sky: { top: '#0d0a14', bottom: '#2b1622' }, fog: { color: '#1a0f16', near: 13, far: 36 },
    light: { hemiSky: '#ffe2c4', hemiGround: '#2a1810', hemi: 0.85, sun: '#ffd9a8', sunI: 1.5, sunDir: [-0.4, 1, 0.8] },
    floor: { color: '#6b4a2e', color2: '#5a3d25', pattern: 'planks', size: [36, 18] },
    rim: { color: '#ffc890', strength: 0.5 }, ambient: { effect: 'embers', rate: 5, from: 'bottom' },
    props: [
      { type: 'wall', at: [0, 0, -6.5], size: [34, 7], color: '#3a2418', color2: '#2c1a11', pattern: 'shoji', q: 0 },
      { type: 'pillar', at: [-7.5, 0, -5.6], h: 6, r: 0.32, color: '#4a2a18', q: 0 },
      { type: 'pillar', at: [-2.5, 0, -5.6], h: 6, r: 0.32, color: '#4a2a18', q: 0 },
      { type: 'pillar', at: [2.5, 0, -5.6], h: 6, r: 0.32, color: '#4a2a18', q: 0 },
      { type: 'pillar', at: [7.5, 0, -5.6], h: 6, r: 0.32, color: '#4a2a18', q: 0 },
      { type: 'banner', at: [0, 3.6, -6.3], size: [2.2, 3], color: '#b3121f', mark: '#ffd23a', q: 1 },
      { type: 'lantern', at: [-5, 4.2, -4.5], color: '#ff9a3c', q: 1 },
      { type: 'lantern', at: [5, 4.2, -4.5], color: '#ff9a3c', q: 1 },
      { type: 'lantern', at: [0, 4.6, -3.5], color: '#ffb84d', q: 2 },
      { type: 'box', at: [-9, 0, -3], size: [1.2, 0.8, 1.2], color: '#7a5532', q: 2 },
      { type: 'box', at: [9.5, 0, -2.5], size: [1, 1, 1], color: '#6b4a2e', q: 2 },
    ],
  },
  {
    id: 'plaza', name: 'PLAZA AL ATARDECER', bounds: [-700, 700],
    sky: { top: '#3b2a6b', bottom: '#ff9a5a' }, fog: { color: '#d98a6a', near: 18, far: 55 },
    light: { hemiSky: '#ffd7b0', hemiGround: '#5a3a3a', hemi: 0.95, sun: '#ffc48a', sunI: 1.7, sunDir: [0.6, 0.8, 0.6] },
    floor: { color: '#c96f46', color2: '#b45f3b', pattern: 'tiles', size: [44, 22] },
    rim: { color: '#ffe0b8', strength: 0.42 },
    props: [
      { type: 'buildings', at: [0, 0, -12], count: 9, spread: 40, depth: 3, minH: 5, maxH: 11,
        colors: ['#f1d9b5', '#e8c39a', '#f4e6cf', '#e2b48a', '#d9a27a'], windows: '#5b3b2e', seed: 7, q: 0 },
      { type: 'tree', at: [-8.5, 0, -6], h: 3.4, color: '#2f6b35', trunk: '#5a3a22', q: 1 },
      { type: 'tree', at: [8.5, 0, -6.5], h: 3.8, color: '#2c6331', trunk: '#5a3a22', q: 1 },
      { type: 'fence', at: [0, 0, -4.8], length: 22, h: 0.9, color: '#2b2b2b', q: 1 },
      { type: 'crowd', at: [0, 0, -5.6], count: 26, spread: 18, colors: ['#e8132f', '#2a8cff', '#ffd23a', '#2fd16a', '#ffffff', '#ff8a1a'], seed: 3, q: 2 },
    ],
  },
  {
    id: 'azotea', name: 'AZOTEA NEÓN', bounds: [-650, 650],
    sky: { top: '#03030c', bottom: '#1b0b3a' }, fog: { color: '#120826', near: 16, far: 60 },
    light: { hemiSky: '#8fa8ff', hemiGround: '#200a2a', hemi: 0.75, sun: '#c9b8ff', sunI: 1.25, sunDir: [-0.6, 1, 0.5] },
    floor: { color: '#3a3a44', color2: '#32323b', pattern: 'concrete', size: [36, 18] },
    rim: { color: '#ff7af2', strength: 0.65 }, ambient: { effect: 'neon_dust', rate: 4, from: 'bottom' },
    props: [
      { type: 'buildings', at: [0, -6, -24], count: 16, spread: 80, depth: 6, minH: 10, maxH: 30,
        colors: ['#141428', '#1b1b33', '#10101f'], windows: '#ffd77a', lit: 0.35, seed: 11, q: 0 },
      { type: 'fence', at: [0, 0, -5], length: 22, h: 1.1, color: '#6a6a7a', q: 0 },
      { type: 'neon', at: [-5.5, 3.2, -7], text: 'AHOR-K', color: '#ff2bd6', size: 1.1, q: 1 },
      { type: 'neon', at: [6, 2.6, -8], text: '3D', color: '#2bf3ff', size: 1.4, q: 1 },
      { type: 'box', at: [-8.5, 0, -3.5], size: [1.6, 2.2, 1.6], color: '#55556a', q: 1 },
      { type: 'pillar', at: [8.6, 0, -3.8], h: 2.4, r: 0.8, color: '#4b4b5e', q: 2 },
    ],
  },
  // ---------- FASE 3: escenarios hechos con la plantilla por capas ----------
  {
    id: 'puerto', name: 'PUERTO DE NOCHE', bounds: [-650, 650],
    sky: { top: '#050a1c', bottom: '#1d3050', stars: 140, sun: { color: '#f4f1e0', glow: '#9fc4ff', size: 2.0, at: [-14, 10] } },
    fog: { color: '#13223a', near: 16, far: 58 },
    light: { hemiSky: '#a8c8ff', hemiGround: '#1a2030', hemi: 0.8, sun: '#cfe0ff', sunI: 1.3, sunDir: [-0.5, 1, 0.6] },
    floor: { color: '#5a5048', color2: '#4d443d', pattern: 'planks', size: [36, 12] },
    rim: { color: '#8fd0ff', strength: 0.62 }, ambient: { effect: 'fireflies', rate: 3 },
    far: [
      { type: 'water', at: [0, 0, -26], size: [120, 40], color: '#0b1e36', q: 0 },
      { type: 'cranes', at: [0, 0, -30], color: '#101a2a', q: 0 },
      { type: 'buildings', at: [0, -1, -42], count: 12, spread: 90, depth: 4, minH: 6, maxH: 16, colors: ['#0f1626', '#141c30'], windows: '#ffcf7a', lit: 0.3, seed: 21, q: 1 },
    ],
    props: [
      { type: 'fence', at: [0, 0, -5.4], length: 24, h: 1, color: '#3a4250', q: 0 },
      { type: 'streetlamp', at: [-6.5, 0, -4.6], h: 4.2, q: 0 },
      { type: 'streetlamp', at: [6.5, 0, -4.6], h: 4.2, q: 1 },
      { type: 'box', at: [-9, 0, -3.2], size: [2.4, 1.2, 1.2], color: '#a8452c', q: 1 },
      { type: 'box', at: [-9, 1.2, -3.2], size: [1.2, 1.0, 1.2], color: '#2f6b8a', q: 2 },
      { type: 'box', at: [9.4, 0, -3], size: [1.4, 1.4, 1.4], color: '#6b5a3a', q: 2 },
    ],
  },
  {
    id: 'cumbre', name: 'CUMBRE NEVADA', bounds: [-700, 700],
    sky: { top: '#4a78c8', bottom: '#cfe2ff', sun: { color: '#fffbe8', glow: '#ffffff', size: 2.2, at: [14, 10] } },
    fog: { color: '#c9dcf2', near: 18, far: 70 },
    light: { hemiSky: '#ffffff', hemiGround: '#7d8aa8', hemi: 1.0, sun: '#fff6e6', sunI: 1.6, sunDir: [0.5, 1, 0.7] },
    floor: { color: '#e9eef6', color2: '#dfe6f0', pattern: 'concrete', size: [44, 20] },
    rim: { color: '#ffffff', strength: 0.32 }, ambient: { effect: 'snow', rate: 10 },
    far: [
      { type: 'mountains', at: [0, -2, -48], size: [140, 24], colors: ['#9fb2d4', '#b8c8e4'], snow: '#f4f8ff', seed: 4, q: 0 },
      { type: 'mountains', at: [0, -1, -30], size: [100, 12], colors: ['#7d8fb2'], snow: '#e8eefa', seed: 8, q: 1 },
    ],
    props: [
      { type: 'rocks', at: [0, 0, -6], count: 7, spread: 26, size: 0.9, color: '#7a8296', seed: 3, q: 0 },
      { type: 'tree', at: [-8, 0, -7], h: 4, color: '#2b4f3a', trunk: '#4a3524', q: 1 },
      { type: 'tree', at: [8.5, 0, -8], h: 4.6, color: '#2b4f3a', trunk: '#4a3524', q: 1 },
      { type: 'tree', at: [-11, 0, -9], h: 3.6, color: '#335b44', trunk: '#4a3524', q: 2 },
      { type: 'banner', at: [0, 2.2, -8], size: [1.6, 2.2], color: '#1f6fff', mark: '#ffffff', q: 2 },
    ],
  },
]);
