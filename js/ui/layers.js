// The list of layers: the one on top first, each with its effects in the order they pass.
import { S, edit, on, scene, select } from '../state.js';
import { button, h, icon, iconButton, menu, prompt, toast } from './dom.js';
import { asIs, tr } from '../lang.js';
import { EFFECTS } from '../gfx/effects.js';
import { MANY, cleanFx, clone, copyOf, uid } from '../model.js';
import { layerPicture, thumbs } from '../core.js';
import { keep, kept } from '../store.js';
import * as looks from '../mylooks.js';
import { between, put, takes } from './drag.js';
import { pickFiles, replaceWith } from './files.js';
import { tag } from './follow.js';
import { addEffect, addLayer } from './pickers.js';

const box = document.getElementById('layers');

export function removeNow() {
  const l = S.layer, f = S.fx; if (!l) return;
  edit((p, sc) => { const o = sc.layers.find((x) => x.id === l); if (f) { const i = o.fx.findIndex((x) => x.id === f); o.fx.splice(i, 1); S.fx = o.fx[Math.min(i, o.fx.length - 1)]?.id || null; } else { const i = sc.layers.indexOf(o); sc.layers.splice(i, 1); S.layer = sc.layers[Math.max(0, i - 1)]?.id || null; } S.wire = null; });
}
export function duplicateNow() {
  const id = S.layer, f = S.fx; if (!id) return;
  edit((p, sc) => { const i = sc.layers.findIndex((x) => x.id === id), l = sc.layers[i]; if (f) { const j = l.fx.findIndex((x) => x.id === f), c = clone(l.fx[j]); c.id = uid(); l.fx.splice(j + 1, 0, c); S.fx = c.id; } else { const c = copyOf(l); sc.layers.splice(i + 1, 0, c); S.layer = c.id; } });
}
// by: 1 towards the top of the picture
export function moveNow(by) {
  edit((p, sc) => { const l = sc.layers.find((x) => x.id === S.layer); if (!l) return; const list = S.fx ? l.fx : sc.layers, o = S.fx ? l.fx.find((x) => x.id === S.fx) : l, i = list.indexOf(o), j = i + (S.fx ? -by : by); if (j < 0 || j >= list.length) return; list.splice(i, 1); list.splice(j, 0, o); });
}

// ---- effects copied from one layer to another, or from one project to another
const copied = () => { const c = kept('effets', null), fx = cleanFx(c?.fx); return fx.length ? { name: String(c.name).slice(0, 60), fx } : null; };
const copyFx = (name, fx) => { keep('effets', { name, fx }); toast(fx.length > 1 ? `Les ${fx.length} effets de « ${name} » sont copiés. Colle-les par les trois points d’un autre calque.` : `« ${name} » est copié. Colle-le par les trois points d’un calque.`); };
function paste(l, c, instead) {
  const fx = looks.wear(c.fx), room = instead ? MANY : MANY - l.fx.length; if (fx.length > room) toast(room ? `${MANY} effets au plus sur un calque : les ${room} premiers sont collés.` : `${MANY} effets au plus sur un calque : il n’y a plus de place.`); if (room) edit(() => { l.fx = [...(instead ? [] : l.fx), ...fx.slice(0, room)]; S.layer = l.id; S.fx = null; });
}
const pasting = (l) => { const c = copied(), what = c && (c.fx.length > 1 ? `les ${c.fx.length} effets` : 'l’effet'); return !c ? [] : l.fx.length ? [{ text: 'coller à la place des siens', hint: asIs(c.name), do: () => paste(l, c, true) }, { text: 'coller en plus des siens', hint: asIs(c.name), do: () => paste(l, c) }] : [{ text: `coller ${what}`, hint: asIs(c.name), do: () => paste(l, c) }]; };

