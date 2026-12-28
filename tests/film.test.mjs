// A video made in advance: what the ear is told of a whole piece, and the MP4 written, then read. node --test 'tests/*.test.mjs'
import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_BPM, demo } from '../js/audio/demo.js';
import { Ear } from '../js/audio/ear.js';
import { score } from '../js/audio/score.js';
import { Mp4, readMp4 } from '../js/mp4.js';

const RATE = 48000, once = demo(RATE), pcm = new Float32Array(once.length * 2); pcm.set(once); pcm.set(once, once.length);
const sigs = await score(new Ear(RATE, 128), [pcm, pcm], { rate: RATE, fps: 30 }), per = 60 / DEMO_BPM;
test('une image après l’autre, du début à la fin', () => {
  assert.equal(sigs.length, Math.round(pcm.length / RATE * 30)); sigs.forEach((s, i) => { assert.equal(s.t, i / 30); if (i) assert.ok(s.beat >= sigs[i - 1].beat, `le temps recule à ${s.t}`); });
  const off = sigs.map((s) => s.beat - s.t / per), d = off.map((o) => Math.abs(o - Math.round(o))); assert.ok(Math.max(...d) < .12, `temps décalé de ${Math.max(...d)}`); assert.ok(sigs[0].beat >= 0);
});
test('chaque kick sur son image', () => {
  const on = sigs.flatMap((s) => s.hits.filter((h) => h.kind === 'kick').map(() => s.t)), off = on.map((t) => t - Math.round(t / per * 4) * per / 4); assert.ok(on.length > 50, `${on.length} kicks`); assert.ok(off.every((o) => o > -.005 && o < .05), `${Math.min(...off)} à ${Math.max(...off)}`);
});
test('arrêté en route', async () => { let n = 0; assert.equal(await score(new Ear(RATE, 128), [pcm], { rate: RATE, fps: 30, rest: async () => ++n < 2 }), null); });
test('un MP4 écrit puis lu', async () => {
  const m = new Mp4({ w: 640, h: 360, fps: 30, rate: RATE }), sps = Uint8Array.from([1, 100, 0, 31, 255, 225, 0, 0]), piece = (kind, i, n, t, dur) => ({ type: kind, byteLength: n, timestamp: t, duration: dur, copyTo: (b) => b.fill(i) });
  // B pictures: shown in another order than they are written
  const order = [0, 2, 1, 3, 5, 4]; order.forEach((k, i) => { m.add('video', piece(i === 0 ? 'key' : 'delta', i + 1, 10 + i, Math.round(k * 1e6 / 30), 33333), i ? undefined : { decoderConfig: { codec: 'avc1.64001f', description: sps } }); m.add('audio', piece('key', 99, 7, i * 20000, 20000), i ? undefined : { decoderConfig: { codec: 'opus', sampleRate: RATE, numberOfChannels: 2 } }); });
  const blob = m.done(), r = await readMp4(blob); assert.equal(r.list.length, 6); const all = new Uint8Array(await blob.arrayBuffer());
  r.list.forEach((s, i) => { assert.equal(s.size, 10 + i); assert.ok(all.subarray(s.at, s.at + s.size).every((b) => b === i + 1), 'à sa place'); assert.ok(Math.abs(s.t - order[i] / 30) < .002, `${s.t}`); }); assert.equal(await readMp4(new Blob([new Uint8Array(500)])), null);
});
