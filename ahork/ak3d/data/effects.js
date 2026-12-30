// FASE 3 · Efectos visuales, sonidos sintetizados y "game feel" (todo en datos, todo reutilizable).
// - Effects: recetas del pool de partículas (ver core/content.js). Se tiñen con el color del luchador al lanzarlas:
//   un luchador nuevo NO necesita efectos nuevos para verse bien.
// - Sounds: capas WebAudio que se suman al sonido del 2D (0 KB de archivos).
// - Feel: cuánto tiembla, se acerca la cámara, suena y vibra cada tipo de impacto.
import { Effects, Sounds, Feel } from '../core/content.js';

Effects.registerAll([
  // ---------- impactos ----------
  { id: 'hit_light', priority: 2, layers: [
    { tex: 'star', count: 1, life: 9, size: [0.55, 1.0], alpha: [1, 0], color: 'tint', mix: 0.55 },
    { tex: 'streak', count: [3, 5], life: [7, 11], size: [0.28, 0.08], stretch: 3, align: true, speed: [0.05, 0.1], spread: 130, drag: 0.86, color: 'tint', mix: 0.3 },
  ] },
  { id: 'hit_medium', priority: 2, layers: [
    { tex: 'star', count: 1, life: 11, size: [0.7, 1.35], alpha: [1, 0], color: 'tint', mix: 0.6 },
    { tex: 'ring', count: 1, life: 12, size: [0.25, 1.15], alpha: [0.9, 0], color: 'tint' },
    { tex: 'streak', count: [5, 7], life: [8, 13], size: [0.34, 0.08], stretch: 4, align: true, speed: [0.07, 0.14], spread: 140, drag: 0.85, color: 'tint', mix: 0.3 },
  ] },
  { id: 'hit_heavy', priority: 3, layers: [
    { tex: 'glow', count: 1, life: 8, size: [1.6, 0.6], alpha: [0.9, 0], color: 'white' },
    { tex: 'star', count: 1, life: 14, size: [0.9, 1.8], alpha: [1, 0], color: 'tint', mix: 0.6 },
    { tex: 'ring', count: 2, life: [12, 16], size: [0.3, 1.6], alpha: [0.9, 0], color: 'tint' },
    { tex: 'streak', count: [7, 10], life: [10, 16], size: [0.45, 0.1], stretch: 5, align: true, speed: [0.09, 0.18], spread: 150, drag: 0.84, gravity: 0.002, color: 'tint', mix: 0.25 },
  ] },
  { id: 'hit_counter', priority: 3, layers: [
    { tex: 'ring', count: 1, life: 14, size: [0.4, 2.0], alpha: [1, 0], color: '#ff3a3a' },
    { tex: 'star', count: 1, life: 10, size: [1.2, 0.4], alpha: [1, 0], color: '#ffd23a', mix: 0.3 },
  ] },
  { id: 'hit_super', priority: 3, layers: [
    { tex: 'glow', count: 1, life: 10, size: [2.2, 0.8], alpha: [1, 0], color: 'tint', mix: 0.5 },
    { tex: 'star', count: 2, life: [12, 18], size: [1.0, 2.2], alpha: [1, 0], color: 'tint', mix: 0.5, spin: 0.08 },
    { tex: 'ring', count: 2, life: [14, 20], size: [0.4, 2.2], alpha: [1, 0], color: 'tint' },
    { tex: 'streak', count: [8, 12], life: [12, 18], size: [0.5, 0.12], stretch: 5, align: true, speed: [0.12, 0.22], spread: 360, drag: 0.85, color: 'tint', mix: 0.3 },
  ] },
  { id: 'block', priority: 2, layers: [
    { tex: 'ring', count: 1, life: 10, size: [0.5, 0.95], alpha: [0.9, 0], color: '#7fd6ff' },
    { tex: 'glow', count: 1, life: 7, size: [0.8, 0.4], alpha: [0.8, 0], color: '#bff0ff' },
    { tex: 'streak', count: [3, 4], life: [6, 9], size: [0.22, 0.06], stretch: 3, align: true, speed: [0.05, 0.08], dir: 180, spread: 100, drag: 0.8, color: '#bff0ff' },
  ] },
  { id: 'clash', priority: 3, layers: [
    { tex: 'star', count: 2, life: 12, size: [0.8, 1.6], alpha: [1, 0], color: 'white', spin: 0.1 },
    { tex: 'streak', count: [6, 8], life: [8, 12], size: [0.4, 0.1], stretch: 4, align: true, speed: [0.1, 0.16], spread: 360, drag: 0.85, color: '#ffe27a' },
  ] },
  { id: 'ko', priority: 3, layers: [
    { tex: 'glow', count: 1, life: 24, size: [1.0, 4.0], alpha: [0.9, 0], color: 'white' },
    { tex: 'ring', count: 3, life: [18, 30], size: [0.4, 3.2], alpha: [0.9, 0], color: 'tint' },
    { tex: 'streak', count: [10, 14], life: [16, 26], size: [0.6, 0.12], stretch: 6, align: true, speed: [0.12, 0.24], spread: 360, drag: 0.88, color: 'tint', mix: 0.4 },
  ] },
  // ---------- especiales / súper ----------
  { id: 'special_start', priority: 1, layers: [
    { tex: 'ring', count: 1, life: 12, size: [1.3, 0.3], alpha: [0, 0.8], color: 'tint' },
    { tex: 'glow', count: [4, 6], life: [10, 14], size: [0.3, 0.1], radius: 0.8, inward: true, speed: [0.05, 0.07], color: 'tint', mix: 0.3 },
  ] },
  { id: 'super_start', priority: 3, layers: [
    { tex: 'glow', count: 1, life: 40, size: [1.4, 2.6], alpha: [0.8, 0], color: 'tint' },
    { tex: 'ring', count: 3, life: [20, 36], size: [2.6, 0.3], alpha: [0.2, 0.9], color: 'tint', mix: 0.3 },
    { tex: 'streak', count: [10, 14], life: [18, 26], size: [0.5, 0.1], stretch: 4, align: true, radius: 1.6, inward: true, speed: [0.06, 0.09], color: 'tint', mix: 0.4 },
  ] },
  { id: 'dash_dust', priority: 1, layers: [
    { tex: 'glow', count: [2, 3], life: [12, 18], size: [0.25, 0.6], alpha: [0.35, 0], color: '#d8c8b0', speed: [0.01, 0.02], dir: 180, spread: 40, rise: 0.004 },
  ] },
  { id: 'land_dust', priority: 1, layers: [
    { tex: 'glow', count: [2, 4], life: [12, 18], size: [0.2, 0.55], alpha: [0.3, 0], color: '#d8c8b0', speed: [0.015, 0.025], dir: 0, spread: 360, rise: 0.002, depth: 0.4 },
  ] },
  // ---------- estelas (golpes y proyectiles) ----------
  { id: 'trail', priority: 1, layers: [
    { tex: 'glow', count: 1, life: 9, size: [0.34, 0.06], alpha: [0.7, 0], color: 'tint', mix: 0.25 },
  ] },
  { id: 'proj_trail', priority: 1, layers: [
    { tex: 'glow', count: 1, life: 12, size: [0.5, 0.1], alpha: [0.55, 0], color: 'tint', jitter: 0.12 },
  ] },
  // ---------- ambiente de escenario (prioridad 0: nunca quita sitio a un golpe) ----------
  { id: 'embers', priority: 0, layers: [{ tex: 'glow', count: 1, life: [90, 150], size: [0.09, 0.03], alpha: [0.9, 0], color: '#ffb05a', speed: [0.004, 0.01], dir: 90, spread: 50, depth: 4 }] },
  { id: 'snow', priority: 0, layers: [{ tex: 'glow', count: 1, life: [150, 220], size: [0.07, 0.06], alpha: [0.85, 0.2], color: '#ffffff', speed: [0.008, 0.014], dir: -95, spread: 20, depth: 5 }] },
  { id: 'fireflies', priority: 0, layers: [{ tex: 'glow', count: 1, life: [100, 160], size: [0.05, 0.11], alpha: [0, 0.9], color: '#c8ff7a', speed: [0.002, 0.006], spread: 360, depth: 4 }] },
  { id: 'neon_dust', priority: 0, layers: [{ tex: 'glow', count: 1, life: [100, 160], size: [0.06, 0.02], alpha: [0.8, 0], color: '#ff6bf0', speed: [0.003, 0.008], dir: 90, spread: 120, depth: 4 }] },
]);

