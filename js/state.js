// The project being worked on, what is selected in it, and the way back.
import { clean, clone } from './model.js';

const bus = new EventTarget();
export const on = (type, fn) => bus.addEventListener(type, (e) => fn(e.detail));
export const emit = (type, detail) => bus.dispatchEvent(new CustomEvent(type, { detail }));

export const S = {
  project: null, layer: null, fx: null, wire: null, tab: 'calque', tool: 'move',
  past: [], future: [], last: '', lastAt: 0,
};
export const scene = () => S.project.scenes[S.project.at];
export const layerNow = () => (S.project && scene().layers.find((l) => l.id === S.layer)) || null;
export const fxNow = () => layerNow()?.fx.find((f) => f.id === S.fx) || null;

// Every change goes through here. key: changes with the same key close together are one step back (a slider moved).
// quiet: the interface already shows it.
export function edit(fn, { key = '', quiet = false } = {}) {
  const now = performance.now();
  if (!key || key !== S.last || now - S.lastAt > 900) { S.past.push(JSON.stringify(S.project)); if (S.past.length > 80) S.past.shift(); S.future.length = 0; }
  S.last = key; S.lastAt = now; const r = fn(S.project, scene()); S.project.touched = Date.now();
  emit('dirty'); emit(quiet ? 'value' : 'edit'); return r;
}
function travel(from, to) {
  if (!from.length) return false; to.push(JSON.stringify(S.project)); const { id } = S.project; S.project = clean(JSON.parse(from.pop())); S.project.id = id; S.last = ''; // its name in the browser: an example changed, then put back, is still the player's own project
  if (!layerNow()) S.layer = S.fx = null; if (!fxNow()) S.fx = null; S.wire = null; emit('dirty'); emit('edit', 'back'); return true;
}
export const undo = () => travel(S.past, S.future);
export const redo = () => travel(S.future, S.past);

export function select(layer, fx = null) { if (S.layer === layer && S.fx === fx && !S.wire) return; S.layer = layer; S.fx = fx; S.wire = null; if (S.tool !== 'move') { S.tool = 'move'; emit('tool'); } emit('select'); }
export function openProject(p) { S.project = p; S.past = []; S.future = []; S.last = ''; S.layer = p.scenes[p.at].layers.at(-1)?.id || null; S.fx = null; S.wire = null; S.tab = 'calque'; S.tool = 'move'; emit('project'); }
export { clone };
