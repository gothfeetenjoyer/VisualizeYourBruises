// What the sound is doing right now: kicks, bass, acid, hats ("air"), claps, voices, tempo, drops.
// The network of net.js tells the sounds apart; what is counted from them (the tempo, the drops, the levels of a band) is here.
// Pure arithmetic, no Web Audio in here: ear-worklet.js runs it in the browser, tests/ear.test.mjs on recordings.
import { Fft, HEARS, HOP, Net } from './net.js';

// the bands, in Hz; "mine" is the one drawn by hand on the spectrum
const BANDS = { sub: [30, 100], body: [110, 300], mid: [300, 1200], click: [1500, 6000], air: [7000, 16000], mine: [400, 900] };
const NAMES = Object.keys(BANDS);
export const EVENTS = ['kick', 'bass', 'voice', 'air', 'clap', 'volume', 'mine', 'drop', 'acid'];
export const LEVELS = ['bass', 'voice', 'air', 'volume', 'mine', 'acid'];
// how sure the network must be that each of HEARS starts, and the least time between two of them, in seconds
const SURE = [.76, .62, .6, .7, .76], GAP = [.07, .045, .045, .04, .1];
// a kick after a silence of AWAY beats, when the lows are as loud again as on the kicks before (LOUD: from and to), within NEAR seconds:
// how sure the network must be, anywhere, or this far from the beat
const AWAY = 1.6, LOUD = [.9, 1.6], NEAR = .045, BACK = [[.15, 1], [.03, .13]];
export const SPECTRUM = 64;
const LOW = 30, HIGH = 16000;
export const bandHz = (i) => LOW * (HIGH / LOW) ** (i / SPECTRUM);

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const step = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };

class Biquad {
  constructor(type, f, rate) {
    const w = 2 * Math.PI * Math.min(f, rate * .45) / rate, c = Math.cos(w), a = Math.sin(w) / Math.SQRT2, n = 1 + a, m = type === 'low' ? 1 - c : 1 + c;
    this.b0 = this.b2 = m / 2 / n; this.b1 = (type === 'low' ? m : -m) / n; this.a1 = -2 * c / n; this.a2 = (1 - a) / n; this.u = this.v = 0;
  }
  run(x) { const y = this.b0 * x + this.u; this.u = this.b1 * x - this.a1 * y + this.v; this.v = this.b2 * x - this.a2 * y; return y; }
}

const RING = 32; // hops kept for each band (85 ms)
class Band {
  constructor([a, b], rate) { this.hp = new Biquad('high', a, rate); this.lp = new Biquad('low', b, rate); this.e = new Float32Array(RING); this.i = 0; this.pk = 1e-3; this.sum = 0; }
  sample(x) { const y = this.lp.run(this.hp.run(x)); this.sum += y * y; }
  // this hop's loudness, and how much it jumped: the last 3 hops against those 6 to 17 hops before
  close(n, decay, floor) {
    this.i = (this.i + 1) % RING; const e = this.e[this.i] = Math.sqrt(this.sum / n); this.sum = 0;
    const at = (k) => this.e[(this.i - k + RING) % RING];
    let before = 0; for (let k = 6; k < 18; k++) before += at(k);
    const jump = Math.max(0, (e + at(1) + at(2)) / 3 - before / 12);
    this.pk = Math.max(this.pk * decay, jump, floor); this.jump = jump / this.pk; this.now = e;
    this.rise = jump / (jump + before / 12 + 1e-6);
    return e;
  }
}

// a hit is told when its jump has just stopped growing: its strength is known, 3 ms late
class Picker {
  constructor(min, gap) { this.min = min; this.gap = gap; this.a = this.b = 0; this.t = -9; this.s = 0; }
  step(v, t, dt) {
    const hit = this.b >= this.min && v < this.b && this.a <= this.b && (t - this.t > this.gap || (this.b > this.s * 1.6 && t - this.t > .03));
    const s = this.b; this.a = this.b; this.b = v;
    if (!hit) return 0;
    this.t = t; this.s = s; return s;
  }
}

