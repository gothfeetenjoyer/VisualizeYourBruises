// MIDI without a port: the notes and the clock of any machine, and an FM-1 running TAWA followed from its answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Notes } from '../js/audio/notes.js';
import { Fm1, acidOf, bassOf, endOf, isAnswer, pack, unpack } from '../js/audio/fm1.js';

const on = (ch, n, v = 100) => [0x90 | ch - 1, n, v], off = (ch, n) => [0x80 | ch - 1, n, 0], kinds = (f) => f.ev.map((e) => e.kind);

test('notes: the drums of channel 10, a bass, a melody', () => {
  const N = new Notes(); N.take(on(10, 36), 1); N.take(on(10, 42), 1); N.take(on(10, 39), 1); N.take(on(1, 33), 1); N.take(on(2, 60), 1); const f = N.frame(1.01);
  assert.deepEqual(kinds(f).filter((k) => !['volume', 'mine'].includes(k)), ['kick', 'air', 'clap', 'bass', 'acid']); assert.ok(f.lv[0] > .8 && f.lv[5] > .8 && f.lv[2] > .7 && f.lv[3] > .8 && f.on); assert.deepEqual(kinds(N.frame(1.02)), []);
});
test('notes: what was taught wins, a note before its channel', () => {
  const N = new Notes({ '1:60': 'kick', '1:*': 'voice' }); N.take(on(1, 60), 1); N.take(on(1, 62), 1.1); assert.deepEqual(kinds(N.frame(1.2)).filter((k) => k !== 'volume' && k !== 'mine'), ['kick', 'voice']);
});
test('notes: a held note stays, a note let go falls, a drum falls by itself', () => {
  const N = new Notes(); N.take(on(1, 33), 0); N.take(on(10, 42), 0); let f = N.frame(.4); assert.ok(f.lv[0] > .55, 'held ' + f.lv[0]); assert.ok(f.lv[2] < .05, 'hat ' + f.lv[2]); N.take(off(1, 33), .4); f = N.frame(.8); assert.ok(f.lv[0] < .06, 'let go ' + f.lv[0]);
  N.take(on(1, 33, 0), 1); assert.deepEqual(kinds(N.frame(1)), [], 'a note on at zero is a note off');
});
test('notes: a chord is one start', () => { const N = new Notes(); for (const n of [60, 64, 67]) N.take(on(2, n), 1 + n / 1e5); assert.equal(kinds(N.frame(1.1)).filter((k) => k === 'acid').length, 1); });
test('clock: the tempo and the beat, whatever each tick does', () => {
  const N = new Notes(), per = 60 / 174 / 24; N.take([0xfa], 0); let r = 7; const jitter = () => ((r = (r * 16807) % 2147483647) / 2147483647 - .5) * .004;
  for (let i = 0; i < 24 * 16; i++) N.take([0xf8], i * per + jitter()); const t = 24 * 16 * per, f = N.frame(t); assert.ok(Math.abs(f.bpm - 174) < .6, 'tempo ' + f.bpm); assert.equal(f.sure, 1); assert.ok(Math.abs(f.beat - 16) < .03, 'beat ' + f.beat);
});
test('clock: a song pointer and a new start', () => { const N = new Notes(), per = .02; N.take([0xf2, 16, 0], 0); N.take([0xfb], 0); for (let i = 0; i < 24; i++) N.take([0xf8], i * per); assert.ok(Math.abs(N.frame(23 * per).beat - (4 + 23 / 24)) < .02); N.take([0xfa], 1); for (let i = 0; i < 24; i++) N.take([0xf8], 1 + i * per); assert.ok(Math.abs(N.frame(1 + 23 * per).beat - 23 / 24) < .02); });
test('no clock: the tempo of the kicks', () => { const N = new Notes(); for (let i = 0; i < 12; i++) N.take(on(10, 36), i * 60 / 172); const f = N.frame(11 * 60 / 172); assert.ok(Math.abs(f.bpm - 172) < .5, 'tempo ' + f.bpm); assert.ok(Math.abs(f.beat - Math.round(f.beat)) < .02); assert.equal(new Notes().frame(1).sure, 0); });

