// The bottom of the workshop: where the sound comes from, what is heard in it, and the scenes.
import { S, edit, emit, on, scene, select } from '../state.js';
import { ask, button, closeMenu, h, icon, iconButton, menu, prompt, toast, toggle } from './dom.js';
import { SOURCES } from '../audio/listen.js';
import { PASSAGES } from '../gfx/glsl.js';
import { clone, scene as newScene, uid } from '../model.js';
import { aspect, ear, scenePicture, thumbs, wires } from '../core.js';
import { CHANGES, go } from '../player.js';
import { corde } from './corde.js';
import { SRC } from '../audio/wires.js';
import { copyOf } from './layers.js';
import { pickFiles } from './files.js';
import { film, filmNow } from './export.js';
import { stagehand } from './live.js';

const box = document.getElementById('sound'), ROWS = ['kick', 'bass', 'acid', 'air', 'clap', 'voice'];
const meter = h('span.meter', { 'aria-hidden': 'true' }, Array.from({ length: 10 }, () => h('i'))), label = h('span.src'), time = h('span.time'), bpm = h('span.bpm'), tap = button('taper', () => ear.tapNow(), { hint: 'Tape en rythme pour donner le tempo' }), free = button('auto', () => ear.untap(), { hint: 'Revenir au tempo entendu' });
const source = h('button.line.source', { type: 'button', 'aria-haspopup': 'menu', onclick: () => (source.getAttribute('aria-expanded') === 'true' ? closeMenu() : openSources(source)) }, icon('usb'), label, meter, icon('down', 14));
const freeze = iconButton('pause', 'Figer l’image (espace)', () => stagehand.freeze()), rec = iconButton('rec', 'Filmer', () => filmNow(), { solid: true, cls: 'rec' });
const trails = h('canvas.trails', { width: 712, height: 252, role: 'img', 'aria-label': 'Ce que la page entend : kick, basse, acide, charleys, clap et voix' });
const names = h('.names', null, ROWS.map((k) => h('button', { type: 'button', 'data-k': k, 'aria-haspopup': 'menu', title: `Régler comment la page entend ${SRC[k].say}`, onclick: (e) => openSens(k, e.currentTarget) }, SRC[k].name)));
const scenes = h('.scenes');
box.append(h('.transport', null, freeze, rec, time, source, bpm, h('span.unit', null, 'BPM'), tap, free, h('span.gap')), h('.lower', null, h('.heard', null, names, trails), scenes));

export async function open(src, arg) { const ok = await ear.open(src, arg); if (!ok && ear.error) toast(ear.error, { time: 9000 }); else if (ok && src === 'usb' && !ear.isFm1) toast(`J’écoute « ${ear.label} ». Si ce n’est pas le FM-1, choisis-le dans le menu du son.`, { time: 7000 }); return ok; }
export function openSources(anchor) {
  const now = ear.src, item = (k, ic, act = () => open(k)) => ({ text: SOURCES[k].name, hint: SOURCES[k].help, icon: ic, on: now === k, do: act });
  const devices = now === 'usb' && ear.devices.length > 1 ? ['-', { title: 'l’entrée écoutée' }, ...ear.devices.map((d) => ({ text: d.label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)/i, '') || 'entrée audio', on: d.deviceId === ear.device, do: () => open('usb', d.deviceId) }))] : [];
  const loud = now === 'file' || now === 'demo' ? ['-', { el: h('.pad', null, corde({ def: { k: 'v', n: 'volume', min: 0, max: 1, d: .8, u: '%', c: 2 }, get: () => ear.volume ?? .8, set: (v) => ear.setVolume(v) })) }] : now === 'usb' || now === 'tab' ? ['-', { el: h('.pad', { title: 'Utile si le public n’écoute que l’onglet partagé. Sinon tu l’entendrais deux fois.' }, toggle('faire sortir le son par cette page', ear.monitor, (v) => ear.setMonitor(v))) }] : [];
  menu(anchor, [item('usb', 'usb'), item('tab', 'wave'), item('file', 'folder', async () => { const [f] = await pickFiles('audio/*'); if (f) open('file', f); }), item('demo', 'play'), item('mime', 'eye'), ...devices, ...loud], { width: 390 });
}

// how easily one of the sounds is heard
function openSens(k, anchor) {
  menu(anchor, [{ title: `entendre ${SRC[k].say}` }, { el: h('.pad', null, corde({ def: { k, n: 'sensibilité', min: 0, max: 1, d: .5, u: '%', c: 1 }, get: () => ear.sens[k] ?? .5, set: (v) => ear.setSens(k, v) }), h('p.note', null, 'Monte si la page en rate. Baisse si elle en voit là où il n’y en a pas.')) }], { width: 300 });
}

