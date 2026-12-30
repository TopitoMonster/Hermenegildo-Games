// Registro genérico de contenido (luchadores, movimientos, animaciones, escenarios, modos, controles...).
// Añadir contenido = llamar a register(def). El núcleo solo lee de aquí: nunca hay que tocar render ni combate.
// - Las definiciones se completan con los valores por defecto del registro y se congelan (no se pueden
//   cambiar por error en mitad de un combate).
// - Una definición inválida NO rompe el juego: se avisa en consola y se ignora.
import { deepMerge, deepFreeze } from './util.js';

export class Registry {
  constructor(kind, { defaults = null, validate = null, prepare = null } = {}) {
    this.kind = kind; this.defaults = defaults; this.validate = validate; this.prepare = prepare;
    this.map = new Map(); this.listeners = [];
  }
  register(def, { silent = false } = {}) {
    if (!def || typeof def.id !== 'string' || !def.id) { console.error(`[ak3d] ${this.kind}: falta "id"`, def); return null; }
    let d = this.defaults ? deepMerge(this.defaults, def) : deepMerge({}, def);
    if (d.extends) {                                    // herencia: { id:'nuevo', extends:'base', ...cambios }
      const base = this.map.get(d.extends);
      if (!base) { console.error(`[ak3d] ${this.kind} "${d.id}": extends "${d.extends}" no existe (regístralo antes)`); return null; }
      d = deepMerge(deepMerge({}, base), def); d.extends = def.extends;
    }
    const errs = this.validate ? this.validate(d, this) || [] : [];
    if (errs.length) { console.error(`[ak3d] ${this.kind} "${d.id}" ignorado:\n - ` + errs.join('\n - ')); return null; }
    if (this.prepare) d = this.prepare(d, this) || d;
    if (this.map.has(d.id) && !silent) console.info(`[ak3d] ${this.kind} "${d.id}" sustituido`);
    this.map.set(d.id, deepFreeze(d));
    for (const fn of this.listeners) { try { fn(d); } catch (e) { console.error(e); } }
    return d;
  }
  registerAll(list, opts) { return list.map(d => this.register(d, opts)).filter(Boolean); }
  get(id) { return this.map.get(id) || null; }
  require(id) { const d = this.map.get(id); if (!d) throw new Error(`[ak3d] ${this.kind} "${id}" no registrado`); return d; }
  has(id) { return this.map.has(id); }
  list(filter) { const a = [...this.map.values()]; return filter ? a.filter(filter) : a; }
  ids() { return [...this.map.keys()]; }
  onRegister(fn) { this.listeners.push(fn); return () => { this.listeners = this.listeners.filter(f => f !== fn); }; }
}
