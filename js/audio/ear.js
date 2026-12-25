// What the sound is doing right now: kicks, bass, voice, highs, claps, tempo, drops.
// Pure arithmetic, no Web Audio in here: ear-worklet.js runs it in the browser, tests/ear.test.mjs on recordings.

// the bands, in Hz; "mine" is the one drawn by hand on the spectrum
const BANDS = { sub: [30, 100], body: [110, 300], mid: [300, 1200], click: [1500, 6000], air: [7000, 16000], voice: [300, 3000], mine: [400, 900] };
const NAMES = Object.keys(BANDS);
export const EVENTS = ['kick', 'bass', 'voice', 'air', 'clap', 'volume', 'mine', 'drop'];
export const LEVELS = ['bass', 'voice', 'air', 'volume', 'mine'];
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
    this.x = new Float32Array(FFT); this.i = 0; this.re = new Float32Array(FFT); this.im = new Float32Array(FFT); this.v = new Float32Array(SPECTRUM); this.pk = 1e-6;
    this.w = Float32Array.from({ length: FFT }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / FFT));
    this.c = Float32Array.from({ length: FFT / 2 }, (_, i) => Math.cos(2 * Math.PI * i / FFT)); this.s = Float32Array.from({ length: FFT / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / FFT));
    this.edge = Array.from({ length: SPECTRUM + 1 }, (_, i) => bandHz(i) * FFT / rate);
  }
  add(x) { this.x[this.i] = x; this.i = (this.i + 1) & (FFT - 1); }
  run() {
    const { re, im, c, s } = this, n = FFT;
    for (let i = 0; i < n; i++) { re[i] = this.x[(this.i + i) & (n - 1)] * this.w[i]; im[i] = 0; }
    for (let i = 1, j = 0; i < n; i++) { let k = n >> 1; for (; j & k; k >>= 1) j ^= k; j ^= k; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
    for (let L = 2; L <= n; L <<= 1) for (let k = 0, h = L >> 1, st = n / L; k < h; k++) { const wr = c[k * st], wi = s[k * st]; for (let i = k; i < n; i += L) { const j = i + h, a = re[j] * wr - im[j] * wi, b = re[j] * wi + im[j] * wr; re[j] = re[i] - a; im[j] = im[i] - b; re[i] += a; im[i] += b; } }
    let top = 0; const p = (i) => re[i] * re[i] + im[i] * im[i];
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
    const err = this.gap((f / 40) * this.per);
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
    this.decay = Math.exp(-this.dt / 7);
    this.range = { bass: new Range(this.dt, 1e-3), voice: new Range(this.dt, 1e-3), air: new Range(this.dt, 4e-4), volume: new Range(this.dt, 1e-3), mine: new Range(this.dt, 6e-4) };
    this.pick = { kick: new Picker(.08, .07), bass: new Picker(.16, .06), voice: new Picker(.2, .07), air: new Picker(.16, .05), clap: new Picker(.3, .12), volume: new Picker(.2, .07), mine: new Picker(.18, .06) };
    this.spec = new Spectrum(rate); this.tempo = new Tempo(rate / hop / 4); this.odf = 0;
    this.kp = .5; this.ko = .15; this.wait = null; this.lastKick = -9; this.lastDrop = -9; this.kicks = 0; this.beats = 0; this.beatAt = 0; this.guess = 0; this.loud = 0; this.clapS = 0; this.clapH = new Float32Array(RING); this.clapPk = 1e-3;
    this.full = 0; this.gone = 0; this.quiet = 0; this.low = 0; this.level = {}; this.events = [];
  }
  setBand(a, b) { this.b.mine = new Band([Math.max(20, Math.min(a, b)), Math.max(a, b)], this.rate); this.range.mine = new Range(this.dt, 6e-4); }
  // mono samples in; every 4 hops, out(frame) is called with what was heard
  push(x, out) {
    const { b } = this;
    for (let i = 0; i < x.length; i++) {
      const v = x[i]; for (const n of NAMES) b[n].sample(v); this.spec.add(v);
      if (++this.k === this.hop) { this.k = 0; this.step(); if (++this.n % 4 === 0) out(this.frame()); }
    }
  }
  kick(s, t) { this.lastKick = t; this.hit('kick', s, t); }
  hit(kind, s, t) { this.events.push({ kind, s: Math.min(1, s), t }); }
  step() {
    const t = this.t += this.dt, { b, pick, dt } = this; let all = 0;
    const floor = Math.max(2e-4, this.loud * .02);
    for (const n of NAMES) { const e = b[n].close(this.hop, this.decay, floor); if (n !== 'mine' && n !== 'voice') all += e * e; }
    all = Math.sqrt(all); this.loud = Math.max(all, this.loud * Math.exp(-dt / 5));
    const on = this.loud > 8e-4; this.quiet = all > 6e-4 && on ? 0 : this.quiet + dt;
    // levels
    const L = this.level; L.bass = this.range.bass.step(Math.hypot(b.sub.now, b.body.now)); L.voice = this.range.voice.step(b.voice.now); L.air = this.range.air.step(b.air.now); L.volume = this.range.volume.step(all); L.mine = this.range.mine.step(b.mine.now);
    if (!on) { for (const k of LEVELS) L[k] = 0; this.beatOut(); return; }
    // a kick: a click and a body above what was there; or, when no bass fills the lows, the lows themselves.
    // (fitted on 8000 hits of the FM-1: a bass note has no click, a hat no body, a pad does not jump)
    const { sub, body, click } = b, B = .3 + body.rise;
    const score = Math.max(Math.min(1, click.jump) * B * step(.35, .6, click.rise), Math.min(1, sub.jump) * sub.rise * B * step(.6, .85, sub.rise));
    this.odf = Math.max(this.odf, score);
    const T = this.tempo, gap = T.gap(t), locked = T.sure > .4, k = pick.kick.step(score, t, dt);
    if (k) {
      // what falls on the beat and what falls beside it: the line between the two moves with the music
      const beat = locked && Math.abs(gap) < .12, th = !locked ? this.kp * .5 : beat ? this.kp * .38 : Math.max(this.kp * .62, this.ko + (this.kp - this.ko) * .55);
      if (locked && !beat) this.ko += (Math.min(k, this.kp) - this.ko) * .08;
      if (k > clamp(th, .14, .9)) this.wait = { k, t, beat };
    }
    // and there are lows under it: at once, or within 40 ms
    if (this.wait) {
      const w = this.wait;
      if (sub.now > this.full * .25 && sub.now > this.loud * .04) {
        this.kp += (Math.min(w.k, 1.2) - this.kp) * .12; if (w.beat || !locked) T.kick(w.t);
        this.kicks++; this.beats += (1 - this.beats) * .2; if (w.t - this.lastKick > .07) this.kick(clamp(w.k / Math.max(this.kp, .25)), w.t); this.guess = 0; this.wait = null;
      } else if (t - w.t > .04) this.wait = null;
    }
    // a beat gone by without its kick in a music that has one on every beat: it was hidden, count it
    if (locked && gap > .1 && gap < .3 && this.beatAt !== Math.round(T.beat(t))) {
      this.beatAt = Math.round(T.beat(t));
      if (t - this.lastKick > T.per * .5 && !this.wait) { this.beats *= .8; if (this.beats > .3 && this.guess < 2 && this.low > this.full * .35) { this.guess++; this.kick(.7, t); } }
    }
    let s;
    if ((s = pick.bass.step(b.sub.jump, t, dt))) this.hit('bass', s, t);
    if ((s = pick.voice.step(b.voice.jump, t, dt))) this.hit('voice', s, t);
    if ((s = pick.air.step(b.air.jump, t, dt))) this.hit('air', s, t);
    if ((s = pick.mine.step(b.mine.jump, t, dt))) this.hit('mine', s, t);
    if ((s = pick.volume.step(Math.cbrt(Math.max(b.sub.jump, b.body.jump) * b.mid.jump * Math.max(b.click.jump, b.air.jump)), t, dt))) this.hit('volume', s, t);
    // a clap: noise that lasts, where a kick's click is gone in 5 ms
    this.clapS += (b.click.now - this.clapS) * (1 - Math.exp(-dt / .012)); const ci = this.n % RING; const was = this.clapH[(ci + 1) % RING]; this.clapH[ci] = this.clapS;
    const cj = Math.max(0, this.clapS - was); this.clapPk = Math.max(this.clapPk * this.decay, cj, floor); if ((s = pick.clap.step(cj / this.clapPk, t, dt))) this.hit('clap', s, t);
    // the drop: the lows had gone and come back at once
    this.low += (b.sub.now - this.low) * (1 - Math.exp(-dt / .03)); this.full += (this.low - this.full) * (this.low > this.full ? 1 - Math.exp(-dt / .5) : this.low > this.full * .4 ? 1 - Math.exp(-dt / 6) : 1 - Math.exp(-dt / 45));
    if (this.low < this.full * .3) this.gone += dt;
    else if (this.low > this.full * .5) { if (this.gone > .85 && !this.start && this.kicks > 8 && t - this.lastDrop > 4) { this.lastDrop = t; this.hit('drop', 1, t); } this.gone = 0; this.start = false; }
    if (this.quiet > 6) { this.start = true; this.kicks = 0; }
    this.beatOut();
  }
  beatOut() { if (this.n % 4 === 3) { this.tempo.add(this.odf, this.t); this.odf = 0; } this.tempo.work(8); }
  frame() {
    const f = { t: this.t, lv: LEVELS.map((k) => this.level[k]), ev: this.events, bpm: 60 / this.tempo.per, sure: this.tempo.sure, beat: this.tempo.beat(this.t), on: this.quiet < .5, sp: this.n % 8 === 0 ? Float32Array.from(this.spec.run()) : null };
    this.events = []; return f;
  }
}
