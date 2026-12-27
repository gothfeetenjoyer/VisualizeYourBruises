// What an FM-1 running TAWA plays, asked by MIDI: no sound is needed. Its firmware answers three questions (SysEx, set_sysex and edx_status in its
// app/ui/main.c). STATUS: how loud what leaves it is, a column for each 15th of a step (about 6 ms: lows, mids, highs, peak), and where the pattern
// is. KIT: the drums as they are written. NOW: its track, and whether a drop is being built.
// A small network tells from the columns, and from what is written, which sound starts. Pure arithmetic: no MIDI port in here.
import { SPREAD, USUAL, WEIGHTS } from './fm1-tables.js';

// how sure it must be, and the least number of columns between two starts
const SURE = [.8, .6, .6, .6, .7], GAP = [5, 7, 7, 5, 7];
const HEAD = [0xf0, 0x7d, 0x43, 0x48], STATUS = 0x0d, NOW = 0x32, KIT = 0x39;
export const TOLD = ['kick', 'bass', 'acid', 'air', 'clap'];
export const AHEAD = 3, WIDE = 24, STEP = 15; // columns after the one judged, columns up to it, columns in a step
const NEAR = [-3, 4], KEPT = 64, FLAGS = 20, FEATURES = (WIDE + AHEAD) * 4 + 8 + (NEAR[1] - NEAR[0] + 1) + FLAGS;

// 7 bytes in 8, their high bits first
export const pack = (b) => { const o = []; for (let i = 0; i < b.length; i += 7) { const g = b.slice(i, i + 7); o.push(g.reduce((a, x, j) => a | (x >> 7) << j, 0), ...g.map((x) => x & 127)); } return o; };
export const unpack = (s) => { const o = []; for (let i = 0; i < s.length; i += 8) for (let j = 1; j < 8 && i + j < s.length; j++) o.push(s[i + j] | (s[i] >> (j - 1) & 1) << 7); return o; };
const frame = (cmd, data = []) => [...HEAD, cmd, ...pack(data), 0xf7];
export const isAnswer = (d) => d.length > 6 && HEAD.every((x, i) => d[i] === x) && [STATUS, NOW, KIT].some((c) => d[4] === (c | 0x40));

const u16 = (d, i) => d[i] | d[i + 1] << 8, u32 = (d, i) => (u16(d, i) | u16(d, i + 2) << 16) >>> 0;
const sig = (x) => 1 / (1 + Math.exp(-x)), clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
// one byte a weight, each table with its scale
const table = ({ scale, data }) => Float32Array.from(atob(data), (c) => (c.charCodeAt(0) << 24 >> 24) * scale);

