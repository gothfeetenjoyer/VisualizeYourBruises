// The notes and the clock of any machine, turned into what the ear would have told: when each sound starts, how loud it is, where the beat falls.
// Pure arithmetic: no MIDI port in here.
export const PARTS = ['kick', 'bass', 'acid', 'air', 'clap', 'voice'];
// the drums as most machines number them, on channel 10
const DRUMS = { kick: [35, 36], clap: [37, 38, 39, 40], air: [42, 44, 46, 49, 51, 52, 53, 54, 55, 57, 59, 69, 70, 82] };
const DRUM = Object.fromEntries(Object.entries(DRUMS).flatMap(([k, l]) => l.map((n) => [n, k])));
const LILY = { 1: 'bass', 2: 'acid', 3: 'voice', 4: null }; // the channels of its bass, motif, melody and drone
const LOW = 52; // on another channel: a bass under this note, a melody from it
const FALL = { kick: .16, bass: .13, acid: .11, air: .09, clap: .2, voice: .25, mine: .15 }, HELD = 1.1; // seconds a sound takes to fall by two thirds: let go, held
const TIGHT = .02, hz = (n) => 440 * 2 ** ((n - 69) / 12);

export class Notes {
  // map: { 'channel:note' or 'channel:*': a part }, what the player taught
  constructor(map = {}) { this.map = map; this.band = [400, 900]; this.reset(); }
  reset() {
    this.e = Object.fromEntries([...PARTS, 'mine'].map((k) => [k, 0])); this.on = new Map(); this.t = 0; this.events = []; this.was = {};
    this.ticks = []; this.count = 0; this.playing = null; this.ref = null; this.kicks = []; this.heard = -9;
  }
  partOf(ch, n, name = '') { const { map } = this; return map[`${ch}:${n}`] ?? map[`${ch}:*`] ?? (ch === 10 ? DRUM[n] : /LILY/i.test(name) && ch in LILY ? LILY[ch] : n < LOW ? 'bass' : 'acid') ?? null; }

  // one message, at time t
  take(d, t, name) {
    const st = d[0]; if (st >= 0xf0) return this.clock(d, t); const kind = st & 0xf0, ch = (st & 15) + 1, n = d[1], key = `${ch}:${n}`;
    if (kind === 0x90 && d[2]) { const part = this.partOf(ch, n, name); if (part) { this.on.set(key, part); this.start(part, d[2] / 127, t, n, ch); } } else if (kind === 0x80 || kind === 0x90) this.on.delete(key); else if (kind === 0xb0 && n >= 120) this.on.clear();
  }
  start(part, v, t, n, ch) {
    this.fall(t); const s = .4 + .6 * v, f = hz(n), mine = ch !== 10 && f >= this.band[0] && f <= this.band[1]; this.e[part] = Math.max(this.e[part], s); if (mine) this.e.mine = s; this.heard = t;
    if (t - (this.was[part] ?? -9) > TIGHT) { this.was[part] = t; this.events.push({ kind: part, s, t }); if (part === 'kick') { this.events.push({ kind: 'volume', s, t }); this.kick(t); } if (mine) this.events.push({ kind: 'mine', s, t }); }
  }
  fall(t) {
    const dt = Math.max(0, t - this.t); if (!dt) return; this.t = t; const held = new Set(this.on.values());
    for (const k in this.e) this.e[k] *= Math.exp(-dt / (held.has(k) && !DRUMS[k] ? HELD : FALL[k]));
  }

  // 24 ticks a beat; start, go on, stop, and where in the song (sixteenths)
  clock(d, t) {
    const st = d[0]; if (st === 0xfa) { this.count = -1; this.playing = true; } else if (st === 0xfb) this.playing = true; else if (st === 0xfc) { this.playing = false; this.on.clear(); } else if (st === 0xf2) this.count = (d[1] | d[2] << 7) * 6 - 1;
    if (st !== 0xf8) return; const T = this.ticks; if (T.length && t - T.at(-1) > .3) T.length = 0; T.push(t); if (T.length > 49) T.shift(); this.count++; if (T.length < 7) return;
    // the line that goes best through the last two beats: no tick is on time, all of them are
    const m = T.length - 1, per = (T[m] - T[0]) / m; let at = 0; T.forEach((x, i) => { at += x + (m - i) * per; }); this.ref = { beat: this.count / 24, t: at / T.length, per: per * 24 }; this.ticked = t;
  }
  // no clock: the tempo of kicks that follow each other evenly
  kick(t) {
    const K = this.kicks; K.push(t); if (K.length > 9) K.shift(); if (this.clocked(t) || K.length < 5) return;
    const gaps = K.slice(1).map((x, i) => x - K[i]), mid = [...gaps].sort((a, b) => a - b)[gaps.length >> 1]; if (mid > 2 || gaps.filter((g) => Math.abs(g / mid - 1) < .08).length < gaps.length * .7) return;
    const even = gaps.filter((g) => Math.abs(g / mid - 1) < .08), gap = even.reduce((a, b) => a + b) / even.length; let per = gap; while (per < .28) per *= 2; while (per > .9) per /= 2;
    const r = this.ref, close = r && Math.abs(r.per / per - 1) < .1; this.ref = { beat: close ? Math.round(r.beat + (t - r.t) / r.per) : 0, t, per };
  }
  clocked(t) { return this.ticked !== undefined && t - this.ticked < 1; }

  // what the ear says at each of its frames
  frame(t) {
    this.fall(t); const { e, ref } = this, ev = this.events; this.events = [];
    return { t, lv: [e.bass, e.voice, e.air, Math.min(1, Math.max(e.kick, .85 * e.bass, .8 * e.clap, .75 * e.acid, .7 * e.voice, .4 * e.air)), e.mine, e.acid], ev, bpm: ref ? 60 / ref.per : 0, sure: ref && (this.clocked(t) || t - (this.kicks.at(-1) ?? -99) < 12) ? 1 : 0, beat: ref ? ref.beat + (t - ref.t) / ref.per : 0, on: this.on.size > 0 || t - this.heard < 2 };
  }
}
