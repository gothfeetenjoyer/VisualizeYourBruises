// The box of a layer: its width and its height, each on its own, how its picture lies in it, and what follows when it is moved by hand.
import { S, edit } from '../state.js';
import { toast } from './dom.js';
import { FORMATS, PLACE } from '../model.js';
import { boxed } from '../gfx/fit.js';
import { aspect, engine } from '../core.js';
import { keep, kept } from '../store.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), DEF = Object.fromEntries(PLACE.map((d) => [d.k, d]));
export const isPicture = (l) => ['image', 'video', 'camera', 'draw'].includes(l.type);
export const sided = (l) => isPicture(l) || l.type === 'word'; // the layers whose two sides can be pulled apart
export const within = (k, v) => clamp(v, DEF[k].min, DEF[k].max);

// Moved or stretched on the picture itself, a layer whose place follows a sound goes on following it, from where it is now to as far as before.
// Without that a sound that holds (a bass) would keep it where it was, and the hand would seem to do nothing
export function carry(l, p, w) {
  for (const k in w) { const d = DEF[k]; if (!d || !l.w[k]) continue; if (['taille', 'lx', 'ly'].includes(k)) l.w[k].to = within(k, w[k].to * l.p[k] / p[k]); else if (k !== 'op' && k !== 'contour') l.w[k].to = within(k, w[k].to + l.p[k] - p[k]); }
}

// ---- the whole frame
const NEAR = .012;
const whole = (l, A) => { if (!sided(l) || l.type === 'word' || !boxed(l)) return false; const b = engine.boxOf(l, A); return !b.r && Math.abs(b.x) < NEAR && Math.abs(b.y) < NEAR && Math.abs(b.w - A) < 2 * NEAR && Math.abs(b.h - 1) < 2 * NEAR; };
function toFrame(l, A) { const z = engine.sizeOf(l, A, true); Object.assign(l.p, { taille: 1, x: 0, y: 0, rot: 0, lx: within('lx', A / z.w), ly: within('ly', 1 / z.h) }); }
// how the picture fills its box. As long as the box is the picture's own, all the ways look the same: it takes the whole frame, and the choice is seen
export const setFit = (l, how) => edit(() => {
  const p = { ...l.p }, w = structuredClone(l.w); if (!boxed(l)) { toFrame(l, aspect()); carry(l, p, w); }
  // a mosaic begins with several tiles in its box, or it would look like the picture alone
  if (how === 3) { const f = engine.boxSize(l, aspect()), z = engine.sizeOf(l, aspect(), true), k = Math.min(3, 8 / l.p.lx, 8 / l.p.ly); if (f.w * f.h < 3 * z.w * z.h && k > 1) { l.p.taille /= k; l.p.lx *= k; l.p.ly *= k; } }
  if (how) l.fit = how; else delete l.fit;
});
// another shape for the whole project: what filled the frame still fills it
export const setFormat = (k) => edit((p) => { const A = FORMATS[p.format], L = p.scenes.flatMap((s) => s.layers).filter((l) => whole(l, A)); p.format = k; for (const l of L) toFrame(l, FORMATS[k]); });
// another picture in a box of its own: the box stays as it was
export function sameBox(old, l) { if (!boxed(old) || !isPicture(old)) return; const A = aspect(), a = engine.boxSize(old, A), z = engine.sizeOf(l, A, true); l.p.lx = within('lx', a.w / z.w); l.p.ly = within('ly', a.h / z.h); }

// the first time a side is pulled: what happens to the picture, and where to change it
export function tellFit(l) { if (!isPicture(l) || l.fit || kept('cote-dit', false)) return; keep('cote-dit', true); toast('La photo remplit son cadre sans se déformer. Pour l’étirer, la montrer entière ou la répéter : « remplissage », dans les réglages du calque.', { time: 9000 }); }
