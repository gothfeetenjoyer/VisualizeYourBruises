// Pictures coming in: chosen, dropped anywhere on the page, or pasted.
import { S, edit } from '../state.js';
import { h, toast } from './dom.js';
import { layer } from '../model.js';
import { media } from '../core.js';
import * as fonts from '../fonts.js';

export const pickFiles = (accept, multiple = false) => new Promise((ok) => { const i = h('input', { type: 'file', accept, multiple, hidden: true }); i.onchange = () => { ok([...i.files]); i.remove(); }; i.oncancel = () => { ok([]); i.remove(); }; document.body.append(i); i.click(); });

// the player's hooks: what to do when a file arrives and no project is open, and with a project file
export const arrive = { project: null, open: null };

// one picture is a layer; several at once are one layer that shows them in turn, unless apart is true
export async function takeFiles(files, { apart = false } = {}) {
  files = [...files]; const pr = files.find((f) => /\.vyb$/i.test(f.name)); if (pr) return arrive.open(pr);
  for (const f of files.filter((x) => /\.(ttf|otf|woff2?)$/i.test(x.name))) { try { const n = await fonts.add(f); toast(`La police « ${n} » est là`); } catch (e) { toast(e.message); } files = files.filter((x) => x !== f); }
  if (!files.length) return null; const got = [];
  for (const f of files) try { const id = await media.add(f), m = media.get(id); got.push({ id, name: m.name, film: m.source instanceof HTMLVideoElement }); } catch (e) { toast(e.message, { time: 6000 }); }
  if (!got.length) return null; if (!S.project) arrive.project(got[0].name);
  const made = [], still = got.filter((g) => !g.film); if (still.length > 1 && !apart) made.push(layer('image', { name: still[0].name, media: still[0].id, more: still.slice(1).map((g) => g.id) })); else for (const g of still) made.push(layer('image', { name: g.name, media: g.id }));
  for (const g of got.filter((x) => x.film)) made.push(layer('video', { name: g.name, media: g.id }));
  edit((p, sc) => { sc.layers.push(...made); S.layer = made.at(-1).id; S.fx = null; S.tab = 'calque'; });
  if (still.length > 1 && !apart) toast(`${still.length} images dans un calque : elles changent tous les 4 kicks`, { act: () => edit((p, sc) => { const l = sc.layers.find((x) => x.id === made[0].id); if (!l) return; const i = sc.layers.indexOf(l); sc.layers.splice(i, 1, ...still.map((g) => layer('image', { name: g.name, media: g.id }))); S.layer = sc.layers[i].id; }), name: 'un calque pour chacune', time: 9000 });
  return made;
}

export function listen() {
  let depth = 0; const veil = h('#veil', null, h('span', null, 'pose-la ici')); veil.id = 'veil'; veil.hidden = true; document.body.append(veil);
  const has = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  addEventListener('dragenter', (e) => { if (has(e)) { depth++; veil.hidden = false; e.preventDefault(); } });
  addEventListener('dragleave', () => { if (depth && !--depth) veil.hidden = true; });
  addEventListener('dragover', (e) => { if (has(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  addEventListener('drop', (e) => { if (!has(e)) return; e.preventDefault(); depth = 0; veil.hidden = true; document.querySelectorAll('dialog[open]').forEach((d) => d.close()); takeFiles(e.dataTransfer.files); });
  addEventListener('paste', (e) => { if (e.target.closest?.('input, textarea')) return; const f = [...(e.clipboardData?.files || [])]; if (f.length) { e.preventDefault(); takeFiles(f); } });
}