// a level between its own quietest and loudest of late: whatever the volume, the knobs move
class Range {
  constructor(dt, floor) { this.up = 1 - Math.exp(-dt / 6); this.down = Math.exp(-dt / 18); this.rel = Math.exp(-dt / .055); this.min = floor; this.lo = 0; this.hi = floor; this.e = 0; }
  step(x) {
    this.e = Math.max(x, this.e * this.rel + x * (1 - this.rel));
    this.hi = Math.max(this.e, this.hi * this.down, this.min);
    this.lo = this.e < this.lo ? this.e : this.lo + (this.e - this.lo) * this.up;
    return clamp((this.e - this.lo) / Math.max(this.hi - this.lo, this.hi * .25)) ** .8;
  }
}

const FFT = 2048;
class Spectrum {
  constructor(rate) {
    this.x = new Float32Array(FFT); this.i = 0; this.fft = new Fft(FFT); this.v = new Float32Array(SPECTRUM); this.pk = 1e-6;
    this.w = Float32Array.from({ length: FFT }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / FFT)); this.edge = Array.from({ length: SPECTRUM + 1 }, (_, i) => bandHz(i) * FFT / rate);
  }
  add(x) { this.x[this.i] = x; this.i = (this.i + 1) & (FFT - 1); }
  run() {
    const { fft } = this; for (let i = 0; i < FFT; i++) { fft.re[i] = this.x[(this.i + i) & (FFT - 1)] * this.w[i]; fft.im[i] = 0; } fft.run();
    let top = 0; const p = (i) => fft.power(i);
    for (let k = 0; k < SPECTRUM; k++) {
      const a = this.edge[k], b = this.edge[k + 1]; let m = 0;
      if (b - a < 1.5) { const f = (a + b) / 2, i = Math.floor(f); m = p(i) * (1 - f + i) + p(i + 1) * (f - i); } else for (let i = Math.round(a); i < b; i++) m = Math.max(m, p(i));
      m *= 1 + k / 5; this.v[k] = m; top = Math.max(top, m); // the highs carry less: lifted to be seen
    }
    this.pk = Math.max(this.pk * .995, top, 1e-3);
    for (let k = 0; k < SPECTRUM; k++) this.v[k] = clamp(1 + Math.log10(this.v[k] / this.pk + 1e-9) / 5.2);
    return this.v;
  }
}