// ---- what it writes from a seed: tf_gen_bass and tf_gen_acid of its app/dsp/teuf.c, dice for dice. Only where a note starts is kept here, 32 steps of 0 or 1
const dice = (seed, salt) => { let x = Math.imul(seed, 2654435761) ^ Math.imul(salt, 0x85ebca6b); x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; let s = x >>> 0 || 0x9e3779b9; const roll = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s >>> 0; }; return { roll, part: () => (roll() >>> 8) / 16777216 }; };
export function bassOf(seed, energy, style) {
  const { roll, part } = dice(seed, 0xba55), e = Math.fround(energy), under = (x) => e < Math.fround(x); if (style === 0 || style > 4) style = under(.3) ? 2 : under(.6) ? (roll() & 1 ? 3 : 4) : under(.75) && part() < .3 ? 3 : 1;
  const shape = [0, 14, 4, 12, 10][style], turn = roll() % 4; roll(); return Array.from({ length: 32 }, (_, i) => (i > 29 && turn === 2 ? 0 : shape >> (i & 3) & 1));
}
export function acidOf(seed, e) {
  const { roll, part } = dice(seed, 0xac1d), len = [16, 16, 16, 16, 32, 12, 14, 15][roll() & 7], motif = len % 8 === 0 && part() < .6 ? 8 : 4, on = [], slid = [], note = () => { if (part() >= .58) roll(); };
  for (let i = 0; i < 32; i++) {
    if (i < motif) { on[i] = !i || part() < .5 + .38 * e; part(); slid[i] = part() < .14 + .1 * e; if (i) note(); }
    else { on[i] = on[i % motif]; slid[i] = slid[i % motif]; if (part() < .22) note(); if (part() < .1 && i % 4) on[i] = !on[i]; }
  }
  return { len, on, slid };
}
// where they start over four bars: the bass 0 or 1; the acid 0, 1 or 2, slid into from the step before. Two tracks of the firmware are not made from a seed
const TRACKS = [null, { bass: 0x55555555, acid: 0xffffffff }, { bass: 0x10014001, acid: 0x16101911 }], bits = (m) => Array.from({ length: 32 }, (_, i) => m >>> i & 1);
function plan(b) {
  const seed = u16(b, 8), e = Math.fround(Math.min(100, b[1]) * Math.fround(.01)), T = TRACKS[b[14] >> 6], B = T && !b[12] ? bits(T.bass) : bassOf((seed ^ Math.imul(b[12], 0x9e37)) >>> 0, e, b[6] % 5), A = T && !b[11] ? { len: 32, on: bits(T.acid), slid: [] } : acidOf((seed ^ Math.imul(b[11], 0x7f4b)) >>> 0, e);
  return { bass: Array.from({ length: 64 }, (_, i) => B[i % 32]), acid: Array.from({ length: 64 }, (_, i) => { const k = i % A.len, q = (i + 63) % 64 % A.len; return A.on[k] ? (A.on[q] && A.slid[q] ? 2 : 1) : 0; }) };
}
// KICK VAR: the bars that can end a phrase in place of four to the floor (tf_kick_bar), where their kicks are in thirds of a step; which one is due is known
// (tf_kick_var), whether it is on is not told. By the kind of the track: the bass on every other step, rolling, on the offbeat, a tribal snare
const BAR = ['0 12 24 36 42 45', '0 12 24 33 42', '0 12 24 36 42', '0 9 18 24 33 42', '0 9 18 30 36 42', '0 12 18 24 30 36 39 42 45', '0 12 24 28 32 36 40 44', '0 12 24 36 45', '0 12 24 30 36 42', '0 12 24 36 39 42 45', '0 12 24 30 36 39 42 45', '0 12 24 36 39 45', '0 12 24 30 36 45'].map((l) => l.split(' ').map(Number));
const ENDS = [[0, 1, 7, 2, 3, 4, 5, 6], [2, 0, 2, 0, 8, 0, 9, 10], [2, 7, 2, 0, 8, 0, 9, 10], [7, 11, 7, 11, 12, 11, 9, 10]];
const kindOf = (bass, snare) => { if ((snare & 0x4848) === 0x4848) return 3; const n = [1, 2, 3].map((p) => [0, 1, 2, 3, 4, 5, 6, 7].filter((b) => bass[b * 4 + p]).length > 4); return n[0] && n[1] && n[2] ? 1 : n[1] && !n[0] ? 2 : 0; };
export const endOf = (seed, bar, kind) => { const b = bar & 15, h = dice(seed, 0x4b + (bar >> 4)).roll() >>> 8; return b & 1 ? BAR[ENDS[kind][b === 15 ? 6 + (h & 1) : b === 7 ? 4 + (h >> 1 & 1) : (h >>> 2) + (b >> 1) + (b >> 3) & 3]] : null; };
const layer = (x, w, b, n, relu = true) => { const o = Float32Array.from(b); for (let i = 0; i < x.length; i++) { const v = x[i]; if (v) for (let j = 0; j < n; j++) o[j] += v * w[i * n + j]; } if (relu) for (let j = 0; j < n; j++) if (o[j] < 0) o[j] = 0; return o; };

export class Fm1 {
  constructor() { this.p = WEIGHTS && Object.fromEntries(Object.entries(WEIGHTS).map(([k, w]) => [k, table(w)])); this.reset(); }
  reset() {
    this.w = 0; this.col = Array.from({ length: KEPT }, () => new Float32Array(4)); this.top = new Float32Array(4); this.mean = new Float32Array(4); this.start = 0; this.step = -1; this.playing = false; this.bpm = 0; this.drums = null;
    this.at = null; this.told = TOLD.map(() => ({ w: -99 })); this.level = new Float32Array(TOLD.length); this.build = 0; this.events = []; this.now = this.plan = this.next = null; this.org = 1; this.phrase = this.bar = 0; this.x = new Float32Array(FEATURES); this.env = new Float32Array(4); this.dip = new Float32Array(4);
  }

