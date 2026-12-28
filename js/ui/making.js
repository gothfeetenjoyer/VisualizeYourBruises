// A film made in advance, image by image, for as long as a whole piece of music: nothing is played, no image is lost, and the card takes the time it needs.
// The sound is listened to first (score.js), then each image is drawn by the engine as on the screen and given to the browser's own encoder (mp4.js).
import { S } from '../state.js';
import { button, dialog, h, toast } from './dom.js';
import { lang } from '../lang.js';
import { aspect, canvas, ear, engine, media, wires } from '../core.js';
import { View } from '../gfx/engine.js';
import { breathe, frames } from '../gfx/frames.js';
import { Ear } from '../audio/ear.js';
import { MODES } from '../audio/modes.js';
import { score } from '../audio/score.js';
import { Wires } from '../audio/wires.js';
import { clone, mediasOf } from '../model.js';
import { Mp4 } from '../mp4.js';
import { advance, turn } from '../player.js';
import { film, save, slug } from './export.js';
import { stagehand } from './live.js';

const RATE = 48000, AHEAD = .5; // samples a second; how far the sound goes before the picture, in seconds
class Stop extends Error {}
export const clock = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
export const megas = (n) => { const m = n / 1e6; return (m < 10 ? m.toFixed(1) : String(Math.round(m))).replace('.', lang === 'en' ? '.' : ','); };

// what can be made whole: the piece chosen, or one turn of the loop
const turns = {}, loopLong = () => (turns[ear.mode] ??= ear.loop.demo(RATE).length / RATE);
export const whole = () => (ear.src === 'file' ? ear.player?.duration || 0 : ear.src === 'demo' ? loopLong() : 0);
export const sizeOf = (short, A = aspect()) => [A >= 1 ? short * A : short, A >= 1 ? short : short / A].map((x) => 2 * Math.round(x / 2));
export const rateOf = (w, hh, fps) => Math.min(5e7, w * hh * fps * .1);
export const weigh = (secs) => { const [w, hh] = sizeOf(film.size); return secs * (rateOf(w, hh, film.fps) + (film.sound ? 192000 : 0)) / 8; };

// H.264 first, which plays everywhere; the level says how large and how fast. Some browsers have only VP9
const LEVELS = [['1f', 3600, 108000], ['28', 8192, 245760], ['2a', 8704, 522240], ['32', 22080, 589824], ['33', 36864, 983040], ['34', 36864, 2073600]];
async function pictures(w, hh, fps) {
  const many = Math.ceil(w / 16) * Math.ceil(hh / 16), least = LEVELS.filter(([, m, r]) => many <= m && many * fps <= r).map(([l]) => l), base = { width: w, height: hh, framerate: fps, bitrate: rateOf(w, hh, fps), latencyMode: 'quality' };
  for (const l of least) for (const p of ['6400', '4d00', '42e0']) { const c = { ...base, codec: `avc1.${p}${l}`, avc: { format: 'avc' } }; if ((await VideoEncoder.isConfigSupported(c).catch(() => null))?.supported) return c; }
  const c = { ...base, codec: 'vp09.00.51.08' }; return (await VideoEncoder.isConfigSupported(c).catch(() => null))?.supported ? c : null;
}
async function sounds(n) { for (const codec of ['mp4a.40.2', 'opus']) { const c = { codec, sampleRate: RATE, numberOfChannels: n, bitrate: 192000 }; if ((await globalThis.AudioEncoder?.isConfigSupported(c).catch(() => null))?.supported) return c; } return null; }

async function samples() {
  if (ear.src === 'demo') return [ear.loop.demo(RATE)]; const b = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await ear.file.arrayBuffer()).catch(() => { throw new Error('Je n’arrive pas à lire le son de ce fichier en entier. Essaie avec un MP3 ou un WAV.'); });
  return Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, i) => b.getChannelData(i));
}
// a tempo tapped by hand, told in the time of the piece
const tapped = () => { const { tap, src } = ear; return tap && src === 'file' ? { per: tap.per, beat: tap.beat, t: tap.t - ear.time + ear.player.currentTime } : null; };

