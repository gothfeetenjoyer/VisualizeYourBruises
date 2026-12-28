// The two windows that add something: a layer, or an effect or a whole look, each shown moving on the player's own picture.
import { S, edit, layerNow, scene } from '../state.js';
import { ask, button, dialog, h, icon, iconButton, menu, segments, toast } from './dom.js';
import { asIs, tr } from '../lang.js';
import { EFFECTS, FAMILIES, LIST } from '../gfx/effects.js';
import { MOTIF_LIST } from '../gfx/motifs.js';
import { MANY, copyOf, effect, layer } from '../model.js';
import { FAMS, LOOKS } from '../looks.js';
import { aspect, engine, layerPicture, media, thumbs, toneOf } from '../core.js';
import { pickFiles, takeFiles } from './files.js';
import { mini } from './panel.js';
import { setTool } from './stage.js';
import { canvasOf } from '../media.js';
import { MUSEUM } from '../musee.js';
import * as looks from '../mylooks.js';
import { pile } from '../stack.js';
import { all as allOf } from '../store.js';

// where a new layer goes: over the selected one
export function putLayer(l) { edit((p, sc) => { const i = sc.layers.findIndex((x) => x.id === S.layer); sc.layers.splice(i < 0 ? sc.layers.length : i + 1, 0, l); S.layer = l.id; S.fx = null; S.tab = l.type === 'word' ? 'mot' : l.type === 'motif' ? 'motif' : 'calque'; }); return l; }
const cell = (name, pic, onclick, more = {}) => h('button.cell', { type: 'button', onclick, ...more }, h('span.pic', null, pic), h('span', null, name));

/* ---------- a layer ---------- */
export async function addLayer() {
  const close = () => d.close(), big = (i, name, help, act) => h('button.big', { type: 'button', onclick: act }, icon(i, 22), h('span', null, h('b', null, name), h('small', null, help))), files = (accept) => async () => { const f = await pickFiles(accept, true); if (f.length) { close(); takeFiles(f); } };
  const own = h('.cells.six'), old = h('.cells.six'), museum = h('.cells.six'), motifs = h('.cells.six'), A = aspect(), W = 300, H = 170, part = (name, help) => h('.titled', null, h('h2', null, name), help && h('p', null, help));
  const body = [h('.bigs', null, big('image', 'image', 'PNG, JPG, SVG, GIF', files('image/*')), big('film', 'vidéo', 'MP4, WebM', files('video/*')), big('camera', 'caméra', 'en direct', async () => { close(); try { await media.load('camera'); putLayer(layer('camera', { media: 'camera' })); } catch { toast('Pas de caméra, ou le navigateur la refuse à cette page.'); } }), big('word', 'mot', 'avec tes polices', () => { close(); putLayer(layer('word', { name: 'nuit' })); setTimeout(() => document.querySelector('#panel textarea')?.select(), 60); }), big('pen', 'dessin', 'au doigt, à la souris', () => { close(); putLayer(layer('draw', { media: media.made(canvasOf(1920, 1920 / A), 'dessin') })); setTool('draw'); }), big('all', 'tout', 'des effets sur tout le reste', () => { close(); putLayer(layer('all', { name: tr('tout') })); addEffect(); })),
    looks.layers.length > 0 && [part('tes calques gardés', 'avec leurs effets et leur place'), own], part('tes images', 'pose-les n’importe où sur la page, le fond s’enlève en un geste'), old, part('motifs qui réagissent au son'), motifs, part('gravures, tableaux, photos', 'd’un musée, dans le domaine public'), museum];
  const d = dialog('ajouter un calque', body, { onclose: () => thumbs.clear() });
  for (const k of looks.layers) { const c = cell(asIs(k.name), thumbs.of('g:' + k.id, W, H, layerPicture(k.layer), { rate: 10, boost: 1.7 }), () => { close(); putLayer(copyOf(k.layer)); }); own.append(h('.own', null, c, iconButton('x', `Supprimer ${k.name}`, () => ask('supprimer ce calque gardé', `« ${k.name} » ne sera plus proposé. Les projets qui l’utilisent ne changent pas.`, 'supprimer', () => { looks.remove(k.id); c.parentNode.remove(); }, { danger: true })))); }
  for (const m of MOTIF_LIST) { const l = layer('motif', { motif: m.id }); motifs.append(cell(m.name, thumbs.of('m:' + m.id, W, H, (v) => engine.layer(v, l, W / H), { rate: 15, boost: 1.5 }), () => { close(); putLayer(layer('motif', { motif: m.id })); })); }
  const mine = (await allOf('media').catch(() => [])).filter((m) => m.name !== 'masque').sort((a, b) => b.made - a.made).slice(0, 30).map((m) => [m.id, m.name, m.blob.type.startsWith('video')]);
  const put = (id, name, film) => cell(asIs(name), mini(id, 330, 187, true), () => { close(); putLayer(layer(film ? 'video' : 'image', { name, media: id })); });
  old.append(...mine.map((m) => put(...m))); if (!mine.length) old.append(h('p.empty', null, 'Rien encore : les images que tu poses restent ici pour tes autres projets.'));
  museum.append(...MUSEUM.map((m) => put('ex:' + m.id, tr(m.name))));
}

