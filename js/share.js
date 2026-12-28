// A whole project in the address of the page: what follows the # is never sent to the site, so nothing is kept anywhere but in the link.
// Only what differs from the defaults is written, squeezed: changing a default changes the links already sent (tests/share.test.mjs holds them).
import { EFFECTS } from './gfx/effects.js';
import { wire } from './audio/wires.js';
import { BUILT_IN } from './media.js';
import { FONTS, clean, defsOf, layer, mediasOf } from './model.js';

export const SIGN = 'p=', LONG = 2000, HEAVY = 10e6; // the longest message Discord takes, and its heaviest file
const MOST = 2e6; // read from a link, at most: a stranger may have written it

// what a link cannot hold: the player's own pictures, films, drawings and rubbed out parts
export const own = (p) => mediasOf(p).filter((id) => !id.startsWith(BUILT_IN) && id !== 'camera');
// and what neither a link nor a file holds: the fonts they added
export const fontsOf = (p) => [...new Set(p.scenes.flatMap((s) => s.layers).filter((l) => l.type === 'word' && !FONTS.some(([f]) => f === l.font)).map((l) => l.font))];

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// what is in o and not in `was`; `always` stays in any case
const less = (o, was, always = []) => Object.fromEntries(Object.entries(o).filter(([k, v]) => v !== undefined && (always.includes(k) || !same(v, was[k]))));
const each = (o, fn) => Object.fromEntries(Object.entries(o || {}).map(([k, x]) => [k, fn(x)]));
const born = (l) => layer(l.type, l.type === 'motif' ? { motif: l.motif } : {}), rest = (defs) => Object.fromEntries(defs.map((d) => [d.k, d.d]));
const thinWires = (w) => each(w, (x) => less(x, wire(x.src, 0), ['src', 'to'])), fullWires = (w) => each(w, (x) => { try { return { ...wire(x.src, 0), ...x }; } catch { return null; } });

const thinFx = (f) => less({ ...f, id: undefined, p: less(f.p, rest(EFFECTS[f.type].p)), w: thinWires(f.w) }, { on: true, mel: 1, zone: 0, p: {}, w: {} });
const thinLayer = (l) => less({ ...l, id: undefined, p: less(l.p, rest(defsOf(l))), w: thinWires(l.w), fx: l.fx.map(thinFx) }, { ...born(l), p: {}, w: {}, fx: [] }, ['type', 'motif']);
const thin = (p) => less({ ...p, id: undefined, made: undefined, touched: undefined, example: undefined, scenes: p.scenes.map((s) => ({ ...s, id: undefined, layers: s.layers.map(thinLayer) })) }, { at: 0 });
const fullFx = (f) => ({ ...f, p: { ...rest(EFFECTS[f.type]?.p || []), ...f.p }, w: fullWires(f.w) });
const fullLayer = (l) => { const b = born(l); return { ...b, ...l, p: { ...rest(defsOf(b)), ...l.p }, w: fullWires(l.w), fx: (l.fx || []).map(fullFx) }; };
const full = (j) => ({ ...j, scenes: j.scenes.map((s) => ({ ...s, layers: s.layers.map(fullLayer) })) });

const through = async (bytes, by, most = Infinity) => { const r = new Blob([bytes]).stream().pipeThrough(by).getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) return new Uint8Array(await new Blob(parts).arrayBuffer()); if ((n += value.length) > most) { r.cancel().catch(() => {}); throw new Error('too long'); } parts.push(value); } };

export async function pack(p) {
  const text = JSON.stringify(thin(p), (k, v) => (typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v)), b = await through(new TextEncoder().encode(text), new CompressionStream('deflate-raw')); let s = ''; for (const x of b) s += String.fromCharCode(x);
  return SIGN + btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
export async function unpack(s) {
  try { const b = Uint8Array.from(atob(s.slice(SIGN.length).replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0)); return clean(full(JSON.parse(new TextDecoder().decode(await through(b, new DecompressionStream('deflate-raw'), MOST))))); }
  catch { throw new Error('Ce lien n’est pas entier. Demande qu’on te le renvoie.'); }
}
