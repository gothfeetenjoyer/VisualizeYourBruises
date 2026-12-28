// The pictures: files kept in the browser, those of the examples, films, animated GIFs, the camera, drawings and masks.
import * as store from './store.js';
import { uid } from './model.js';

const MAX = 2048;
export const BUILT_IN = 'ex:'; // a picture that comes with the site: ex:main is img/main.webp. The others in img/ are no longer proposed: projects made with them still need them

const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
export const CAN_READ = /^(image|video)\//;

export class Media extends EventTarget {
  constructor() { super(); this.all = new Map(); this.failed = new Set(); this.held = null; this.lag = 0; this.at = null; /* the time in a film being made */ globalThis.addEventListener?.('online', () => this.failed.clear()); }

  // what the engine asks for, picture after picture; null while it is loading
  get(id) { const r = this.all.get(id); if (r) return r; if (!this.failed.has(id)) this.load(id).catch((e) => { this.failed.add(id); console.warn('image', id, e); if (e.message !== 'missing') setTimeout(() => this.failed.delete(id), 5000); }); return null; } // the network or the browser failed: tried again a little later

  // paused: films and animated pictures stop, and go on from there
  get time() { return this.at ?? (this.held ?? performance.now() / 1000) - this.lag; }
  hold(on) { const t = performance.now() / 1000; if (on === (this.held !== null)) return; if (on) this.held = t; else { this.lag += t - this.held; this.held = null; } for (const r of this.all.values()) if (r.film) on ? r.source.pause() : r.source.play().catch(() => {}); }
  async load(id) {
    if (this.all.has(id)) return this.all.get(id); this.loading ??= new Map(); if (this.loading.has(id)) return this.loading.get(id);
    const job = (async () => {
      if (id === 'camera') return this.camera();
      let rec;
      if (id.startsWith(BUILT_IN)) { const r = await fetch(new URL(`../img/${id.slice(3)}.webp`, import.meta.url)); if (!r.ok) throw new Error(r.status === 404 ? 'missing' : 'network ' + r.status); rec = { id, name: id.slice(3), blob: await r.blob() }; }
      else rec = await store.get('media', id);
      if (!rec) throw new Error('missing'); return this.open(rec);
    })();
    this.loading.set(id, job); try { return await job; } finally { this.loading.delete(id); }
  }
  keepOpen(r) { this.failed.delete(r.id); this.all.set(r.id, r); this.dispatchEvent(new CustomEvent('ready', { detail: r.id })); return r; }
  async open(rec) {
    const { id, name, blob } = rec, base = { id, name, blob, stamp: 1, moving: false };
    if (blob.type.startsWith('video/')) { const r = this.keepOpen(await film(base)); if (this.held !== null) r.source.pause(); return r; }
    if (/gif|webp|png/.test(blob.type) && 'ImageDecoder' in window) { const a = await animated(base, () => this.time).catch(() => null); if (a) return this.keepOpen(a); }
    const src = await still(blob); return this.keepOpen(Object.assign(base, src, tone(src.source, src.w, src.h)));
  }

  // a new one, from a file or a canvas; it can be used at once, the browser keeps it meanwhile
  async add(file, name = file.name || 'image') {
    if (/heic|heif/i.test(file.type + name)) throw new Error('Ce navigateur ne lit pas les photos HEIC. Exporte-la en JPG, puis réessaie.');
    let blob = file; if (!CAN_READ.test(blob.type)) { const t = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp', svg: 'image/svg+xml', gif: 'image/gif', webm: 'video/webm', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime' }[/\.(\w+)$/.exec(name)?.[1]?.toLowerCase()]; if (!t) throw new Error(`« ${name} » n’est ni une image ni une vidéo.`); blob = new Blob([file], { type: t }); }
    const rec = { id: uid(), name: name.replace(/\.[^.]+$/, '').slice(0, 60) || 'image', blob: new Blob([await blob.arrayBuffer().catch(() => { throw new Error(`« ${name} » ne se laisse pas lire. Copie-la d’abord sur cet ordinateur, puis réessaie.`); })], { type: blob.type }), made: Date.now() };
    const r = await this.open(rec).catch(() => { throw new Error(`Ce navigateur ne sait pas lire « ${name} ».`); }); store.put('media', rec).catch(() => this.dispatchEvent(new CustomEvent('full'))); return r.id;
  }
  // a picture made here (drawing, mask): shown now, written when the browser has a moment
  made(canvas, name = 'dessin') {
    const c = canvasOf(canvas.width, canvas.height); c.getContext('2d').drawImage(canvas, 0, 0); const id = uid(), r = this.keepOpen({ id, name, source: c, w: c.width, h: c.height, stamp: 1, moving: false, ...tone(c, c.width, c.height) });
    c.toBlob(async (blob) => { r.blob = blob; await store.put('media', { id, name, blob, made: Date.now() }).catch(() => this.dispatchEvent(new CustomEvent('full'))); }, 'image/png'); return id;
  }
  // one that is being drawn on: the same place, painted again
  live(id, canvas) { const r = this.all.get(id) || { id, name: 'dessin', moving: true }; Object.assign(r, { source: canvas, w: canvas.width, h: canvas.height, stamp: (r.stamp || 0) + 1 }); this.all.set(id, r); return r; }
  drop(id) { const r = this.all.get(id); if (!r) return; r.stop?.(); this.all.delete(id); }

  async camera() {
    const st = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } } }), v = document.createElement('video'); Object.assign(v, { muted: true, playsInline: true, srcObject: st }); await v.play();
    return this.keepOpen({ id: 'camera', name: 'caméra', source: v, w: v.videoWidth, h: v.videoHeight, moving: true, lum: .45, get stamp() { return v.currentTime; }, stop() { st.getTracks().forEach((t) => t.stop()); } });
  }
  // pictures nobody uses any more
  async sweep(used) { for (const id of await store.ids('media')) if (!used.has(id)) await store.remove('media', id); }
}