// ---- an FM-1 running TAWA: 20 seconds of its simulator (tests/fm1.json), asked as the page does
await import('./fake-fm1.js');
const data = JSON.parse(readFileSync(new URL('fm1.json', import.meta.url), 'utf8'));
test('FM-1: what its generator writes, note for note', () => {
  const same = (l) => l.map(Number).join('');
  for (const l of data.written) { const [seed, take, energy, style, bass, len, on, slid] = l.split(' '), e = Math.fround(+energy * Math.fround(.01)), A = acidOf((+seed ^ Math.imul(+take, 0x7f4b)) >>> 0, e); assert.equal(same(bassOf((+seed ^ Math.imul(+take, 0x9e37)) >>> 0, e, +style)), bass); assert.deepEqual([A.len, same(A.on), same(A.slid)], [+len, on, slid]); }
});
test('FM-1: bytes packed for SysEx, and back', () => { const b = Array.from({ length: 41 }, (_, i) => i * 37 & 255); assert.ok(pack(b).every((x) => x < 128)); assert.deepEqual(unpack(pack(b)), b); assert.ok(isAnswer([0xf0, 0x7d, 0x43, 0x48, 0x4d, 0, 0, 0xf7])); assert.ok(!isAnswer([0xf0, 0x7d, 0x41, 0x4e, 0x50, 0, 0, 0xf7])); });
test('FM-1: a kick variation is due where TAWA puts it', () => { for (const seed of [1, 4242, 65535]) for (let bar = 0; bar < 32; bar++) { const e = endOf(seed, bar, bar % 4); assert.equal(!!e, bar % 2 === 1); if (e) assert.ok(e[0] === 0 && e.every((x, i) => x < 48 && (!i || x > e[i - 1]))); } });
test('FM-1: followed by its answers alone', () => {
  let ms = 0; const answer = globalThis.fakeFm1(data, () => ms), fm = new Fm1(), heard = []; let ups = 0, was = 0;
  for (let n = 0; ms < 19800; n++, ms = n * 13) { const ask = (q) => { const d = answer(q); assert.ok(fm.take(d, ms / 1000)); }; ask(Fm1.ask(fm.w)); if (n % 24 === 1) ask(Fm1.NOW); if (n % 108 === 1) ask(Fm1.KIT); heard.push(...fm.events.splice(0)); if (fm.loud > was + .2) ups++; was = fm.loud; }
  assert.equal(fm.bpm, data.tempo); assert.ok(fm.playing && ups > 20, 'its volume moves');
  for (const [kind, least, right] of [['kick', 97, 92], ['bass', 96, 92], ['acid', 91, 92], ['air', 95, 95], ['clap', 96, 96]]) {
    const all = data.truth[kind], T = all.filter(([t, plain]) => plain && t > 1500 && t < 19600), E = heard.filter((e) => e.kind === kind && e.t > 1.4 && e.t < 19.7).map((e) => e.t * 1000), found = 100 * T.filter(([t]) => E.some((x) => Math.abs(x - t) < 30)).length / T.length, ok = 100 * E.filter((x) => all.some(([t]) => Math.abs(x - t) < 30)).length / E.length;
    assert.ok(found >= least && ok >= right, `${kind} : ${found.toFixed(1)} % trouvés, ${ok.toFixed(1)} % justes`);
  }
  const late = heard.filter((e) => e.kind === 'kick' && e.t > 1.4).map((e) => { const at = e.t * 1000, near = data.truth.kick.map(([t]) => at - t); return near.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a)); }).sort((a, b) => a - b); assert.ok(Math.abs(late[late.length >> 1]) < 12, 'told where it is : ' + late[late.length >> 1]);
});
