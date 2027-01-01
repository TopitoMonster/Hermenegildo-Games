# Hermenegildo Games

Todos los juegos de Marc Hermenegildo en una sola web, que se puede instalar en el móvil y jugar sin internet.

**Jugar:** https://hermenegildo-games.marcfuentessanchis.workers.dev/

## Añadir un juego

Carpeta propia, ficha en `juegos.js`, archivos en `sw.js`, página en `sitemap.xml` y **cambiar el icono**: la M lleva un trozo de dibujo de cada juego (`menu/m.webp` y los cuatro `menu/icono-*.png`). Después, cambiar el `"v"` de `MENU` en `sw.js`.

## Actualizar un juego

1. Sustituye los archivos dentro de la carpeta del juego, sin cambiar el nombre de la carpeta.
2. En `sw.js`, cambia el valor `"v"` de ese juego y, si hay archivos nuevos o borrados, su lista `"f"`. Sin eso, los móviles siguen con la versión guardada. Ahor-K Fighters no está en esa lista: usa su propio `ahork/sw.js` y el número `GAME_VER` de su `index.html`. Sus dibujos van en `ahork/sprites/<luchador>.<huella>.json`; copia todos los del juego nuevo y borra los viejos, porque la huella cambia y `index.html` pide cada uno por su nombre. Al final de ese `index.html` está la lista de los demás archivos que se guardan sin internet.
3. En el `index.html` del juego, justo después de la etiqueta `viewport`, tiene que seguir esta línea: `<script async src="../sin-zoom.js"></script>`. Evita que la pantalla se amplíe al tocar dos veces. Las versiones que salen de los artifacts no la llevan. Ahor-K Fighters no la necesita: tiene su propio arreglo. Si cambias `sin-zoom.js`, cambia también el `"v"` de `MENU` en `sw.js`.
4. Al llegar a la rama `main`, Cloudflare publica los cambios.

`_headers` lo usan Netlify y Cloudflare. Su `Content-Security-Policy` solo deja cargar archivos de esta web y conectar con los dos proyectos de Supabase: si un juego nuevo necesita otra dirección, hay que añadirla ahí. `wrangler.jsonc` y `.assetsignore` son la configuración de Cloudflare, que publica la rama `main` sin compilar nada.

`salitre/` es la compilación de Salitre (Vite), no su código. Al poner una versión nueva, en su `index.html`: la línea de `sin-zoom.js`, el botón «Juegos» de la portada y sin la etiqueta `manifest` (así no instala su propio modo sin internet, que ya lo hace `sw.js`).

`googlee3634b8bf0d4eaec.html` y `_redirects` mantienen la verificación de Google Search Console: no los borres. `sitemap.xml` es la lista de páginas para Google; si añades un juego, añádelo ahí (el escalador no está porque su `index.html` pide no salir en Google).

`ajedrez/config.json` conecta el modo «Con amigos» del ajedrez con su proyecto de Supabase. Solo lleva la clave pública (publishable). No lo borres al actualizar el juego.