// the tempo: the gap that repeats best over the last 8 seconds of kicks, and where the beat falls
const TN = 768, BPM0 = 70, BPM1 = 216;
class Tempo {
  constructor(rate) { this.rate = rate; this.o = new Float32Array(TN); this.i = 0; this.n = 0; this.ac = new Float32Array(TN); this.lag = -1; this.w = new Float32Array(TN); this.reset(); }
  reset() { this.per = 60 / 150; this.sure = 0; this.anchor = 0; this.count = 0; this.vote = 0; this.cand = 0; this.off = 0; this.o.fill(0); this.n = 0; this.lag = -1; }
  add(v, t) { this.i = (this.i + 1) % TN; this.o[this.i] = v; this.n++; this.t = t; if (this.lag < 0 && this.n % 32 === 0 && this.n > 190) this.begin(); }
  begin() {
    let m = 0; for (let k = 0; k < TN; k++) m += this.w[k] = this.o[(this.i + 1 + k) % TN]; m /= Math.min(TN, this.n);
    const from = TN - Math.min(TN, this.n); for (let k = 0; k < TN; k++) this.w[k] = k < from ? 0 : this.w[k] - m;
    this.from = from; this.lag = 0; this.end = this.t;
  }
  // spread over several blocks: the audio thread never waits
  work(steps) {
    if (this.lag < 0) return;
    const w = this.w, max = Math.min(TN - this.from - 40, 560);
    for (; steps-- && this.lag < max; this.lag++) { let s = 0; for (let i = this.from; i + this.lag < TN; i++) s += w[i] * w[i + this.lag]; this.ac[this.lag] = s / (TN - this.from - this.lag); }
    if (this.lag >= max) { this.solve(max); this.lag = -1; }
  }
  solve(max) {
    const pw = this.ac[0]; if (!(pw > 1e-6)) { this.sure *= .7; return; }
    const at = (L) => { if (L >= max - 1) return null; const i = Math.floor(L), f = L - i; return this.ac[i] * (1 - f) + this.ac[i + 1] * f; };
    let best = -1, B = 0;
    for (let q = BPM0; q <= BPM1; q += .25) {
      const L = 60 / q * this.rate; let s = 0, n = 0;
      // the beat itself counts more than its multiples: a beat and a half repeats every three beats too
      for (const [k, g] of [[1, 2.2], [2, 1], [4, 1], [8, .5]]) { const v = at(L * k); if (v !== null) { s += v * g; n += g; } }
      s = s / n * Math.exp(-.5 * (Math.log2(q / 152) / .75) ** 2);
      if (s > best) { best = s; B = q; }
    }
    const conf = clamp((best / pw - .12) / .35); this.sure += (conf - this.sure) * .45;
    if (conf < .15) return;
    // finer, on the 4 and 8 beat gaps
    const P = 60 / B; let top = -1, fine = P;
    for (let d = -.012; d <= .012; d += .001) { const p = P * (1 + d), a = at(p * 4 * this.rate), b = at(p * 8 * this.rate), v = (a ?? 0) + (b ?? 0); if (v > top) { top = v; fine = p; } }
    const near = Math.abs(fine / this.per - 1) < .03;
    if (near) { this.per += (fine - this.per) * .35; this.vote = 0; }
    else {
      // half, double, two thirds: the same music heard another way, as in a break without its kick; it takes 6 seconds to believe it
      const kin = [1 / 2, 2 / 3, 3 / 4, 4 / 3, 3 / 2, 2].some((r) => Math.abs(fine / this.per / r - 1) < .03), need = this.sure < .5 ? 2 : kin ? 16 : 4;
      this.vote = Math.abs(fine / this.cand - 1) < .02 ? this.vote + 1 : 1; this.cand = fine; if (this.vote >= need || !this.count) { this.move(this.end, fine); this.vote = 0; }
    }
    // where the beat falls: the last seconds folded on one beat, the latest counting more
    const bins = new Float32Array(40); for (let i = this.from; i < TN; i++) { const age = (TN - 1 - i) / this.rate; bins[Math.floor((((this.end - age) / this.per) % 1 + 1) % 1 * 40) % 40] += Math.max(0, this.w[i]) * Math.exp(-age / 3); }
    let m = -1, f = 0; for (let i = 0; i < 40; i++) { const v = bins[i] + .6 * (bins[(i + 1) % 40] + bins[(i + 39) % 40]); if (v > m) { m = v; const l = bins[(i + 39) % 40], r = bins[(i + 1) % 40]; f = i + .5 + clamp((r - l) / (2 * (bins[i] + 1e-6)), -.5, .5); } }
    if (this.held) return; const err = this.gap((f / 40) * this.per);
    if (Math.abs(err) > .14) { if (++this.off >= 3) { this.anchor += err * this.per; this.off = 0; } } else { this.off = 0; this.anchor += err * this.per * .2; }
  }
  move(t, per) { const b = this.beat(t); this.per = per; this.anchor = t; this.count = b; }
  // the beat's number at time t, and how far (in beats, -.5 to .5) t is from the nearest one
  beat(t) { return this.count + (t - this.anchor) / this.per; }
  gap(t) { const b = this.beat(t); return b - Math.round(b); }
  kick(t) { const g = this.gap(t); if (this.sure > .25 && Math.abs(g) < .16) this.anchor += g * this.per * .22; }
}