Sounds.registerAll([
  { id: 'thump_light', cooldown: 30, layers: [{ type: 'tone', wave: 'sine', f0: 140, f1: 60, dur: 0.08, gain: 0.35 }] },
  { id: 'thump_heavy', cooldown: 40, layers: [{ type: 'tone', wave: 'sine', f0: 110, f1: 38, dur: 0.18, gain: 0.6 }, { type: 'noise', dur: 0.12, gain: 0.25, freq: 900, filter: 'lowpass' }] },
  { id: 'crack', cooldown: 60, layers: [{ type: 'noise', dur: 0.06, gain: 0.35, freq: 3200, filter: 'highpass' }, { type: 'tone', wave: 'square', f0: 1800, f1: 900, dur: 0.05, gain: 0.08 }] },
  { id: 'whoosh', cooldown: 70, layers: [{ type: 'noise', dur: 0.16, gain: 0.18, freq: 600, freq2: 2600, filter: 'bandpass', q: 1.4 }] },
  { id: 'charge', cooldown: 200, layers: [{ type: 'tone', wave: 'sawtooth', f0: 180, f1: 720, dur: 0.5, gain: 0.08 }, { type: 'noise', dur: 0.5, gain: 0.12, freq: 400, freq2: 3000, filter: 'bandpass', q: 2 }] },
  { id: 'shield', cooldown: 40, layers: [{ type: 'tone', wave: 'triangle', f0: 1500, f1: 1100, dur: 0.07, gain: 0.12 }] },
  { id: 'boom', cooldown: 300, layers: [{ type: 'tone', wave: 'sine', f0: 80, f1: 28, dur: 0.6, gain: 0.7 }, { type: 'noise', dur: 0.5, gain: 0.35, freq: 700, freq2: 120, filter: 'lowpass' }] },
]);

