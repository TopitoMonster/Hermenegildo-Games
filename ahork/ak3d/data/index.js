// Punto único de carga del contenido. Para añadir un archivo de contenido nuevo (p. ej. data/fighters-temporada2.js)
// basta con importarlo aquí debajo. El orden importa solo si algo usa "extends" de algo de otro archivo.
import './moves.js';
import './movesets.js';
import './anims.js';
import './fighters.js';
import './stages.js';
import './modes.js';
import './effects.js';        // fase 3: efectos, sonidos y sensaciones
import './controls.js';
export { registerHostRoster, fromHost2D } from './fighters.js';
