// Modos de juego y mecánicas enchufables. Un modo nuevo = register({...}). Una regla nueva = Mechanics.register.
import { Modes, Mechanics } from '../core/content.js';

Mechanics.registerAll([
  {
    // Entrenamiento: la vida y la barra se rellenan cuando el rival se recupera.
    id: 'training-refill',
    postStep(state, ctx) {
      for (const f of state.f) {
        if (f.combo === 0 && f.hp < f.hpMax && f.state !== 'hitstun' && f.state !== 'airhit') { f.refillT = (f.refillT || 0) + 1; if (f.refillT > 50) { f.hp = f.hpMax; f.refillT = 0; } }
        else f.refillT = 0;
        if (ctx.mode.rules.meter === 'full') f.meter = 1000;
      }
    },
  },
  {
    // El maniquí bloquea todo lo que pueda (regla del modo: rules.dummy = 'block').
    id: 'dummy-guard',
    preStep(state, ctx, inputs) {
      if (ctx.mode.rules.dummy !== 'block') return;
      const d = state.f[1], a = state.f[0];
      const back = d.facing > 0 ? 4 : 8;            // bit de "atrás" según hacia dónde mira (BTN.L = 4, BTN.R = 8)
      const low = a.move && ctx.moves.get(a.move) && ctx.moves.get(a.move).guard === 'low';
      inputs[1] = back | (low ? 2 : 0);
    },
  },
]);

Modes.registerAll([
  { id: 'arcade', name: 'ARCADE VS CPU', desc: 'Al mejor de 3 contra la máquina', p2: 'cpu', rounds: 2, timer: 99, cpuLevel: 2 },
  { id: 'training', name: 'ENTRENAMIENTO', desc: 'Sin tiempo, vida infinita y cajas visibles', p2: 'dummy', rounds: 9, timer: 0,
    mechanics: ['training-refill', 'dummy-guard'], rules: { meter: 'full', dummy: 'idle' }, hitboxes: true },
  { id: 'versus', name: 'VERSUS LOCAL', desc: 'Dos jugadores en un teclado o con mandos', p2: 'human', rounds: 2, timer: 99, desktopOnly: true },
]);