// told(part, done): 'son' then 'image', 0 to 1; asked.stop: given up. A Blob
async function make(told, asked) {
  const on = () => { if (asked.stop) throw new Stop(); if (engine.lost) throw new Error('La carte graphique s’est arrêtée. Recommence avec une taille plus petite.'); };
  const p = clone(S.project), { fps } = film, [w, hh] = sizeOf(film.size), A = aspect(p), tap = tapped(), look = await pictures(w, hh, fps); if (!look) throw new Error('Ce navigateur ne sait pas fabriquer une vidéo de cette taille. Choisis-en une plus petite.');
  const own = mediasOf(p), type = ear.mode === 'techno' ? undefined : (await import('../audio/songs.js')).how; told('son', 0); const pcm = await samples(); on();
  const listener = new Ear(RATE, 128, type); listener.setSens(ear.sens); listener.setBand(...ear.band);
  const sigs = await score(listener, pcm, { rate: RATE, fps, tap, rest: async (k) => { told('son', k); await breathe(); return !asked.stop; } }); on();
  await Promise.all([...own.map((id) => media.load(id).catch(() => null)), ...p.scenes.flatMap((s) => s.layers).filter((l) => l.type === 'word').map((l) => document.fonts.load(`40px "${l.font}"`).catch(() => null))]); on();

  const out = new Mp4({ w, h: hh, fps, rate: RATE }), hears = film.sound ? await sounds(pcm.length) : null, films = new Map(), view = new View(w, hh), wrong = {}; if (film.sound && !hears) throw new Error('Ce navigateur ne sait pas mettre de son dans une vidéo. Chrome ou Edge le font.');
  const was = { wires: engine.wires, media: engine.media, seq: engine.seq, t: engine.t, spectrum: engine.spectrum, stand: engine.stand, w: canvas.width, h: canvas.height }; let video = null, audio = null;
  const failed = (e) => { wrong.e ??= e; }, check = () => { on(); if (wrong.e) throw wrong.e; };
  try {
    for (const id of own) { const r = media.get(id); if (r?.film) films.set(id, await frames(r.blob)); }
    video = new VideoEncoder({ output: (c, m) => out.add('video', c, m), error: failed }); video.configure(look); if (hears) { audio = new AudioEncoder({ output: (c, m) => out.add('audio', c, m), error: failed }); audio.configure(hears); }
    canvas.width = w; canvas.height = hh; view.main = true; engine.stand = null; engine.seq = new Map(); engine.wires = Object.assign(new Wires(), { depth: wires.depth, knobs: new Map(wires.knobs) });
    engine.media = { all: media.all, failed: media.failed, get: (id) => { const r = media.get(id), f = films.get(id); return f && r ? { id, w: r.w, h: r.h, lum: r.lum, moving: true, source: f.source, stamp: 'f' + f.stamp } : r; } };
    // every shader first, on a place of its own: the first images are as whole as the others
    for (const f of films.values()) await f.at(0);
    for (const sc of p.scenes) { const v = new View(w, hh); v.main = true; for (let i = 0; i < 1500; i++) { check(); engine.begin({ ...sigs[0], hits: [] }, false); engine.draw(v, p, sc, p.scenes.length > 1 ? { from: p.scenes[0], k: .5, kind: p.passage.kind } : {}); if (!engine.stats.wait) break; await new Promise((r) => setTimeout(r, 20)); } engine.forget(v); }
    engine.t = 0; engine.seq = new Map(); const now = { from: null, k: 1, bar: null }; let sent = 0, since = performance.now();
    for (let i = 0; i < sigs.length; i++) {
      const sig = sigs[i], { t } = sig; media.at = t; for (const f of films.values()) await f.at(t);
      for (; audio && sent < pcm[0].length && sent / RATE < t + AHEAD; sent += 4800) { const n = Math.min(4800, pcm[0].length - sent), b = new Float32Array(n * pcm.length); pcm.forEach((c, k) => b.set(c.subarray(sent, sent + n), k * n)); const a = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: n, numberOfChannels: pcm.length, timestamp: Math.round(sent / RATE * 1e6), data: b }); audio.encode(a); a.close(); }
      engine.wires.begin(sig); engine.spectrum = sig.sp; engine.begin(sig, false); now.beat = sig.beat; advance(now, p, sig, () => turn(now, p, p.at + 1, sig.beat)); engine.draw(view, p, p.scenes[p.at], { from: now.from, k: now.k, kind: p.passage.kind });
      const f = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); video.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close(); sigs[i] = null;
      while (video.encodeQueueSize > 4) { check(); await breathe(); } if (performance.now() - since > 40) { told('image', i / sigs.length); await breathe(); check(); since = performance.now(); }
    }
    await video.flush(); await audio?.flush(); check(); return out.done();
  } finally {
    for (const e of [video, audio]) if (e && e.state !== 'closed') e.close(); for (const f of films.values()) f.close(); media.at = null; if (!engine.lost) engine.forget(view);
    for (const k of ['wires', 'media', 'seq', 't', 'spectrum', 'stand']) engine[k] = was[k]; canvas.width = was.w; canvas.height = was.h;
  }
}