const sheet = (l) => [
  { text: 'renommer', icon: 'word', do: () => rename(l) },
  l.type !== 'all' && { text: 'remplacer', icon: 'image', hint: 'ses effets restent', do: async () => { const f = await pickFiles('image/*,video/*', true); if (f.length) replaceWith(l.id, f); } },
  { text: 'dupliquer', icon: 'layers', hint: 'Ctrl D', do: duplicateNow }, { text: 'monter', hint: 'Ctrl ↑', do: () => moveNow(1) }, { text: 'descendre', hint: 'Ctrl ↓', do: () => moveNow(-1) },
  S.project.scenes.length > 1 && { text: 'copier dans une autre scène', do: () => menu(box.querySelector('.on') || box, S.project.scenes.map((sc, i) => sc !== scene() && { text: asIs(`${i + 1}. ${sc.name}`), do: () => { edit(() => sc.layers.push(copyOf(l))); toast(`« ${l.name} » est aussi dans « ${sc.name} »`); } })) },
  '-', l.fx.length > 0 && { text: 'copier ses effets', icon: 'copy', do: () => copyFx(l.name, l.fx) }, ...pasting(l),
  l.type !== 'all' && { text: l.lock ? 'déverrouiller' : 'verrouiller', icon: 'lock', hint: l.lock ? '' : 'il ne bouge plus sur l’image', do: () => lockNow(l) },
  { text: 'garder ce calque', icon: 'folder', hint: 'pour tes autres projets', do: () => prompt('garder ce calque', l.name, 'garder', async (v) => { await looks.keepLayer(v, l); toast(`« ${v} » t’attend dans « ajouter un calque »`); }) },
  '-', { text: 'supprimer', icon: 'x', hint: 'Suppr', do: removeNow },
];
const slip = (f) => [{ text: 'dupliquer', icon: 'layers', hint: 'Ctrl D', do: duplicateNow }, { text: 'copier', icon: 'copy', do: () => copyFx(tr(EFFECTS[f.type].name), [f]) }, { text: 'plus tôt', hint: 'Ctrl ↑', do: () => moveNow(1) }, { text: 'plus tard', hint: 'Ctrl ↓', do: () => moveNow(-1) }, '-', { text: 'supprimer', icon: 'x', hint: 'Suppr', do: removeNow }];
const rename = (l) => prompt('renommer le calque', l.name, 'renommer', (v) => edit(() => { l.name = v; }));
export const lockNow = (l) => edit(() => { if (l.lock) delete l.lock; else l.lock = true; });

function row(layer, fx = null) {
  const o = fx || layer, name = fx ? EFFECTS[fx.type].name : layer.name, on = S.layer === layer.id && S.fx === (fx?.id || null), pick = () => select(layer.id, fx?.id || null);
  const more = (e) => { e.preventDefault(); e.stopPropagation(); const at = e.type === 'contextmenu' ? new DOMRect(e.clientX, e.clientY, 0, 0) : e.currentTarget.getBoundingClientRect(); pick(); menu({ getBoundingClientRect: () => at }, fx ? slip(fx) : sheet(layer)); }; // picking it draws the list again: the place is taken before
  const el = h(fx ? '.fxrow' : '.lrow', { class: (on ? 'on ' : '') + (o.on ? '' : 'off'), 'data-id': o.id, tabIndex: 0, role: 'button', 'aria-pressed': String(on), 'aria-label': fx ? name : asIs(name), onclick: pick, oncontextmenu: more, ondblclick: () => !fx && rename(layer), onkeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) pick(); } },
    h('span.grip', { title: 'Glisse pour déplacer' }, icon('grip', 14)),
    !fx && h('span.th', { class: layer.type === 'all' ? 'all' : '' }, layer.type !== 'all' && thumbs.of('l:' + layer.id, 84, 56, layerPicture(layer), { rate: 5, boost: 2.4 }), layer.lock && h('span.locked', { title: 'Verrouillé' }, icon('lock', 12))),
    h('span.nm', null, fx ? name : asIs(name)), tag(o, fx ? tr(name) : name), iconButton('dots', `Plus, ${name}`, more, { cls: 'more' }), iconButton(o.on ? 'eye' : 'noeye', o.on ? `Cacher ${name}` : `Montrer ${name}`, (e) => { e.stopPropagation(); edit(() => { o.on = !o.on; }); }));
  takes(el, () => (fx ? effectInHand(layer, fx) : layerInHand(layer))); return el;
}

