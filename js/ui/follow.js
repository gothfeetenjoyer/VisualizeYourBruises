// What an effect or a layer reacts to: said on its row, moving with the sound, and changed in one gesture.
import { S, edit, emit } from '../state.js';
import { h, menu } from './dom.js';
import { asIs, tr } from '../lang.js';
import { EFFECTS } from '../gfx/effects.js';
import { MOTIFS } from '../gfx/motifs.js';
import { SRC, wire } from '../audio/wires.js';
import { clone, defsOf } from '../model.js';
import { ear, wires } from '../core.js';
import { corde, toPos, toVal } from './corde.js';

export const SOUNDS = ['kick', 'bass', 'acid', 'air', 'clap', 'voice', 'volume', 'beat', 'drop'];
const MORE = ['chance', 'slow', 'mouse', 'cc'];

const isLayer = (o) => !!o.fx, defs = (o) => (isLayer(o) ? defsOf(o) : EFFECTS[o.type].p), ready = (o) => (isLayer(o) ? MOTIFS[o.motif] : EFFECTS[o.type])?.w || {};
const main = (o) => (isLayer(o) ? (o.type === 'all' ? 'op' : 'taille') : defs(o).find((d) => d.t === 'num').k); // what moves when nothing says it
// a setting plugged for the first time: as its effect does it, or a good third of its string away
export function plugged(o, k) {
  if (k === 'taille' && isLayer(o)) return wire('kick', +Math.min(6, o.p[k] * 1.2).toFixed(3));
  const d = defs(o).find((x) => x.k === k), p = toPos(d, o.p[k]), far = +toVal(d, p < .62 ? p + .34 : p - .34).toFixed(3), w = clone(ready(o)[k] || wire('kick', far));
  if (Math.abs(toPos(d, w.to) - p) < .04) w.to = far; return w;
}
export const heardBy = (o) => [...new Set(Object.values(o.w).map((w) => w.src))];

// one of its settings on one sound: how far and how strongly do not change
export function plug(o, k, src) { edit(() => { const w = o.w[k] || plugged(o, k); o.w[k] = wire(src, w.to, { gain: w.gain }); }); emit('wire'); }
// everything it does with the sound, on that one sound; null: it no longer listens
export function follow(o, src) {
  edit(() => {
    if (!src) { o.w = {}; return; }
    if (!Object.keys(o.w).length) { const keys = Object.keys(ready(o)); for (const k of keys.length ? keys : [main(o)]) o.w[k] = plugged(o, k); }
    const knob = src === 'cc' && Object.values(o.w).find((w) => w.src === 'cc'); for (const k of Object.keys(o.w)) o.w[k] = wire(src, o.w[k].to, { gain: o.w[k].gain, ...(knob ? { ch: knob.ch, n: knob.n } : {}) });
  });
  if (S.wire) { S.wire = null; emit('select'); } emit('wire');
}

// ---- the name of the sound, on the row
const live = new Set();
const pull = (o) => { let v = 0; for (const k of Object.keys(o.w)) v = Math.max(v, wires.pull(`${o.id}.${k}`, o.w[k])); return Math.min(1, v); };
const beats = () => h('span.beats', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
export function tag(o, name) {
  const now = heardBy(o), said = now.map((s) => tr(SRC[s].name)).join(', '), bar = beats();
  const el = h('button.hears', { type: 'button', class: now.length ? 'on' : '', 'aria-haspopup': 'menu', title: now.length ? `Réagit à : ${said}. Touche pour changer.` : 'Faire réagir au son', 'aria-label': now.length ? `${name} réagit à ${said}, changer` : `Faire réagir ${name} au son`, onclick: (e) => { e.stopPropagation(); openSounds(el, o, name); }, ondblclick: (e) => e.stopPropagation() }, bar, h('span', null, now.length ? now.length > 1 ? asIs(`${tr(SRC[now[0]].name)} +${now.length - 1}`) : SRC[now[0]].name : 'son'));
  live.add({ el, bar, get: () => pull(o) }); return el;
}
function openSounds(anchor, o, name) {
  const now = heardBy(o), item = (s) => ({ text: SRC[s].name, on: now.includes(s), do: () => follow(o, s) });
  menu(anchor, [{ title: `${name} réagit à` }, ...SOUNDS.map(item), ...MORE.filter((s) => now.includes(s)).map(item), '-', { text: 'rien', on: !now.length, do: () => follow(o, null) }], { width: 200 });
}

// ---- the same as a small board, at the top of its settings: each sound shows itself as it is heard
export function board(o, strings) {
  const now = heardBy(o), cell = (s) => { const bar = h('i.lit', { 'aria-hidden': 'true' }), el = h('button', { type: 'button', role: 'radio', 'aria-checked': String(s ? now.includes(s) : !now.length), onclick: () => follow(o, s) }, s ? SRC[s].name : 'rien', s && bar); if (s) live.add({ el, bar, get: () => ear.now(s) }); return el; };
  const other = now.filter((s) => MORE.includes(s) || s === 'mine'), W = Object.values(o.w);
  const much = W.length > 0 && corde({ def: { k: 'gain', n: 'à quel point', min: 0, max: 2, d: 1, u: '%', c: 1 }, get: () => W[0].gain, set: (v) => edit(() => { for (const w of W) w.gain = v; }, { key: o.id + 'gain', quiet: true }) }); if (much) strings.push(much);
  return h('.react', null, h('p', null, 'réagit à', other.length > 0 && h('span', null, asIs(other.map((s) => tr(SRC[s].name)).join(', ')))), h('.seg', { role: 'radiogroup', 'aria-label': 'Réagit à', style: { gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' } }, [...SOUNDS, null].map(cell)), much);
}

// once a picture; what has left the page is forgotten
export function tick() {
  for (const t of live) {
    if (!t.el.isConnected) { live.delete(t); continue; } if (!t.el.offsetParent) continue;
    const v = t.get(); if (Math.abs(v - (t.v ?? -1)) < .02) continue; t.v = v;
    if (t.bar.className === 'lit') t.bar.style.transform = `scaleX(${v.toFixed(2)})`; else { const [a, b, c] = t.bar.children; a.style.transform = `scaleY(${(.25 + .6 * v).toFixed(2)})`; b.style.transform = `scaleY(${(.3 + .7 * v).toFixed(2)})`; c.style.transform = `scaleY(${(.2 + .5 * v * v).toFixed(2)})`; }
  }
}
