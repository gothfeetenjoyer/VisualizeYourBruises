// The panel on the right: the settings of what is selected, and what each of them follows in the sound.
import { S, edit, emit, fxNow, layerNow, on, scene } from '../state.js';
import { button, h, icon, iconButton, menu, prompt, segments, select, toast, toggle } from './dom.js';
import { asIs, tr } from '../lang.js';
import { COLOUR, FONTS, FORMATS, LAYER_P, MOVE, MOVES, PLACE, REPEAT, REPEATS, WORD, clone, defsOf, effect, uid } from '../model.js';
import { EFFECTS, defaults } from '../gfx/effects.js';
import { BLENDS, ZONES } from '../gfx/glsl.js';
import { MOTIFS } from '../gfx/motifs.js';
import { SRC, wire } from '../audio/wires.js';
import { bandHz } from '../audio/ear.js';
import { aspect, ear, media, thumbs, wires } from '../core.js';
import { corde } from './corde.js';
import { board, plugged } from './follow.js';
import { PALETTES, VARIANTS } from '../looks.js';
import * as fonts from '../fonts.js';
import * as looks from '../mylooks.js';
import { pickFiles } from './files.js';
import { lockNow } from './layers.js';
import { cutNow, setTool } from './stage.js';
import { carry, isPicture, setFit, setFormat, sided } from './box.js';
import { FITS } from '../gfx/fit.js';
import { knobRow } from './midi.js';

const box = document.getElementById('panel');
const HEARD = { kick: [30, 300], bass: [30, 160], acid: [200, 3000], voice: [300, 4000], air: [7000, 16000], clap: [1000, 7000], volume: [30, 16000] }; // where each one is on the spectrum
let strings = [], heard = null; // the strings on show, and what the wire's little drawings need

const list = (names) => names.map((n, i) => [i, n]);
const owner = () => fxNow() || layerNow();
const defsNow = () => { const f = fxNow(); return f ? EFFECTS[f.type].p : defsOf(layerNow()); };

// one setting, as the string or the choice it is
function setting(o, d) {
  const k = d.k, key = o.id + k, set = (v) => edit(() => { o.p[k] = v; }, { key, quiet: true });
  if (d.t === 'pick') return select(d.n, list(d.o), o.p[k], set);
  if (d.t === 'flag') return toggle(d.n, o.p[k], set);
  if (d.t === 'cols') return colours(o.p.cols, d.min, d.max, (v) => { o.p.cols = v; }, key);
  if (d.t === 'text') { const i = h('input.t', { type: 'text', value: o.p[k], 'aria-label': d.n, oninput: () => set(i.value) }); return h('label.field', null, h('span', null, d.n), i); }
  const c = corde({ def: d, get: () => o.p[k], set, wire: () => o.w[k] || null, setTo: (v) => edit(() => { o.w[k].to = v; }, { key: key + 'to', quiet: true }), onwire: () => openWire(o, d) });
  c.key = o.id + '.' + k; strings.push(c); return c;
}
const settings = (o, defs) => defs.map((d) => setting(o, d));

function colours(value, min, max, put, key) {
  const row = h('.cols'), draw = () => {
    row.replaceChildren(...[h('span.n', null, 'couleurs'), ...value.map((c, i) => { const inp = h('input', { type: 'color', value: c, 'aria-label': `Couleur ${i + 1}`, oninput: () => { value = value.map((x, j) => (j === i ? inp.value : x)); chip.style.background = inp.value; edit(() => put(value), { key: key + 'c' + i, quiet: true }); } }); const chip = h('label.chip', { style: { background: c }, title: value.length > min ? 'Clic droit pour enlever' : '', oncontextmenu: (e) => { if (value.length > min) { e.preventDefault(); value = value.filter((_, j) => j !== i); edit(() => put(value)); } } }, inp); return chip; }),
      value.length < max && iconButton('plus', 'Ajouter une couleur', () => { value = [...value, value.at(-1)]; edit(() => put(value)); }),
      iconButton('drop', 'Palettes', (e) => menu(e.currentTarget, [...PALETTES.map(([name, ...c]) => ({ el: h('button.pal', { type: 'button', 'aria-label': `Palette ${name}`, onclick: () => { value = Array.from({ length: Math.max(min, Math.min(max, value.length)) }, (_, i) => c[i % c.length]); edit(() => put(value)); } }, h('span', null, ...c.map((x) => h('i', { style: { background: x } }))), h('small', null, name)) })), '-', { text: 'à l’envers', stay: true, do: () => { value = [...value].reverse(); edit(() => put(value)); } }, value.length > min && { text: 'une couleur de moins', do: () => { value = value.slice(0, -1); edit(() => put(value)); } }]))].filter(Boolean));
  }; draw(); return row;
}

