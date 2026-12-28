// Showing and keeping: the window apart, full screen, a film with its sound, a picture, a project file.
import { S, edit, emit, on, scene } from '../state.js';
import { button, dialog, h, icon, segments, toast, toggle } from './dom.js';
import { lang } from '../lang.js';
import { FORMATS, clean, mediasOf, uid } from '../model.js';
import { aspect, canvas, ear, engine, media } from '../core.js';
import { View } from '../gfx/engine.js';
import { BUILT_IN } from '../media.js';
import { player } from '../player.js';
import { unzip, zip } from '../zip.js';
import { keep, kept, put } from '../store.js';
import { enter, openWindow, stagehand } from './live.js';

const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'projet';
export function save(blob, name) { const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }

// ---- a film: what is on the screen, filmed as it plays
export const film = { on: false, time: 0, bars: 0, end: null, size: kept('film-taille', 1080), fps: kept('film-images', 60), sound: kept('film-son', true) };
let recorder = null;
const KIND = () => ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => window.MediaRecorder?.isTypeSupported(t));
// bars: how many, from the next bar line; 0: until it is stopped by hand
export function filmNow(bars = 0) {
  if (film.on) return stopFilm(); const type = KIND(); if (!type || !canvas.captureStream) return toast('Ce navigateur ne sait pas filmer une page. Chrome ou Edge le font.');
  if (stagehand.hold) stagehand.freeze(false); film.on = true; film.held = 0; film.time = 0; film.bars = bars; film.wait = bars > 0; film.type = type; emit('quality'); setTimeout(() => { if (!film.on) return; if (!film.wait) roll(); }, 120); toast(bars ? `Je filme ${bars} mesures, à partir de la prochaine.` : 'Je filme. Retouche le point rouge pour finir.');
}
function roll() {
  const st = canvas.captureStream(film.fps), a = film.sound && ear.audioTrack(); if (a) st.addTrack(a); const parts = [], { width: w, height: hh } = canvas; film.wait = false; film.t0 = performance.now(); film.beat = player.beat;
  recorder = new MediaRecorder(st, { mimeType: film.type, videoBitsPerSecond: Math.min(6e7, w * hh * film.fps * .14), audioBitsPerSecond: 256000 }); recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
  recorder.onstop = () => { st.getTracks().forEach((t) => t.stop()); const b = new Blob(parts, { type: film.type.split(';')[0] }); save(b, `${slug(S.project.name)}.${film.type.includes('mp4') ? 'mp4' : 'webm'}`); toast(`Film gardé, ${(b.size / 1e6).toFixed(1).replace('.', lang === 'en' ? '.' : ',')} Mo`); }; recorder.start(1000);
}
export function stopFilm() { if (!film.on) return; film.on = false; if (recorder && recorder.state !== 'inactive') recorder.stop(); recorder = null; emit('quality'); }
// paused with the music, the film waits too: neither the pause nor a gap in the sound is in it
on('hold', ({ on: held, own }) => { if (!recorder) return; if (held && own && recorder.state === 'recording') { recorder.pause(); film.held = performance.now(); } else if (!held && film.held) { film.t0 += performance.now() - film.held; film.held = 0; recorder.resume(); } });
export function tickFilm(sig) { if (!film.on || film.held) return; if (film.wait) { if (Math.floor(sig.beat / 4) !== film.bar && film.bar !== undefined) roll(); film.bar = Math.floor(sig.beat / 4); return; } film.bar = undefined; if (!recorder) return; film.time = (performance.now() - film.t0) / 1000; if (film.bars && sig.beat >= film.beat + film.bars * 4) stopFilm(); }

// ---- a picture of now
export async function picture(clear = false, short = 2160) {
  const A = aspect(), w = Math.min(engine.G.max, Math.round(A >= 1 ? short * A : short)), hh = Math.round(w / A), v = new View(w, hh), sc = scene(), n = sc.layers.some((l) => l.fx.length) ? 40 : 2; let a = null;
  // a few pictures first, so that trails and smoke have time to be there
  for (let i = 0; i < n; i++) { v.step(engine.t - (n - i) / 30); a = engine.scene(v, clear ? { ...sc, bg: '' } : sc, A); if (i < n - 1) engine.G.give(a); if (i % 8 === 7) await new Promise((r) => setTimeout(r)); }
  const im = engine.pixels(a), c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }); engine.G.give(a); engine.forget(v); c.getContext('2d').putImageData(im, 0, 0); c.toBlob((b) => { save(b, `${slug(S.project.name)}.png`); toast('Image gardée'); }, 'image/png');
}

