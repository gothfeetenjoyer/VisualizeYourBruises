// Presets one over the other, and a picture in its box. node --test 'tests/*.test.mjs'
import assert from 'node:assert/strict';
import test from 'node:test';
import { FITS, boxed, lies } from '../js/gfx/fit.js';
import { LOOKS } from '../js/looks.js';
import { MANY, clean, effect, layer, project, replaced, scene } from '../js/model.js';
import { pile } from '../js/stack.js';

const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what} : ${a}, attendu ${b}`), types = (l) => l.map((f) => f.type), look = (id) => ({ fx: LOOKS.find((k) => k.id === id).make('') });

test('deux presets qui ont les mêmes effets : une fois chacun, le plus fort des deux', () => {
  const a = look('fantome'), b = look('gravure'), c = look('sang'), { fx } = pile([], [a, c]); assert.equal(new Set(types(fx)).size, fx.length); assert.deepEqual(new Set(types(fx)), new Set([...types(a.fx), ...types(c.fx)]));
  const of = (l, t) => l.find((f) => f.type === t); assert.equal(of(fx, 'contraste').p.contraste, 1.25); assert.equal(of(fx, 'contraste').p.saturation, 0); assert.equal(fx.at(-1).type, 'grain'); assert.equal(of(fx, 'grain').w.force.src, 'kick'); assert.equal(of(a.fx, 'contraste').p.contraste, 1.1, 'le preset ne change pas'); assert.equal(pile([], [a, b]).fx.length, a.fx.length + b.fx.length);
});
test('tous les presets deux à deux, dans les deux sens', () => { for (const a of LOOKS) for (const b of LOOKS) { const A = a.make('dark'), B = b.make('dark'), { fx, full } = pile([], [{ fx: A }, { fx: B }]); assert.ok(!full); assert.equal(fx.length, new Set([...types(A), ...types(B)]).size, `${a.id} + ${b.id}`); if (types(fx).includes('contraste')) assert.ok(types(fx).indexOf('contraste') <= types(A).length); } });
test('ce qui était là reste', () => {
  const mine = [effect('points', { taille: 9 }), effect('points'), effect('grain')], { fx } = pile(mine, [{ fx: [effect('trame')] }]); assert.deepEqual(types(fx), ['points', 'points', 'trame', 'grain']); assert.equal(fx[0], mine[0]); assert.deepEqual(pile(mine, []).fx, mine);
  const many = Array.from({ length: MANY }, () => effect('flou')), r = pile(many, [{ fx: [effect('trame')] }]); assert.ok(r.full); assert.equal(r.fx.length, MANY); assert.ok(!pile(many, [{ fx: [effect('flou')] }]).full);
});
test('une image dans son cadre', () => {
  // a box of 2 by 1, a square picture
  let f = lies(0, 2, 1, 1); assert.deepEqual([f.w, f.h], [2, 1]); near(f.crop[3] - f.crop[1], .5, 'la moitié de la hauteur'); assert.deepEqual([f.crop[0], f.crop[2]], [0, 1]); f = lies(0, 1, 2, 1, [.2, 0, .6, 1]); near(f.crop[2] - f.crop[0], .2, 'dans ce qui est gardé'); near((f.crop[0] + f.crop[2]) / 2, .4, 'au milieu');
  f = lies(1, 2, 1, 1); assert.deepEqual([f.w, f.h], [1, 1]); f = lies(2, 2, 1, 1); assert.deepEqual([f.w, f.h, f.crop], [2, 1, [0, 0, 1, 1]]); assert.deepEqual(lies(3, 2, 1, 1, null, .5, .5).tiles, [4, 2]); for (const i of FITS.keys()) { const g = lies(i, 1.5, 1, 1.5, null, 1.5, 1); near(g.w, 1.5, 'sans l’étirer, rien ne change'); near(g.h, 1, 'ni en hauteur'); assert.deepEqual(g.crop, [0, 0, 1, 1]); }
});
test('le cadre est gardé dans le projet', () => {
  const l = layer('image', { media: 'a', fit: 3 }); assert.ok(boxed(l)); l.p.lx = 2; const q = clean(JSON.parse(JSON.stringify(project('a', [scene('s', [l, layer('image', { media: 'b' })])])))).scenes[0].layers; assert.deepEqual([q[0].fit, q[0].p.lx, 'fit' in q[1], boxed(q[1])], [3, 2, false, false]); assert.equal(clean({ scenes: [{ layers: [{ type: 'image', fit: 9, p: { lx: 99 } }] }] }).scenes[0].layers[0].p.lx, 8);
  const n = replaced(l, 'video', 'c'); assert.deepEqual([n.fit, n.p.lx], [3, 2]);
});