// the window that says how far it is; the picture being made is seen behind it
export async function download() {
  if (film.making || film.on) return; if (!globalThis.VideoEncoder || !globalThis.VideoFrame) return toast('Ce navigateur ne sait pas fabriquer une vidéo. Chrome ou Edge le font.', { time: 8000 });
  const asked = { stop: false }, held = stagehand.hold, long = whole(), name = `${slug(S.project.name)}.mp4`, line = h('p'), bar = h('i'), prog = h('.prog', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'avancement' }, bar), body = h('', null, line, prog, h('p.note', null, 'Tu n’as pas besoin d’écouter le morceau. Laisse cette page ouverte jusqu’à la fin.'), h('.row.end', null, button('annuler', () => d.close(), { cls: 'line' })));
  let start = 0, lock = null, shown = ''; const stay = (e) => e.preventDefault(), d = dialog('je fabrique ta vidéo', body, { cls: 'small making', onclose: () => { asked.stop = true; } });
  const told = (part, k) => {
    const all = part === 'son' ? k * .08 : .08 + k * .92, pc = Math.floor(all * 100); if (part === 'image') start ||= performance.now(); const left = k > .02 ? (performance.now() - start) / k * (1 - k) / 1000 : null;
    const s = part === 'son' ? 'J’écoute le morceau…' : left === null ? `${pc} %` : left < 60 ? `${pc} %, encore ${Math.max(5, Math.ceil(left / 5) * 5)} secondes` : `${pc} %, encore ${Math.round(left / 60)} min`; bar.style.width = all * 100 + '%'; prog.setAttribute('aria-valuenow', pc); if (s !== shown) { shown = s; line.replaceChildren(h('span', null, s)); }
  };
  film.making = true; stagehand.freeze(true); addEventListener('beforeunload', stay); try { lock = await navigator.wakeLock?.request('screen'); } catch { /* refused */ }
  try {
    const blob = await make(told, asked); save(blob, name); d.querySelector('h1').replaceChildren(h('span', null, 'ta vidéo est prête'));
    body.replaceChildren(h('p', null, `Elle dure ${clock(long)} et pèse ${megas(blob.size)} Mo. Elle est dans tes téléchargements.`), h('.row.end', null, button('télécharger encore', () => save(blob, name), { cls: 'line' }), button('fermer', () => d.close(), { cls: 'red' })));
  } catch (e) { if (!(e instanceof Stop) && !asked.stop) { console.warn('vidéo', e); d.close(); toast(/ .+\./.test(e.message) && !(e instanceof DOMException) ? e.message : 'La vidéo n’a pas pu se faire. Essaie une taille plus petite.', { time: 9000 }); } }
  finally { film.making = false; removeEventListener('beforeunload', stay); lock?.release().catch(() => {}); if (!held) stagehand.freeze(false); }
}
