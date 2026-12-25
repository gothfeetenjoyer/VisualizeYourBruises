// The fonts a word can wear: those that come with the site, and the player's own files.
import * as store from './store.js';
import { FONTS } from './model.js';

export const mine = [];
export const fontList = () => [...FONTS, ...mine.map((f) => [f.name, 'à toi'])];
const wear = async (f) => { const face = new FontFace(f.name, f.data); await face.load(); document.fonts.add(face); };
export async function start() { for (const f of await store.all('fonts').catch(() => [])) { await wear(f).then(() => mine.push(f)).catch(() => {}); } }
export async function add(file) {
  const name = file.name.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N} -]/gu, ' ').trim().slice(0, 40) || 'police', f = { id: 'f:' + name, name, data: await file.arrayBuffer() };
  try { await wear(f); } catch { throw new Error('Cette police ne s’ouvre pas. Il faut un fichier TTF, OTF, WOFF ou WOFF2.'); }
  const i = mine.findIndex((x) => x.name === name); if (i < 0) mine.push(f); else mine[i] = f; await store.put('fonts', f).catch(() => {}); return name;
}
