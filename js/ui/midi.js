// MIDI on the page: what the knobs and the buttons of a controller do, which note is which sound, and the window where both are taught by touching them.
import { S, emit } from '../state.js';
import { ear, wires } from '../core.js';
import { go } from '../player.js';
import { keep, kept } from '../store.js';
import { SRC } from '../audio/wires.js';
import { PARTS } from '../audio/notes.js';
import { button, dialog, h, iconButton, toast, toggle } from './dom.js';
import { asIs, tr } from '../lang.js';
import { stagehand } from './live.js';

// what a button can do; the last one is for a knob or a slider
const ACTS = [['next', 'scène suivante'], ['prev', 'scène d’avant'], ['dark', 'noir'], ['hold', 'figer l’image'], ['tap', 'taper le tempo'], ['depth', 'intensité'], ...Array.from({ length: 9 }, (_, i) => [`scene${i + 1}`, `scène ${i + 1}`])];
const RUN = { next: () => go(S.project.at + 1), prev: () => go(S.project.at - 1), dark: () => stagehand.blackout(), hold: () => stagehand.freeze(), tap: () => ear.tapNow(), depth: (v) => { wires.depth = Math.round(v * 150) / 100; emit('depth'); } };
for (let i = 0; i < 9; i++) RUN[`scene${i + 1}`] = () => { if (i < S.project.scenes.length) go(i); };
const USUAL = { kick: 'note 36, canal 10', bass: 'les notes graves', acid: 'les notes aiguës', air: 'notes 42 et 46, canal 10', clap: 'notes 38 et 39, canal 10', voice: 'aucune' };

// this machine's own: { acts: { 'cc:1:20': 'next' }, sounds: { '10:36': 'kick', '2:*': 'bass' } }
const only = (o, ok) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => ok(v))), mine = kept('midi', null);
const map = { acts: only(mine?.acts, (v) => v in RUN), sounds: only(mine?.sounds, (v) => PARTS.includes(v)) };
const use = () => { ear.played.notes.map = map.sounds; }, save = () => { keep('midi', map); use(); redraw(); }; use(); wires.knobs = new Map();

// ---- the parts of the page that say something of it, drawn again when it changes; those that have left the page are forgotten
const views = new Set(), view = (el, draw) => { views.add({ el, draw, seen: false }); draw(); return el; };
function redraw() { for (const v of views) { if (v.el.isConnected) { v.seen = true; v.draw(); } else if (v.seen) views.delete(v); } }
ear.addEventListener('change', redraw);

// ---- what is touched on the controller
const name = (type, ch, n) => (n === '*' ? `tout le canal ${ch}` : `${type === 'cc' ? 'bouton' : 'note'} ${n}, canal ${ch}`);
const was = new Map(); let waiting = null, last = null; // waiting: { type, el, fn }: the next one touched is for it
const learn = (type, el, fn) => { waiting = fn ? { type, el, fn } : null; redraw(); }, learning = (el) => waiting?.el === el;
ear.control = (m) => {
  const key = `${m.type}:${m.ch}:${m.n}`, pressed = m.type === 'note' ? m.v > 0 : m.v >= .5 && !(was.get(key) >= .5); was.set(key, m.v); if (m.type === 'cc') wires.knobs.set(`${m.ch}:${m.n}`, m.v);
  if (m.v || m.type === 'cc') { last = m; if (said?.isConnected) said.textContent = tr(heard()); }
  if (waiting && !waiting.el.isConnected) waiting = null; // its window is gone
  if (waiting) { if ((waiting.type === 'any' || waiting.type === m.type) && (m.type === 'cc' || m.v)) { const { fn } = waiting; waiting = null; fn(m); redraw(); } return true; }
  const act = map.acts[key]; if (!act) return false; if (!S.project && act !== 'tap') return true;
  if (act === 'depth') RUN.depth(m.v); else if (pressed) RUN[act](); return true;
};

// ---- the controller beside another sound: off until it is asked for, and off again as soon as another sound is chosen
async function useController(on) { try { return await ear.setController(on); } catch (e) { toast(e.message, { time: 8000 }); return false; } }

