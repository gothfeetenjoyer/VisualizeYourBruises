// Effects and presets put one over the other. An effect that is in two of them is there once, with the stronger settings of both: twice the same contrast
// or the same grain would crush the picture. What the player made alone (the same effect twice, by hand) is left as it is.
import { EFFECTS } from './gfx/effects.js';
import { MANY } from './model.js';

const LAST = ['halo', 'bords', 'tele', 'vhs', 'stopmotion', 'camera', 'grain']; // they finish a picture: what comes later goes under them
const last = (f) => LAST.includes(f.type);

// two settings of one effect made one: of what says how strong it is, the stronger; of the rest (a size, a style, colours) the newer choice, if there was one
const NONE = { force: 0, decalage: 0, houle: 0, halo: 0, lignes: 0, bave: 0, bruit: 0, decroche: 0, secousse: 0, duree: 0, grain: 0, longueur: 0, contraste: 1, saturation: 1, ombres: 1, encre: 1, zoom: 1 }; // where each of them does nothing
export function blend(a, b) {
  const p = {}; for (const d of EFFECTS[a.type].p) { const x = a.p[d.k], y = b.p[d.k], o = NONE[d.k]; p[d.k] = d.t === 'num' && o !== undefined ? (Math.abs(x - o) > Math.abs(y - o) ? x : y) : JSON.stringify(y) === JSON.stringify(d.d) ? x : y; }
  return { ...a, p, w: structuredClone({ ...a.w, ...b.w }), mel: Math.max(a.mel, b.mel), zone: b.zone || a.zone, on: a.on || b.on };
}
// one more over a chain
function lay(chain, f) {
  const at = chain.findLastIndex((x) => x.type === f.type); if (at >= 0) return chain.with(at, blend(chain[at], f));
  let i = chain.length; if (f.type === 'contraste') i = 0; else if (last(f)) { if (f.type !== 'grain' && chain.at(-1)?.type === 'grain') i--; } else while (i && last(chain[i - 1])) i--;
  return chain.toSpliced(i, 0, f);
}
// base: the effects already there; picks: what was chosen since, { fx } each, in order. full: some did not fit
export function pile(base, picks) {
  let fx = [...base], full = false; for (const f of picks.flatMap((k) => k.fx)) { const next = lay(fx, f); if (next.length > MANY && next.length > fx.length) full = true; else fx = next; } return { fx, full };
}
