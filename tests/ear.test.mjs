// The ear on sound made here: tempo, kicks, volume, silence, the drop. node --test 'tests/*.test.mjs'
import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_BEATS, DEMO_BPM, demo } from '../js/audio/demo.js';
import { Ear, LEVELS } from '../js/audio/ear.js';
import { Loud, later } from '../js/audio/lag.js';

const SOUND = demo(44100);
// what the ear says of the demo played `loops` times; at another rate the same sound is faster or slower
function hear({ rate = 44100, loops = 2, gain = 1, noise = 0, sound = SOUND } = {}) {
  const ear = new Ear(rate), block = new Float32Array(128), ev = [], lv = []; let last;
  for (let i = 0; i < sound.length * loops; i += 128) { for (let k = 0; k < 128; k++) block[k] = sound[(i + k) % sound.length] * gain + (Math.random() - .5) * noise; ear.push(block, (f) => { ev.push(...f.ev); lv.push([f.t, ...f.lv]); last = f; }); }
  const beat = 60 / (DEMO_BPM * rate / 44100), of = (kind) => ev.filter((e) => e.kind === kind).map((e) => e.t); return { ev, of, lv, last, beat, bpm: DEMO_BPM * rate / 44100, end: sound.length * loops / rate };
}
const near = (list, t) => Math.min(...list.map((x) => Math.abs(x - t)));

for (const rate of [38000, 44100, 48000, 53000]) test(`tempo et kicks à ${Math.round(DEMO_BPM * rate / 44100)} BPM`, () => {
  const h = hear({ rate }), kicks = h.of('kick'), real = []; for (let b = 8; b < DEMO_BEATS * 2; b++) if (b % DEMO_BEATS < 28) real.push(b * h.beat);
  assert.ok(Math.abs(h.last.bpm - h.bpm) < .8, `entend ${h.last.bpm}`);
  const missed = real.filter((t) => near(kicks, t + .008) > .02).length, extra = kicks.filter((t) => t > 8 * h.beat && near(real, t - .008) > .03).length;
  assert.ok(missed <= 1, `${missed} kicks manqués sur ${real.length}`); assert.ok(extra <= 2, `${extra} kicks en trop`);
});
test('chaque son à sa place', () => {
  const h = hear(), at = (t) => (t / h.beat) % DEMO_BEATS, pause = (t) => at(t) > 28.6 && at(t) < 31.8, later = (t) => t > 8 * h.beat, mean = (k, when) => { const l = h.lv.filter(([t]) => later(t) && when(t)); return l.reduce((s, f) => s + f[1 + LEVELS.indexOf(k)], 0) / l.length; };
  const found = (kind, beats) => { const real = beats.filter((b) => b >= 8 && b % DEMO_BEATS < 28).map((b) => b * h.beat), heard = h.of(kind).filter((t) => later(t) && !pause(t)); return [real.filter((t) => near(heard, t) < .025).length / real.length, heard.filter((t) => near(real, t) < .025).length / heard.length]; };
  const every = (from, by) => Array.from({ length: DEMO_BEATS * 2 / by }, (_, i) => from + i * by), [clap, sure] = found('clap', every(1, 2)), [hat] = found('air', every(.5, 1));
  assert.ok(clap > .9 && sure > .7, `claps ${clap}, justes ${sure}`); assert.ok(hat > .9, `charleys ${hat}`);
  assert.ok(h.of('kick').filter((t) => later(t) && pause(t)).length <= 1, 'des kicks dans la pause'); assert.ok(mean('acid', pause) > .2, `acide dans la pause ${mean('acid', pause)}`); assert.ok(mean('bass', pause) < .12, `basse dans la pause ${mean('bass', pause)}`); assert.ok(mean('voice', () => true) < .12, `voix ${mean('voice', () => true)}`);
});
test('la sensibilité', () => { const count = (acid) => { const ear = new Ear(44100), block = new Float32Array(128); let n = 0; ear.setSens({ acid }); for (let i = 0; i < SOUND.length; i += 128) { block.set(SOUND.subarray(i, i + 128)); ear.push(block, (f) => { n += f.ev.filter((e) => e.kind === 'acid').length; }); } return n; }, [low, mid, high] = [.1, .5, .9].map(count); assert.ok(low < mid && mid < high, `${low} ${mid} ${high}`); });
test('le volume de la carte son ne change rien', () => { for (const gain of [.04, .3, 1.2]) { const h = hear({ gain }); assert.ok(Math.abs(h.last.bpm - DEMO_BPM) < .8); assert.ok(Math.abs(h.of('kick').length - 56) <= 3, `${h.of('kick').length} kicks à ${gain}`); } });
test('le retour du kick est un drop', () => { const h = hear({ loops: 3 }), d = h.of('drop').filter((t) => t > 10); assert.equal(d.length, 2); d.forEach((t, i) => assert.ok(Math.abs(t - (i + 1) * DEMO_BEATS * h.beat) < .06, `à ${t}`)); });
test('le premier kick au retour', () => { for (const gain of [.1, .5, 1]) { const h = hear({ loops: 4, gain }), kicks = h.of('kick'); for (let n = 1; n < 4; n++) { const t = n * DEMO_BEATS * h.beat; assert.ok(near(kicks, t + .008) < .025, `retour ${n} raté à ${gain}`); } } });
test('le souffle de l’entrée ne déclenche rien', () => { const h = hear({ gain: 0, noise: .0006 }); assert.equal(h.ev.length, 0); });
test('le retard entre deux écoutes du même son', () => {
  const at = Math.round(5 * 44100), loud = (from) => Float32Array.from(new Loud(44100).run(SOUND.subarray(from, from + 44100)).slice(0, 650)), a = loud(at); assert.equal(a.length, 650);
  for (const ms of [0, 16, 90, 140]) assert.equal(later(a, loud(at - Math.round(ms * 44.1))), ms); assert.equal(later(loud(at), loud(at + 882)), -20);
  const hole = loud(at - 1323); hole.fill(0, 300, 340); assert.equal(later(a, hole), 30); // the computer stumbled
  assert.equal(later(a, new Float32Array(650)), null); assert.equal(later(a, Float32Array.from(a, () => Math.random())), null);
});