// ---- a setting that follows a knob: which one
export function knobRow(w, put) {
  const el = h('.knob'), take = () => learn('cc', el, put), here = w.n !== undefined, one = here && name('cc', w.ch, w.n);
  if (!here && ear.played.open) waiting = { type: 'cc', el, fn: put };
  return view(el, () => {
    if (!ear.played.open) return el.replaceChildren(h('p.note', null, here ? `Suit le ${one}. Le MIDI est fermé.` : 'Le MIDI est fermé.'), button('ouvrir le MIDI', async () => { if (await useController(true) && !here) take(); }, { cls: 'line' }));
    el.replaceChildren(h('p.note', null, learning(el) ? 'Tourne un bouton de ton contrôleur…' : here ? `Suit le ${one}.` : 'Aucun bouton choisi.'), button(learning(el) ? 'annuler' : here ? 'en choisir un autre' : 'choisir', () => (learning(el) ? learn() : take()), { cls: 'line' }));
  });
}

// ---- the window
let said = null; const heard = () => (last ? `reçu : ${name(last.type, last.ch, last.n)}` : 'rien reçu pour l’instant');
// one line: what it is, what does it now, a button to teach it, one to forget it
function line(title, type, now, usual, put, forget) {
  const el = h('.learn'); return view(el, () => {
    const l = now(), wait = learning(el); el.classList.toggle('on', wait);
    el.replaceChildren(h('span', null, title), h('span.n', null, wait ? (type === 'any' ? 'touche un bouton…' : 'joue une note…') : l.length ? asIs(l.map((x) => tr(x)).join(' ; ')) : usual), iconButton('x', `Oublier, ${title}`, forget, { cls: l.length && !wait ? '' : 'none', tabIndex: l.length && !wait ? 0 : -1 }), button(wait ? 'annuler' : 'apprendre', () => (wait ? learn() : learn(type, el, put)), { cls: 'line' }));
  });
}
const keysOf = (o, v) => Object.keys(o).filter((k) => o[k] === v);
const actLine = ([k, title]) => line(title, 'any', () => keysOf(map.acts, k).map((x) => name(...x.split(':'))), '', (m) => { map.acts[`${m.type}:${m.ch}:${m.n}`] = k; save(); }, () => { for (const x of keysOf(map.acts, k)) delete map.acts[x]; save(); });
// a drum is one note; the bass, the acid and the voices are all the notes of a channel
const soundLine = (k) => line(SRC[k].name, 'note', () => keysOf(map.sounds, k).map((x) => name('note', ...x.split(':'))), USUAL[k], (m) => { map.sounds[`${m.ch}:${['kick', 'clap', 'air'].includes(k) ? m.n : '*'}`] = k; save(); }, () => { for (const x of keysOf(map.sounds, k)) delete map.sounds[x]; save(); });

export function openMidi() {
  const now = h('div'); said = h('p.note', { role: 'status' }, heard());
  view(now, () => {
    const alone = ear.src === 'midi', open = ear.played.open, names = ear.played.names;
    now.replaceChildren(...[!alone && toggle('utiliser un contrôleur avec ce son', open, (v) => useController(v).then(redraw)), !alone && h('p.note', null, 'Éteint, la page laisse le MIDI libre pour les autres. Choisir un autre son l’éteint aussi.'), open && h('p', null, names.length ? asIs(names.join(', ')) : 'aucun appareil MIDI branché')].filter(Boolean));
  });
  const direct = () => ear.src === 'midi' && ear.played.follows, sounds = h('.col'), acts = h('.col', null, h('h2', null, 'les commandes'), h('p.note', null, 'Pour chacune : apprendre, puis touche le bouton ou la touche qui doit la faire.'), h('.lines', null, ACTS.map(actLine)));
  view(sounds, () => { const s = `${ear.src === 'midi'}${direct()}`; if (sounds.dataset.s === s) return; sounds.dataset.s = s; sounds.replaceChildren(h('h2', null, 'les sons'), ...(ear.src !== 'midi' ? [h('p.note', null, 'Avec la source MIDI, dis ici quelle note est le kick, la basse, l’acide…')] : direct() ? [h('p.note', null, 'Le FM-1 est suivi directement : rien à régler.')] : [h('p.note', null, 'La page devine. Si elle se trompe : apprendre, puis joue la note.'), h('.lines', null, PARTS.map(soundLine))])); });
  dialog('MIDI', h('.two-cols', null, h('.col', null, h('h2', null, 'l’appareil'), now, said, sounds), acts), { cls: 'mid', onclose: () => learn() });
}
