// The first page: the projects, all moving, and the examples to start from.
import { S, on, openProject } from '../state.js';
import { ask, button, h, icon, iconButton, menu, prompt, toast } from './dom.js';
import { asIs, tr } from '../lang.js';
import { clean, clone, layer, mediasIn, mediasOf, project, scene as newScene, uid } from '../model.js';
import { FORMATS } from '../model.js';
import { engine, media, scenePicture, thumbs } from '../core.js';
import { examples } from '../examples.js';
import * as store from '../store.js';
import * as looks from '../mylooks.js';
import { arrive, pickFiles, takeFiles } from './files.js';
import { projectFile, readProject, save } from './export.js';
import { logo } from './logo.js';
import { shown, welcome } from './welcome.js';

const box = document.getElementById('home');
let list = [];
const name = h('h1', null, logo({ lines: ['Visualize', 'Your', 'Bruises'], size: Math.round(Math.min(92, Math.max(54, innerWidth * .06, innerWidth < 860 ? innerWidth * .17 : 0))), grains: 110 }));

// ---- keeping
let timer = 0;
export const keepNow = async () => { clearTimeout(timer); timer = 0; const p = S.project; if (!p || p.example) return; await store.put('projects', { id: p.id, touched: p.touched, project: clone(p) }).catch(() => toast('Le navigateur n’a plus de place : garde ton projet dans un fichier.', { time: 9000 })); };
on('dirty', (what) => { const p = S.project; if (p.example) { if (what === 'at') return; delete p.example; p.id = uid(); history.replaceState(null, '', '#' + p.id); } clearTimeout(timer); timer = setTimeout(keepNow, 700); });
addEventListener('pagehide', () => { if (timer) keepNow(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && timer) keepNow(); });

export function openOne(p) { document.body.dataset.view = 'atelier'; if (location.hash.slice(1) !== p.id) history.pushState(null, '', '#' + p.id); document.title = `${p.name}, Visualize Your Bruises`; thumbs.clear(); openProject(p); thumbs.clear(); }
export async function goHome() { if (timer) await keepNow(); S.project = null; S.layer = S.fx = S.wire = null; document.body.dataset.view = 'home'; document.title = 'Visualize Your Bruises'; engine.stand = null; if (location.hash) history.pushState(null, '', location.pathname + location.search); await render(); }
export async function route() {
  const id = decodeURIComponent(location.hash.slice(1)); if (!id) return goHome(); if (S.project?.id === id) return;
  const e = examples().find((x) => x.id === id), p = e || (await store.get('projects', id).catch(() => null))?.project; if (p) openOne(e ? e : clean(p)); else { history.replaceState(null, '', location.pathname + location.search); goHome(); }
}
addEventListener('popstate', route);

arrive.project = (name) => openOne(project(name));
arrive.open = async (file) => { try { const p = await readProject(file); await store.put('projects', { id: p.id, touched: Date.now(), project: p }); openOne(p); } catch (e) { toast(e.message, { time: 7000 }); } };

function card(p, first, own) {
  const A = FORMATS[p.format], w = first ? 960 : 480, k = Math.min(1, w / 480), cw = A >= 1 ? w : Math.round(w * .62), ch = Math.round(cw / A), sc = p.scenes[p.at] || p.scenes[0];
  const more = (e) => { e.preventDefault(); e.stopPropagation(); menu(e.currentTarget.closest('.card').querySelector('.more') || e.currentTarget, [{ text: 'renommer', icon: 'word', do: () => prompt('renommer le projet', p.name, 'renommer', async (v) => { p.name = v; await store.put('projects', { id: p.id, touched: p.touched, project: p }); render(); }) }, { text: 'dupliquer', icon: 'layers', do: async () => { const c = { ...clone(p), id: uid(), name: p.name + ' 2', touched: Date.now() }; await store.put('projects', { id: c.id, touched: c.touched, project: c }); render(); } }, { text: 'garder dans un fichier', icon: 'folder', do: async () => save(await projectFile(p), p.name.replace(/[^\p{L}\p{N} _-]/gu, '') + '.vyb') }, '-', { text: 'supprimer', icon: 'x', do: () => ask('supprimer ce projet', `« ${p.name} » disparaît de cet ordinateur. Rien ne le ramène.`, 'supprimer', async () => { await store.remove('projects', p.id); render(); }, { danger: true }) }]); };
  return h('article.card', { class: first ? 'first' : '' }, h('button.open', { type: 'button', 'aria-label': `Ouvrir ${p.name}`, onclick: () => openOne(own ? clean(clone(p)) : p), oncontextmenu: own ? more : undefined }, h('span.pic', null, thumbs.of('p:' + p.id + (first ? 'b' : ''), cw, ch, scenePicture(sc), { rate: first ? 24 : 14, boost: first ? 1.3 : 1.7 * k }))), h('p', null, h('span', null, asIs(p.name)), h('span', null, own ? p.format : 'exemple'), own && iconButton('dots', `Plus, ${p.name}`, more, { cls: 'more' })));
}
export async function render() {
  list = (await store.all('projects').catch(() => [])).sort((a, b) => b.touched - a.touched).map((x) => x.project); if (S.project) return; const ex = store.kept('exemples', true) || !list.length ? examples() : [];
  const drop = h('button.drop', { type: 'button', onclick: async () => { const f = await pickFiles('image/*,video/*,.vyb', true); if (f.length) takeFiles(f); } }, icon('image', 24), h('span', null, 'pose une image ici pour commencer'));
  const cards = [...list.map((p, i) => card(p, i === 0, true)), ...ex.map((p, i) => card(p, !list.length && i === 0, false))]; cards.splice(Math.min(cards.length, 8), 0, drop);
  const hi = shown(), open = button('ouvrir un fichier', async () => { const [f] = await pickFiles('.vyb'); if (f) arrive.open(f); }, { icon: 'folder' }), make = button('nouveau projet', () => openOne(project(tr('sans titre'), [newScene(tr('scène 1'), [layer('motif', { motif: 'fumee' })])])), { icon: 'plus', cls: hi ? 'line' : 'red' });
  const ours = list.length > 0 && button(store.kept('exemples', true) ? 'cacher les exemples' : 'montrer les exemples', () => { store.keep('exemples', !store.kept('exemples', true)); render(); });
  box.replaceChildren(h('header', { class: hi ? 'hi' : '' }, name, ...(hi ? welcome(openOne, [make, open, ours], render) : [h('span.gap'), button('présentation', () => { store.keep('accueil', true); render(); }), ours, open, make])), h('.cards', null, cards)); thumbs.clear();
}
// pictures no project and no kept layer uses any more, once in a while
export async function tidy() { const used = new Set(mediasIn(looks.layers.map((l) => l.layer))); for (const p of (await store.all('projects').catch(() => [])).map((x) => x.project)) for (const id of mediasOf(p)) used.add(id); if (S.project) for (const id of mediasOf(S.project)) used.add(id); const old = (await store.all('media').catch(() => [])).filter((m) => !used.has(m.id) && (m.name === 'masque' || m.name === 'dessin') && Date.now() - m.made > 864e5); for (const m of old) await store.remove('media', m.id); }
