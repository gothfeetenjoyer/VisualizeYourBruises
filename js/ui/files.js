// Pictures coming in: chosen, pasted, or dropped: on a layer they take its place, on a scene they go into it, anywhere else they are a new layer.
import { S, edit, scene, undo } from '../state.js';
import { h, toast } from './dom.js';
import { tr } from '../lang.js';
import { layer, replaced } from '../model.js';
import { media } from '../core.js';
import { sameBox } from './box.js';
import * as fonts from '../fonts.js';
import { cutting, setTool } from './stage.js';

export const pickFiles = (accept, multiple = false) => new Promise((ok) => { const i = h('input', { type: 'file', accept, multiple, hidden: true }); i.onchange = () => { ok([...i.files]); i.remove(); }; i.oncancel = () => { ok([]); i.remove(); }; document.body.append(i); i.click(); });

// the player's hooks: what to do when a file arrives and no project is open, and with a project file
export const arrive = { project: null, open: null };

// the pictures and the films among some files, once the browser has them
async function bring(files) {
  const got = [], slow = setTimeout(() => toast(files.length > 1 ? 'J’ouvre les images…' : 'J’ouvre l’image…', { time: 2500 }), 500); // a large photo takes a moment: said
  for (const f of files) try { const id = await media.add(f), m = media.get(id); got.push({ id, name: m.name, film: m.source instanceof HTMLVideoElement }); } catch (e) { toast(e.message, { time: 6000 }); }
  clearTimeout(slow); return got;
}

// one picture is a layer; several at once are one layer that shows them in turn; into: the scene they are for, when it is not the one on show
export async function takeFiles(files, { into = null } = {}) {
  files = [...files]; const pr = files.find((f) => /\.vyb$/i.test(f.name)); if (pr) return arrive.open(pr);
  for (const f of files.filter((x) => /\.(ttf|otf|woff2?)$/i.test(x.name))) { try { const n = await fonts.add(f); toast(`La police « ${n} » est là`); } catch (e) { toast(e.message); } files = files.filter((x) => x !== f); }
  const got = await bring(files); if (!got.length) return null; if (!S.project) arrive.project(got[0].name);
  const made = [], still = got.filter((g) => !g.film), one = still.length > 1; if (one) made.push(layer('image', { name: still[0].name, media: still[0].id, more: still.slice(1).map((g) => g.id) })); else for (const g of still) made.push(layer('image', { name: g.name, media: g.id }));
  for (const g of got.filter((x) => x.film)) made.push(layer('video', { name: g.name, media: g.id }));
  const home = () => S.project.scenes.find((s) => s.id === into) || scene(), there = home(), away = there !== scene();
  edit(() => { there.layers.push(...made); if (away) return; S.layer = made.at(-1).id; S.fx = null; S.tab = 'calque'; });
  if (one) toast(`${still.length} images dans un calque${away ? ` de « ${there.name} »` : ''} : elles changent tous les 4 kicks`, { act: () => edit(() => { const L = home().layers, i = L.findIndex((x) => x.id === made[0].id); if (i < 0) return; L.splice(i, 1, ...still.map((g) => layer('image', { name: g.name, media: g.id }))); if (!away) S.layer = L[i].id; }), name: 'un calque pour chacune', time: 9000 });
  else if (away) toast(`« ${made[0].name} » est dans « ${there.name} »`);
  return made;
}

// another picture in the place of a layer. What was drawn for the old one goes: the rubber, the crop; a background taken away is taken away again.
// A name the player gave stays
export async function replaceWith(id, files) {
  const got = await bring(files), find = () => S.project?.scenes.flatMap((s) => s.layers).find((x) => x.id === id), old = find(); if (!got.length || !old) return; if (S.layer === id) setTool('move');
  const g = got[0], was = old.name, own = old.media && media.get(old.media)?.name !== was, n = replaced(old, g.film ? 'video' : 'image', g.id, g.film ? [] : got.slice(1).filter((x) => !x.film).map((x) => x.id)); if (!own) n.name = g.name; sameBox(old, n);
  if (old.cut && old.reach !== undefined && !media.get(g.id).moving) { const { cut, reach } = cutting(n, old.reach); Object.assign(n, { cut, reach }); }
  edit((p) => { for (const s of p.scenes) { const i = s.layers.findIndex((x) => x.id === id); if (i >= 0) s.layers[i] = n; } S.layer = id; S.fx = null; });
  toast(`« ${was} » est remplacé, ses effets restent`, { act: undo, name: 'annuler' });
}