// ---- the scenes
function sceneMenu(sc, i, anchor) {
  const L = S.project.scenes, move = (d) => edit((p) => { const on = p.scenes[p.at]; p.scenes.splice(i, 1); p.scenes.splice(i + d, 0, sc); p.at = p.scenes.indexOf(on); });
  menu(anchor, [{ text: 'renommer', icon: 'word', do: () => prompt('renommer la scène', sc.name, 'renommer', (v) => edit(() => { sc.name = v; }), { max: 24 }) }, { text: 'dupliquer', icon: 'layers', do: () => addScene(sc) }, i > 0 && { text: 'plus tôt', do: () => move(-1) }, i < L.length - 1 && { text: 'plus tard', do: () => move(1) }, L.length > 1 && '-', L.length > 1 && { text: 'supprimer', icon: 'x', do: () => { edit((p) => { p.scenes.splice(i, 1); if (p.at > i || p.at >= p.scenes.length) p.at--; if (p.at < 0) p.at = 0; S.layer = scene().layers.at(-1)?.id || null; S.fx = null; }); emit('scene'); } }]);
}
function addScene(from) { edit((p) => { const s = from ? { ...clone(from), id: uid(), layers: from.layers.map(copyOf) } : newScene(`scène ${p.scenes.length + 1}`); if (from) s.name = from.name.replace(/ \d+$/, '') + ' ' + (p.scenes.length + 1); p.scenes.splice(p.at + 1, 0, s); p.at++; S.layer = s.layers.at(-1)?.id || null; S.fx = null; }); emit('scene'); }
const said = (list, v) => list.find(([k]) => k === v)?.[1];
const BARS = [[.25, 'un temps'], [.5, '2 temps'], [1, '1 mesure'], [2, '2 mesures'], [4, '4 mesures'], [8, '8 mesures']];
export function sceneCell(sc, i, w = 224, hh = 132, more = true) {
  const A = aspect(), k = Math.min(w / A, hh), cw = Math.round(k * A), ch = Math.round(k), on = S.project.at === i;
  return h('button.scene', { type: 'button', class: on ? 'on' : '', 'aria-pressed': String(on), 'aria-label': `Scène ${i + 1}, ${sc.name}`, onclick: () => { go(i); }, oncontextmenu: (e) => { if (!more) return; e.preventDefault(); sceneMenu(sc, i, e.currentTarget); } }, h('span.pic', null, thumbs.of(`s:${more ? '' : 'live:'}${sc.id}`, cw, ch, scenePicture(sc), { rate: 8, boost: 1.8 })), h('span.nm', null, h('span', null, sc.name), h('span', null, String(i + 1))));
}
export function render() {
  const p = S.project; if (!p) return; const at = scenes.querySelector('.row')?.scrollLeft || 0;
  const change = button([h('span.n', null, 'change '), said(CHANGES, p.change)], () => menu(change, CHANGES.map(([k, t]) => ({ text: t, on: p.change === k, do: () => edit((q) => { q.change = k; }) })))), pass = button([h('span.n', null, 'passage '), PASSAGES[p.passage.kind] + (p.passage.kind === 4 ? '' : `, ${said(BARS, p.passage.bars) || p.passage.bars}`)], () => menu(pass, [...PASSAGES.map((t, i) => ({ text: t, on: p.passage.kind === i, do: () => edit((q) => { q.passage.kind = i; }) })), '-', ...BARS.map(([k, t]) => ({ text: 'en ' + t, on: p.passage.bars === k, do: () => edit((q) => { q.passage.bars = k; }) }))]));
  const plus = h('button.scene.add', { type: 'button', 'aria-label': 'Ajouter une scène', onclick: () => menu(plus, [{ text: 'une copie de celle-ci', do: () => addScene(scene()) }, { text: 'une scène vide', do: () => addScene(null) }]) }, h('span.pic', null, icon('plus')));
  scenes.replaceChildren(h('header', null, h('h2', null, 'scènes'), change, pass, S.project.scenes.length > 1 && iconButton('dots', 'Régler cette scène', (e) => sceneMenu(scene(), p.at, e.currentTarget))), h('.row', null, ...p.scenes.map((s, i) => sceneCell(s, i)), plus)); scenes.querySelector('.row').scrollLeft = at; thumbs.clear();
}
for (const e of ['project', 'edit']) on(e, render);
on('scene', () => { render(); const l = scene().layers; if (!l.some((x) => x.id === S.layer)) select(l.at(-1)?.id || null); scenes.querySelector('.scene.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });

// ---- what it says about the sound
function sayEar() { label.textContent = ear.asleep ? 'touche la page' : ear.label; source.firstChild.replaceWith(icon(ear.src === 'usb' ? 'usb' : ear.src === 'mime' ? 'eye' : 'wave')); source.classList.toggle('warn', !!ear.error || ear.asleep); source.title = ear.error || SOURCES[ear.src].help; free.hidden = !ear.tap; }
ear.addEventListener('change', sayEar); sayEar();
const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`; let shownT = '', shownB = '', t0 = performance.now(), n = 0;
on('source', () => { t0 = performance.now(); });
export function tick() {
  const filming = film.on, s = filming ? film.time : ear.src === 'file' && ear.player ? ear.player.currentTime : null, a = s === null ? '' : clock(s); if (a !== shownT) { shownT = a; time.textContent = a; time.hidden = !a; } rec.classList.toggle('on', filming);
  const b = ear.tempo ? String(Math.round(ear.tempo)) : '--'; if (b !== shownB) { shownB = b; bpm.textContent = b; } if (!box.offsetParent && document.body.dataset.tab !== 'son') return;
  const v = Math.min(1, ear.lv[3]) * 10; for (let i = 0; i < 10; i++) meter.children[i].style.opacity = i < v ? 1 : .22; if (n++ % 2) return;
  const W = trails.width, H = trails.height, x = trails.getContext('2d'), rh = H / ROWS.length; x.clearRect(0, 0, W, H);
  ROWS.forEach((k, r) => {
    const t = ear.trail[k], y = r * rh + rh / 2, m = 90, st = W / m; x.fillStyle = 'rgba(174,163,157,.5)'; for (let i = 0; i < W; i += 14) x.fillRect(i, y + 18, 4, 1.5);
    for (let i = 0; i < m; i++) { let v = 0, hit = 0; for (let j = 0; j < 2; j++) { const q = t[i * 2 + j]; if (q < 0) { hit = 1; v = Math.max(v, -q - 1, .9); } else v = Math.max(v, q); } const al = .35 + .6 * i / m, hh = Math.max(2, Math.min(1, v) * 34); x.fillStyle = hit ? `rgba(211,35,43,${.45 + .55 * i / m})` : `rgba(239,231,224,${al})`; x.fillRect(i * st, y - (hit ? 18 : hh / 2), hit ? 5 : 4, hit ? 36 : hh); }
  });
}
export const setFrozen = (on) => { freeze.replaceChildren(icon(on ? 'play' : 'pause', 18, on)); freeze.title = on ? 'Remettre en mouvement (espace)' : 'Figer l’image (espace)'; freeze.setAttribute('aria-label', freeze.title); };

// ---- the red cable between what is heard and the setting it moves
const NS = 'http://www.w3.org/2000/svg', cable = document.createElementNS(NS, 'svg'); cable.id = 'cable'; cable.setAttribute('aria-hidden', 'true'); document.body.append(cable);
export function drawCable() {
  const spec = document.querySelector('#panel .spec'), w = S.wire && (() => { const l = scene().layers.find((x) => x.id === S.layer), o = l?.fx.find((f) => f.id === S.wire.id) || l; return o?.w[S.wire.k]; })(); for (const e of names.children) e.classList.toggle('on', !!w && e.dataset.k === w.src);
  const row = w && names.querySelector(`[data-k="${w.src}"]`); if (!spec || !row || !row.offsetParent || !spec.offsetParent || innerWidth < 1000) return cable.replaceChildren();
  const a = trails.getBoundingClientRect(), r = row.getBoundingClientRect(), b = spec.getBoundingClientRect(), x0 = a.right + 4, y0 = r.top + r.height / 2, x1 = b.left - 2, y1 = b.top + b.height / 2, xm = x1 - 18, yb = a.top - 60; cable.innerHTML = `<path d="M${x1} ${y1}C${x1 - 40} ${y1 + 30} ${xm + 10} ${yb - 180} ${xm - 10} ${yb - 20}C${xm - 40} ${yb + 60} ${x0 + 160} ${y0 - 80} ${x0} ${y0}"/><circle cx="${x0}" cy="${y0}" r="4.5"/><circle cx="${x1}" cy="${y1}" r="4.5"/>`;
}
for (const e of ['wire', 'edit', 'select', 'project', 'scene', 'size']) on(e, () => requestAnimationFrame(drawCable)); addEventListener('resize', drawCable);