// ---- moved by hand: a layer among the others; an effect among those of its layer, or to another one
const lays = () => [...box.querySelectorAll('.lay')], list = () => box.querySelector('.list'), layerOf = (id) => scene().layers.find((x) => x.id === id);
const inList = (e) => { const r = list().getBoundingClientRect(); return e.clientX > r.left - 50 && e.clientX < r.right + 70; };
const layerInHand = (l) => ({
  name: l.name, scroll: list, over: (e) => inList(e) && between(lays(), e),
  // on the screen the one on top comes first; in the project it comes last
  drop: ({ id, after }) => { const o = layerOf(l.id), next = o && put(scene().layers, o, id, !after); if (next) edit((p, sc) => { sc.layers = next; }); },
});
const effectInHand = (l, f) => ({
  name: tr(EFFECTS[f.type].name), scroll: list,
  over: (e) => {
    if (!inList(e)) return null; const lay = lays().find((x) => { const r = x.getBoundingClientRect(); return e.clientY >= r.top && e.clientY < r.bottom; }) || lays().at(e.clientY < list().getBoundingClientRect().top ? 0 : -1); if (!lay) return null;
    const to = lay.dataset.id, head = lay.querySelector('.lrow'), rows = [...lay.querySelectorAll('.fxrow')]; return rows.length && (to === l.id || e.clientY > head.getBoundingClientRect().bottom) ? { to, ...between(rows, e) } : { to, into: head };
  },
  drop: ({ to, id, after }, e) => {
    const from = layerOf(l.id), t = layerOf(to), it = from?.fx.find((x) => x.id === f.id), copy = e.ctrlKey || e.altKey || e.metaKey; if (!it || !t) return;
    if (t === from && !copy) { const next = id && put(t.fx, it, id, after); if (next) edit(() => { t.fx = next; }); return; }
    if (t.fx.length >= MANY) return toast(`${MANY} effets au plus sur un calque.`);
    edit(() => { const o = copy ? { ...clone(it), id: uid() } : it; if (!copy) from.fx = from.fx.filter((x) => x !== it); const i = id ? t.fx.findIndex((x) => x.id === id) + (after ? 1 : 0) : t.fx.length; t.fx.splice(i, 0, o); S.layer = t.id; S.fx = o.id; });
  },
});

export function render() {
  if (!S.project) return; const sc = scene(), list = h('.list', null, [...sc.layers].reverse().map((l) => h('.lay', { 'data-id': l.id }, row(l), l.fx.length > 0 && h('.fxs', null, l.fx.map((f) => row(l, f))))));
  if (!sc.layers.length) list.append(h('p.empty', null, 'Cette scène est vide. Pose une image n’importe où sur la page, ou ajoute un calque.'));
  const bg = h('input', { type: 'color', value: sc.bg || '#000000', 'aria-label': 'Couleur du fond', oninput: () => edit(() => { sc.bg = bg.value; }, { key: 'bg', quiet: true }), onchange: () => render() });
  list.append(h('label.lrow.bg', { class: sc.bg ? '' : 'off' }, h('span.th', { style: { background: sc.bg || 'transparent' } }, bg), h('span.nm', null, 'fond'), iconButton(sc.bg ? 'eye' : 'noeye', sc.bg ? 'Fond transparent' : 'Remettre un fond', (e) => { e.preventDefault(); edit(() => { sc.bg = sc.bg ? '' : '#0a0809'; }); })));
  const at = box.querySelector('.list')?.scrollTop || 0;
  box.replaceChildren(h('header', null, h('h2', null, 'calques'), iconButton('plus', 'Ajouter un calque', () => addLayer())), list, h('footer', null, button('calque', () => addLayer(), { icon: 'plus', cls: 'line' }), button('effet', () => addEffect(), { icon: 'plus', cls: 'line', disabled: !S.layer })));
  list.scrollTop = at; thumbs.clear(); long();
}
// more than the list can show: a scroll bar comes, the rows leave it its place
const long = () => { const l = box.querySelector('.list'); l?.classList.toggle('long', l.scrollHeight > l.clientHeight); }; new ResizeObserver(long).observe(box);
for (const e of ['project', 'edit', 'select', 'scene']) on(e, render);
