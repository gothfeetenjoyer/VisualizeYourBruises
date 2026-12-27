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
// a small machine of the tests' own: which sixteenths each sound plays, round and round, [sixteenth, note] for the acid
function song({ kick = [], bass = [], acid = [], hat = [], steps = 64, bars = 12, bpm = 170 }) {
  const rate = 44100, st = 60 / bpm / 4, out = new Float32Array(Math.round(bars * 16 * st * rate)); let seed = 7, bp = 0, bl = 0, ap = 0, f1 = 0, f2 = 0, hp = 0;
  const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; }, since = (k, q) => { for (let b = 0; b < 8 && b <= k; b++) if (kick.includes((k - b) % steps)) return b * st + q; return 9; };
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, k = Math.floor(t / st), q = t - k * st, on = since(k, q), stop = Math.min(1, (st - q) * 400), r = noise(), a = acid.find(([x]) => x === k % steps); let v = 0; hp = r - hp * .4;
    if (on < 1) v += Math.tanh(4.2 * Math.sin(2 * Math.PI * (48 * on + (1 - Math.exp(-on * 34)) * 5.2))) * Math.exp(-on * 7.5) * .62 + noise() * Math.exp(-on * 500) * .35;
    if (bass.includes(k % steps)) { bp += 49 / rate; bl += ((bp % 1) * 2 - 1 - bl) * .07 * Math.exp(-q * 9); v += bl * .75 * Math.exp(-q * 5) * stop; }
    if (hat.includes(k % steps)) v += hp * .13 * Math.exp(-q * 30);
    if (a) { ap += 196 * 2 ** (a[1] / 12) / rate; const cut = .05 + .32 * Math.exp(-q * 16); f1 += cut * ((ap % 1 < .5 ? 1 : -1) - f1 + .74 * (f1 - f2)); f2 += cut * (f1 - f2); v += f2 * .3 * Math.exp(-q * 4) * stop; }
    out[i] = Math.tanh(v) * .8;
  }
  // of each sound: how many starts there are after the first 2 s, how many were heard within 50 ms, how many were said and are not there
  const ev = hear({ sound: out, loops: 1 }).ev; return (kind, list) => { const real = [], heard = ev.filter((e) => e.kind === kind && e.t > 2).map((e) => e.t), there = (t, l) => l.some((x) => Math.abs(t - x) < .05); for (let k = Math.ceil(2 / st); k < bars * 16; k++) if (list.includes(k % steps)) real.push(k * st); return { all: real.length, found: real.filter((t) => there(t, heard)).length, wrong: heard.filter((t) => !there(t, real)).length }; };
}
const BEATS = Array.from({ length: 16 }, (_, i) => i * 4), OFF = BEATS.map((k) => k + 2), ROLL = Array.from({ length: 64 }, (_, i) => i).filter((k) => k % 4);
const LINE = [0, 16, 32, 48].flatMap((b) => [[0, 0], [2, 3], [3, 0], [5, 7], [6, 5], [8, 0], [10, 3], [11, 10], [13, 7], [14, 3]].map(([k, n]) => [b + k, n])), PLAYED = LINE.map(([k]) => k);
test('les kicks ajoutés entre les temps', () => { const kick = [...BEATS, 46, 61, 63], h = song({ kick, bass: ROLL, acid: LINE, hat: OFF })('kick', kick); assert.ok(h.found >= h.all * .85, `${h.found} kicks sur ${h.all}`); assert.ok(h.wrong <= 3, `${h.wrong} kicks en trop`); });
test('l’acide n’est pas une basse, la basse n’est pas un acide', () => {
  const a = song({ kick: BEATS, acid: LINE }), b = song({ kick: BEATS, bass: OFF }), h = a('acid', PLAYED), n = b('bass', OFF); assert.ok(h.found >= h.all * .9, `${h.found} notes d’acide sur ${h.all}`); assert.ok(n.found >= n.all * .9, `${n.found} basses sur ${n.all}`);
  assert.ok(a('bass', []).wrong <= 3, `${a('bass', []).wrong} basses dans l’acide`); assert.ok(b('acid', []).wrong <= 3, `${b('acid', []).wrong} acides dans la basse`); assert.ok(a('kick', BEATS).wrong <= 3, `${a('kick', BEATS).wrong} kicks dans l’acide`);
});
test('le kick coupé, une note qui part toute seule n’est pas un kick', () => { // as in the player's sets: a pause at the end of the phrase, the bass or the acid alone out of the silence (version 1.3 heard 5, 1 and 9 kicks too many)
  const kick = BEATS.filter((k) => k < 44), alone = [44, 48, 51, 56, 58, 62], tune = LINE.filter(([k]) => k < 44);
  for (const [name, most, parts] of [['acide', 3, { bass: ROLL.filter((k) => k < 44), acid: [...tune, ...alone.map((k, i) => [k, [0, 7, 3, 12, 0, 5][i]])] }], ['basse', 1, { acid: tune, bass: [...ROLL.filter((k) => k < 44), ...alone] }], ['les deux', 7, { acid: [...tune, ...alone.map((k) => [k, 0])], bass: [...ROLL.filter((k) => k < 44), ...alone] }]]) {
    const h = song({ kick, hat: OFF.filter((k) => k < 44), ...parts })('kick', kick); assert.ok(h.found >= h.all - 1, `${name} : ${h.found} kicks sur ${h.all}`); assert.ok(h.wrong <= most, `${name} : ${h.wrong} kicks en trop`);
  }
});
test('une batterie douce sous des nappes', () => { // LILY, not a techno: a round kick without a click, a brush, chords that hold
  const rate = 44100, st = 60 / 84 / 4, out = new Float32Array(24 * rate), kicks = [], brush = []; let seed = 3, b = 0; const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; }; for (let k = 0; k * st < 23.5; k++) if ([0, 7, 10].includes(k % 16)) kicks.push(k * st); else if (k % 16 === 4 || k % 16 === 12) brush.push(k * st);
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, on = (l) => { let q = 9; for (const x of l) if (x <= t) q = t - x; return q; }, k = on(kicks), c = on(brush); let v = 0; b += (noise() - b) * .3;
    for (const n of [0, 3, 7, 12]) v += Math.sin(2 * Math.PI * 220 * 2 ** (n / 12) * t + n) * .035 * (1 + .3 * Math.sin(t * .7 + n)); if (k < 2) v += Math.sin(2 * Math.PI * (52 * k + (1 - Math.exp(-k * 30)) * .7)) * (1 - Math.exp(-k * 600)) * Math.exp(-k * 7) * .4; if (c < 1) v += b * (1 - Math.exp(-c * 300)) * Math.exp(-c * 14) * .3; out[i] = v;
  }
  const h = hear({ sound: out, loops: 1 }).of('kick').filter((t) => t > 2), real = kicks.filter((t) => t > 2), found = real.filter((t) => near(h, t) < .05).length, wrong = h.filter((t) => near(real, t) > .05).length;
  assert.ok(found >= real.length * .85, `${found} kicks sur ${real.length}`); assert.ok(wrong <= 3, `${wrong} kicks en trop`);
});
test('le souffle de l’entrée ne déclenche rien', () => { const h = hear({ gain: 0, noise: .0006 }); assert.equal(h.ev.length, 0); });
test('le retard entre deux écoutes du même son', () => {
  const at = Math.round(5 * 44100), loud = (from) => Float32Array.from(new Loud(44100).run(SOUND.subarray(from, from + 44100)).slice(0, 650)), a = loud(at); assert.equal(a.length, 650);
  for (const ms of [0, 16, 90, 140]) assert.equal(later(a, loud(at - Math.round(ms * 44.1))), ms); assert.equal(later(loud(at), loud(at + 882)), -20);
  const hole = loud(at - 1323); hole.fill(0, 300, 340); assert.equal(later(a, hole), 30); // the computer stumbled
  assert.equal(later(a, new Float32Array(650)), null); assert.equal(later(a, Float32Array.from(a, () => Math.random())), null);
});