/* ---------- an effect, or a look ---------- */
let tab = 'looks', where = 'add';
export function addEffect(first = tab) {
  let l = layerNow(); if (!l) return toast('Choisis d’abord un calque.'); tab = first;
  const tone = toneOf(l), A = aspect(), W = 292, H = 168, zoom = Math.max(1, A < 1.4 ? 1.4 : 1); let find = '';
  // the layer as it is now, framed like the small pictures
  const base = (v) => { const a = v.w / v.h; if (l.type === 'all') { const i = scene().layers.indexOf(l); return engine.scene(v, { ...scene(), layers: scene().layers.slice(0, i) }, a); } const s = l.type === 'motif' || !['image', 'draw', 'video', 'camera'].includes(l.type) ? l : { ...l, p: { ...l.p, taille: Math.min(1.35, Math.max(l.p.taille, .9)) * zoom, x: 0, y: 0 }, repeat: 0 }; return engine.layer(v, s, a); };
  const under = (v, fx) => { const pic = engine.chain(v, fx, base(v)); return scene().bg ? engine.lay(v, pic, scene().bg) : pic; };
  const live = (key, fx) => thumbs.of('e:' + l.id + key, W, H, (v) => under(v, fx), { rate: 12, boost: 1.7 });
  // the pile: what the layer had, and what is chosen here, put over it. Every choice is on the picture at once; touched again, it goes
  // bare: a choice took the place of what the layer had; that comes back when the choice is taken off
  let base0 = l.fx, picks = [], bare = false; const has = (type) => l.fx.some((f) => f.type === type);
  function lay() {
    if (!picks.length) bare = false; const { fx, full } = pile(bare ? [] : base0, picks), one = picks.length === 1 && picks[0].fx.length === 1 ? picks[0].fx[0].type : null; if (full) { toast(`${MANY} effets au plus sur un calque.`); picks.pop(); return lay(); }
    edit(() => { l = layerNow() || l; l.fx = fx; S.fx = (one && fx.find((f) => f.type === one)?.id) || null; S.wire = null; }); say();
  }
  const pick = (key, fx) => { const i = picks.findIndex((k) => k.key === key); if (i >= 0) picks.splice(i, 1); else { if (where === 'replace') { picks = []; bare = true; } picks.push({ key, fx }); } lay(); };
  // of the base, those that say yes to mine(); of the choices, the effects of this kind
  const drop = (type, mine, theirs = true) => { if (!bare) base0 = base0.filter((f) => !mine(f)); if (theirs) picks = picks.map((k) => ({ ...k, fx: k.fx.filter((f) => f.type !== type) })).filter((k) => k.fx.length); lay(); };
  const dropKind = (type) => drop(type, (f) => f.type === type), dropOne = (f) => drop(f.type, (x) => x.id === f.id, l.fx.findLast((x) => x.type === f.type) === f);
  const cells = h('.cells.seven'), tabs = h('.tabs', { role: 'tablist' }), search = h('input', { type: 'search', placeholder: 'chercher', 'aria-label': 'Chercher un effet', oninput: () => { find = search.value.trim().toLowerCase(); show(); } }), mode = h('.mode');
  const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), match = (s) => !find || plain(s).includes(plain(find));
  function show() {
    const T = [['looks', `presets, ${LOOKS.length}`], ['tous', `effets, ${LIST.length}`], ...FAMILIES.map((f) => [f, f]), ['mine', 'mes looks']]; tabs.replaceChildren(...T.map(([k, n]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === tab && !find), onclick: () => { tab = k; find = search.value = ''; show(); } }, n)));
    mode.replaceChildren(segments([['add', 'empiler'], ['replace', 'remplacer']], where, (v) => { where = v; }, { label: 'Ce que fait un choix' })); cells.replaceChildren(); cells.className = 'cells ' + (tab === 'looks' && !find ? 'six' : 'seven');
    const oneFx = (e) => { const f = effect(e.id, {}, null, tone); return cell(e.name, live('x' + e.id, [f]), () => (has(e.id) ? dropKind(e.id) : pick('x' + e.id, [effect(e.id, {}, null, tone)])), { title: e.warn || '', 'data-type': e.id }); }, oneLook = (k) => { const fx = k.make(tone); return cell(k.name, live('k' + k.id, fx), () => pick('k' + k.id, k.make(tone)), { 'data-key': 'k' + k.id, title: asIs(fx.map((f) => tr(EFFECTS[f.type].name)).join(', ')) }); };
    const mineCell = (m) => { const c = cell(asIs(m.name), live('u' + m.id, looks.wear(m.fx)), () => pick('u' + m.id, looks.wear(m.fx)), { 'data-key': 'u' + m.id, title: asIs(m.fx.map((f) => tr(EFFECTS[f.type].name)).join(', ')) }); return h('.own', null, c, iconButton('x', `Supprimer ${m.name}`, () => ask('supprimer ce look', `« ${m.name} » disparaît de tes looks. Les projets qui l’utilisent ne changent pas.`, 'supprimer', async () => { await looks.remove(m.id); show(); }, { danger: true }))); };
    if (find) cells.append(...LOOKS.filter((k) => match([k.name, k.fam].flatMap((s) => [s, tr(s)]).join(' '))).map(oneLook), ...LIST.filter((e) => match([e.name, e.fam].flatMap((s) => [s, tr(s)]).join(' '))).map(oneFx), ...looks.mine.filter((m) => match(m.name)).map(mineCell));
    else if (tab === 'looks') for (const f of FAMS) cells.append(h('h3', null, f), ...LOOKS.filter((k) => k.fam === f).map(oneLook));
    else if (tab === 'mine') cells.append(...looks.mine.map(mineCell)); else cells.append(...LIST.filter((e) => tab === 'tous' || e.fam === tab).map(oneFx));
    if (!cells.children.length) cells.append(h('p.empty', null, tab === 'mine' && !find ? 'Règle un effet, puis touche « garder ce look » : il t’attend ici pour tous tes projets.' : 'Rien de ce nom.')); thumbs.clear(); mark();
  }
  // what is on the layer now: on its picture, by name, and marked in the list
  const names = h('.chips'), clear = button('tout enlever', () => { base0 = []; picks = []; lay(); }), whole = A > 1.4 ? [128, 72] : [Math.round(84 * A), 84], foot = h('.pile', null, h('span.pic', null, thumbs.of('pile:' + l.id, whole[0] * 2, whole[1] * 2, (v) => under(v, l.fx), { rate: 20, boost: 1.4 })), names, clear, button('c’est bon', () => d.close(), { cls: 'red' }));
  function mark() { for (const c of cells.querySelectorAll('.cell')) c.setAttribute('aria-pressed', String(c.dataset.type ? has(c.dataset.type) : picks.some((k) => k.key === c.dataset.key))); }
  function say() { clear.disabled = !l.fx.length; names.replaceChildren(...(l.fx.length ? l.fx.map((f) => h('button.b.line', { type: 'button', title: `Enlever ${EFFECTS[f.type].name}`, onclick: () => dropOne(f) }, EFFECTS[f.type].name, icon('x', 14))) : [h('p.empty', null, 'Touche des effets ou des presets : ils s’empilent.')])); mark(); }
  const d = dialog('ajouter des effets', [h('.bar', null, tabs, mode), cells], { cls: 'wide', head: h('label.search', null, icon('search'), search), onclose: () => thumbs.clear() }); d.append(foot); say(); show();
  // writing anywhere in the window looks for an effect
  d.addEventListener('keydown', (e) => { if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey && document.activeElement !== search) search.focus(); });
}