async function still(blob) {
  if (blob.type === 'image/svg+xml') {
    // a drawing in lines has no size of its own: drawn large
    const url = URL.createObjectURL(blob); try { const im = new Image(); im.src = url; await im.decode(); const w0 = im.naturalWidth || 800, h0 = im.naturalHeight || 800, k = 1600 / Math.max(w0, h0), c = canvasOf(w0 * k, h0 * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return { source: c, w: c.width, h: c.height }; } finally { URL.revokeObjectURL(url); }
  }
  let b = await createImageBitmap(blob, { imageOrientation: 'from-image' }); const k = MAX / Math.max(b.width, b.height);
  if (k < 1) { const s = await createImageBitmap(b, { resizeWidth: Math.round(b.width * k), resizeHeight: Math.round(b.height * k), resizeQuality: 'high' }); b.close(); b = s; }
  return { source: b, w: b.width, h: b.height };
}
async function film(base) {
  const v = document.createElement('video'), url = URL.createObjectURL(base.blob); Object.assign(v, { muted: true, loop: true, playsInline: true, src: url, preload: 'auto' });
  await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('video')); }); await v.play().catch(() => {});
  let n = 0; const tick = () => { n++; v.requestVideoFrameCallback?.(tick); }; v.requestVideoFrameCallback?.(tick);
  const r = Object.assign(base, { film: true, source: v, w: v.videoWidth, h: v.videoHeight, moving: true, ...tone(v, v.videoWidth, v.videoHeight), stop() { v.pause(); v.removeAttribute('src'); URL.revokeObjectURL(url); } });
  Object.defineProperty(r, 'stamp', { get: () => (v.requestVideoFrameCallback ? n : v.currentTime) }); return r;
}
async function animated(base, time) {
  const d = new ImageDecoder({ data: await base.blob.arrayBuffer(), type: base.blob.type }); await d.tracks.ready; const t = d.tracks.selectedTrack; if (!t || !t.animated || t.frameCount < 2) { d.close(); return null; }
  const n = Math.min(240, t.frameCount), frames = [], ends = []; let k = 1, at = 0, w = 0, h = 0;
  for (let i = 0; i < n; i++) { const { image } = await d.decode({ frameIndex: i }); if (!i) { w = image.displayWidth; h = image.displayHeight; k = Math.min(1, Math.sqrt(120e6 / (w * h * 4 * n))); w = Math.round(w * k); h = Math.round(h * k); } frames.push(await createImageBitmap(image, k < 1 ? { resizeWidth: w, resizeHeight: h } : {})); at += Math.max(.02, (image.duration || 1e5) / 1e6); ends.push(at); image.close(); }
  d.close(); let i = 0; const now = () => { const x = time() % at; if (i && x < ends[i - 1]) i = 0; while (i < n - 1 && x > ends[i]) i++; return i; };
  const r = Object.assign(base, { w, h, moving: true, ...tone(frames[0], w, h), stop() { frames.forEach((f) => f.close()); } }); Object.defineProperty(r, 'stamp', { get: now }); Object.defineProperty(r, 'source', { get: () => frames[i] }); return r;
}
// how bright it is, and whether one sees through it
function tone(src, w, h) {
  const c = canvasOf(32, 32), x = c.getContext('2d', { willReadFrequently: true }); try { x.drawImage(src, 0, 0, w, h, 0, 0, 32, 32); } catch { return { lum: .5, clear: false }; }
  const p = x.getImageData(0, 0, 32, 32).data; let l = 0, a = 0; for (let i = 0; i < p.length; i += 4) { const k = p[i + 3] / 255; a += k; l += k * (p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11) / 255; } return { lum: a ? l / a : .5, clear: a / 1024 < .97 };
}

