// The pictures of a film of the player's, one by one, at the very time that is asked: for a film made here, which takes the time it needs. An MP4 is
// opened piece by piece (mp4.js), which is quick; any other one is moved to each place by the browser, which is slower.
import { readMp4 } from '../mp4.js';

export const breathe = (() => { const c = typeof MessageChannel === 'function' && new MessageChannel(), next = []; if (c) c.port1.onmessage = () => next.shift()?.(); return () => new Promise((r) => { next.push(r); c.port2.postMessage(0); }); })(); // lets the page live, even hidden
const DEEP = 16, READ = 4e6; // pictures an encoder may keep to put them in order; bytes read at once

class Pieces {
  constructor(blob, film) { Object.assign(this, film); this.blob = blob; this.out = []; this.stamp = 0; this.piece = null; this.reset(0); }
  static async open(blob) { if (!globalThis.VideoDecoder) return null; const film = await readMp4(blob).catch(() => null); if (!film) return null; const ok = await VideoDecoder.isConfigSupported(film.config).catch(() => null); return ok?.supported ? new Pieces(blob, film) : null; }
  reset(from) {
    this.close(); this.next = from; this.sent = this.got = 0; this.ended = false; this.wrong = null; const dec = this.dec = new VideoDecoder({ output: (f) => { if (dec !== this.dec) return f.close(); this.got++; this.out.push(f); }, error: (e) => { if (dec === this.dec) this.wrong = e; } }); dec.configure(this.config);
  }
  async bytes({ at, size }) { const c = this.piece; if (!c || at < c.at || at + size > c.at + c.b.length) this.piece = { at, b: new Uint8Array(await this.blob.slice(at, at + Math.max(size, READ)).arrayBuffer()) }; return this.piece.b.subarray(at - this.piece.at, at - this.piece.at + size); }
  async at(t) {
    t %= this.long; const { list } = this, key = (this.keys ??= list.flatMap((x, i) => (x.key ? [i] : []))).findLast((i) => list[i].t <= t + 1e-6) ?? 0;
    if (t < (this.was ?? 0) || key > this.next) this.reset(key); this.was = t; const us = t * 1e6 + 50;
    for (;;) {
      if (this.wrong) throw this.wrong; const { out } = this; while (out[1] && out[1].timestamp <= us) { out.shift().close(); }
      if (out[0] && (out[1] || this.ended)) break; if (this.ended) throw new Error('no picture');
      if (this.next < list.length) { if (this.sent - this.got < DEEP) { const x = list[this.next++]; this.dec.decode(new EncodedVideoChunk({ type: x.key ? 'key' : 'delta', timestamp: Math.round(x.t * 1e6), data: await this.bytes(x) })); this.sent++; } else await breathe(); }
      else { await this.dec.flush(); this.ended = true; }
    }
    if (this.shown !== this.out[0]) { this.shown = this.out[0]; this.stamp++; this.source = this.turn ? this.turned(this.shown) : this.shown; } return this;
  }
  // a phone held upright writes its film lying down, and says so
  turned(f) { const { displayWidth: w, displayHeight: h } = f, side = this.turn % 2, c = this.canvas ??= new OffscreenCanvas(side ? h : w, side ? w : h), x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, c.width / 2, c.height / 2); x.rotate(this.turn * Math.PI / 2); x.drawImage(f, -w / 2, -h / 2); return c; }
  close() { for (const f of this.out) f.close(); this.out = []; this.shown = null; if (this.dec && this.dec.state !== 'closed') this.dec.close(); this.dec = null; }
}

class Moved {
  constructor(v, url) { this.source = v; this.url = url; this.stamp = 0; }
  static async open(blob) { const v = document.createElement('video'), url = URL.createObjectURL(blob); Object.assign(v, { muted: true, playsInline: true, preload: 'auto', src: url }); await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('video')); }); return new Moved(v, url); }
  async at(t) {
    const v = this.source, long = v.duration; if (Number.isFinite(long) && long > 0) t %= long; if (Math.abs(v.currentTime - t) < 1e-4) return this;
    await new Promise((ok) => { const late = setTimeout(ok, 4000); v.onseeked = () => { clearTimeout(late); ok(); }; v.currentTime = t; }); this.stamp++; return this;
  }
  close() { this.source.removeAttribute('src'); this.source.load(); URL.revokeObjectURL(this.url); }
}
export const frames = async (blob) => await Pieces.open(blob) || Moved.open(blob);
