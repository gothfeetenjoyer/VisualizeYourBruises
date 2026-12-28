// The bar at the top, and on a phone the one at the bottom.
import { S, on, redo, undo } from '../state.js';
import { button, h, icon, iconButton, menu, prompt } from './dom.js';
import { tr } from '../lang.js';
import { edit, layerNow } from '../state.js';
import { clone, uid } from '../model.js';
import * as store from '../store.js';
import { goHome, keepNow, openOne } from './home.js';
import { arrive, pickFiles } from './files.js';
import { film, filmNow, openExport, projectFile, save } from './export.js';
import { openShare } from './share.js';
import { enter } from './live.js';
import { openKeys } from './keys.js';
import { addEffect } from './pickers.js';
import { logo as drawn } from './logo.js';
import { CODE, FRONT, other, trouble } from './links.js';

const top = document.getElementById('top'), tabs = document.getElementById('tabs');

const name = h('span'), project = h('button.project', { type: 'button', 'aria-haspopup': 'menu', onclick: () => menu(project, [
  { text: 'tous les projets', icon: 'back', do: goHome }, '-',
  { text: 'renommer', icon: 'word', do: () => prompt('renommer le projet', S.project.name, 'renommer', (v) => edit((p) => { p.name = v; })) },
  { text: 'dupliquer', icon: 'layers', do: async () => { await keepNow(); openOne({ ...clone(S.project), id: uid(), name: S.project.name + ' 2', example: undefined }); await keepNow(); } },
  { text: 'partager', icon: 'send', do: () => openShare() },
  { text: 'garder dans un fichier', icon: 'folder', do: async () => save(await projectFile(), S.project.name.replace(/[^\p{L}\p{N} _-]/gu, '') + '.vyb') }, '-',
  { text: 'ouvrir un fichier', do: async () => { const [f] = await pickFiles('.vyb'); if (f) arrive.open(f); } }, '-',
  { text: 'signaler un problème', hint: 'sur GitHub', do: () => window.open(trouble(), '_blank', 'noopener') },
]) }, name, icon('down', 14));
const back = iconButton('undo', 'Annuler (Ctrl Z)', () => undo()), again = iconButton('redo', 'Refaire (Ctrl maj Z)', () => redo()), rec = iconButton('rec', 'Enregistrer une vidéo', () => filmNow(), { solid: true, cls: 'rec tel' });
// the name leads one step back: from a project to the projects, from there to the first page of the site
const logo = h('a.logo', { href: FRONT, onclick: (e) => { if (e.ctrlKey || e.metaKey || !S.project) return; e.preventDefault(); goHome(); } }, drawn({ size: 25, grains: 20 })), leads = () => { logo.title = tr(S.project ? 'Tous les projets' : 'La page d’accueil'); }; on('project', leads); on('home', leads); leads();
const outside = (href, text) => h('a.b.soft.outside', { href, ...(href.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {}) }, text);
top.append(logo, h('.work.now', null, project, back, again), h('.links', null, outside(FRONT + '#comment', 'comment ça marche'), button('raccourcis', openKeys, { icon: 'keys', cls: 'soft desk work' }), outside(trouble(), 'signaler un problème'), outside(CODE, 'le code'), other(), h('.work.go', null, rec, button('partager', () => openShare(), { icon: 'send', cls: 'soft desk' }), button('exporter', openExport, { cls: 'export' }), button('en scène', () => enter(), { icon: 'full', cls: 'red' }))));

const TABS = [['calques', 'layers'], ['effets', 'drop'], ['réglages', 'knobs'], ['son', 'wave'], ['scènes', 'film']];
export function goTab(t) { document.body.dataset.tab = t; for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.dataset.t === t)); }
tabs.append(...TABS.map(([t, i]) => h('button', { type: 'button', 'data-t': t, onclick: () => { if (t === 'effets') { if (layerNow()) goTab('réglages'); addEffect(); } else goTab(t); } }, icon(i), t))); goTab('calques');

const say = () => { const p = S.project; if (!p) return; name.textContent = p.name; document.title = `${p.name}, Visualize Your Bruises`; back.disabled = !S.past.length; again.disabled = !S.future.length; };
for (const e of ['project', 'edit', 'value']) on(e, say); on('quality', () => rec.classList.toggle('on', film.on));
