// The small moving pictures of the interface: drawn in turn in a corner of the big canvas, then copied to their own.
import { View } from './engine.js';

export class Thumbs {
  constructor(engine) { this.E = engine; this.list = new Set(); this.keys = new Map(); this.seen = new IntersectionObserver((l) => { for (const e of l) if (e.target.item) e.target.item.shown = e.isIntersecting; }); }
  // canvas: a 2D canvas already at its size; draw(view) gives a borrowed picture; rate: how many a second
  add(canvas, draw, { rate = 12, boost = 1.6 } = {}) {
    const it = canvas.item = { canvas, x: canvas.getContext('2d'), draw, rate, view: new View(canvas.width, canvas.height, boost), at: -1e9, shown: true }; this.list.add(it); this.seen.observe(canvas); return () => this.remove(it);
  }
  // the same picture asked for again by the interface: the same canvas, still moving
  of(key, w, h, draw, options) {
    let c = this.keys.get(key); if (c && c.width === w && c.height === h && this.list.has(c.item)) { c.item.draw = draw; return c; }
    c = Object.assign(document.createElement('canvas'), { width: w, height: h }); this.keys.set(key, c); this.add(c, draw, options); return c;
  }
  remove(it) { if (!this.list.delete(it)) return; this.seen.unobserve(it.canvas); this.E.forget(it.view); }
  clear() { for (const it of [...this.list]) if (!it.canvas.isConnected) this.remove(it); for (const [k, c] of this.keys) if (!this.list.has(c.item)) this.keys.delete(k); }
  // max: how many this time
  run(now, max = 6) {
    const due = [...this.list].filter((i) => i.shown && i.canvas.isConnected && now - i.at >= 1000 / i.rate - 4).sort((a, b) => a.at - b.at).slice(0, max); if (!due.length || this.E.lost) return;
    const { canvas } = this.E; let x = 0, y = 0, row = 0; const sheet = [];
    const flush = () => { for (const [it, sx, sy] of sheet) { const { width: w, height: h } = it.canvas; it.x.clearRect(0, 0, w, h); it.x.drawImage(canvas, sx, canvas.height - sy - h, w, h, 0, 0, w, h); } sheet.length = 0; x = y = row = 0; };
    for (const it of due) {
      const { width: w, height: h } = it.canvas; if (w > canvas.width || h > canvas.height) { canvas.width = Math.max(w, canvas.width); canvas.height = Math.max(h, canvas.height); }
      if (x + w > canvas.width) { x = 0; y += row; row = 0; } if (y + h > canvas.height) flush();
      it.at = now; it.view.step(this.E.t); let a; try { a = it.draw(it.view); } catch (e) { if (!it.told) { it.told = true; console.error(e); } continue; } if (!a) continue;
      this.E.show(a, w, h, x, y); this.E.G.give(a); sheet.push([it, x, y]); x += w; row = Math.max(row, h); if (it.view.n % 120 === 0) this.E.sweep(it.view);
    }
    flush();
  }
}
