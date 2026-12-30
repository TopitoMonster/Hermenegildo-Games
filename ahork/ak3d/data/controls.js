// Controles. Cambiar teclas o la disposición táctil = editar estos datos (no hay que tocar input/).
// Acciones: up down left right P K S. En la simulación, "delante/atrás" se calcula solo según hacia dónde mira.
import { Controls } from '../core/content.js';

Controls.register({
  id: 'keyboard',
  p1: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], P: ['KeyF', 'KeyJ'], K: ['KeyG', 'KeyK'], S: ['KeyH', 'KeyL'] },
  p2: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], P: ['Numpad1', 'Comma'], K: ['Numpad2', 'Period'], S: ['Numpad3', 'Slash'] },
  pause: ['Escape', 'KeyP'],
});

Controls.register({
  id: 'gamepad',                 // mapeo "standard" de la Gamepad API
  buttons: { P: [0, 2], K: [1, 3], S: [5, 7], pause: [9] },
  dpad: { up: 12, down: 13, left: 14, right: 15 }, deadzone: 0.45,
});

Controls.register({
  id: 'touch',
  // Joystick: aparece donde pones el pulgar en la zona izquierda (zone = fracción del ancho).
  stick: { zone: 0.46, radius: 58, dead: 0.28, follow: true },
  // Botones: posición desde la esquina inferior derecha (px, se escalan con "scale"); r = radio visual.
  // Añadir un botón = añadir una línea; la acción puede ser P, K, S o una combinación 'PK'.
  buttons: [
    { id: 'P', label: 'P', action: 'P', x: 178, y: 70, r: 40 },
    { id: 'K', label: 'K', action: 'K', x: 82, y: 112, r: 40 },
    { id: 'S', label: 'ESP', action: 'S', x: 92, y: 214, r: 36, cls: 'sp' },
  ],
  hitPad: 1.3,                   // margen de toque (1.3 = 30 % más grande que el botón dibujado)
  scale: 1,
});
