// A wire: one sound moving one setting. The setting rests at its own value and goes towards wire.to when the sound comes.
//   { src, mode: 'hit' | 'flow', to, gain, gate, up, down, every, bars }
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// what a setting can be wired to; lv: its place among the ear's levels
export const SRC = {
  kick: { name: 'kick', say: 'le kick', down: 220 },
  bass: { name: 'basse', say: 'la basse', lv: 0, down: 160, flow: true },
  acid: { name: 'acide', say: 'l’acide', lv: 5, down: 140, flow: true },
  air: { name: 'charley', say: 'les charleys', lv: 2, down: 120 },
  clap: { name: 'clap', say: 'le clap', down: 240 },
  voice: { name: 'voix', say: 'les voix', lv: 1, down: 260, flow: true },
  volume: { name: 'volume', say: 'le volume', lv: 3, down: 300, flow: true },
  mine: { name: 'ma bande', say: 'ma bande', lv: 4, down: 200, flow: true },
  beat: { name: 'temps', say: 'le temps', down: 260 },
  drop: { name: 'drop', say: 'le drop', down: 2600 },
  chance: { name: 'hasard', say: 'le hasard', down: 200, up: 90 },
  slow: { name: 'onde lente', say: 'une onde lente', down: 0, flow: true, only: true },
  mouse: { name: 'souris', say: 'la souris', down: 200, flow: true, only: true },
  cc: { name: 'bouton MIDI', say: 'un bouton MIDI', down: 200, flow: true, only: true }, // ch, n: which one of the controller; learned when it is turned
};
export const wire = (src, to, more = {}) => ({ src, mode: SRC[src].flow ? 'flow' : 'hit', to, gain: 1, gate: src === 'drop' ? 0 : .1, up: SRC[src].up ?? (SRC[src].flow ? 30 : 6), down: SRC[src].down, every: 1, bars: 1, ...more });

export class Wires {
  constructor() { this.mem = new Map(); this.depth = 1; this.mouse = [.5, .5]; this.knobs = new Map(); this.sig = { t: 0, dt: 0, hits: [], lv: [0, 0, 0, 0, 0, 0], beat: 0, kick: 0 }; this.n = 0; }
  // once a picture, with what the listener heard
  begin(sig) {
    const last = this.sig.beat; this.sig = sig; this.n++;
    if (Math.floor(sig.beat) > Math.floor(last) && sig.beat - last < 2) sig.hits.push({ kind: 'beat', s: 1, t: sig.t, beat: Math.floor(sig.beat) });
    if (this.n % 600 === 0) for (const [k, m] of this.mem) if (this.n - m.n > 300) this.mem.delete(k);
  }
  // 0..1: how far the wire pulls now
  pull(key, w) {
    const { sig } = this; let m = this.mem.get(key); if (!m) this.mem.set(key, m = { e: 0, from: 0, s: 0, t0: -99, h: -99, quick: 1e9, count: 0, n: 0, r: .5 });
    if (m.n === this.n) return m.e; m.n = this.n;
    const def = SRC[w.src]; if (!def) return 0;
    if (w.src === 'slow') return m.e = .5 - .5 * Math.cos(2 * Math.PI * sig.beat / (4 * (w.bars || 1)));
    if (w.src === 'mouse') { const v = this.mouse[w.axis === 'y' ? 1 : 0]; return m.e += (v - m.e) * (1 - Math.exp(-sig.dt * 12)); }
    if (w.src === 'cc') { const v = this.knobs.get(`${w.ch}:${w.n}`); return v === undefined ? m.e : (m.e += (v - m.e) * (1 - Math.exp(-sig.dt * 40))); } // it rests until the knob is touched
    if (w.mode === 'flow') {
      let v;
      if (w.src === 'beat') v = .5 + .5 * Math.cos(2 * Math.PI * sig.beat / (w.every || 1));
      else if (w.src === 'chance') { const b = sig.beat / (2 * (w.every || 1)), i = Math.floor(b), f = b - i, u = f * f * (3 - 2 * f); v = hash(i) * (1 - u) + hash(i + 1) * u; }
      else v = def.lv !== undefined ? sig.lv[def.lv] : w.src === 'kick' ? sig.kick || 0 : m.s * Math.exp(-(sig.t - m.t0) * 6);
      if (w.src === 'clap' || w.src === 'drop') for (const h of sig.hits) if (h.kind === w.src) { m.s = h.s; m.t0 = h.t; }
      v = clamp((clamp(v) - w.gate) / (1 - Math.min(.95, w.gate))) * w.gain;
      return m.e = clamp(m.e + (v - m.e) * (1 - Math.exp(-sig.dt * 2300 / Math.max(8, v > m.e ? w.up : w.down))));
    }
    // from the picture that shows it, at its full height: the ear may have needed 10 ms or 40 to be sure of it
    const on = w.src === 'chance' ? 'beat' : w.src;
    for (const h of sig.hits) if (h.kind === on && h.s >= w.gate && m.count++ % (w.every || 1) === 0) {
      // sounds close together (KICK VAR, a roll): the setting falls faster, so that each one is seen and not only the first
      const gap = (h.t - m.h) * 1000; m.quick = gap > 0 && gap < 250 ? gap * 1.35 : 1e9; m.h = h.t;
      m.from = m.e; m.t0 = Math.max(h.t, sig.t); m.s = w.src === 'chance' ? hash(h.beat + key.length * 7.7) : clamp((.6 + .4 * h.s) * w.gain);
    }
    const x = (sig.t - m.t0) * 1000, up = w.up < 17 ? 0 : w.up; // shorter than a picture: at once
    if (w.src === 'chance') return m.e = x < w.up ? m.from + (m.s - m.from) * (x / w.up) : m.s;
    if (x < 0) return m.e;
    const fall = m.s * Math.exp(-Math.max(0, x - up) * 2.3 / Math.max(10, Math.min(w.down, m.quick)));
    return m.e = x < up ? Math.max(m.from * (1 - x / up), m.s * x / up) : fall;
  }
  value(id, key, base, w) { return w ? base + (w.to - base) * this.pull(id + '.' + key, w) * this.depth : base; }
}
