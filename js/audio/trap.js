// The demo of the trap mode, made here as the hardtek one is (demo.js): a kick and its long 808 that slides, a snare on the third beat, hats that
// roll, a few bells. 32 beats; in the last bar the drums stop and the 808 is left alone. The same notes make the silent demo.
export const BPM = 140, BEATS = 32;
const ROOT = 43.65; // F
// each bar of 16: kicks; notes of the 808 [step, how long, semitones, slid from the one before]
const KICKS = [[0, 6, 10], [0, 3, 10], [0, 6, 10], [0, 7, 10, 13]], LOW = [[[0, 6, 0], [6, 4, 0], [10, 6, 3]], [[0, 3, 0], [3, 7, 0], [10, 4, -2], [14, 2, 5, 1]], [[0, 6, 0], [6, 4, 0], [10, 6, 3]], [[0, 7, -4], [7, 3, -4], [10, 3, -2], [13, 3, 3, 1]]];
const BELLS = [[0, 12], [3, 15], [6, 19], [11, 15], [16, 20], [19, 19], [22, 15], [27, 12]], ROLL = [[], [[12, 6]], [[6, 3]], [[4, 3], [14, 8]]];
const list = []; // everything that is struck: { at, kind, s, ... }, in beats
for (let bar = 0; bar < BEATS / 4; bar++) {
  const k = bar % 4, last = bar === BEATS / 4 - 1, add = (step, kind, s, more) => list.push({ at: bar * 4 + step / 4, kind, s, ...more });
  if (!last) { for (const p of KICKS[k]) add(p, 'kick', p ? .85 : 1); add(8, 'clap', .95); if (k === 3) add(15, 'clap', .5); }
  if (last) add(0, 'bass', 1, { long: 4, semi: -4 }); else for (const [p, long, semi, slid] of LOW[k]) add(p, 'bass', .9, { long: long / 4, semi, slid: !!slid });
  if (!last) for (let p = 0; p < 16; p += 2) { const r = ROLL[k].find(([q]) => q === p); for (let i = 0, n = r ? r[1] : 1; i < n; i++) add(p + 2 * i / n, 'air', r ? .45 + .4 * i / n : p % 4 ? .5 : .8); }
  if (bar % 2 === 0) for (const [p, semi] of BELLS) add(p, 'acid', .6 + .02 * (semi - 12), { semi });
}
list.sort((a, b) => a.at - b.at);
const beat = 60 / BPM, lows = list.filter((e) => e.kind === 'bass'), bells = list.filter((e) => e.kind === 'acid');

export function demo(rate) {
  const n = Math.round(rate * beat * BEATS), out = new Float32Array(n), dirt = new Float32Array(n), air = new Float32Array(n); let seed = 7; const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
  const from = (e) => Math.round(e.at * beat * rate);
  // the 808: one voice, its note sliding, cut by the next
  let ph = 0, hz = ROOT; lows.forEach((e, i) => {
    const a = from(e), b = Math.min(n, i + 1 < lows.length ? from(lows[i + 1]) : n), to = ROOT * 2 ** (e.semi / 12), was = hz, len = e.long * beat; if (!e.slid) ph = 0;
    for (let k = a; k < b; k++) { const t = (k - a) / rate; hz = e.slid ? to * (was / to) ** Math.exp(-t * 28) : to * (1 + .9 * Math.exp(-t * 45)); ph += hz / rate; const s = Math.sin(2 * Math.PI * ph) * Math.exp(-t * .9) * (e.slid ? 1 : 1 - Math.exp(-t * 700)) * Math.min(1, Math.max(0, (Math.min(len, (b - a) / rate) - t) * 90)); dirt[k] = Math.tanh(2.6 * s) * .46; } });
  for (const e of list) {
    const a = from(e), put = (secs, f) => { for (let k = 0, m = Math.min(n - a, Math.round(secs * rate)); k < m; k++) f(a + k, k / rate); };
    if (e.kind === 'kick') put(.22, (k, t) => { dirt[k] *= 1 - .8 * Math.exp(-t * 26); out[k] += (Math.tanh(2.4 * Math.sin(2 * Math.PI * (50 * t + (1 - Math.exp(-t * 42)) * 4.6))) * Math.exp(-t * 17) * .6 + noise() * Math.exp(-t * 420) * .22) * e.s; });
    if (e.kind === 'clap') { let l = 0; put(.3, (k, t) => { const r = noise(); l += .3 * (r - l); out[k] += ((r - l) * .5 * Math.exp(-t * 19) + Math.sin(2 * Math.PI * (196 * t + .5 * (1 - Math.exp(-t * 80)))) * Math.exp(-t * 26) * .34) * e.s * Math.min(1, t * 3000); }); }
    if (e.kind === 'air') { let h = 0; put(.05, (k, t) => { const r = noise(); h = r - h * .55; air[k] += h * Math.exp(-t * 75) * .085 * e.s; }); }
  }
  // the bells turn round: what still rings at the end is heard at the start
  for (const e of bells) { const a = from(e), f = ROOT * 8 * 2 ** ((e.semi - 12) / 12); for (let k = 0, m = Math.round(1.6 * rate); k < m; k++) { const t = k / rate; out[(a + k) % n] += (Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 3.2) + .35 * Math.sin(2 * Math.PI * f * 2.76 * t) * Math.exp(-t * 7) + .2 * Math.sin(2 * Math.PI * f * 5.4 * t) * Math.exp(-t * 13)) * .075 * Math.min(1, t * 900); } }
  for (let k = 0; k < n; k++) out[k] = Math.tanh(out[k] + dirt[k] + air[k]) * .85;
  return out;
}

// the same without a sound, from the clock alone
export function mime(t0, t1, out) {
  const loop = beat * BEATS;
  for (let turn = Math.floor(t0 / loop); turn * loop < t1; turn++) for (const e of list) { const t = turn * loop + e.at * beat; if (t >= t0 && t < t1) { if (!e.slid) out.push({ kind: e.kind, s: e.s, t }); if (e.kind === 'kick' || e.kind === 'clap') out.push({ kind: 'volume', s: e.s, t }); if (e.at === 0 && turn && e.kind === 'kick') out.push({ kind: 'drop', s: 1, t }); if (e.kind === 'acid') out.push({ kind: 'mine', s: .5, t }); } }
}
const last = (l, b) => { let r = null; for (const e of l) if (e.at <= b) r = e; return r; };
export function mimeLevels(t) {
  const b = t / beat % BEATS, low = last(lows, b), bell = last(bells, b), d = (b - low.at) * beat, bass = b - low.at < low.long ? .95 * Math.exp(-d * .5) * Math.min(1, d * 40) : 0, k = last(list.filter((e) => e.kind === 'air'), b), h = k ? Math.exp(-(b - k.at) * beat * 30) * k.s : 0;
  const said = b % 16 > 9 && b % 16 < 12.5 ? .55 + .35 * Math.sin(b * 8) ** 2 : 0, ring = bell && b - bell.at < 3 ? .8 * Math.exp(-(b - bell.at) * beat * 2.4) : 0;
  return [bass, said, h, Math.min(1, .3 + .6 * bass), ring, ring];
}