/* ---------- a layer ---------- */
const TABS = { word: ['mot', 'calque', 'couleurs', 'mouvement'], motif: ['motif', 'calque', 'couleurs', 'mouvement'], all: ['calque'] };
const tabsOf = (l) => TABS[l.type] || ['calque', 'couleurs', 'mouvement'];
const EVERY = [['kick:1', 'à chaque kick'], ['kick:2', 'tous les 2 kicks'], ['kick:4', 'tous les 4 kicks'], ['kick:8', 'tous les 8 kicks'], ['kick:16', 'tous les 16 kicks'], ['clap:1', 'à chaque clap'], ['beat:4', 'à chaque mesure'], ['beat:16', 'toutes les 4 mesures'], ['drop:1', 'à chaque drop']];
const every = (l) => [select('change', EVERY, `${l.suite.src}:${l.suite.every}`, (v) => edit(() => { const [src, n] = v.split(':'); l.suite.src = src; l.suite.every = +n; })), toggle('dans le désordre', l.suite.chance, (v) => edit(() => { l.suite.chance = v; }, { quiet: true }))];

export function fit(l, how) {
  const A = aspect(), m = media.get(l.media), c = l.crop || [0, 0, 1, 1], r = m ? m.w * (c[2] - c[0]) / (m.h * (c[3] - c[1])) : A;
  edit(() => { const p = { ...l.p }, w = clone(l.w); Object.assign(l.p, { x: 0, y: 0, rot: 0 }); if (how) Object.assign(l.p, { lx: 1, ly: 1, taille: how === 'fill' && l.type !== 'word' ? (r > A ? r / A : A / r) : 1 }); carry(l, p, w); });
}
function tools(l) {
  const pic = isPicture(l), t = (name) => (S.tool === name ? 'on' : '');
  return h('.tools', null,
    l.type === 'draw' && iconButton('pen', 'Dessiner', () => setTool(S.tool === 'draw' ? 'move' : 'draw'), { cls: t('draw') }),
    pic && l.type !== 'draw' && iconButton('erase', 'Gommer', () => setTool(S.tool === 'erase' ? 'move' : 'erase'), { cls: t('erase') }),
    pic && iconButton('crop', 'Recadrer', () => setTool(S.tool === 'crop' ? 'move' : 'crop'), { cls: t('crop') }),
    pic && iconButton('mirror', 'Retourner', () => edit(() => { l.mirror = !l.mirror; }), { cls: l.mirror ? 'on' : '' }),
    l.type !== 'all' && iconButton('lock', l.lock ? 'Déverrouiller' : 'Verrouiller : il ne bouge plus sur l’image', () => lockNow(l), { cls: l.lock ? 'on' : '' }),
    l.type !== 'all' && iconButton('fit', 'Placer', (e) => menu(e.currentTarget, [pic && { text: 'remplir le cadre', do: () => fit(l, 'fill') }, l.type !== 'motif' && { text: 'tenir dans le cadre', do: () => fit(l, 'in') }, { text: 'remettre au centre', do: () => fit(l) }])));
}
function layerTab(l, tab) {
  if (tab === 'motif') return [board(l, strings), ...settings(l, MOTIFS[l.motif].p)];
  if (tab === 'mot') return wordTab(l);
  if (tab === 'couleurs') return [...settings(l, COLOUR), l.type !== 'motif' && l.p.contour > 0 && inkRow(l)];
  if (tab === 'mouvement') return [
    select('bouger', list(MOVES), l.move, (v) => edit(() => { l.move = v; })), l.move > 0 && settings(l, MOVE), ...(l.type === 'motif' ? [] : [select('répéter', list(REPEATS), l.repeat, (v) => edit(() => { l.repeat = v; })), l.repeat > 0 && settings(l, REPEAT.filter((d) => (d.k === 'rn' ? [1, 3, 6].includes(l.repeat) : d.k === 'rc' ? l.repeat === 1 : d.k === 'rd' ? [1, 3, 6].includes(l.repeat) : d.k === 'rv' ? l.repeat !== 5 : l.repeat !== 3)))]), 'media' in l && l.type === 'image' && series(l)];
  if (l.type === 'all') return [h('p.note', null, 'Les effets de ce calque passent sur tout ce qui est en dessous.'), select('fusion', list(BLENDS), l.blend, (v) => edit(() => { l.blend = v; })), settings(l, PLACE.filter((d) => d.k === 'op'))];
  const pic = l.type === 'image' && l.media && !media.get(l.media)?.moving;
  return [pic && toggle('enlever le fond', !!l.cut, (v) => cutNow(l, v)), pic && l.cut && l.reach !== undefined && reachRow(l),
    select('fusion', list(BLENDS), l.blend, (v) => edit(() => { l.blend = v; })), isPicture(l) && select('remplissage', FITS.map((n, i) => [i, n, FIT_SAYS[i]]), l.fit || 0, (v) => setFit(l, v)),
    settings(l, PLACE.filter((d) => (d.k === 'lx' || d.k === 'ly' ? sided(l) : d.k !== 'contour' || l.type !== 'motif'))), l.type !== 'motif' && l.p.contour > 0 && inkRow(l)];
}
const FIT_SAYS = ['tout le cadre, sans déformer', 'la photo entière', 'déformée', 'répétée'];
const inkRow = (l) => { const i = h('input', { type: 'color', value: l.ink, 'aria-label': 'Couleur du contour', oninput: () => { chip.style.background = i.value; edit(() => { l.ink = i.value; }, { key: 'ink', quiet: true }); } }), chip = h('label.chip', { style: { background: l.ink } }, i); return h('.cols', null, h('span.n', null, 'couleur du contour'), chip); };
const reachRow = (l) => corde({ def: { k: 'reach', n: 'jusqu’où enlever', min: 0, max: 1, d: .3, u: '%', c: 1 }, get: () => l.reach, set: (v) => { l.reach = v; }, done: () => cutNow(l, true, l.reach) });