Feel.registerAll([
  { id: 'light', vfx: 'hit_light', shake: 0.18, kick: 0, host: ['hit', 0.7], synth: ['thump_light'], vib: 10, impulse: 0.35 },
  { id: 'medium', vfx: 'hit_medium', shake: 0.3, kick: 0.6, host: ['hit', 1.0], synth: ['thump_light'], vib: 14, impulse: 0.6 },
  { id: 'heavy', vfx: 'hit_heavy', shake: 0.48, kick: 1.4, roll: 0.8, host: ['hit', 1.5], synth: ['thump_heavy', 'crack'], vib: 24, impulse: 1 },
  { id: 'counter', vfx: 'hit_counter', shake: 0.12, kick: 0.6, host: ['counter', 1], synth: ['crack'], vib: 6, tag: '¡CONTRA!' },
  { id: 'super', vfx: 'hit_super', shake: 0.45, kick: 1.2, roll: 0.6, host: ['hit', 1.8], synth: ['thump_heavy'], vib: 20, impulse: 1 },
  { id: 'block', vfx: 'block', shake: 0.08, host: ['block', 1], synth: ['shield'], vib: 6, impulse: 0.15 },
  { id: 'clash', vfx: 'clash', shake: 0.3, kick: 0.8, host: ['clang', 1], synth: ['crack'], vib: 14 },
  { id: 'special', vfx: 'special_start', host: ['charge', 1], synth: ['whoosh'] },
  { id: 'superStart', vfx: 'super_start', kick: 2.5, host: ['super', 1], synth: ['charge'], vib: 30 },
  { id: 'ko', vfx: 'ko', shake: 0.85, kick: 3, roll: 1.5, host: ['ko', 1], synth: ['boom'], vib: 60 },
]);
