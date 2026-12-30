// Movimientos y proyectiles base. Unidades: cm y frames (60/s). x positivo = hacia delante.
// Para ver/ajustar cajas: modo ENTRENAMIENTO → pausa → VER CAJAS.
import { Moves, Projectiles } from '../core/content.js';

Moves.registerAll([
  // ---- normales de pie ----
  { id: 'jab', name: 'Directo', startup: 4, active: 3, recovery: 8, damage: 40, hitstun: 14, blockstun: 10, knockback: 5,
    hitbox: [10, 84, 118, 156], meter: 5, cancel: ['special', 'super'], motion: [{ from: 0, to: 4, vx: 1.5 }], sfx: 'hit' },
  { id: 'kick', name: 'Patada media', startup: 8, active: 4, recovery: 15, damage: 75, hitstun: 19, blockstun: 12, knockback: 7,
    hitbox: [20, 104, 70, 122], meter: 8, cancel: ['super'], motion: [{ from: 0, to: 6, vx: 1 }] },
  // ---- agachado ----
  { id: 'cjab', name: 'Puño bajo', stance: 'crouch', startup: 4, active: 3, recovery: 8, damage: 35, hitstun: 13, blockstun: 8, knockback: 4,
    hitbox: [10, 80, 60, 100], meter: 5, cancel: ['special', 'super'] },
  { id: 'sweep', name: 'Barrido', stance: 'crouch', startup: 8, active: 5, recovery: 20, damage: 65, hitstun: 0, blockstun: 12, knockback: 3,
    guard: 'low', hitbox: [15, 112, 0, 32], knockdown: true, meter: 8, cancel: ['super'] },
  // ---- aire ----
  { id: 'jpunch', name: 'Puño aéreo', stance: 'air', startup: 4, active: 8, recovery: 0, damage: 50, hitstun: 17, blockstun: 10, knockback: 4,
    guard: 'high', hitbox: [5, 74, 50, 112], meter: 6, landLag: 3 },
  { id: 'jkick', name: 'Patada aérea', stance: 'air', startup: 5, active: 10, recovery: 0, damage: 75, hitstun: 20, blockstun: 12, knockback: 6,
    guard: 'high', hitbox: [5, 92, 12, 78], meter: 8, landLag: 4 },
  // ---- especiales ----
  { id: 'fireball', name: 'Bola de energía', kind: 'special', startup: 13, active: 1, recovery: 24, damage: 0, projectile: 'fireball', meter: 10 },
  { id: 'rush', name: 'Embestida', kind: 'special', startup: 9, active: 10, recovery: 20, damage: 45, chip: 6, hitstun: 16, blockstun: 14, knockback: 6,
    hits: 2, hitEvery: 5, hitbox: [10, 88, 80, 160], meter: 8, motion: [{ from: 6, to: 19, vx: 11 }], cancel: ['super'] },
  { id: 'uppercut', name: 'Gancho ascendente', kind: 'special', startup: 3, active: 10, recovery: 24, damage: 95, hitstun: 30, blockstun: 16, knockback: 3,
    hitbox: [0, 62, 90, 235], launch: 15, knockdown: true, invuln: [0, 8], meter: 10, landLag: 12,
    motion: [{ from: 3, to: 4, vx: 2.5, vy: 15 }] },
  // ---- súper (gastan la barra entera) ----
  { id: 'super_orb', name: 'Súper orbe', kind: 'super', cost: 1000, superFreeze: 45, startup: 8, active: 1, recovery: 30, damage: 0,
    projectile: 'super_orb', invuln: [0, 12], meter: 0 },
  { id: 'super_rush', name: 'Súper ráfaga', kind: 'super', cost: 1000, superFreeze: 45, startup: 6, active: 30, recovery: 26, damage: 42, chip: 8,
    hitstun: 20, blockstun: 10, knockback: 2, hits: 6, hitEvery: 5, hitbox: [0, 98, 60, 172], knockdown: true, launch: 9, invuln: [0, 10], meter: 0,
    motion: [{ from: 4, to: 30, vx: 12 }] },
]);

Projectiles.registerAll([
  { id: 'fireball', speed: 8.5, life: 100, size: [46, 46], y: 130, damage: 70, chip: 10, hitstun: 20, blockstun: 14, knockback: 6, meter: 10,
    visual: { type: 'orb', scale: 1, color: 'aura' } },
  { id: 'super_orb', speed: 10, life: 120, size: [100, 110], y: 115, damage: 50, chip: 8, hitstun: 22, blockstun: 10, knockback: 3, hits: 5, hitEvery: 6,
    knockdown: true, meter: 0, visual: { type: 'orb', scale: 2.3, color: 'aura' } },
]);