// ---- dropped
// what is under the hand, and what would happen there
function aim(e) {
  const at = e.target.closest?.('#layers .lay, #atelier .scene[data-id]'), id = at?.dataset.id; if (!at || !S.project) return { say: S.project ? 'nouveau calque' : 'pose-la ici' };
  if (at.matches('.scene')) { const s = S.project.scenes.find((x) => x.id === id); return s ? { at, say: `dans « ${s.name} »`, take: (f) => takeFiles(f, { into: id }) } : {}; }
  const l = scene().layers.find((x) => x.id === id); return l && l.type !== 'all' ? { at, say: `remplacer « ${l.name} »`, take: (f) => replaceWith(id, f) } : { say: 'nouveau calque' };
}
const PICTURE = /^(image|video)\//, NAMED = /\.(png|jpe?g|webp|gif|svg|avif|bmp|mp4|webm|mov|m4v)$/i;
// what comes from another page has no file in it with some browsers, only an address: the picture is asked for there, when that site allows it
const LINK = ['text/uri-list', 'text/html'];
async function fromPage(d) {
  const html = d.getData('text/html'), src = html && new DOMParser().parseFromString(html, 'text/html').querySelector('img')?.src, url = src || d.getData('text/uri-list').split('\n').find((u) => u && !u.startsWith('#')); if (!url) return null;
  try { const b = await (await fetch(url)).blob(); if (PICTURE.test(b.type)) return new File([b], decodeURIComponent(url.startsWith('data:') ? 'image' : new URL(url).pathname.split('/').pop()) || 'image', { type: b.type }); } catch { /* that site does not let it be taken */ } return null;
}
export function listen() {
  let lit = null, still = 0, inner = false; const say = h('span'), veil = h('#veil', { hidden: true }, say); document.body.append(veil);
  const types = (e) => [...(e.dataTransfer?.types || [])], files = (e) => types(e).includes('Files'), has = (e) => !inner && (files(e) || (LINK.some((t) => types(e).includes(t)) && !e.target.closest?.('input, textarea'))), light = (el) => { if (el === lit) return; lit?.classList.remove('into'); (lit = el)?.classList.add('into'); }, over = () => { clearTimeout(still); veil.hidden = true; light(null); };
  addEventListener('dragstart', () => { inner = true; }); addEventListener('dragend', () => { inner = false; }); // words or a picture of this very page
  addEventListener('dragenter', (e) => { if (has(e)) e.preventDefault(); });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) over(); });
  // it is told again and again while something is held over the page: silent for a second, that thing has gone
  addEventListener('dragover', (e) => { if (!has(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; veil.hidden = false; clearTimeout(still); still = setTimeout(over, 1000); const a = aim(e); light(a.at); const s = tr(a.say); if (say.textContent !== s) say.textContent = s; });
  addEventListener('drop', async (e) => {
    if (!has(e)) return; e.preventDefault(); let f = [...e.dataTransfer.files]; const a = aim(e); over(); document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    if (!f.length) { const got = await fromPage(e.dataTransfer); if (!got) return toast('Cette image ne se laisse pas prendre d’une autre page. Enregistre-la d’abord, puis pose le fichier ici.', { time: 8000 }); f = [got]; }
    (a.take && f.every((x) => PICTURE.test(x.type) || NAMED.test(x.name)) ? a.take : takeFiles)(f);
  });
  addEventListener('paste', (e) => { if (e.target.closest?.('input, textarea')) return; const f = [...(e.clipboardData?.files || [])]; if (f.length) { e.preventDefault(); takeFiles(f); } });
}
