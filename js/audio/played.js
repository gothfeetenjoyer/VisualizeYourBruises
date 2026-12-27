// What is played, told by MIDI instead of heard. An FM-1 running TAWA is asked what leaves it (fm1.js); any other machine tells it by its notes and its
// clock (notes.js); and whatever is turned or pressed on a controller goes to the page.
import { Fm1, TOLD, isAnswer } from './fm1.js';
import { Notes } from './notes.js';
import { Ports } from './midi.js';

export const FM1 = /TAWA|FM-?1\b|LILY|ALL ?NIGHTER|M-?VAVE/i;
const EVERY = .013, LOST = .09, SILENT = 1.5; // seconds: between two questions; an answer that will not come; an FM-1 that does not know the question
const NOW = .3, BUILD = .08, DRUMS = 1.4; // how often its track is asked, while it builds a drop, and its drums
const now = () => performance.now() / 1000;

export class Played {
  // changed(): the devices, or whether the FM-1 answers; control({ type: 'cc' | 'note', ch, n, v }): true when the page used it
  constructor(changed, control) {
    this.changed = changed; this.control = control; this.ports = new Ports((d, t, name) => this.take(d, t, name), () => this.look()); this.fm = new Fm1(); this.notes = new Notes(); this.whole = false; this.rest();
  }
  rest() { this.out = null; this.asked = this.got = this.first = -9; this.askedNow = this.askedDrums = -9; this.id = ''; this.low = this.kicked = this.dropped = -9; this.kicks = 0; this.last = null; clearTimeout(this.timer); this.fm.reset(); this.notes.reset(); }
  get open() { return !!this.ports.access; }
  get names() { return [...new Set(this.ports.inputs.map((p) => p.name || 'MIDI'))].filter((n) => !/midi through/i.test(n)); }
  // whole: what is played is wanted too, not only the controller
  async start(whole) { await this.ports.open((names) => whole && names.some((n) => FM1.test(n))); this.whole = whole; this.rest(); this.look(); }
  stop() { this.ports.close(); this.whole = false; this.rest(); }
  // the FM-1 among what is plugged
  look() { const out = this.whole ? this.ports.outputs.find((p) => /TAWA/i.test(p.name)) || this.ports.outputs.find((p) => FM1.test(p.name)) : null; if (out !== this.out) { this.out = out || null; this.first = now(); this.got = -9; this.fm.reset(); this.ask(); } this.changed(); }
  // it answers what it is asked; it is there but says nothing
  get follows() { return !!this.out && now() - this.got < SILENT; }
  get mute() { return !!this.out && !this.follows && now() - this.first > SILENT; }

  // one question after the other, each when the last is answered: what leaves it all the time, its track and its drums now and then
  ask() {
    clearTimeout(this.timer); const { out, fm } = this, t = now(); if (!out) return; const wait = (this.asked > this.got ? LOST : EVERY) * (this.mute ? 12 : 1) - (t - this.asked);
    if (wait > .001) { this.timer = setTimeout(() => this.ask(), wait * 1000); return; }
    try {
      this.asked = t; out.send(Fm1.ask(fm.w)); if (this.follows && t - this.askedNow > (fm.build ? BUILD : NOW)) { this.askedNow = t; out.send(Fm1.NOW); } if (this.follows && t - this.askedDrums > DRUMS) { this.askedDrums = t; out.send(Fm1.KIT); }
    } catch { this.out = null; this.refused = true; this.changed(); return; } // no long messages allowed: its notes are what is left
    this.timer = setTimeout(() => this.ask(), LOST * 1000);
  }
  take(d, t, name) {
    if (d[0] === 0xf0) {
      if (!this.out || !isAnswer(d)) return; const was = this.follows; if (!this.fm.take(d, t)) return;
      if ((d[4] & 0x3f) === 0x0d) { this.got = now(); this.ask(); } else if (this.fm.now && this.fm.now.id !== this.id) { this.id = this.fm.now.id; this.askedDrums = -9; } if (!was) this.changed(); return;
    }
    const type = d[0] & 0xf0, ch = (d[0] & 15) + 1; if (type === 0xb0 && d[1] < 120) { this.control({ type: 'cc', ch, n: d[1], v: d[2] / 127, name }); return; }
    if ((type === 0x90 || type === 0x80) && this.control({ type: 'note', ch, n: d[1], v: type === 0x90 ? d[2] / 127 : 0, name })) return;
    if (this.whole && !(this.follows && FM1.test(name))) this.notes.take(d, t, name);
  }

  // what the ear says at each of its frames: from the FM-1 when it answers, else from the notes; from both when another machine plays with it
  frame(t) {
    const f = this.notes.frame(t); if (this.follows) this.with(f, t);
    // the drop: the lows had gone and come back with the kick, or the kick alone had been away for two bars
    const per = f.bpm ? 60 / f.bpm : .4;
    for (const e of [...f.ev]) {
      if (e.kind === 'drop') { if (e.t - this.dropped < 4) f.ev.splice(f.ev.indexOf(e), 1); else this.dropped = e.t; }
      if (e.kind === 'kick') { if (this.kicks > 8 && e.t - this.dropped > 4 && (e.t - Math.max(this.low, this.kicked) > .85 || e.t - this.kicked > 7 * per)) { this.dropped = e.t; f.ev.push({ kind: 'drop', s: 1, t: e.t }); } this.kicked = e.t; this.kicks++; }
      if (e.kind === 'bass') this.low = e.t;
    }
    return f;
  }
  with(f, t) {
    const { fm } = this, L = fm.level.map((x) => x * x), put = (i, v) => { f.lv[i] = Math.max(f.lv[i], v); }, mine = Fm1.bandOf(this.notes.band), ev = fm.events.filter((e) => e.kind !== 'mine' || e.band === mine); fm.events = [];
    f.ev.push(...ev); for (const e of ev) if (e.kind === 'kick') f.ev.push({ kind: 'volume', s: e.s, t: e.t });
    if (fm.playing) { put(0, L[TOLD.indexOf('bass')]); put(5, L[TOLD.indexOf('acid')]); put(2, L[TOLD.indexOf('air')]); put(3, fm.loud); put(4, fm.mine(this.notes.band)); this.last = { beat: fm.beat(t), t, per: 60 / fm.bpm }; f.on = true; }
    if (this.last) { f.beat = this.last.beat + (t - this.last.t) / this.last.per; f.bpm = fm.bpm; f.sure = 1; }
  }
}
