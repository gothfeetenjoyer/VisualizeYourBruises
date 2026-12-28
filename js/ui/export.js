// Showing and keeping: the window apart, full screen, a video of a whole piece (making.js) or recorded as it plays, a picture, a project file.
import { S, edit, emit, on, scene } from '../state.js';
import { button, dialog, h, icon, segments, toast, toggle } from './dom.js';
import { asIs, tr } from '../lang.js';
import { FORMATS, clean, uid } from '../model.js';
import { aspect, canvas, ear, engine, media } from '../core.js';
import { View } from '../gfx/engine.js';
import { player } from '../player.js';
import { own } from '../share.js';
import { unzip, zip } from '../zip.js';
import { keep, kept, put } from '../store.js';
import { pickFiles } from './files.js';
import { enter, openWindow, stagehand } from './live.js';
import { clock, download, megas, weigh, whole } from './making.js';
import { open } from './sound.js';

export const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'projet';
export function save(blob, name) { const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }

// ---- a video recorded as it plays: for a set, whose sound comes from outside. making: one of a whole piece is being made
export const film = { on: false, making: false, time: 0, bars: 0, end: null, size: kept('film-taille', 1080), fps: kept('film-images', 60), sound: kept('film-son', true) };
let recorder = null;
const KIND = () => ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => window.MediaRecorder?.isTypeSupported(t));
// bars: how many, from the next bar line; 0: until it is stopped by hand
export function filmNow(bars = 0) {
  if (film.making) return; if (film.on) return stopFilm(); const type = KIND(); if (!type || !canvas.captureStream) return toast('Ce navigateur ne sait pas enregistrer une vidéo. Chrome ou Edge le font.');
  if (stagehand.hold) stagehand.freeze(false); film.on = true; film.held = 0; film.time = 0; film.bars = bars; film.wait = bars > 0; film.type = type; emit('quality'); sayFilm(0); setTimeout(() => { if (!film.on) return; if (!film.wait) roll(); }, 120);
}
function roll() {
  const st = canvas.captureStream(film.fps), a = film.sound && ear.audioTrack(); if (a) st.addTrack(a); const parts = [], { width: w, height: hh } = canvas; film.wait = false; film.t0 = performance.now(); film.beat = player.beat;
  recorder = new MediaRecorder(st, { mimeType: film.type, videoBitsPerSecond: Math.min(6e7, w * hh * film.fps * .14), audioBitsPerSecond: 256000 }); recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
  recorder.onstop = () => { st.getTracks().forEach((t) => t.stop()); const b = new Blob(parts, { type: film.type.split(';')[0] }); save(b, `${slug(S.project.name)}.${film.type.includes('mp4') ? 'mp4' : 'webm'}`); toast(`Vidéo téléchargée, ${megas(b.size)} Mo`); }; recorder.start(1000);
}
export function stopFilm() { if (!film.on) return; film.on = false; if (recorder && recorder.state !== 'inactive') recorder.stop(); recorder = null; strip.remove(); emit('quality'); }
// paused with the music, the film waits too: neither the pause nor a gap in the sound is in it
on('hold', ({ on: held, own }) => { if (!recorder) return; if (held && own && recorder.state === 'recording') { recorder.pause(); film.held = performance.now(); } else if (!held && film.held) { film.t0 += performance.now() - film.held; film.held = 0; recorder.resume(); } });
// what is being recorded, always in sight, with the way to end it; it is not in the video, and on stage it goes away with the other buttons
const length = h('b'), rest = h('span'), strip = h('#rec', { role: 'status' }, icon('rec', 16, true), length, rest, button('arrêter et télécharger', () => stopFilm(), { cls: 'red' })); let said = '';
function sayFilm(beat) {
  const left = film.bars && !film.wait ? Math.max(1, Math.ceil(film.bars - (beat - film.beat) / 4)) : 0, text = film.wait ? 'commence à la prochaine mesure' : film.held ? 'en pause' : left > 1 ? `encore ${left} mesures` : left ? 'dernière mesure' : 'j’enregistre', s = clock(film.time) + text;
  if (!strip.isConnected) document.body.append(strip); if (s === said) return; said = s; length.textContent = clock(Math.floor(film.time)); rest.textContent = tr(text);
}
export function tickFilm(sig) { if (!film.on) return; sayFilm(sig.beat); if (film.held) return; if (film.wait) { if (Math.floor(sig.beat / 4) !== film.bar && film.bar !== undefined) roll(); film.bar = Math.floor(sig.beat / 4); return; } film.bar = undefined; if (!recorder) return; film.time = (performance.now() - film.t0) / 1000; if (film.bars && sig.beat >= film.beat + film.bars * 4) stopFilm(); }

