// What a setting pulled by a sound does, picture after picture. node --test 'tests/*.test.mjs'
import test from 'node:test';
import assert from 'node:assert/strict';
import { Wires, wire } from '../js/audio/wires.js';

// the setting at each picture, 60 a second, for kicks at these times
function follow(kicks, seconds, w = wire('kick', 1)) {
  const W = new Wires(), out = []; let q = 0;
  for (let n = 0; n < seconds * 60; n++) {
    const t = n / 60, hits = []; while (q < kicks.length && kicks[q] <= t) hits.push({ kind: 'kick', s: 1, t: kicks[q++] });
    W.begin({ t, dt: 1 / 60, hits, lv: [0, 0, 0, 0, 0, 0], beat: 0, kick: 0 }); out.push([t, W.pull('a', w)]);
  }
  return out;
}
const at = (o, a, b) => o.filter(([t]) => t >= a && t < b).map(([, v]) => v);

test('un kick : le réglage monte d’un coup, puis retombe à son rythme', () => {
  const o = follow([.5, 1.5], 2); assert.ok(Math.max(...at(o, .5, .52)) > .95); const v = at(o, .6, .61)[0]; assert.ok(v > .3 && v < .45, 'à 100 ms : ' + v); assert.ok(at(o, 1.4, 1.5).every((x) => x < .01));
});
test('KICK VAR : des kicks serrés se voient un par un', () => {
  const step = 60 / 174.5 / 4, ks = [.5, .5 + step, .5 + 2 * step, .5 + 3 * step, .5 + 4 * step], o = follow(ks, 2);
  for (let i = 1; i < 5; i++) { assert.ok(Math.max(...at(o, ks[i], ks[i] + .02)) > .95, `le ${i + 1}e monte`); if (i > 1) { const low = Math.min(...at(o, ks[i] - .04, ks[i])); assert.ok(low < .33, `avant le ${i + 1}e, retombé à ${low}`); } }
});
test('un kick sur deux reste un kick sur deux', () => {
  const o = follow([.5, 1, 1.5, 2], 2.5, wire('kick', 1, { every: 2 })), up = [.5, 1, 1.5, 2].map((k) => Math.max(...at(o, k, k + .02)) > .9); assert.deepEqual(up, [true, false, true, false]);
});
