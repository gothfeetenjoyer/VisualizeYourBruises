// The part of the ear that was taught: a small network (a layer of 48, a memory of 64) that tells apart the sounds of a hardtek mix.
// It learned on tracks made by TAWA's own engine, each sound apart, heard straight and through poor microphones, with voices over them.
// Pure arithmetic: every HOP samples, for each of HEARS, the chance that it starts now and how loud it is.
import { WEIGHTS } from './net-weights.js';

export const HEARS = ['kick', 'bass', 'acid', 'air', 'clap', 'voice'], HOP = 256;
// two looks at the sound: a long one for the lows, a short one for the highs; the edges of their bands in Hz
const LOW = [30, 42, 54, 68, 84, 102, 122, 146, 174, 206, 244, 290, 344, 408, 484, 574, 680, 806, 955], HIGH = [800, 1000, 1240, 1530, 1880, 2300, 2800, 3400, 4100, 4950, 5950, 7100, 8500, 10100, 12000, 14000, 16000];
const BANDS = LOW.length + HIGH.length - 2, IN = BANDS * 2;

export class Fft {
  constructor(n) { this.n = n; this.re = new Float32Array(n); this.im = new Float32Array(n); this.c = Float32Array.from({ length: n / 2 }, (_, i) => Math.cos(2 * Math.PI * i / n)); this.s = Float32Array.from({ length: n / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / n)); }
  // re and im hold the sound, then its spectrum
  run() {
    const { n, re, im, c, s } = this;
    for (let i = 1, j = 0; i < n; i++) { let k = n >> 1; for (; j & k; k >>= 1) j ^= k; j ^= k; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let L = 2; L <= n; L <<= 1) for (let k = 0, h = L >> 1, st = n / L; k < h; k++) { const wr = c[k * st], wi = s[k * st]; for (let i = k; i < n; i += L) { const j = i + h, a = re[j] * wr - im[j] * wi, b = re[j] * wi + im[j] * wr; re[j] = re[i] - a; im[j] = im[i] - b; re[i] += a; im[i] += b; } }
  }
  power(i) { return this.re[i] * this.re[i] + this.im[i] * this.im[i]; }
}

// the last n samples, faded in slowly and out in `fall`, as the loudness of each band
class Look {
  constructor(n, fall, edges, rate) {
    const r = n - fall, hz = rate / n; this.fft = new Fft(n); this.n = n; this.edges = edges; this.k = 8 / (n * n);
    this.w = Float32Array.from({ length: n }, (_, i) => (i < r ? .5 - .5 * Math.cos(Math.PI * (i + .5) / r) : .5 + .5 * Math.cos(Math.PI * (i - r + .5) / fall)));
    this.bands = edges.slice(1).map((e, b) => { const a = edges[b] / hz, c = e / hz, from = Math.floor(a + .5), out = []; for (let i = from; i - .5 < c && i <= n / 2; i++) out.push(Math.min(1, Math.max(0, Math.min(i + .5, c) - Math.max(i - .5, a)))); return [from, out]; });
  }
  run(ring, at, out, o) {
    const { fft, n, w } = this, mask = ring.length - 1; for (let i = 0; i < n; i++) { fft.re[i] = ring[(at - n + i) & mask] * w[i]; fft.im[i] = 0; } fft.run();
    for (const [from, ws] of this.bands) { let p = 0; for (let i = 0; i < ws.length; i++) p += ws[i] * fft.power(from + i); out[o++] = p * this.k; }
  }
}

const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
// one byte a weight, each table with its scale (atob does not exist on the audio thread)
function unpack({ shape, scale, data }) {
  const out = new Float32Array(shape.reduce((a, b) => a * b, 1)); let v = 0, bits = 0, n = 0;
  for (let i = 0; i < data.length && n < out.length; i++) { v = (v << 6 | A64.indexOf(data[i])) & 0xffffff; bits += 6; if (bits >= 8) { bits -= 8; out[n++] = ((v >> bits & 255) << 24 >> 24) * scale; } } return out;
}
const sig = (x) => 1 / (1 + Math.exp(-x));
// out += in × table, a table being one row of m for each thing that comes in
function more(out, v, w, m) { for (let i = 0, k = 0; i < v.length; i++, k += m) { const u = v[i]; if (u !== 0) for (let j = 0; j < m; j++) out[j] += u * w[k + j]; } }

export class Net {
  constructor(rate) {
    this.dt = HOP / rate; this.ring = new Float32Array(4096); this.at = 0; this.low = new Look(2048, 256, LOW, rate); this.high = new Look(512, 64, HIGH, rate);
    this.p = Object.fromEntries(Object.entries(WEIGHTS).map(([k, w]) => [k, unpack(w)])); const D = this.D = this.p.ab.length, H = this.H = this.p.bz.length;
    this.pow = new Float32Array(BANDS); this.mean = new Float32Array(BANDS).fill(.3); this.x = new Float32Array(IN); this.d = new Float32Array(D); this.h = new Float32Array(H); this.z = new Float32Array(H); this.r = new Float32Array(H); this.n = new Float32Array(H); this.ref = 1e-7;
    this.start = new Float32Array(HEARS.length); this.level = new Float32Array(HEARS.length);
  }
  // true when a new answer is ready in start and level
  add(v) { this.ring[this.at++ & 4095] = v; if (this.at % HOP) return false; this.run(); return true; }
  run() {
    const { p, pow, mean, x, d, h, z, r, n, D, H } = this; this.low.run(this.ring, this.at, pow, 0); this.high.run(this.ring, this.at, pow, LOW.length - 1);
    let all = 0; for (let i = 0; i < BANDS; i++) all += pow[i]; const ref = this.ref = Math.max(this.ref * Math.exp(-this.dt / 6), all, 1e-7), a = 1 - Math.exp(-this.dt / 3);
    for (let i = 0; i < BANDS; i++) { const l = Math.min(1.2, Math.max(-.2, Math.log10(pow[i] / ref + 1e-6) / 5 + 1)); mean[i] += (l - mean[i]) * a; x[i] = l; x[BANDS + i] = (l - mean[i]) * 2; }
    d.set(p.ab); more(d, x, p.a, D); for (let j = 0; j < D; j++) if (d[j] < 0) d[j] = 0;
    z.set(p.bz); more(z, d, p.wz, H); more(z, h, p.uz, H); r.set(p.br); more(r, d, p.wr, H); more(r, h, p.ur, H); n.set(p.bh); more(n, d, p.wh, H); for (let j = 0; j < H; j++) r[j] = sig(r[j]) * h[j]; more(n, r, p.uh, H);
    for (let j = 0; j < H; j++) { const k = sig(z[j]); h[j] = (1 - k) * h[j] + k * Math.tanh(n[j]); }
    const O = HEARS.length, W = O * 2; for (let o = 0; o < W; o++) { let s = p.ob[o]; for (let i = 0; i < H; i++) s += h[i] * p.o[i * W + o]; for (let i = 0; i < D; i++) s += d[i] * p.o[(H + i) * W + o]; if (o < O) this.start[o] = sig(s); else this.level[o - O] = sig(s); }
  }
}
