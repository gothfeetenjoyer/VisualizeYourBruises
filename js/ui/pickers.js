// The two windows that add something: a layer, or an effect or a whole look, each shown moving on the player's own picture.
import { S, edit, layerNow, scene } from '../state.js';
import { ask, button, dialog, h, icon, iconButton, menu, segments, toast } from './dom.js';
import { asIs, tr } from '../lang.js';
import { EFFECTS, FAMILIES, LIST } from '../gfx/effects.js';
import { MOTIF_LIST } from '../gfx/motifs.js';
import { copyOf, effect, layer } from '../model.js';
import { FAMS, LOOKS } from '../looks.js';
import { aspect, engine, layerPicture, media, thumbs, toneOf } from '../core.js';
import { pickFiles, takeFiles } from './files.js';
import { mini } from './panel.js';
import { setTool } from './stage.js';
import { canvasOf } from '../media.js';
import { MUSEUM } from '../musee.js';
import * as looks from '../mylooks.js';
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
let tab = 'looks', where = 'replace';
export function addEffect(first = tab) {
  let l = layerNow(); if (!l) return toast('Choisis d’abord un calque.'); tab = first;
  const tone = toneOf(l), A = aspect(), W = 292, H = 168, zoom = Math.max(1, A < 1.4 ? 1.4 : 1); let find = '';
  // the layer as it is now, framed like the small pictures
  const base = (v) => { const a = v.w / v.h; if (l.type === 'all') { const i = scene().layers.indexOf(l); return engine.scene(v, { ...scene(), layers: scene().layers.slice(0, i) }, a); } const s = l.type === 'motif' || !['image', 'draw', 'video', 'camera'].includes(l.type) ? l : { ...l, p: { ...l.p, taille: Math.min(1.35, Math.max(l.p.taille, .9)) * zoom, x: 0, y: 0 }, repeat: 0 }; return engine.layer(v, s, a); };
  const under = (v, fx) => { const pic = engine.chain(v, fx, base(v)); return scene().bg ? engine.lay(v, pic, scene().bg) : pic; };
  const live = (key, fx) => thumbs.of('e:' + l.id + key, W, H, (v) => under(v, fx), { rate: 12, boost: 1.7 });
  const add = (fx, whole) => { d.close(); edit(() => { l = layerNow(); if (whole && where === 'replace') l.fx = fx; else l.fx.push(...fx); S.fx = whole ? null : fx.at(-1).id; }); if (whole) toast('Look posé. Chaque effet se règle dans les calques.', { act: () => import('../state.js').then((m) => m.undo()), name: 'annuler' }); };
  const cells = h('.cells.seven'), tabs = h('.tabs', { role: 'tablist' }), search = h('input', { type: 'search', placeholder: 'chercher', 'aria-label': 'Chercher un effet', oninput: () => { find = search.value.trim().toLowerCase(); show(); } }), mode = h('.mode');
  const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), match = (s) => !find || plain(s).includes(plain(find));
  function show() {
    const T = [['looks', `presets, ${LOOKS.length}`], ['tous', `effets, ${LIST.length}`], ...FAMILIES.map((f) => [f, f]), ['mine', 'mes looks']]; tabs.replaceChildren(...T.map(([k, n]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === tab && !find), onclick: () => { tab = k; find = search.value = ''; show(); } }, n)));
    const looksHere = tab === 'looks' || tab === 'mine' || find; mode.replaceChildren(...(looksHere && l.fx.length ? [h('span', null, 'les effets déjà là'), segments([['replace', 'remplacés'], ['add', 'gardés']], where, (v) => { where = v; }, { label: 'Effets déjà là' })] : [])); cells.replaceChildren(); cells.className = 'cells ' + (tab === 'looks' && !find ? 'six' : 'seven');
    const oneFx = (e) => { const f = effect(e.id, {}, null, tone); return cell(e.name, live('x' + e.id, [f]), () => add([effect(e.id, {}, null, tone)]), { title: e.warn || '' }); }, oneLook = (k) => { const fx = k.make(tone); return cell(k.name, live('k' + k.id, fx), () => add(k.make(tone), true), { title: asIs(fx.map((f) => tr(EFFECTS[f.type].name)).join(', ')) }); };
    const mineCell = (m) => { const c = cell(asIs(m.name), live('u' + m.id, looks.wear(m.fx)), () => add(looks.wear(m.fx), m.fx.length > 1), { title: asIs(m.fx.map((f) => tr(EFFECTS[f.type].name)).join(', ')) }); return h('.own', null, c, iconButton('x', `Supprimer ${m.name}`, () => ask('supprimer ce look', `« ${m.name} » disparaît de tes looks. Les projets qui l’utilisent ne changent pas.`, 'supprimer', async () => { await looks.remove(m.id); show(); }, { danger: true }))); };
    if (find) cells.append(...LOOKS.filter((k) => match([k.name, k.fam].flatMap((s) => [s, tr(s)]).join(' '))).map(oneLook), ...LIST.filter((e) => match([e.name, e.fam].flatMap((s) => [s, tr(s)]).join(' '))).map(oneFx), ...looks.mine.filter((m) => match(m.name)).map(mineCell));
    else if (tab === 'looks') for (const f of FAMS) cells.append(h('h3', null, f), ...LOOKS.filter((k) => k.fam === f).map(oneLook));
    else if (tab === 'mine') cells.append(...looks.mine.map(mineCell)); else cells.append(...LIST.filter((e) => tab === 'tous' || e.fam === tab).map(oneFx));
    if (!cells.children.length) cells.append(h('p.empty', null, tab === 'mine' && !find ? 'Règle un effet, puis touche « garder ce look » : il t’attend ici pour tous tes projets.' : 'Rien de ce nom.')); thumbs.clear();
  }
  const d = dialog('ajouter un effet', [h('.bar', null, tabs, mode), cells], { cls: 'wide', head: h('label.search', null, icon('search'), search), onclose: () => thumbs.clear() }); show();
  // writing anywhere in the window looks for an effect
  d.addEventListener('keydown', (e) => { if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey && document.activeElement !== search) search.focus(); });
}
