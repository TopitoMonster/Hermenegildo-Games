// Props de escenario. Un tipo nuevo = Props.register({ id, build(ctx, p) }). p = la línea del escenario.
// ctx: { THREE, mat(color, kind?), canvasTex, quality, rand() (aleatorio con semilla, solo decoración) }
// Las repeticiones (edificios, público, vallas) usan InstancedMesh: 1 llamada de dibujo para todo el grupo.
import * as THREE from '../lib/three.js';
import { Props } from '../core/content.js';

function seeded(seed) { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

Props.registerAll([
  { id: 'box', build: (c, p) => { const [w, h, d] = p.size || [1, 1, 1]; const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), c.mat(p.color || '#777777')); m.position.y = h / 2; m.castShadow = m.receiveShadow = true; return m; } },
  { id: 'pillar', build: (c, p) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(p.r || 0.3, (p.r || 0.3) * 1.08, p.h || 5, c.segs), c.mat(p.color || '#555555')); m.position.y = (p.h || 5) / 2; m.castShadow = true; return m; } },
  { id: 'wall', build: (c, p) => {
    const [w, h] = p.size || [30, 6];
    const tex = c.canvasTex(256, 128, (g, W, H) => {
      g.fillStyle = p.color || '#333'; g.fillRect(0, 0, W, H);
      if (p.pattern === 'shoji') {
        g.fillStyle = '#f3e4c8'; g.globalAlpha = 0.85;
        for (let x = 8; x < W; x += 64) g.fillRect(x, 18, 48, 74);
        g.globalAlpha = 1; g.strokeStyle = p.color2 || '#222'; g.lineWidth = 3;
        for (let x = 8; x < W; x += 64) { for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(x + i * 16, 18); g.lineTo(x + i * 16, 92); g.stroke(); } for (let j = 1; j < 4; j++) { g.beginPath(); g.moveTo(x, 18 + j * 18.5); g.lineTo(x + 48, 18 + j * 18.5); g.stroke(); } }
        g.fillStyle = p.color2 || '#222'; g.fillRect(0, 100, W, 28);
      }
    }, { repeat: [Math.round(w / 8), 1] });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex }));
    m.position.y = h / 2; m.receiveShadow = true; return m;
  } },
  { id: 'banner', build: (c, p) => {
    const [w, h] = p.size || [2, 3];
    const tex = c.canvasTex(128, 192, (g, W, H) => { g.fillStyle = p.color || '#b3121f'; g.fillRect(0, 0, W, H); g.fillStyle = p.mark || '#ffd23a'; g.beginPath(); g.arc(W / 2, H * 0.42, W * 0.3, 0, 7); g.fill(); g.fillStyle = p.color || '#b3121f'; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('K', W / 2, H * 0.43); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex })); return m;
  } },
  { id: 'lantern', build: (c, p) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.32, c.segs, c.segs - 2), c.mat(p.color || '#ff9a3c', 'basic')); b.scale.y = 1.25; g.add(b);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.1, c.segs), c.mat('#222222')); cap.position.y = 0.42; g.add(cap);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: c.glowTex(), color: p.color || '#ff9a3c', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 }));
    glow.scale.set(2.2, 2.2, 1); g.add(glow); return g;
  } },
  { id: 'tree', build: (c, p) => {
    const g = new THREE.Group(), h = p.h || 3.5;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, h * 0.45, c.segs), c.mat(p.trunk || '#5a3a22')); t.position.y = h * 0.22; g.add(t);
    for (let i = 0; i < 3; i++) { const k = new THREE.Mesh(new THREE.ConeGeometry(h * (0.38 - i * 0.08), h * 0.42, c.segs), c.mat(p.color || '#2f6b35')); k.position.y = h * (0.5 + i * 0.18); k.castShadow = true; g.add(k); }
    return g;
  } },
  { id: 'fence', build: (c, p) => {
    const L = p.length || 20, h = p.h || 1, n = Math.max(2, Math.round(L / 1.2));
    const g = new THREE.Group(), mat = c.mat(p.color || '#333333');
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, h, 0.08), mat, n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { o.position.set(-L / 2 + i * L / (n - 1), h / 2, 0); o.updateMatrix(); posts.setMatrixAt(i, o.matrix); }
    g.add(posts);
    for (const y of [h * 0.95, h * 0.5]) { const r = new THREE.Mesh(new THREE.BoxGeometry(L, 0.06, 0.06), mat); r.position.y = y; g.add(r); }
    return g;
  } },
  { id: 'buildings', build: (c, p) => {
    const rnd = seeded(p.seed || 1), n = p.count || 8, spread = p.spread || 40;
    const tex = c.canvasTex(64, 128, (g, W, H) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      for (let y = 6; y < H - 6; y += 14) for (let x = 6; x < W - 6; x += 14) { g.fillStyle = rnd() < (p.lit ?? 0.8) ? '#fff' : '#111'; g.fillRect(x, y, 7, 9); }
    }, { repeat: [1, 1] });
    const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: p.windows || '#ffd77a', emissiveMap: tex, emissiveIntensity: 0.9 });
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n), o = new THREE.Object3D(), col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const w = 2.5 + rnd() * 3.5, h = (p.minH || 5) + rnd() * ((p.maxH || 12) - (p.minH || 5)), d = (p.depth || 3) * (0.8 + rnd() * 0.5);
      o.position.set(-spread / 2 + (i + 0.5) * spread / n + (rnd() - 0.5) * 1.2, h / 2, -rnd() * 3); o.scale.set(w, h, d); o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, col.set(p.colors[i % p.colors.length]));
    }
    return mesh;
  } },
  { id: 'crowd', build: (c, p) => {
    const rnd = seeded(p.seed || 2), n = p.count || 20, spread = p.spread || 16, g = new THREE.Group();
    const bodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.22, 0.7, 2, c.segs), new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: c.toon }), n);
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, c.segs, c.segs - 2), c.mat('#d9a27a'), n);
    const o = new THREE.Object3D(), col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const x = -spread / 2 + rnd() * spread, z = -rnd() * 1.6, s = 0.9 + rnd() * 0.25;
      o.position.set(x, 0.6 * s, z); o.scale.set(s, s, s); o.updateMatrix(); bodies.setMatrixAt(i, o.matrix); bodies.setColorAt(i, col.set(p.colors[i % p.colors.length]));
      o.position.set(x, 1.33 * s, z); o.updateMatrix(); heads.setMatrixAt(i, o.matrix);
    }
    g.add(bodies, heads); return g;
  } },
  { id: 'neon', build: (c, p) => {
    const txt = String(p.text || 'NEON'), size = p.size || 1;
    const tex = c.canvasTex(512, 160, (g, W, H) => { g.font = 'bold 110px Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = p.color; g.shadowBlur = 24; g.fillStyle = '#fff'; g.fillText(txt, W / 2, H / 2); g.shadowBlur = 0; g.strokeStyle = p.color; g.lineWidth = 6; g.strokeText(txt, W / 2, H / 2); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2 * size, 1 * size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    return m;
  } },

  // ---------- fase 3: piezas para la plantilla por capas ----------
  // Capa LEJOS: cordillera recortada pintada en una textura (1 plano = 1 llamada de dibujo, sin luz).
  { id: 'mountains', build: (c, p) => {
    const [w, h] = p.size || [90, 16], cols = p.colors || ['#3a4a6a', '#56688a'], rnd = seeded(p.seed || 5);
    const tex = c.canvasTex(512, 128, (g, W, H) => {
      cols.forEach((col, li) => {
        g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
        let y = H * (0.35 + li * 0.2);
        for (let x = 0; x <= W; x += 16) { y = Math.min(H - 8, Math.max(H * 0.08 + li * 18, y + (rnd() - 0.5) * 34)); g.lineTo(x, y); }
        g.lineTo(W, H); g.closePath(); g.fill();
        if (p.snow && li === 0) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = p.snow; g.fillRect(0, 0, W, H * 0.3); g.globalCompositeOperation = 'source-over'; }
      });
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    m.position.y = h / 2; m.renderOrder = -1; return m;   // sin niebla: los colores ya van "atmosféricos" en los datos
  } },
  // Agua con reflejo barato: textura que se desplaza sola (userData.update se llama cada frame, sin crear nada).
  { id: 'water', build: (c, p) => {
    const [w, d] = p.size || [80, 30];
    const tex = c.canvasTex(128, 128, (g, W, H) => {
      g.fillStyle = p.color || '#0d2a44'; g.fillRect(0, 0, W, H);
      g.strokeStyle = p.shine || 'rgba(160,210,255,.35)'; g.lineWidth = 2;
      for (let i = 0; i < 26; i++) { const x = (i * 53) % W, y = (i * 29) % H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14, y); g.stroke(); }
    }, { repeat: [w / 6, d / 6] });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: tex }));
    m.rotation.x = -Math.PI / 2; m.position.y = -0.05;
    m.userData.update = t => { tex.offset.x = (t * 0.02) % 1; tex.offset.y = (t * 0.008) % 1; };
    return m;
  } },
  { id: 'streetlamp', build: (c, p) => {
    const g = new THREE.Group(), h = p.h || 4;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, h, c.segs), c.mat(p.pole || '#2a2a33')); pole.position.y = h / 2; g.add(pole);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, c.segs, c.segs - 2), c.mat(p.color || '#ffe7a8', 'basic')); lamp.position.y = h + 0.1; g.add(lamp);
    if (c.quality.decor >= 1) { const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: c.glowTex(), color: p.color || '#ffe7a8', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 })); glow.scale.set(2.4, 2.4, 1); glow.position.y = h + 0.1; g.add(glow); }
    return g;
  } },
  { id: 'rocks', build: (c, p) => {
    const rnd = seeded(p.seed || 9), n = p.count || 6, spread = p.spread || 20;
    const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), c.mat(p.color || '#6a6a72'), n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const s = (p.size || 0.8) * (0.5 + rnd());
      o.position.set(-spread / 2 + rnd() * spread, s * 0.3, -rnd() * (p.depth || 3)); o.scale.set(s * (1 + rnd() * 0.6), s * 0.65, s); o.rotation.y = rnd() * 6; o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    }
    return mesh;
  } },
  { id: 'cranes', build: (c, p) => {                       // grúas de puerto (siluetas, capa lejos)
    const g = new THREE.Group(), m = c.mat(p.color || '#1b2333');
    for (const [x, h] of p.list || [[-12, 9], [6, 11], [18, 8]]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.6, h, 0.6), m); tower.position.set(x, h / 2, 0); g.add(tower);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(7, 0.45, 0.45), m); arm.position.set(x + 2.5, h - 0.3, 0); g.add(arm);
    }
    return g;
  } },
]);