// ---- a project file, to open again or to send
export async function projectFile(p = S.project) {
  const files = [], names = {}; for (const id of mediasOf(p)) { if (id.startsWith(BUILT_IN) || id === 'camera') continue; const m = await media.load(id).catch(() => null); if (!m) continue; for (let i = 0; !m.blob && i < 50; i++) await new Promise((r) => setTimeout(r, 40)); if (!m.blob) continue; const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'video/mp4': 'mp4', 'video/webm': 'webm' }[m.blob.type] || 'bin'; names[id] = { file: `images/${id}.${ext}`, name: m.name, type: m.blob.type }; files.push([names[id].file, new Uint8Array(await m.blob.arrayBuffer())]); }
  return zip([['projet.json', new TextEncoder().encode(JSON.stringify({ format: 'vyb', project: p, media: names }, null, 1))], ...files]);
}
export async function readProject(file) {
  let f; try { f = await unzip(await file.arrayBuffer()); } catch { throw new Error('Ce fichier n’est pas un projet, ou il est abîmé.'); } const j = f.get('projet.json') && JSON.parse(new TextDecoder().decode(f.get('projet.json'))); if (j?.format !== 'vyb') throw new Error('Ce fichier n’est pas un projet.');
  // new names for the pictures, so that nothing already here is written over
  const now = {}; for (const [id, m] of Object.entries(j.media || {})) { const b = f.get(m.file); if (!b || !/^(image|video)\//.test(m.type)) continue; now[id] = uid(); await put('media', { id: now[id], name: String(m.name || 'image').slice(0, 60), blob: new Blob([b], { type: m.type }), made: Date.now() }); }
  const p = clean(j.project), swap = (x) => (x ? now[x] || x : x); p.id = uid(); for (const s of p.scenes) for (const l of s.layers) if ('media' in l) { l.media = swap(l.media); l.cut = swap(l.cut); l.more = l.more.map(swap); } return p;
}

export function openExport() {
  const big = (i, name, help, act, cls = '') => h('button.big', { type: 'button', class: cls, onclick: act }, icon(i, 22), h('span', null, h('b', null, name), h('small', null, help))), close = () => d.close(); let bars = 16, clear = false;
  const field = (name, el) => h('.field', null, h('span', null, name), el), go = button(['filmer'], () => { close(); film.on ? stopFilm() : filmNow(bars); }, { icon: 'rec', solid: true, cls: 'red wide' });
  const left = h('.col', null, h('h2', null, 'pendant le set'), big('tab', 'cet onglet', 'l’image seule, à partager pendant que tu joues dans un autre onglet', () => { close(); enter(false); }), big('screen', 'fenêtre à part', 'pour un projecteur ou un deuxième écran', () => { close(); openWindow(); }), big('full', 'plein écran', 'sur cet écran', () => { close(); enter(); }), h('h2', null, 'à garder'), big('image', 'image', 'PNG, en 4K', () => { close(); picture(clear); }), toggle('image sans le fond', false, (v) => { clear = v; }), big('folder', 'projet', 'un fichier à rouvrir ou à envoyer', async () => { close(); save(await projectFile(), slug(S.project.name) + '.vyb'); toast('Projet gardé dans un fichier'); }));
  const right = h('.col', null, h('h2', null, 'vidéo'), field('format', segments(Object.keys(FORMATS).map((k) => [k, k]), S.project.format, (v) => edit((p) => { p.format = v; }), { cols: 3, label: 'Format' })), field('taille', segments([[720, '720'], [1080, '1080'], [1440, '1440'], [2160, '4K']], film.size, (v) => { film.size = v; keep('film-taille', v); }, { label: 'Taille' })), field('images par seconde', segments([[24, '24'], [30, '30'], [60, '60']], film.fps, (v) => { film.fps = v; keep('film-images', v); }, { label: 'Images par seconde' })), field('durée', segments([[4, '4 mesures'], [16, '16 mesures'], [0, 'à la main']], bars, (v) => { bars = v; }, { label: 'Durée' })), toggle('avec le son', film.sound, (v) => { film.sound = v; keep('film-son', v); }), go, h('p.note', null, 'Tout se fabrique sur ton ordinateur. Pas de compte, pas de filigrane, pas de limite de temps.'));
  const d = dialog('montrer ou exporter', h('.two-cols', null, left, right), { cls: 'mid' });
}
