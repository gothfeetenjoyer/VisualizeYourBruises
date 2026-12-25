// The player's own looks: one effect with its settings, or a whole chain, kept in this browser for every project.
import * as store from './store.js';
import { cleanFx, clone, uid } from './model.js';

export let mine = [];
export async function start() { mine = (await store.all('looks').catch(() => [])).map((l) => ({ ...l, fx: cleanFx(l.fx) })).filter((l) => l.fx.length).sort((a, b) => b.made - a.made); }
export async function add(name, fx) { const l = { id: uid(), name, fx: cleanFx(clone(fx)), made: Date.now() }; mine.unshift(l); await store.put('looks', l).catch(() => {}); return l; }
export async function remove(id) { mine = mine.filter((l) => l.id !== id); await store.remove('looks', id).catch(() => {}); }
// those made of this one effect
export const of = (type) => mine.filter((l) => l.fx.length === 1 && l.fx[0].type === type);
// the effects of a look, as new ones
export const wear = (fx) => cleanFx(clone(fx)).map((f) => ({ ...f, id: uid() }));
