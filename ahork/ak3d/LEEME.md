# ak3d · motor 3D de Ahor-K Fighters
Guías: GUIA-FASE2.md (núcleo, añadir contenido), GUIA-FASE3.md (efectos, luchadores, escenarios, presupuesto móvil),
GUIA-FASE4.md (memoria, fallbacks, reglas para ampliar sin romper) y GUIA-FINAL.md (todo el despliegue en orden).
- Contenido: carpeta data/ (no hace falta tocar nada más para añadir contenido). Efectos/sonidos/sensaciones: data/effects.js.
- Contenido a medias: `status: 'wip'` → solo sale en /ak3d/dev/. Modos online/ranked/premios: ocultos hasta activar `Features` (core/content.js).
- Banco de pruebas: /ak3d/dev/ (abajo: fps, calidad, llamadas de dibujo, partículas). Consola: AK3D.check() · AK3D.budget() · AK3D.mem().
- Tests (Node): node ak3d/dev/sim-test.mjs · node ak3d/dev/vfx-test.mjs · node ak3d/dev/content-test.mjs
- Tests (Playwright): node ak3d/dev/memory-check.mjs · node ak3d/dev/mobile-check.mjs (con GAME=1: dentro del juego completo)
- Memoria: todo lo que crea un build() cuelga del objeto que devuelve (se libera solo). Cachés compartidas: canvasTex(..., { shared: true }) + onRelease().
- Cada cambio publicado → subir GAME_VER en index.html.
- Online 2 (v127, ak-online.js en la raíz): partida rápida con bots, 2VS2 por relevos y menú nuevo. Prueba: node ak3d/dev/online-check.mjs (Playwright, Supabase falso).
- v128: luchador TARCOLEA (2D: especial Botellas de Whisky con charco, súper El Cuadrilátero 'ring'; historia 'El Mejor de la Ahor-K'). En el 3D sale solo por el roster (ring → super_rush en data/fighters.js).
- v129: luchador NACHO (especial 'arrows' Lluvia de Flechas con pose 'saint', flechas clavadas fighter.arw y mejora nStk; súper 'kafka' convierte al rival en peón, fighter.chess). Historia 'La Lista de Mr. F'. En el 3D: arrows→rush, kafka→super_orb.
- v130: luchador BILAL (especial 'atay' té a la menta: chorro que quema, cura 30 y guarda vasos fighter.atay; súper 'atlas' Rugido del Atlas: león y bandera de Marruecos, rival paralizado fighter.frz y daño acumulado al saltar el león). Historia 'Todos al Grupo'. En el 3D: atay→fireball, atlas→super_rush.