function wordTab(l) {
  const ta = h('textarea.t', { rows: 2, 'aria-label': 'Texte', value: l.text, oninput: () => edit(() => { l.text = ta.value; }, { key: 'text', quiet: true }), onchange: () => edit(() => { l.name = ta.value.split('\n')[0].trim().slice(0, 40) || tr('mot'); }, { key: 'text' }) });
  const nx = h('textarea.t', { rows: 2, 'aria-label': 'Mots suivants', placeholder: 'un mot par ligne', value: l.next.join('\n'), oninput: () => edit(() => { l.next = nx.value.split('\n').filter((x) => x.trim()); }, { key: 'next', quiet: true }), onchange: () => render() });
  return [h('label.field', null, h('span', null, 'texte'), ta), select('police', fonts.fontList(), l.font, (v) => edit(() => { l.font = v; }), { fonts: true, extra: [{ text: 'importer une police', icon: 'plus', do: async () => { const [f] = await pickFiles('.ttf,.otf,.woff,.woff2'); if (!f) return; try { const n = await fonts.add(f); edit(() => { l.font = n; }); } catch (e) { toast(e.message); } } }] }),
    settings(l, WORD), colours(l.cols, 1, 5, (v) => { l.cols = v; }, l.id), h('label.field', null, h('span', null, 'mots suivants'), nx), l.next.length > 0 && every(l)];
}
// several pictures shown in turn
function series(l) {
  const all = [l.media, ...l.more].filter(Boolean), add = async () => { const f = await pickFiles('image/*', true); const ids = []; for (const x of f) try { ids.push(await media.add(x)); } catch (e) { toast(e.message); } if (ids.length) edit(() => { l.more.push(...ids); }); };
  return h('.series', null, h('span.n', null, 'images qui se suivent'), h('.minis', null, ...all.map((id, i) => h('button.mini', { type: 'button', title: all.length > 1 ? 'Enlever cette image' : '', 'aria-label': `Image ${i + 1}${all.length > 1 ? ', enlever' : ''}`, onclick: () => { if (all.length < 2) return; edit(() => { const r = all.filter((_, j) => j !== i); l.media = r[0]; l.more = r.slice(1); if (!i) l.cut = null; }); } }, mini(id))), iconButton('plus', 'Ajouter des images', add)), l.more.length > 0 && every(l));
}
export function mini(id, w = 84, hh = 56, fill = false) { const c = h('canvas', { width: w, height: hh }), draw = () => { const m = media.get(id); if (!m) return; const k = Math[fill && !m.clear ? 'max' : 'min'](w / m.w, hh / m.h), x = c.getContext('2d'); x.clearRect(0, 0, w, hh); try { x.drawImage(m.source, (w - m.w * k) / 2, (hh - m.h * k) / 2, m.w * k, m.h * k); } catch { /* not ready */ } }; draw(); if (!media.all.has(id)) media.addEventListener('ready', function f(e) { if (e.detail === id) { media.removeEventListener('ready', f); draw(); } }); return c; }

