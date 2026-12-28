// The second ear, for trap, rap and songs: the trap demo, what is heard in it; and that choosing it changes nothing to the first one.
import assert from 'node:assert/strict';
import test from 'node:test';
import { demo as hardtek } from '../js/audio/demo.js';
import { Ear } from '../js/audio/ear.js';
import { MODES, names } from '../js/audio/modes.js';
import { how } from '../js/audio/songs.js';
import { BEATS, BPM, demo, mime } from '../js/audio/trap.js';
import { SRC } from '../js/audio/wires.js';

const beat = 60 / BPM, SOUND = demo(44100);
function hear(sound, how, loops = 1) { const ear = new Ear(44100, 128, how), block = new Float32Array(128), ev = [], lv = []; let last; for (let i = 0; i + 128 <= sound.length * loops; i += 128) { for (let k = 0; k < 128; k++) block[k] = sound[(i + k) % sound.length] * .6; ear.push(block, (f) => { ev.push(...f.ev); lv.push([f.t / beat, f.lv[0]]); last = f; }); } return { ev, lv, last }; }
const H = hear(SOUND, how, 3), end = 3 * BEATS * beat, real = []; mime(8 * beat, end - .2, real);
const score = (kind) => { const T = real.filter((e) => e.kind === kind).map((e) => e.t), L = H.ev.filter((e) => e.kind === kind && e.t > 7.9 * beat && e.t < end - .2).map((e) => e.t), near = (l, t) => l.some((x) => Math.abs(x - t) < .05); return { all: T.length, found: T.filter((t) => near(L, t)).length / T.length, right: L.filter((t) => near(T, t)).length / L.length }; };

test('la démo trap : le kick, la 808, la snare, les charleys', () => {
  for (const [kind, found, right] of [['kick', .9, .9], ['bass', .3, .7], ['clap', .9, .9], ['air', .9, .9]]) { const s = score(kind); assert.ok(s.found >= found && s.right >= right, `${kind} : ${JSON.stringify(s)}`); }
});
// an 808 that starts with the kick is a kick for both ears: what moves the picture is how loud it is told to be, as long as it lasts
test('la 808 porte l’image tant qu’elle dure', () => { const mean = (l, a, b) => { const x = l.filter(([t]) => t > BEATS + a && t < BEATS + b); return x.reduce((s, [, v]) => s + v, 0) / x.length; }, first = hear(SOUND, undefined, 2).lv; for (const [a, b] of [[1, 2], [8, 12], [28.3, 31.5]]) { const v = mean(H.lv, a, b); assert.ok(v > .55, `808 à ${v} de ${a} à ${b}`); assert.ok(v > mean(first, a, b) + .2); } });
test('le tempo d’un morceau lent', () => { const r = H.last.bpm / BPM; assert.ok([.5, 1].some((x) => Math.abs(r / x - 1) < .01), `entend ${H.last.bpm}`); });
test('les deux oreilles vivent côte à côte', () => { const s = hardtek(44100), a = hear(s).ev; hear(SOUND, how); assert.deepEqual(hear(s).ev, a); assert.ok(a.filter((e) => e.kind === 'kick').length > 24); });
test('les noms des sons suivent le mode', () => { names('trap'); assert.deepEqual([SRC.bass.name, SRC.acid.name, SRC.clap.name], ['808', 'mélodie', 'snare']); names('techno'); assert.deepEqual([SRC.bass.name, SRC.acid.name, SRC.clap.name], ['basse', 'acide', 'clap']); assert.deepEqual(Object.values(MODES).map((m) => m.loop.BPM), [165, 140]); });
