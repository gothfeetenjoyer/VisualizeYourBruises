// What the player keeps in this browser for every project: looks (one effect with its settings, or a whole chain), and whole layers.
import * as store from './store.js';
import { cleanFx, cleanLayer, clone, uid } from './model.js';

export let mine = [], layers = [];
export async function start() {
  const all = (await store.all('looks').catch(() => [])).sort((a, b) => b.made - a.made);
  mine = all.map((l) => ({ ...l, fx: cleanFx(l.fx) })).filter((l) => l.fx.length); layers = all.map((l) => ({ ...l, layer: cleanLayer(l.layer) })).filter((l) => l.layer);
}
export async function add(name, fx) { const l = { id: uid(), name, fx: cleanFx(clone(fx)), made: Date.now() }; mine.unshift(l); await store.put('looks', l).catch(() => {}); return l; }
// a layer with its picture, its effects, its place (kept among the looks: they have none of their own)
export async function keepLayer(name, layer) { const l = { id: uid(), name, fx: [], layer: { ...clone(layer), name }, made: Date.now() }; layers.unshift(l); await store.put('looks', l).catch(() => {}); return l; }
export async function remove(id) { mine = mine.filter((l) => l.id !== id); layers = layers.filter((l) => l.id !== id); await store.remove('looks', id).catch(() => {}); }
// those made of this one effect
export const of = (type) => mine.filter((l) => l.fx.length === 1 && l.fx[0].type === type);
// the effects of a look, as new ones
export const wear = (fx) => cleanFx(clone(fx)).map((f) => ({ ...f, id: uid() }));
