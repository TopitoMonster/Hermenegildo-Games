// Monta un escenario a partir de su definición (data/stages.js). Se llama al empezar el combate o al
// cambiar de escenario en el lobby: nunca dentro del bucle.
import * as THREE from '../lib/three.js';
import { Props } from '../core/content.js';
import { sharedMat, canvasTex, glowTex, toonGradient } from './materials.js';

function floorTex(f) {
  return canvasTex(256, 256, (g, W, H) => {
    g.fillStyle = f.color; g.fillRect(0, 0, W, H);
    if (f.pattern === 'planks') {
      for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? f.color2 : f.color; g.fillRect(0, i * 32, W, 30); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, i * 32 + 30, W, 2); g.fillRect(((i * 97) % W), i * 32, 2, 30); }
    } else if (f.pattern === 'tiles') {
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? f.color2 : f.color; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); }
    } else if (f.pattern === 'concrete') {
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},.04)`; g.fillRect((i * 73) % W, (i * 151) % H, 3, 3); }
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
    }
  }, { repeat: [f.size[0] / 4, f.size[1] / 4] });
}

// PLANTILLA DE ESCENARIO POR CAPAS (fase 3). Cada escenario es solo datos; el montaje es siempre el mismo:
//   1 CIELO    degradado + sol/luna + estrellas pintados en UNA textura pequeña (0 luces, 0 sombras)
//   2 LEJOS    def.far: siluetas sin luz (MeshBasic) que se funden con la niebla: casi gratis
//   3 MEDIO    def.props: decorado con luz, sin proyectar sombras (solo las reciben)
//   4 SUELO    textura generada, recibe las sombras de los luchadores
//   5 AMBIENTE def.ambient: partículas del pool de VFX (nieve, brasas…), limitadas por la calidad
//   + LUZ      hemisférica + 1 direccional (la única con sombra, y solo de los luchadores) + rim light de los luchadores
// Todo lo estático se congela (matrixAutoUpdate = false): la CPU no recalcula nada del escenario en cada frame.
function skyTex(sky) {
  return canvasTex(64, 256, (g, W, H) => {
    const r = g.createLinearGradient(0, 0, 0, H); r.addColorStop(0, sky.top); r.addColorStop(0.55, sky.bottom); r.addColorStop(1, sky.bottom);
    g.fillStyle = r; g.fillRect(0, 0, W, H);
    if (sky.stars) { let k = 7; const rnd = () => ((k = (Math.imul(k, 1664525) + 1013904223) >>> 0) / 4294967296);
      for (let i = 0; i < sky.stars; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.7})`; g.fillRect(rnd() * W, rnd() * H * 0.5, 1, 1); } }
  });
}

export function buildStage(def, quality) {
  const P = quality.profile;
  const root = new THREE.Group(); root.name = 'stage:' + def.id;
  const updaters = [];
  // 1) cielo: esfera con degradado (sin niebla)
  const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 16, 10), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, map: skyTex(def.sky) }));
  sky.renderOrder = -1; root.add(sky);
  if (def.sky.sun) {                                            // sol / luna: un disco + halo
    const S = def.sky.sun, d = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(S.size || 2.5, 20), new THREE.MeshBasicMaterial({ color: S.color || '#fff4d6', fog: false, depthWrite: false }));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: S.glow || S.color || '#ffe7b0', fog: false, depthWrite: false, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending }));
    halo.scale.set((S.size || 2.5) * 5, (S.size || 2.5) * 5, 1); d.add(disc, halo);
    d.position.set(S.at ? S.at[0] : 10, S.at ? S.at[1] : 14, -60); d.renderOrder = -1; disc.renderOrder = halo.renderOrder = -1; root.add(d);
  }
  // 4) suelo
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(def.floor.size[0], def.floor.size[1]), new THREE.MeshLambertMaterial({ map: floorTex(def.floor) }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = -def.floor.size[1] / 2 + 5; floor.receiveShadow = true; root.add(floor);
  // 2) y 3) capas de props según calidad
  const base = { THREE, quality: P, segs: P.segs, toon: toonGradient(), canvasTex, glowTex };
  const layer = (list, name) => {
    const ctx = { ...base, layer: name, mat: name === 'far' ? (c) => sharedMat(c, 'basic') : (c, k) => sharedMat(c, k) };
    for (const p of list || []) {
      if ((p.q || 0) > P.decor) continue;
      const T = Props.get(p.type); if (!T) { console.warn('[ak3d] prop desconocido', p.type); continue; }
      try {
        const o = T.build(ctx, p); if (!o) continue;
        const a = p.at || [0, 0, 0]; o.position.x += a[0]; o.position.y += a[1]; o.position.z += a[2];
        if (p.rotY) o.rotation.y = p.rotY;
        if (p.scale) o.scale.multiplyScalar(p.scale);
        o.traverse(m => { m.castShadow = false; if (name === 'far') m.receiveShadow = false; if (m.userData.update) updaters.push(m.userData.update); });
        root.add(o);
      } catch (e) { console.error('[ak3d] prop', p.type, e); }
    }
  };
  layer(def.far, 'far'); layer(def.props, 'mid');
  // congelar matrices de todo lo estático
  root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.userData.update) { o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; } });
  root.matrixAutoUpdate = false;
  const fog = new THREE.Fog(def.fog.color, def.fog.near, def.fog.far);
  return { root, fog, def, updaters };
}

// Libera TODO lo propio de un árbol (fase 4): geometrías, buffers de instancias, materiales y TODAS sus texturas.
// Respeta lo compartido (userData.shared: materiales de sharedMat, glowTex, gradiente toon…), que se reutiliza.
// Antes: (1) los InstancedMesh (vallas, edificios, público, rocas) no liberaban su buffer de instancias → crecía
// la memoria de GPU en cada cambio de escenario; (2) se liberaban las texturas compartidas (glowTex) y los
// materiales de sharedMat → la GPU las volvía a subir/compilar en el siguiente escenario (tirones en el lobby).
const TEX_KEYS = ['map', 'emissiveMap', 'alphaMap', 'normalMap', 'aoMap', 'lightMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'specularMap', 'envMap', 'gradientMap'];
export function disposeTree(o) {
  const geos = new Set(), mats = new Set(), texs = new Set();
  o.traverse(m => {
    if (m.isInstancedMesh) m.dispose();           // libera instanceMatrix / instanceColor en la GPU
    if (m.geometry) geos.add(m.geometry);
    const ms = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const x of ms) {
      if (x.userData && x.userData.shared) continue;
      mats.add(x);
      for (const k of TEX_KEYS) { const t = x[k]; if (t && t.isTexture && !(t.userData && t.userData.shared)) texs.add(t); }
      if (x.uniforms) for (const u of Object.values(x.uniforms)) { const t = u && u.value; if (t && t.isTexture && !(t.userData && t.userData.shared)) texs.add(t); }
    }
  });
  for (const g of geos) g.dispose();
  for (const t of texs) t.dispose();
  for (const m of mats) m.dispose();
}
