// Núcleo de render Three.js para móvil: WebGL con resolución limitada (máx. 1,5 en móvil), sombras solo
// en perfiles medio/alto, tamaño según el contenedor (ResizeObserver), recuperación si el móvil pierde
// el contexto WebGL y liberación de memoria al salir.
import * as THREE from '../lib/three.js';
import { buildStage, disposeTree } from './stage.js';
import { FightCamera } from './camera.js';
import { setRim, releaseShared } from './materials.js';

export class Renderer3D {
  constructor(host, quality, { onContextLost, onContextRestored } = {}) {
    this.host = host; this.quality = quality;
    const mobile = quality.device.mobile;
    this.gl = new THREE.WebGLRenderer({ antialias: !mobile, alpha: false, stencil: false, powerPreference: mobile ? 'default' : 'high-performance', preserveDrawingBuffer: false });
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.shadowMap.autoUpdate = false;               // fase 3: las sombras se recalculan 1 de cada N frames (perfil)
    this._sf = 0; this.time = 0;
    this.canvas = this.gl.domElement; this.canvas.className = 'a3-canvas';
    host.appendChild(this.canvas);
    this.scene = new THREE.Scene();
    this.camera = new FightCamera();
    this.hemi = new THREE.HemisphereLight('#ffffff', '#444444', 0.9);
    this.sun = new THREE.DirectionalLight('#ffffff', 1.5);
    this.sun.shadow.camera.left = -6; this.sun.shadow.camera.right = 6; this.sun.shadow.camera.top = 5; this.sun.shadow.camera.bottom = -1;
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 30; this.sun.shadow.bias = -0.0015;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.stage = null;
    this.onLost = e => { e.preventDefault(); this.lost = true; onContextLost && onContextLost(); };
    this.onRestored = () => { this.lost = false; onContextRestored && onContextRestored(); };
    this.canvas.addEventListener('webglcontextlost', this.onLost); this.canvas.addEventListener('webglcontextrestored', this.onRestored);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.applyProfile(); this.resize();
  }
  resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    if (w === this.w && h === this.h && this._pr === this.quality.pixelRatio) return;
    this.w = w; this.h = h; this._pr = this.quality.pixelRatio;
    this.gl.setPixelRatio(this._pr); this.gl.setSize(w, h, false);
    this.camera.setAspect(w / h);
  }
  applyProfile() {
    const P = this.quality.profile;
    const shadows = !!P.shadows;
    if (this.gl.shadowMap.enabled !== shadows) {
      this.gl.shadowMap.enabled = shadows;
      this.scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); });
    }
    this.sun.castShadow = shadows;
    if (shadows && this.sun.shadow.mapSize.x !== P.shadowSize) {
      this.sun.shadow.mapSize.set(P.shadowSize, P.shadowSize);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    this._pr = -1; this.resize(); this.gl.shadowMap.needsUpdate = true;
  }
  setStage(def) {
    if (this.stage && this.stage.def.id === def.id && this.stage.level === this.quality.profile.level) return;
    if (this.stage) { this.scene.remove(this.stage.root); disposeTree(this.stage.root); }
    this.stage = buildStage(def, this.quality); this.stage.level = this.quality.profile.level;
    this.scene.add(this.stage.root); this.scene.fog = this.stage.fog;
    const L = def.light;
    this.hemi.color.set(L.hemiSky); this.hemi.groundColor.set(L.hemiGround); this.hemi.intensity = L.hemi;
    this.sun.color.set(L.sun); this.sun.intensity = L.sunI;
    this.sunDir = new THREE.Vector3(...L.sunDir).normalize().multiplyScalar(12);
    this.scene.background = new THREE.Color(def.fog.color);
    setRim(def.rim && def.rim.color, def.rim ? def.rim.strength : 0.5);   // borde de luz de los luchadores según el escenario
    this.gl.shadowMap.needsUpdate = true;
  }
  /** Sombras siguiendo a la cámara (el área de sombra es pequeña = barata). */
  followLight(x) { if (!this.sunDir) return; this.sun.position.set(x + this.sunDir.x, this.sunDir.y, this.sunDir.z); this.sun.target.position.set(x, 0, 0); }
  /** dt en segundos. Anima lo poco animado del escenario (agua…) y dibuja. */
  render(dt = 0) {
    if (this.lost) return;
    this.time += dt;
    if (this.stage) for (const u of this.stage.updaters) u(this.time);
    const every = this.quality.profile.shadowEvery;
    if (this.gl.shadowMap.enabled && every > 0 && ++this._sf >= every) { this._sf = 0; this.gl.shadowMap.needsUpdate = true; }
    this.gl.render(this.scene, this.camera.cam);
  }
  /** Libera TODO (fase 4). Orden: escenario → sombra → cachés compartidas → renderer → contexto. Llamar al final,
   *  después de que luchadores, VFX y proyectiles hayan liberado lo suyo. */
  dispose() {
    this.ro.disconnect();
    this.canvas.removeEventListener('webglcontextlost', this.onLost); this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
    if (this.stage) { this.scene.remove(this.stage.root); disposeTree(this.stage.root); this.stage = null; }
    this.sun.shadow.dispose();                        // render target del mapa de sombras
    this.scene.clear(); this.scene.fog = null; this.scene.background = null;
    releaseShared();                                  // materiales/texturas en caché: sin esto el renderer viejo quedaba vivo
    this.gl.renderLists.dispose(); this.gl.dispose(); try { this.gl.forceContextLoss(); } catch (_) { }
    this.canvas.remove();
  }
}
