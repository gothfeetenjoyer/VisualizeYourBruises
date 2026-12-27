// What plays at the top of the home page: a scene of five examples, one after the other, for a frame as wide as the window makes it.
import { examples } from './examples.js';
import { project } from './model.js';

const FIVE = [['ex-memento', 0], ['ex-chaines', 1], ['ex-orage', 0], ['ex-parade', 1], ['ex-bisou', 2]], WIDE = 16 / 9, BONES = 1500 / 1091;

export function vitrine() {
  const E = examples(), p = project('vitrine', FIVE.map(([id, i]) => E.find((e) => e.id === id).scenes[i])); p.format = ''; p.passage = { kind: 2, bars: 1 }; return p;
}
// for a frame A times as wide as it is high. aside: the skeleton goes to the right edge, the page's own words being on the left
export function fit(p, A, aside = false) {
  for (const l of p.scenes.flatMap((s) => s.layers)) {
    if (l.media === 'ex:musee/squelette') { const t = Math.min(.98, .95 * A / BONES); l.p.taille = t; l.w.taille.to = t * 1.05; l.p.x = aside ? Math.max(0, 1 - (.05 + BONES * t) / A) : 0; }
    else if (l.media) l.p.taille = 1.07 * Math.max(1, A / WIDE); // paintings fill the frame
  }
  return p;
}
