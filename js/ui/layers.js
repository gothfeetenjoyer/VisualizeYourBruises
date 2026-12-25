// The list of layers: the one on top first, each with its effects in the order they pass.
import { S, edit, on, scene, select } from '../state.js';
import { bars, button, h, iconButton, menu, prompt, toast } from './dom.js';
import { EFFECTS } from '../gfx/effects.js';
import { clone, uid } from '../model.js';
import { layerPicture, thumbs } from '../core.js';
import { addEffect, addLayer } from './pickers.js';

const box = document.getElementById('layers');
const wired = (o) => Object.keys(o.w || {}).length > 0 || (o.move || 0) > 0;

export const copyOf = (l) => { const c = clone(l); c.id = uid(); c.fx.forEach((f) => { f.id = uid(); }); return c; };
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

function row(o, { fx, layer }) {
  const id = fx ? fx.id : layer.id, name = fx ? EFFECTS[fx.type].name : layer.name, on = fx ? S.fx === fx.id : S.layer === layer.id && !S.fx;
  const flip = (e) => { e.stopPropagation(); edit(() => { o.on = !o.on; }); };
  const more = (e) => {
    e.preventDefault(); e.stopPropagation(); select(layer.id, fx?.id || null);
    menu(e.type === 'contextmenu' ? { getBoundingClientRect: () => new DOMRect(e.clientX, e.clientY, 0, 0) } : e.currentTarget, [
      !fx && { text: 'renommer', icon: 'word', do: () => prompt('renommer le calque', layer.name, 'renommer', (v) => edit(() => { layer.name = v; })) },
      { text: 'dupliquer', icon: 'layers', hint: 'Ctrl D', do: duplicateNow },
      { text: fx ? 'plus tôt' : 'monter', hint: 'Ctrl ↑', do: () => moveNow(1) }, { text: fx ? 'plus tard' : 'descendre', hint: 'Ctrl ↓', do: () => moveNow(-1) },
      !fx && S.project.scenes.length > 1 && { text: 'copier dans une autre scène', do: () => menu(box.querySelector('.on') || box, S.project.scenes.map((sc, i) => sc !== scene() && { text: `${i + 1}. ${sc.name}`, do: () => { edit(() => sc.layers.push(copyOf(layer))); toast(`« ${layer.name} » est aussi dans « ${sc.name} »`); } })) },
      '-', { text: 'supprimer', icon: 'x', hint: 'Suppr', do: removeNow },
    ]);
  };
  const el = h(fx ? '.fxrow' : '.lrow', { class: (on ? 'on ' : '') + (o.on ? '' : 'off'), 'data-id': id, tabIndex: 0, role: 'button', 'aria-pressed': String(on), 'aria-label': name, onclick: () => select(layer.id, fx?.id || null), oncontextmenu: more, ondblclick: () => !fx && prompt('renommer le calque', layer.name, 'renommer', (v) => edit(() => { layer.name = v; })), onkeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) select(layer.id, fx?.id || null); } },
    !fx && (layer.type === 'all' ? h('span.th.all', null) : h('span.th', null, thumbs.of('l:' + layer.id, 84, 56, layerPicture(layer), { rate: 5, boost: 2.4 }))),
    h('span.nm', null, name), wired(o) && h('span.bars', { title: 'suit le son' }, bars()), iconButton('dots', `Plus, ${name}`, more, { cls: 'more' }), iconButton(o.on ? 'eye' : 'noeye', o.on ? `Cacher ${name}` : `Montrer ${name}`, flip));
  return el;
}

// ---- moving a row by hand
function draggable(list, rows, get, put) {
  for (const el of rows) el.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button') || e.pointerType === 'touch') return; const y0 = e.clientY; let mark = null, to = null;
    const move = (m) => { if (!mark && Math.abs(m.clientY - y0) < 6) return; if (!mark) { mark = h('.mark'); el.classList.add('drag'); document.body.classList.add('dragging'); } let ref = null, best = 1e9; for (const r of rows) { const b = r.getBoundingClientRect(); for (const [y, place] of [[b.top, 'before'], [b.bottom, 'after']]) if (Math.abs(m.clientY - y) < best) { best = Math.abs(m.clientY - y); ref = [r, place]; } } to = ref; ref[0][ref[1]](mark); };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); mark?.remove(); el.classList.remove('drag'); document.body.classList.remove('dragging'); if (to && to[0] !== el) put(get(el), get(to[0]), to[1]); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
}

export function render() {
  if (!S.project) return; const sc = scene(), list = h('.list'), top = [];
  for (const l of [...sc.layers].reverse()) {
    const r = row(l, { layer: l }); top.push(r); list.append(r);
    if (l.fx.length) { const f = l.fx.map((x) => row(x, { layer: l, fx: x })); list.append(h('.fxs', null, f)); draggable(list, f, (e) => e.dataset.id, (a, b, place) => edit(() => { const o = l.fx.splice(l.fx.findIndex((x) => x.id === a), 1)[0]; l.fx.splice(l.fx.findIndex((x) => x.id === b) + (place === 'after' ? 1 : 0), 0, o); })); }
  }
  // on screen the top layer comes first: before a row is above it in the picture
  draggable(list, top, (e) => e.dataset.id, (a, b, place) => edit(() => { const L = sc.layers, o = L.splice(L.findIndex((x) => x.id === a), 1)[0]; L.splice(L.findIndex((x) => x.id === b) + (place === 'before' ? 1 : 0), 0, o); }));
  if (!sc.layers.length) list.append(h('p.empty', null, 'Cette scène est vide. Pose une image n’importe où sur la page, ou ajoute un calque.'));
  const bg = h('input', { type: 'color', value: sc.bg || '#000000', 'aria-label': 'Couleur du fond', oninput: () => edit(() => { sc.bg = bg.value; }, { key: 'bg', quiet: true }), onchange: () => render() });
  list.append(h('label.lrow.bg', { class: sc.bg ? '' : 'off' }, h('span.th', { style: { background: sc.bg || 'transparent' } }, bg), h('span.nm', null, 'fond'), iconButton(sc.bg ? 'eye' : 'noeye', sc.bg ? 'Fond transparent' : 'Remettre un fond', (e) => { e.preventDefault(); edit(() => { sc.bg = sc.bg ? '' : '#0a0809'; }); })));
  const at = box.querySelector('.list')?.scrollTop || 0;
  box.replaceChildren(h('header', null, h('h2', null, 'calques'), iconButton('plus', 'Ajouter un calque', () => addLayer())), list, h('footer', null, button('calque', () => addLayer(), { icon: 'plus', cls: 'line' }), button('effet', () => addEffect(), { icon: 'plus', cls: 'line', disabled: !S.layer })));
  list.scrollTop = at; thumbs.clear();
}
for (const e of ['project', 'edit', 'select', 'scene']) on(e, render);