// what is hidden can be set too, but nothing of it is seen: said, with the way to show it
const hidden = (o, what) => !o.on && h('.note.hid', null, what, button('montrer', () => edit(() => { o.on = true; }), { cls: 'line' }));
function layerPanel(l) {
  const tabs = tabsOf(l); if (!tabs.includes(S.tab)) S.tab = tabs[0];
  return [h('header', null, h('h2', { title: 'Double-clic pour renommer', ondblclick: () => prompt('renommer le calque', l.name, 'renommer', (v) => edit(() => { l.name = v; })) }, asIs(l.name)), tools(l)), tabs.length > 1 && segments(tabs.map((t) => [t, t]), S.tab, (t) => { S.tab = t; render(); }, { label: 'Réglages' }), h('.scroll', null, hidden(l, 'Ce calque est caché.'), layerTab(l, S.tab)),
    h('footer', null, button('remettre à zéro', () => edit(() => { const d = { p: defsOf(l) }; if (S.tab === 'calque') { delete l.fit; for (const q of PLACE) { l.p[q.k] = q.d; delete l.w[q.k]; } } else if (S.tab === 'couleurs') for (const q of COLOUR) { l.p[q.k] = q.d; delete l.w[q.k]; } else if (S.tab === 'mouvement') { l.move = l.repeat = 0; for (const q of [...MOVE, ...REPEAT]) { l.p[q.k] = q.d; delete l.w[q.k]; } } else { const all = defaults(d); for (const q of S.tab === 'mot' ? WORD : MOTIFS[l.motif].p) { l.p[q.k] = all[q.k]; delete l.w[q.k]; } if (l.type === 'motif') Object.assign(l.w, clone(MOTIFS[l.motif].w)); } })), l.fx.length > 0 && button('garder ses effets', () => keepLook(l.name, l.fx), { cls: 'line' }))];
}
export const keepLook = (name, fx) => prompt('garder ce look', name, 'garder', async (v) => { await looks.add(v, fx); toast(`« ${v} » est dans tes looks`); });

/* ---------- an effect ---------- */
function fxPanel(l, f) {
  const d = EFFECTS[f.type], put = (v) => edit(() => { const [, p, w] = v; f.p = { ...defaults(d), ...clone(p) }; f.w = clone(w === undefined ? d.w : w || {}); }), mine = looks.of(f.type);
  const choices = [['', 'de base', () => put(['', {}])], ...(VARIANTS[f.type] || []).map((v) => [v[0], v[0], () => put(v)]), ...mine.map((m) => ['m' + m.id, m.name, () => edit(() => { const x = clone(m.fx[0]); Object.assign(f, { p: { ...defaults(d), ...x.p }, w: x.w, mel: x.mel, zone: x.zone }); })])];
  const now = choices.find(([k], i) => { if (!i) return JSON.stringify(f.p) === JSON.stringify(defaults(d)); const v = (VARIANTS[f.type] || [])[i - 1]; return v ? JSON.stringify(f.p) === JSON.stringify({ ...defaults(d), ...v[1] }) : false; });
  const some = [select('look', now ? choices : [['?', 'à toi'], ...choices], now ? now[0] : '?', (k) => choices.find((c) => c[0] === k)?.[2]())];
  const mel = corde({ def: { k: 'mel', n: 'mélange', min: 0, max: 1, d: 1, u: '%', c: 1 }, get: () => f.mel, set: (v) => edit(() => { f.mel = v; }, { key: f.id + 'mel', quiet: true }) });
  return [h('header', null, h('h2', null, d.name)), h('.scroll', null, hidden(l, 'Ce calque est caché.') || hidden(f, 'Cet effet est éteint.'), d.warn && h('p.note', null, d.warn), some, board(f, strings), settings(f, d.p.filter((q) => q.t === 'pick')), settings(f, d.p.filter((q) => q.t !== 'pick')), select('agit', list(ZONES), f.zone, (v) => edit(() => { f.zone = v; }, { quiet: true })), mel),
    h('footer', null, button('remettre à zéro', () => put(['', {}])), button('garder ce look', () => keepLook(tr(d.name), [f]), { cls: 'line' }))];
}

