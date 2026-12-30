// Piezas del modelo (pelo, barba, gafas, cinta...) y ACCESORIOS (fase 3: gorra, capa, bufanda, hombreras, muñequeras).
// Una pieza nueva = Parts.register({ id, slot, build }). build(ctx, look, params) devuelve un Object3D que se pega en su
// punto de anclaje (+x = hacia delante, +y = arriba):
//   slot 'head' (por defecto, origen = centro de la cabeza) · 'chest' / 'back' (origen = cintura; ctx.T = largo del torso)
//   'hip' · 'handF' 'handB' (origen = guante; el antebrazo va hacia +y) · 'footF' 'footB' · o slots: ['handF','handB']
// ctx: { THREE, mat(color) → material del luchador (con rim light), matFlat(color) → sin rim y de doble cara (telas),
//        r: radio de la cabeza, s: escala, bw: complexión, segs }
// params: lo que se ponga en look.parts → { id: 'cape', color: '#b3121f' }. Usad pocas mallas: cada una es 1 llamada de dibujo.
import * as THREE from '../lib/three.js';
import { Parts } from '../core/content.js';

const sph = (ctx, r, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ctx.segs + 2, Math.max(4, ctx.segs - 1)), ctx.mat(color));
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); return m;
};
const boxm = (ctx, w, h, d, color, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ctx.mat(color)); m.position.set(x, y, z); return m; };

Parts.registerAll([
  { id: 'hair.short', build: (c, l) => { const g = new THREE.Group(); g.add(sph(c, c.r * 1.06, l.hair, -c.r * 0.08, c.r * 0.18, 0, 1, 0.82, 1.02)); return g; } },
  { id: 'hair.buzz', build: (c, l) => sph(c, c.r * 1.03, l.hair, -c.r * 0.05, c.r * 0.12, 0, 1, 0.8, 1) },
  { id: 'hair.bowl', build: (c, l) => sph(c, c.r * 1.12, l.hair, -c.r * 0.02, c.r * 0.22, 0, 1.02, 0.78, 1.06) },
  { id: 'hair.bald', build: () => new THREE.Group() },
  { id: 'hair.spiky', build: (c, l) => {
    const g = new THREE.Group(); g.add(sph(c, c.r * 1.04, l.hair, -c.r * 0.08, c.r * 0.14, 0, 1, 0.8, 1));
    const geo = new THREE.ConeGeometry(c.r * 0.32, c.r * 0.8, Math.max(4, c.segs - 2));
    for (let i = 0; i < 7; i++) {
      const a = -0.9 + i * 0.3, k = new THREE.Mesh(geo, c.mat(l.hair));
      k.position.set(-Math.sin(a) * c.r * 0.7 - c.r * 0.1, Math.cos(a) * c.r * 0.8 + c.r * 0.1, ((i % 3) - 1) * c.r * 0.45);
      k.rotation.z = a; g.add(k);
    }
    return g;
  } },
  { id: 'hair.curly', build: (c, l) => {
    const g = new THREE.Group(); g.add(sph(c, c.r * 1.05, l.hair, -c.r * 0.08, c.r * 0.16, 0, 1, 0.84, 1.02));
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; g.add(sph(c, c.r * 0.36, l.hair, -c.r * 0.15 + Math.cos(a) * c.r * 0.6, c.r * 0.62, Math.sin(a) * c.r * 0.66)); }
    return g;
  } },
  { id: 'beard.full', build: (c, l) => sph(c, c.r * 0.78, l.hair, c.r * 0.35, -c.r * 0.45, 0, 0.8, 0.7, 1.05) },
  { id: 'beard.mustache', build: (c, l) => boxm(c, c.r * 0.12, c.r * 0.12, c.r * 0.9, l.hair, c.r * 0.96, -c.r * 0.3, 0) },
  { id: 'glasses.frames', build: (c) => { const g = new THREE.Group(); for (const z of [-0.38, 0.38]) g.add(boxm(c, c.r * 0.08, c.r * 0.34, c.r * 0.5, '#111111', c.r * 0.98, c.r * 0.12, z * c.r)); return g; } },
  { id: 'glasses.shades', build: (c) => boxm(c, c.r * 0.12, c.r * 0.32, c.r * 1.6, '#050505', c.r * 0.96, c.r * 0.12, 0) },
  { id: 'band', build: (c, l) => { const m = new THREE.Mesh(new THREE.TorusGeometry(c.r * 1.01, c.r * 0.12, 4, c.segs * 2), c.mat(l.band)); m.rotation.x = Math.PI / 2; m.position.y = c.r * 0.3; return m; } },

  // ---------- accesorios (fase 3) ----------
  { id: 'cap', slot: 'head', build: (c, l, p) => {
    const g = new THREE.Group(), col = p.color || l.band || l.top;
    const dome = sph(c, c.r * 1.08, col, -c.r * 0.04, c.r * 0.28, 0, 1, 0.62, 1.04); g.add(dome);
    const visor = boxm(c, c.r * 0.9, c.r * 0.08, c.r * 1.4, p.visor || col, c.r * 0.85, c.r * 0.22, 0); g.add(visor);
    return g;
  } },
  { id: 'cape', slot: 'back', build: (c, l, p) => {
    const h = c.T * 1.9, w = 0.42 * c.bw * c.s, geo = new THREE.PlaneGeometry(w, h, 1, 3);
    const pos = geo.attributes.position;                        // curva suave hacia atrás (cae por la espalda)
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), k = (h / 2 - y) / h; pos.setZ(i, -k * k * 0.25 * c.s); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, c.matFlat ? c.matFlat(p.color || l.aura) : c.mat(p.color || l.aura));
    m.rotation.y = Math.PI / 2; m.position.set(-0.13 * c.bw * c.s, c.T * 0.95 - h / 2, 0); m.castShadow = true;
    return m;
  } },
  { id: 'scarf', slot: 'chest', build: (c, l, p) => {
    const g = new THREE.Group(), col = p.color || l.band || '#e8132f';
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1 * c.s * c.bw, 0.035 * c.s, 5, c.segs * 2), c.mat(col)); ring.rotation.x = Math.PI / 2; ring.position.y = c.T * 0.98; g.add(ring);
    const tail = boxm(c, 0.04 * c.s, 0.28 * c.s, 0.08 * c.s, col, -0.12 * c.s, c.T * 0.82, 0.05 * c.s); tail.rotation.z = -0.35; g.add(tail);
    return g;
  } },
  { id: 'shoulderpads', slot: 'chest', build: (c, l, p) => {
    const g = new THREE.Group(), col = p.color || l.gloves;
    for (const z of [-1, 1]) g.add(sph(c, 0.085 * c.s * c.bw, col, 0, c.T * 0.94, z * 0.19 * c.s * c.bw, 1.1, 0.7, 1.1));
    return g;
  } },
  { id: 'wristband', slots: ['handF', 'handB'], build: (c, l, p) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.058 * c.s * c.bw, 0.058 * c.s * c.bw, 0.07 * c.s, c.segs), c.mat(p.color || l.band || '#ffffff'));
    m.position.y = 0.075 * c.s; return m;
  } },
]);