  /* ---------- what is asked, and what is answered ---------- */
  static ask(since) { return frame(STATUS, [1, 1, since & 255, since >>> 8 & 255, since >>> 16 & 255, since >>> 24]); }
  static NOW = frame(NOW); static KIT = frame(KIT);
  // an answer, heard at time t; true when it was one
  take(d, t) {
    if (!isAnswer(d)) return false; const code = d[5], b = unpack(Array.prototype.slice.call(d, 6, d.length - 1)); if (code) return true;
    if (d[4] === (STATUS | 0x40) && b[0] === 1 && b.length >= 32) this.status(b, t); else if (d[4] === (KIT | 0x40) && b.length >= 235) this.kit(b); else if (d[4] === (NOW | 0x40) && b.length >= 36) this.track(b, t); return true;
  }
  track(b, t) {
    const was = this.build, id = b.slice(1, 28).join(); if (this.now?.id !== id) { this.next = plan(b); if (!this.playing || !this.plan) this.plan = this.next; } this.now = { flags: b[7], seed: u16(b, 8), id, knobs: [b[1] / 100, b[2] / 100, b[3] / 100] }; this.build = b[33]; if (was === 2 && this.build === 0 && this.playing) this.events.push({ kind: 'drop', s: 1, t });
  }
  kit(b) {
    const len = b[2], bar = (d, n) => u16(b, 3 + 8 * d + 2 * n), whole = (d, half, all) => [0, 1, 2, 3].map((n) => bar(d, all ? n : half ? n & 1 : 0));
    this.drums = { kick: whole(0, len & 1, !(len & 5)), snare: whole(1, len & 2, len & 32), hat: whole(2, len & 8, len & 64), clap: whole(3, len & 16, len & 128), open: b.slice(195, 199) };
  }
  // what is written on this step of four bars, and on the one before
  written(s, out, o) {
    out.fill(0, o, o + FLAGS); const D = this.drums, P = this.plan, N = this.now; if (s < 0) return;
    if (D) for (const [m, at] of [[s, o], [s + 63 & 63, o + 9]]) { const n = m >> 4 & 3, k = m & 15, on = (l) => l[n] >> k & 1; out[at] = on(D.kick); out[at + 1] = on(D.snare) | on(D.clap); if (at === o) { out[o + 2] = on(D.hat); out[o + 3] = D.open[m >> 3 & 3] >> (m & 7) & 1; out[o + 4] = 1; } }
    if (P && N) { const b = N.flags & 2 ? 0 : 1, a = N.flags & 1 ? 0 : 1; out[o + 5] = b * P.bass[s]; out[o + 6] = a * (P.acid[s] === 1); out[o + 7] = a * (P.acid[s] === 2); out[o + 8] = 1; out[o + 11] = b * P.bass[s + 63 & 63]; out[o + 12] = a * !!P.acid[s + 63 & 63]; out[o + 13] = N.knobs[0]; out[o + 14] = a * N.knobs[1]; out[o + 15] = b * N.knobs[2]; }
  }
  // is a kick of KICK VAR due by this column, or could one of those of its key be; is a drop being built; is it a snare
  added(s, col, out, o) {
    const { plan: P, now: N, drums: D } = this; if (s < 0 || !P || !N || !D) return; const n = s >> 4, bar = this.phrase + ((this.step & 15) + (s - this.step + 96) % 64 - 32 >> 4), kind = kindOf(P.bass, D.snare[0]), x = (s & 15) * 3 + Math.round(col / 5), hit = (l) => l.includes(x);
    if (!(N.flags & 4) && D.kick.every((k) => k === 0x1111)) { const e = endOf(N.seed, bar, kind); if (bar >= 0 && e && hit(e)) out[o] = (bar & 7) === 7 ? 1 : (bar & 3) === 3 ? .8 : .6; }
    out[o + 1] = [4, 5, 6, 7].filter((v) => hit(BAR[ENDS[kind][v]])).length / 4; out[o + 2] = this.build === 2 ? 1 : 0; out[o + 3] = D.snare[n] >> (s & 15) & 1;
  }
  status(b, t) {
    const w = u32(b, 25), n = b[31], x10 = u16(b, 3) || 1700, playing = !!b[2], step = b[9] === 255 ? -1 : b[9], per = 441000 / x10 | 0; this.per = per / 44100; this.bpm = x10 / 10;
    let fresh = w - this.w; if (fresh < 0 || fresh > 4000 || !this.at) { this.w = w - n; fresh = n; this.at = null; this.step = -1; }
    // where the step playing began, in columns: known to a column or two after a few answers
    if (!playing || step < 0) this.step = -1;
    else if (this.step < 0) { this.start = w - 7; this.step = step; } else { this.start += STEP * ((step - this.step + 64) % 64); this.step = step; this.start = clamp(this.start, w - STEP + 1, w); }
    // bars are counted from PLAY, the first is 1; its four bars begin again on a drop: phrase counts from there
    const bar = u16(b, 29); if (this.next && (this.bar !== bar || !playing)) { this.plan = this.next; this.next = null; } if (!playing || step < 0) this.org = 1; else if (bar - this.org < 0 || (bar - this.org & 3) !== step >> 4) this.org = bar - (step >> 4); this.playing = playing; this.bar = bar; this.phrase = bar - this.org;
    // the time of a column: the answer that took the least time says it best
    const said = this.at === null ? t : this.at + fresh * this.per; this.at = this.at === null ? t : Math.min(t, said + (t - said) * .02);
    if (fresh > n) this.w = w - n; // some were lost
    for (let i = n - (w - this.w); i < n; i++) if (i >= 0) this.column(b[32 + 4 * i] / 255, b[33 + 4 * i] / 255, b[34 + 4 * i] / 255, b[35 + 4 * i] / 255, w); this.w = w;
  }
  // how loud it is, and how loud in a band of one's own: the nearest of the three it tells
  get loud() { return this.env[3]; }
  static bandOf([a, b]) { const c = Math.sqrt(a * b); return c < 200 ? 0 : c < 2500 ? 1 : 2; }
  mine(band) { return this.env[Fm1.bandOf(band)]; }
  // the beat at time t, bars counted from PLAY
  beat(t) { return (this.phrase * 16 + (this.step & 15) + (this.w - this.start + (t - this.at) / this.per) / STEP) / 4; }