export class Ear {
  constructor(rate, hop = 128) {
    this.rate = rate; this.hop = hop; this.dt = hop / rate; this.t = 0; this.n = 0; this.k = 0;
    this.b = {}; for (const n of NAMES) this.b[n] = new Band(BANDS[n], rate);
    this.decay = Math.exp(-this.dt / 7); this.range = { volume: new Range(this.dt, 1e-3), mine: new Range(this.dt, 6e-4) }; this.pick = { volume: new Picker(.2, .07), mine: new Picker(.18, .06) };
    this.wait = null; this.net = new Net(rate); this.heard = HEARS.map(() => ({ was: 0, t: -9 })); this.sens = {};
    this.spec = new Spectrum(rate); this.tempo = new Tempo(rate / hop / 4); this.odf = 0; this.lastDrop = -9; this.kicks = 0; this.kicked = -9; this.deep = this.top = 0; this.filled = -9; this.hint = BACK.map(() => -9); this.loud = 0;
    this.full = 0; this.gone = 0; this.quiet = 0; this.low = 0; this.level = Object.fromEntries(LEVELS.map((k) => [k, 0])); this.events = [];
  }
  setBand(a, b) { this.b.mine = new Band([Math.max(20, Math.min(a, b)), Math.max(a, b)], this.rate); this.range.mine = new Range(this.dt, 6e-4); }
  // how easily each sound is heard, 0 to 1; .5 when nothing is said
  setSens(s) { this.sens = s || {}; }
  // mono samples in; every 4 hops, out(frame) is called with what was heard
  push(x, out) {
    const { b } = this;
    for (let i = 0; i < x.length; i++) {
      const v = x[i]; for (const n of NAMES) b[n].sample(v); this.spec.add(v); const told = this.net.add(v);
      if (++this.k === this.hop) { this.k = 0; this.step(told); if (++this.n % 4 === 0) out(this.frame()); }
    }
  }
  hit(kind, s, t) { this.events.push({ kind, s: Math.min(1, s), t }); }
  step(told) {
    const t = this.t += this.dt, { b, pick, dt } = this; let all = 0;
    const floor = Math.max(2e-4, this.loud * .02);
    for (const n of NAMES) { const e = b[n].close(this.hop, this.decay, floor); if (n !== 'mine') all += e * e; }
    all = Math.sqrt(all); this.loud = Math.max(all, this.loud * Math.exp(-dt / 5));
    const on = this.loud > 8e-4; this.quiet = all > 6e-4 && on ? 0 : this.quiet + dt;
    const L = this.level; L.volume = this.range.volume.step(all); L.mine = this.range.mine.step(b.mine.now);
    if (!on) { for (const k of LEVELS) L[k] = 0; this.beatOut(); return; }
    this.tempo.held = this.away && t - this.kicked < 20; // no kick for a moment: the beat stays where it was, not on the bass
    if (told) this.tell(t);
    // a kick has lows under it, at once or within 40 ms: without them it was only expected, as when a break begins
    if (this.wait) { const { s, at } = this.wait; if (b.sub.now > this.full * .2) { this.kick(s, at); this.wait = null; } else if (t - at > .04) this.wait = null; }
    this.back(t);
    // the tempo listens to the kicks; and a little to whatever has a click and a body, for a music without any
    const { sub, body, click } = b, B = .3 + body.rise; this.odf = Math.max(this.odf, .4 * Math.min(1, click.jump) * B * step(.35, .6, click.rise), .4 * Math.min(1, sub.jump) * sub.rise * B * step(.6, .85, sub.rise));
    let s;
    if ((s = pick.mine.step(b.mine.jump, t, dt))) this.hit('mine', s, t);
    if ((s = pick.volume.step(Math.cbrt(Math.max(b.sub.jump, b.body.jump) * b.mid.jump * Math.max(b.click.jump, b.air.jump)), t, dt))) this.hit('volume', s, t);
    // the drop: the lows had gone and come back at once
    this.low += (b.sub.now - this.low) * (1 - Math.exp(-dt / .03)); this.full += (this.low - this.full) * (this.low > this.full ? 1 - Math.exp(-dt / .5) : this.low > this.full * .4 ? 1 - Math.exp(-dt / 6) : 1 - Math.exp(-dt / 45));
    if (this.low < this.full * .3) this.gone += dt;
    else if (this.low > this.full * .5) { if (this.gone > .85 && !this.start && this.kicks > 8 && t - this.lastDrop > 4) { this.lastDrop = t; this.hit('drop', 1, t); } this.gone = 0; this.start = false; }
    if (this.quiet > 6) { this.start = true; this.kicks = 0; }
    this.beatOut();
  }
  kick(s, at) { this.hit('kick', s, at); this.kicks++; this.kicked = at; this.top = 1e-6; this.tempo.kick(at); }
  get away() { return this.deep > 0 && this.t - this.kicked > AWAY * (this.tempo.sure > .4 ? this.tempo.per : .4); }
  // the kick was taken out and comes back: the network, used to doing without, is not sure of the first one. The lows, as loud again as
  // they were on the kicks before, say it is one
  back(t) {
    const { sub } = this.b, p = this.net.start[0], from = t - this.kicked;
    if (from < .045) this.top = Math.max(this.top, sub.now); else if (this.top) { this.deep = this.deep ? this.deep + (this.top - this.deep) * .2 : this.top; this.top = 0; }
    if (!this.away) return; const off = this.tempo.sure > .4 ? Math.abs(this.tempo.gap(t - HOP / this.rate)) : 1; if (sub.jump > .3 && sub.rise > .6 && sub.now > this.deep * LOUD[0] && sub.now < this.deep * LOUD[1]) this.filled = t;
    if (BACK.some(([sure, far], i) => { if (p > sure) this.hint[i] = t; return off <= far && Math.min(this.hint[i], this.filled) > t - NEAR; })) { this.heard[0].t = t; this.heard[0].was = 0; this.wait = null; this.kick(.8, t - HOP / this.rate); }
  }
  // what the network says: a sound starts when it is sure enough and gets no surer; very sure, at once
  tell(t) {
    const { net, heard, level: L, tempo: T } = this, at = t - HOP / this.rate, beat = T.sure > .4 ? (Math.abs(T.gap(at)) < .1 ? 1 : -1) : 0; this.odf = Math.max(this.odf, net.start[0]);
    HEARS.forEach((k, i) => {
      const h = heard[i], p = net.start[i], ease = ((this.sens[k] ?? .5) - .5) * 6;
      // the voices: it knows when there are some much better than when each word starts
      if (k === 'voice') { const lv = L.voice = clamp((net.level[i] - .3) / .4 * 2 ** (ease / 2)); if (lv < .25) h.was = 0; else if (lv > .5 && !h.was) { h.was = 1; this.hit(k, .5 + .5 * lv, at); } return; }
      // a kick is expected on the beat, and doubted beside it
      const q = ease + (k === 'kick' ? (this.away ? Math.max(0, beat) : beat) : 0), th = 1 / (1 + (1 / SURE[i] - 1) * Math.exp(q)), lv = Math.min(1, net.level[i] ** 2 * 2 ** (ease / 2)); if (k in L) L[k] = lv;
      if (t - h.t > GAP[i] && (p > Math.max(.9, th) || (h.was >= th && p <= h.was))) { h.t = t; h.was = 0; if (k === 'kick') this.wait = { s: .6 + .4 * p, at }; else this.hit(k, .35 + .65 * lv, at); } else h.was = p;
    });
  }
  beatOut() { if (this.n % 4 === 3) { this.tempo.add(this.odf, this.t); this.odf = 0; } this.tempo.work(8); }
  frame() {
    const f = { t: this.t, lv: LEVELS.map((k) => this.level[k]), ev: this.events, bpm: 60 / this.tempo.per, sure: this.tempo.sure, beat: this.tempo.beat(this.t), on: this.quiet < .5, sp: this.n % 8 === 0 ? Float32Array.from(this.spec.run()) : null };
    this.events = []; return f;
  }
}