/* ---------- what a setting follows ---------- */
function openWire(o, d) {
  if (!o.w[d.k]) edit(() => { o.w[d.k] = plugged(o, d.k); });
  S.wire = { id: o.id, k: d.k }; render(); emit('wire');
}
function wirePanel(o, d) {
  const w = o.w[d.k], src = SRC[w.src], key = o.id + d.k, put = (fn, again) => { edit(fn, { key: key + 'w', quiet: !again }); if (again) render(); };
  const spec = h('canvas.spec', { width: 528, height: 116, role: 'img', 'aria-label': 'Le son en ce moment', title: 'Glisse pour choisir une bande' }), trace = h('canvas.trace', { width: 528, height: 84, role: 'img', 'aria-label': `Ce que fait ${d.n}` });
  let from = null; const at = (e) => { const r = spec.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * 64; };
  const band = (a, b) => { const lo = Math.round(bandHz(Math.min(a, b))), hi = Math.round(bandHz(Math.max(a, b, Math.min(a, b) + 1.5))); S.project.band = [lo, hi]; ear.setBand(lo, hi); emit('dirty'); };
  spec.addEventListener('pointerdown', (e) => { from = at(e); spec.setPointerCapture(e.pointerId); }); spec.addEventListener('pointermove', (e) => { if (from === null) return; const b = at(e); if (Math.abs(b - from) < 1.5) return; if (w.src !== 'mine') { put(() => { Object.assign(w, wire('mine', w.to), { gain: w.gain }); }); band(from, b); from = null; render(); return; } band(from, b); }); spec.addEventListener('pointerup', () => { from = null; });
  heard = { w, key: o.id + '.' + d.k, spec, trace, past: new Float32Array(264) };
  const num = (k, n, min, max, dd, u, c = 1) => corde({ def: { k, n, min, max, d: dd, u, c }, get: () => w[k], set: (v) => put(() => { w[k] = v; }), half: true });
  const two = (a, b) => h('.two', null, a, b), hits = w.mode === 'hit';
  const one = { kick: 'kick', clap: 'clap', drop: 'drop', chance: 'temps' }[w.src] || 'coup', many = one === 'temps' ? one : one + 's';
  const counts = w.src === 'beat' ? [[1, 'à chaque temps'], [2, 'tous les 2 temps'], [4, 'à chaque mesure'], [8, 'toutes les 2 mesures'], [16, 'toutes les 4 mesures'], [32, 'toutes les 8 mesures']] : [1, 2, 3, 4, 8, 16].map((n) => [n, n === 1 ? `à chaque ${one}` : `tous les ${n} ${many}`]);
  const base = corde({ def: { ...d, n: 'de' }, get: () => o.p[d.k], set: (v) => put(() => { o.p[d.k] = v; }), half: true }), to = corde({ def: { ...d, n: 'à' }, get: () => w.to, set: (v) => put(() => { w.to = v; }), half: true });
  return [h('header.wh', null, iconButton('back', 'Revenir aux réglages', closeWire), h('h2', null, `${d.n} suit ${src.say}`)),
    h('.scroll', null, spec, segments(Object.entries(SRC).map(([k, v]) => [k, v.name]), w.src, (k) => put(() => { const n = wire(k, w.to, { gain: w.gain }); Object.keys(w).forEach((x) => delete w[x]); Object.assign(w, n); }, true), { cols: 3, label: 'Ce qu’il suit' }),
      !src.only && segments([['hit', 'à chaque coup'], ['flow', 'en continu']], w.mode, (m) => put(() => { w.mode = m; if (m === 'flow' && w.up < 20) w.up = 30; if (m === 'hit' && w.up > 20 && w.src !== 'chance') w.up = 6; }, true), { label: 'Comment' }),
      w.src === 'slow' ? select('un aller-retour en', [[.25, 'un temps'], [.5, '2 temps'], [1, 'une mesure'], [2, '2 mesures'], [4, '4 mesures'], [8, '8 mesures'], [16, '16 mesures'], [32, '32 mesures']], w.bars, (v) => put(() => { w.bars = v; })) : w.src === 'mouse' ? select('la souris', [['x', 'de gauche à droite'], ['y', 'de bas en haut']], w.axis || 'x', (v) => put(() => { w.axis = v; })) : w.src === 'cc' ? knobRow(w, (m) => put(() => { w.ch = m.ch; w.n = m.n; }, true)) : (hits || ['beat', 'chance'].includes(w.src)) && select('quand', counts, w.every, (v) => put(() => { w.every = v; })),
      two(base, to), !src.only && w.src !== 'chance' && two(num('gain', 'force', 0, 2, 1, '%'), num('gate', 'seuil', 0, .95, .1, '%')), !src.only && two(num('up', 'montée', 1, 2000, 6, 'ms', 3), w.src !== 'chance' || !hits ? num('down', 'retombée', 10, 8000, 220, 'ms', 3) : null), trace),
    h('footer', null, button('débrancher', () => { edit(() => { delete o.w[d.k]; S.wire = null; }); emit('wire'); }), button('c’est bon', closeWire, { cls: 'line' }))];
}
export function closeWire() { if (!S.wire) return false; S.wire = null; render(); emit('wire'); return true; }