// ---- cutting out: what looks like the border goes, spreading from it; seeds: from these places instead (0..1)
export function cutOut(source, w, h, { reach = .3, seeds = null, mask = null } = {}) {
  const k = Math.min(1, 800 / Math.max(w, h)), W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k)), N = W * H, c = canvasOf(W, H), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(source, 0, 0, W, H); const p = x.getImageData(0, 0, W, H).data, out = new Uint8Array(N).fill(255), seen = new Uint8Array(N), queue = new Int32Array(N); let head = 0, tail = 0;
  const far = (i, r, g, b) => { const R = p[4 * i] - r, G = p[4 * i + 1] - g, B = p[4 * i + 2] - b; return Math.sqrt((2 * R * R + 4 * G * G + 3 * B * B) / 9); }, T = 6 + reach * 95, near = 4 + reach * 34, refs = [], push = (i) => { if (!seen[i]) { seen[i] = 1; queue[tail++] = i; } };
  if (seeds) for (const [sx, sy] of seeds) { const i = Math.min(H - 1, Math.max(0, Math.round(sy * H))) * W + Math.min(W - 1, Math.max(0, Math.round(sx * W))); refs.push([p[4 * i], p[4 * i + 1], p[4 * i + 2]]); push(i); }
  else {
    // the colours most of the border is made of: what only touches it somewhere stays
    const edge = []; for (let i = 0; i < W; i++) edge.push(i, (H - 1) * W + i); for (let j = 1; j < H - 1; j++) edge.push(j * W, j * W + W - 1);
    for (const i of edge) { if (p[4 * i + 3] < 40) { push(i); continue; } const r = refs.find((q) => far(i, q[0] / q[3], q[1] / q[3], q[2] / q[3]) < T * .8); if (r) { r[0] += p[4 * i]; r[1] += p[4 * i + 1]; r[2] += p[4 * i + 2]; r[3]++; r[4].push(i); } else if (refs.length < 24) refs.push([p[4 * i], p[4 * i + 1], p[4 * i + 2], 1, [i]]); }
    refs.sort((a, b) => b[3] - a[3]); let big = refs.filter((q, i) => i === 0 || q[3] > edge.length * .14); refs.length = 0;
    // several: a colour with more of it in the middle than around is the subject touching the border, not what is behind it
    if (big.length > 1) { const there = big.map((q) => { let n = 0, all = 0; for (let y = Math.round(H * .3); y < H * .7; y += 2) for (let u = Math.round(W * .3); u < W * .7; u += 2) { all++; if (far(y * W + u, q[0] / q[3], q[1] / q[3], q[2] / q[3]) < T * 1.5) n++; } return q[3] / edge.length - n / all; }), most = Math.max(...there); big = big.filter((q, i) => there[i] > 0 || there[i] === most); }
    for (const q of big) { refs.push([q[0] / q[3], q[1] / q[3], q[2] / q[3]]); q[4].forEach(push); }
  }
  const joins = (i, from) => p[4 * i + 3] < 40 || (far(i, p[4 * from], p[4 * from + 1], p[4 * from + 2]) < near && refs.some((q) => far(i, q[0], q[1], q[2]) < T * 1.5));
  while (head < tail) { const i = queue[head++], X = i % W, Y = (i / W) | 0; out[i] = 0; if (X && !seen[i - 1] && joins(i - 1, i)) push(i - 1); if (X < W - 1 && !seen[i + 1] && joins(i + 1, i)) push(i + 1); if (Y && !seen[i - W] && joins(i - W, i)) push(i - W); if (Y < H - 1 && !seen[i + W] && joins(i + W, i)) push(i + W); }
  // a soft edge, a little inside
  const im = x.createImageData(W, H), old = mask && (() => { const m = canvasOf(W, H), y = m.getContext('2d', { willReadFrequently: true }); y.drawImage(mask, 0, 0, W, H); return y.getImageData(0, 0, W, H).data; })();
  for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) { let s = 0, n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = X + a, v = y + b; if (u >= 0 && u < W && v >= 0 && v < H) { s += out[v * W + u]; n++; } } const i = y * W + X; let m = Math.max(0, Math.min(255, (s / n - 70) * 1.55)); if (old) m = Math.min(m, old[4 * i]); im.data[4 * i] = im.data[4 * i + 1] = im.data[4 * i + 2] = m; im.data[4 * i + 3] = 255; }
  x.putImageData(im, 0, 0); return { canvas: c, gone: tail / N };
}
export { canvasOf };