  /* ---------- one more column ---------- */
  column(a, b, c, d, w) {
    const { col, x, top, mean } = this, i = this.w++, q = col[i & (KEPT - 1)]; q[0] = a; q[1] = b; q[2] = c; q[3] = d; const at = i - AHEAD; if (at < 0) return;
    let o = 0; for (let k = at - WIDE + 1; k <= i; k++) { const v = col[k & (KEPT - 1)]; x[o++] = v[0]; x[o++] = v[1]; x[o++] = v[2]; x[o++] = v[3]; }
    for (let k = 0; k < 4; k++) { top[k] = Math.max(q[k], top[k] * .998); mean[k] += (q[k] - mean[k]) * .025; }
    x.set(top, o); x.set(mean, o + 4); o += 8; this.follow(q, w);
    // the nearest step, and what is written on it
    let near = 99, step = -1; if (this.step >= 0) { const k = Math.round((at - this.start) / STEP); near = at - Math.round(this.start) - k * STEP; step = (this.step + k + 256) % 64; }
    for (let k = NEAR[0]; k <= NEAR[1]; k++) x[o++] = near === k ? 1 : 0; this.written(step, x, o); this.added(step, near, x, o + 16);
    this.judge(at, x, w);
  }
  // each band against its own loudest of late, falling slower than it comes; something starts in it when it comes back up at once
  follow(q, w) {
    const { env, dip, top } = this;
    for (let k = 0; k < 4; k++) { const v = Math.min(1, q[k] / Math.max(.05, top[k])); env[k] = Math.max(v, env[k] * .94); if (k > 2) break; if (v - dip[k] > .35 && v > .5) { this.events.push({ kind: 'mine', band: k, s: v, t: this.at - (w - this.w) * this.per }); dip[k] = 1; } else dip[k] = Math.min(dip[k], v) + .002; }
  }
  judge(at, x, w) {
    const { p, told } = this, v = x.map((a, i) => (a - USUAL[i]) / SPREAD[i]), y = layer(layer(layer(v, p.a, p.ab, p.ab.length), p.b, p.bb, p.bb.length), p.c, p.cb, TOLD.length * 2, false), t = this.at - (w - 1 - at) * this.per;
    TOLD.forEach((kind, k) => { const q = sig(y[k]), h = told[k]; this.level[k] = sig(y[TOLD.length + k]); if (q > SURE[k] && at - h.w > GAP[k]) { h.w = at; this.events.push({ kind, s: .4 + .6 * this.level[k], t }); } });
  }
}