/* ---------- */
export function render() {
  if (!S.project) return; const l = layerNow(), f = fxNow(), o = f || l, at = box.querySelector('.scroll')?.scrollTop || 0, was = box.dataset.for, now = `${S.layer}${S.fx}${S.tab}${S.wire?.k}`;
  strings = []; heard = null; let body;
  if (!l) body = [h('header', null, h('h2', null, asIs(scene().name))), h('p.note', null, 'Choisis un calque à gauche, ou pose une image n’importe où sur la page.'), select('format', Object.keys(FORMATS).map((k) => [k, k]), S.project.format, setFormat)];
  else { const d = S.wire && o.id === S.wire.id && defsNow().find((x) => x.k === S.wire.k); if (d && o.w[d.k]) body = wirePanel(o, d); else { S.wire = null; body = f ? fxPanel(l, f) : layerPanel(l); } }
  box.replaceChildren(...body.filter(Boolean)); box.dataset.for = now; const s = box.querySelector('.scroll'); if (s && was === now) s.scrollTop = at;
}
// once a picture: the strings vibrate, the little drawings move
export function tick() {
  if (!box.offsetParent) return; const o = owner(); if (!o) return;
  for (const c of strings) if (c.wire) c.tick(Math.min(1, wires.pull(c.key, c.wire) * wires.depth));
  if (!heard) return; const { w, spec, trace, past } = heard, v = Math.min(1, wires.pull(heard.key, w)); past.copyWithin(0, 1); past[263] = v;
  const x = spec.getContext('2d'), sp = ear.spectrum, W = 528, H = 116, hz = w.src === 'mine' ? ear.band : HEARD[w.src], zone = hz && hz.map((f) => 64 * Math.log(f / bandHz(0)) / Math.log(bandHz(64) / bandHz(0)));
  x.clearRect(0, 0, W, H); if (zone) { const a = zone[0] / 64 * W, b = zone[1] / 64 * W; x.fillStyle = 'rgba(211,35,43,.24)'; x.fillRect(a, 0, b - a, H); x.fillStyle = '#d3232b'; x.fillRect(a, 0, 3, H); x.fillRect(b - 3, 0, 3, H); }
  for (let i = 0; i < 64; i++) { const hh = Math.max(3, Math.min(1, sp[i]) * (H - 8)), inn = zone && i >= zone[0] && i < zone[1]; x.fillStyle = inn ? '#efe7e0' : 'rgba(239,231,224,.38)'; x.fillRect(i / 64 * W + 2, H - hh, 4.5, hh); }
  const y = trace.getContext('2d'); y.clearRect(0, 0, W, 84); y.strokeStyle = 'rgba(239,231,224,.22)'; y.lineWidth = 2; y.beginPath(); y.moveTo(0, 80); y.lineTo(W, 80); y.stroke(); y.strokeStyle = '#ff7a70'; y.lineWidth = 3; y.lineJoin = 'round'; y.beginPath(); for (let i = 0; i < 264; i++) y.lineTo(i * 2, 80 - past[i] * 72); y.stroke();
}
export const redraw = () => strings.forEach((c) => c.draw());
new ResizeObserver(redraw).observe(box);
for (const e of ['project', 'edit', 'select', 'scene', 'tool']) on(e, render);
