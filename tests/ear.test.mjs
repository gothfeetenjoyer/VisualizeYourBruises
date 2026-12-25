// The ear on sound made here: tempo, kicks, volume, silence, the drop. node --test 'tests/*.test.mjs'
import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_BEATS, DEMO_BPM, demo } from '../js/audio/demo.js';
import { Ear } from '../js/audio/ear.js';

const SOUND = demo(44100);
// what the ear says of the demo played `loops` times; at another rate the same sound is faster or slower
function hear({ rate = 44100, loops = 2, gain = 1, noise = 0, sound = SOUND } = {}) {
  const ear = new Ear(rate), block = new Float32Array(128), ev = []; let last;
  for (let i = 0; i < sound.length * loops; i += 128) { for (let k = 0; k < 128; k++) block[k] = sound[(i + k) % sound.length] * gain + (Math.random() - .5) * noise; ear.push(block, (f) => { ev.push(...f.ev); last = f; }); }
  const beat = 60 / (DEMO_BPM * rate / 44100), of = (kind) => ev.filter((e) => e.kind === kind).map((e) => e.t); return { ev, of, last, beat, bpm: DEMO_BPM * rate / 44100, end: sound.length * loops / rate };
}
const near = (list, t) => Math.min(...list.map((x) => Math.abs(x - t)));

for (const rate of [38000, 44100, 48000, 53000]) test(`tempo et kicks à ${Math.round(DEMO_BPM * rate / 44100)} BPM`, () => {
  const h = hear({ rate }), kicks = h.of('kick'), real = []; for (let b = 8; b < DEMO_BEATS * 2; b++) if (b % DEMO_BEATS < 28) real.push(b * h.beat);
  assert.ok(Math.abs(h.last.bpm - h.bpm) < .8, `entend ${h.last.bpm}`);
  const missed = real.filter((t) => near(kicks, t + .008) > .02).length, extra = kicks.filter((t) => t > 8 * h.beat && near(real, t - .008) > .03).length;
  assert.ok(missed <= 1, `${missed} kicks manqués sur ${real.length}`); assert.ok(extra <= 2, `${extra} kicks en trop`);
});
test('le volume de la carte son ne change rien', () => { for (const gain of [.04, .3, 1.2]) { const h = hear({ gain }); assert.ok(Math.abs(h.last.bpm - DEMO_BPM) < .8); assert.ok(Math.abs(h.of('kick').length - 56) <= 3, `${h.of('kick').length} kicks à ${gain}`); } });
test('le retour du kick est un drop', () => { const h = hear({ loops: 3 }), d = h.of('drop').filter((t) => t > 10); assert.equal(d.length, 2); d.forEach((t, i) => assert.ok(Math.abs(t - (i + 1) * DEMO_BEATS * h.beat) < .06, `à ${t}`)); });
test('le souffle de l’entrée ne déclenche rien', () => { const h = hear({ gain: 0, noise: .0006 }); assert.equal(h.ev.length, 0); });