// ---- a picture of now
export async function picture(clear = false, short = 2160) {
  const A = aspect(), w = Math.min(engine.G.max, Math.round(A >= 1 ? short * A : short)), hh = Math.round(w / A), v = new View(w, hh), sc = scene(), n = sc.layers.some((l) => l.fx.length) ? 40 : 2; let a = null;
  // a few pictures first, so that trails and smoke have time to be there
  for (let i = 0; i < n; i++) { v.step(engine.t - (n - i) / 30); a = engine.scene(v, clear ? { ...sc, bg: '' } : sc, A); if (i < n - 1) engine.G.give(a); if (i % 8 === 7) await new Promise((r) => setTimeout(r)); }
  const im = engine.pixels(a), c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }); engine.G.give(a); engine.forget(v); c.getContext('2d').putImageData(im, 0, 0); c.toBlob((b) => { save(b, `${slug(S.project.name)}.png`); toast('Image gardée'); }, 'image/png');
}

// ---- a project file, to open again or to send
export async function projectFile(p = S.project) {
  const files = [], names = {}; for (const id of own(p)) { const m = await media.load(id).catch(() => null); if (!m) continue; for (let i = 0; !m.blob && i < 50; i++) await new Promise((r) => setTimeout(r, 40)); if (!m.blob) continue; const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'video/mp4': 'mp4', 'video/webm': 'webm' }[m.blob.type] || 'bin'; names[id] = { file: `images/${id}.${ext}`, name: m.name, type: m.blob.type }; files.push([names[id].file, new Uint8Array(await m.blob.arrayBuffer())]); }
  return zip([['projet.json', new TextEncoder().encode(JSON.stringify({ format: 'vyb', project: p, media: names }, null, 1))], ...files]);
}
export async function readProject(file) {
  let f; try { f = await unzip(await file.arrayBuffer()); } catch { throw new Error('Ce fichier n’est pas un projet, ou il est abîmé.'); } const j = f.get('projet.json') && JSON.parse(new TextDecoder().decode(f.get('projet.json'))); if (j?.format !== 'vyb') throw new Error('Ce fichier n’est pas un projet.');
  // new names for the pictures, so that nothing already here is written over
  const now = {}; for (const [id, m] of Object.entries(j.media || {})) { const b = f.get(m.file); if (!b || !/^(image|video)\//.test(m.type)) continue; now[id] = uid(); await put('media', { id: now[id], name: String(m.name || 'image').slice(0, 60), blob: new Blob([b], { type: m.type }), made: Date.now() }); }
  const p = clean(j.project), swap = (x) => (x ? now[x] || x : x); p.id = uid(); for (const s of p.scenes) for (const l of s.layers) if ('media' in l) { l.media = swap(l.media); l.cut = swap(l.cut); l.more = l.more.map(swap); } return p;
}

const FULL = -1; let picked = null; // how long the video lasts: FULL, a number of bars, or 0, until it is stopped by hand
export function openExport() {
  const big = (i, name, help, act, cls = '') => h('button.big', { type: 'button', class: cls, onclick: act }, icon(i, 22), h('span', null, h('b', null, name), h('small', null, help))), close = () => d.close(); let clear = false;
  const field = (name, ...el) => h('.field', null, h('span', null, name), ...el);
  const left = h('.col', null, h('h2', null, 'pendant le set'), big('tab', 'cet onglet', 'l’image seule, à partager pendant que tu joues dans un autre onglet', () => { close(); enter(false); }), big('screen', 'fenêtre à part', 'pour un projecteur ou un deuxième écran', () => { close(); openWindow(); }), big('full', 'plein écran', 'sur cet écran', () => { close(); enter(); }), h('h2', null, 'à garder'), big('image', 'image', 'PNG, en 4K', () => { close(); picture(clear); }), toggle('image sans le fond', false, (v) => { clear = v; }), big('folder', 'projet', 'un fichier à rouvrir ou à envoyer', async () => { close(); save(await projectFile(), slug(S.project.name) + '.vyb'); toast('Projet gardé dans un fichier'); }));
  const right = h('.col');
  // the sound of a video already in the project, or any piece: a video made whole needs one
  const hear = async (f) => { if (f && await open('file', f)) { picked = FULL; draw(); } }, theirs = () => { const l = scene().layers.find((x) => x.type === 'video' && media.get(x.media)?.blob); return l && media.get(l.media); };
  const draw = () => {
    if (film.on) return right.replaceChildren(h('h2', null, 'vidéo'), h('p', null, 'Un enregistrement est en cours.'), button('arrêter et télécharger', () => { close(); stopFilm(); }, { cls: 'red wide' }));
    const long = whole(), mine = theirs(); let bars = picked ?? (long ? FULL : 16); if (bars === FULL && !long) bars = 16; const all = bars === FULL, weight = h('span'), again = () => { weight.textContent = all ? tr(`MP4, environ ${megas(weigh(long))} Mo.`) + ' ' : ''; };
    const name = ear.src === 'file' ? asIs(ear.label) : ear.label, choose = button(ear.src === 'file' ? 'en choisir un autre' : 'choisir un morceau', async () => hear((await pickFiles('audio/*,video/*'))[0]), { icon: 'folder', cls: 'line' });
    right.replaceChildren(h('h2', null, 'vidéo'),
      field('son', h('.piece', null, h('span', null, name), h('.row', null, choose, mine && ear.file?.of !== mine.id && button('le son de ta vidéo', () => hear(Object.assign(new File([mine.blob], mine.name + '.mp4', { type: mine.blob.type }), { of: mine.id })), { cls: 'line' })))),
      field('durée', segments([...(long ? [[FULL, asIs(`${tr('tout le son')}, ${clock(long)}`)]] : []), [4, '4 mesures'], [16, '16 mesures'], [32, '32 mesures'], [0, 'à la main']], bars, (v) => { picked = v; draw(); }, { cols: 2, label: 'Durée' })),
      h('p.note', null, all ? 'Du début à la fin, sans que tu aies à l’écouter. Elle part de la scène affichée.' : bars ? 'Pour un set : j’enregistre en direct à partir de la prochaine mesure, et je m’arrête tout seul. Garde cette page à l’écran.' : 'Pour un set : j’enregistre en direct, tout de suite, jusqu’à ce que tu touches « arrêter et télécharger ». Garde cette page à l’écran.', !long && ' Pour une vidéo d’un morceau entier, choisis-le au-dessus.'),
      field('format', segments(Object.keys(FORMATS).map((k) => [k, k]), S.project.format, (v) => { edit((p) => { p.format = v; }); again(); }, { cols: 3, label: 'Format' })),
      field('taille', segments([[720, '720'], [1080, '1080'], [1440, '1440'], [2160, '4K']], film.size, (v) => { film.size = v; keep('film-taille', v); again(); }, { cols: 4, label: 'Taille' })),
      field('images par seconde', segments([[24, '24'], [30, '30'], [60, '60']], film.fps, (v) => { film.fps = v; keep('film-images', v); again(); }, { cols: 3, label: 'Images par seconde' })), toggle('avec le son', film.sound, (v) => { film.sound = v; keep('film-son', v); again(); }),
      button(all ? 'télécharger la vidéo' : 'commencer l’enregistrement', () => { close(); all ? download() : filmNow(bars); }, all ? { icon: 'film', cls: 'red wide' } : { icon: 'rec', solid: true, cls: 'red wide' }), h('p.note', null, weight, 'Tout se fabrique sur ton ordinateur. Pas de compte, pas de filigrane, pas de limite de temps.')); again();
  };
  draw(); const d = dialog('montrer ou exporter', h('.two-cols', null, left, right), { cls: 'mid' });
}
