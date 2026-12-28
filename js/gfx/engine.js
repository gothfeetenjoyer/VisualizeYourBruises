// Draws a scene: each layer placed, passed through its effects, laid over those below.
import { BLEND, COPY, DOWN, HEAD, LAYER_F, LAYER_V, MIX, OUTLINE, PASSAGE, PLAIN, UP } from './glsl.js';
import { EFFECTS } from './effects.js';
import { boxed, lies } from './fit.js';
import { GL, hex } from './gl.js';
import { MOTIFS } from './motifs.js';
import { letters, strip } from './text.js';
import { Lines, Tracker } from './track.js';
import { FORMATS, defsOf } from '../model.js';

const TAU = Math.PI * 2, rad = Math.PI / 180;
const hash = (n) => { const s = Math.sin(n * 91.345 + 47.853) * 43758.5453; return s - Math.floor(s); };
const wob = (t, k) => Math.sin(t * 1.3 + k) * .5 + Math.sin(t * 2.17 + k * 2.3) * .3 + Math.sin(t * 3.71 + k * 4.1) * .2;
const declare = (defs) => defs.filter((d) => ['num', 'pick', 'flag'].includes(d.t)).map((d) => `uniform float p_${d.k};`).join(' ') + '\n';

// one place to draw into, with what its effects remember; big for the screen, small for the thumbnails
export class View {
  constructor(w, h, boost = 1) { this.w = w; this.h = h; this.boost = boost; this.mem = new Map(); this.n = 0; this.t = null; this.dt = 0; }
  get px() { return Math.min(this.w, this.h) / 1080 * this.boost; }
  size(w, h) { this.w = w; this.h = h; }
  // the time since this view was last drawn: a thumbnail drawn ten times a second runs at the same speed
  step(t) { this.dt = this.t === null ? 1 / 60 : Math.min(.1, Math.max(0, t - this.t)); this.t = t; this.n++; }
}

export class Engine {
  // media: { get(id) -> { id, w, h, source, moving, stamp } or null }
  constructor(canvas, wires, media) { this.canvas = canvas; this.wires = wires; this.media = media; this.tex = new Map(); this.src = new Map(); this.stats = { fx: 0, wait: 0 }; this.t = 0; this.dt = 0; this.sig = { beat: 0, hits: [], lv: [0, 0, 0, 0, 0] }; this.spectrum = new Float32Array(64); this.seq = new Map(); this.calm = true; this.still = null; this.stand = null; this.instead = new Map(); this.start(); }
  start() { this.G = new GL(this.canvas); this.lines = new Lines(this.G); this.tex.clear(); this.src.clear(); this.still = null; }
  get lost() { return this.G.gl.isContextLost(); }

  // ---- shaders by effect, made the first time they are needed
  code(def, name) { const k = def.id + '/' + name + (def.m ? 'm' : ''); let s = this.src.get(k); if (!s) { const body = typeof def.glsl === 'string' ? def.glsl : def.glsl[name]; this.src.set(k, s = HEAD + declare(def.p) + body + (name === 'main' ? MIX : PLAIN)); } return s; }
  ready(def) { let ok = true; for (const n of typeof def.glsl === 'string' ? ['main'] : Object.keys(def.glsl)) if (!this.G.program(this.code(def, n))) ok = false; return ok; }
  copy(src, dst) { const q = this.G.program(COPY, undefined, true); if (q) this.G.draw(q, dst, { t: src }); }
  shrink(src, dst) { let a = src, own = null; while (a.w > dst.w * 3) { const b = this.G.take(a.w / 2, a.h / 2); this.copy(a, b); if (own) this.G.give(own); own = a = b; } this.copy(a, dst); if (own) this.G.give(own); }
  blur(src, r) {
    const { G } = this, down = G.program(DOWN, undefined, true), up = G.program(UP, undefined, true); if (r < .4) { const d = G.take(src.w, src.h, src.float); this.copy(src, d); return d; }
    const n = Math.max(1, Math.min(6, Math.floor(Math.log2(Math.max(2, r * .9))))), k = Math.min(2.2, Math.max(.35, r * .9 / 2 ** n)), chain = [src];
    for (let i = 0; i < n; i++) { const a = chain[i], b = G.take(Math.max(2, a.w / 2), Math.max(2, a.h / 2), src.float); G.draw(down, b, { t: a, h: [k / a.w, k / a.h] }); chain.push(b); }
    for (let i = n; i > 0; i--) { const a = chain[i], b = G.take(chain[i - 1].w, chain[i - 1].h, src.float); G.draw(up, b, { t: a, h: [k * .5 / a.w, k * .5 / a.h] }); G.give(a); chain[i - 1] = b; }
    return chain[0];
  }

  // ---- settings, once the sounds have pulled on them
  values(view, id, defs, p, w) { const V = {}; for (const d of defs) { const v = p[d.k] ?? d.d, x = d.t === 'num' && w?.[d.k] ? this.wires.value(id, d.k, v, w[d.k]) : v; V[d.k] = d.t === 'num' ? Math.min(d.max, Math.max(d.min, x)) : x; } return V; }
  uniforms(view, defs, V, u = {}) { for (const d of defs) { const v = V[d.k]; if (d.t === 'num') u['p_' + d.k] = d.u === 'px' ? v * view.px : v; else if (d.t === 'pick' || d.t === 'flag') u['p_' + d.k] = +v; else if (d.t === 'cols') { const a = new Float32Array(15); v.slice(0, 5).forEach((c, i) => a.set(hex(c), i * 3)); u.cols = a; u.ncols = v.length; } } return u; }
  mem(view, id) { let m = view.mem.get(id); if (!m) view.mem.set(id, m = { ph: 0, seed: hash(view.mem.size + 1.3) * 20, T: new Map() }); m.n = view.n; return m; }
  wipe(m) { for (const t of m.T.values()) this.G.drop(t); m.T.clear(); if (m.track?.small) this.G.drop(m.track.small); }
  forget(view) { for (const m of view.mem.values()) this.wipe(m); view.mem.clear(); }

  // ---- one effect: src in, a borrowed picture out (or src itself when it cannot act yet)
  effect(view, f, src) {
    const def = EFFECTS[f.type]; if (!def) return src; if (!this.ready(def)) { if (view.main) this.stats.wait++; return src; }
    const { G } = this, m = this.mem(view, f.id), V = this.values(view, f.id, def.p, f.p, f.w), out = G.take(view.w, view.h);
    if (this.calm && def.flash) def.flash(V, m, view.dt);
    m.ph += view.dt * (V.vitesse ?? 0); if (m.ph > 6000) m.ph -= 6000; this.stats.fx++;
    const base = this.uniforms(view, def.p, V, { t: src, R: [view.w, view.h], px: view.px, T: this.t % 3600, ph: m.ph, seed: m.seed, dt: view.dt, zone: f.zone, mel: f.mel });
    const keep = (k, w, h, float) => { w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); float = !!float && G.float; let t = m.T.get(k); if (!t || t.w !== w || t.h !== h || t.float !== float) { G.drop(t); m.T.set(k, t = G.target(w, h, float)); } return t; };
    const x = {
      V, w: view.w, h: view.h, px: view.px, src, out, inst: m, dt: view.dt, T: this.t, ph: m.ph, seed: m.seed,
      pass: (name, dst, u = {}) => { const q = G.program(this.code(def, name)); if (!q) return false; G.draw(q, dst, { ...base, R: [dst.w, dst.h], ...(dst === out ? {} : { R: [view.w, view.h] }), ...u }); return true; },
      blur: (s, r) => this.blur(s, r * view.px), copy: (a, b) => this.copy(a, b), take: (w, h, fl) => G.take(w, h, fl), give: (...l) => l.forEach((t) => G.give(t)), keep,
      swap: (k, w, h, fl) => { m[k] ^= 1; return [keep(k + (m[k] ^ 1), w, h, fl), keep(k + m[k], w, h, fl)]; }, now: (k) => m.T.get(k + m[k]),
    };
    if (def.atlas) { const s = V.mots || ' .'; if (m.chars !== s) { m.chars = s; const { canvas, n } = strip(s); let t = m.T.get('atlas'); G.drop(t); t = { tex: this.upload(canvas), fb: null, w: 0, h: 0 }; m.T.set('atlas', t); m.glyphs = n; } base.atlas = m.T.get('atlas'); base.glyphs = m.glyphs; }
    let ok = false; try { ok = def.run ? def.run(x) : x.pass('main', out); } catch (e) { if (!m.told) { m.told = true; console.error('effet', f.type, e); } }
    if (!ok) { G.give(out); return src; }
    if (def.track) {
      const k = m.track ??= new Tracker(this); k.look(src, view.w / view.h); k.step(V, view.dt); if (m.said !== V.mots) { m.said = V.mots; m.words = (V.mots || '').split(/[,\n]/).map((z) => z.trim()).filter(Boolean); }
      if (f.mel > .02) { k.draw(this.lines, V, def, view.px, view.w, view.h, m.words || []); this.lines.flush(out); }
    }
    return out;
  }
  chain(view, fx, src) { let a = src; for (const f of fx) { if (!f.on || f.mel < .003) continue; const b = this.effect(view, f, a); if (b !== a) { this.G.give(a); a = b; } } return a; }

  // ---- pictures sent to the graphics card
  upload(source, old = null, mips = true) {
    const { G } = this, { gl } = G, t = old || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (!old) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mips && G.aniso) gl.texParameterf(gl.TEXTURE_2D, G.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
    if (mips) gl.generateMipmap(gl.TEXTURE_2D); return t;
  }
  // stand: a layer drawn in place of the one with its id while a tool works on it; instead: a picture being painted, for another
  picture(id) {
    id = this.instead.get(id) || id; const s = id && this.media.get(id); if (!s?.source) return null; let t = this.tex.get(id);
    if (!t) this.tex.set(id, t = { tex: null, stamp: null }); t.used = this.frames;
    if (t.stamp !== s.stamp || !t.tex) { try { t.tex = this.upload(s.source, t.tex, !s.moving); t.stamp = s.stamp; } catch (e) { if (!t.told) { t.told = true; console.warn('image', id, e); } return t.tex ? { ...s, tex: t.tex } : null; } }
    return { w: s.w, h: s.h, tex: t.tex };
  }
  drop(id) { const t = this.tex.get(id); if (t) { this.G.gl.deleteTexture(t.tex); this.tex.delete(id); } }

  // a layer that shows several pictures or words in turn: which one now
  turn(l, n) {
    if (n < 2) return 0; let s = this.seq.get(l.id); if (!s) this.seq.set(l.id, s = { i: 0, c: 0, f: -1 }); const w = l.suite;
    if (s.f !== this.frames) { s.f = this.frames; for (const h of this.sig.hits) if (h.kind === w.src && (h.s >= .25 || w.src === 'beat') && ++s.c >= w.every) { s.c = 0; s.i = w.chance ? (s.i + 1 + Math.floor(Math.random() * (n - 1))) % n : s.i + 1; } }
    return s.i % n;
  }
  mediaOf(l) { return [l.media, ...(l.more || [])].filter(Boolean); }
  wordOf(l) { const L = [l.text, ...(l.next || [])].filter((x) => x); return L[this.turn(l, L.length)] || ''; }

  // the size of a layer at 100 %, in heights of the frame; first: of the first of its pictures, whichever is on show
  sizeOf(l, A, first = false) {
    if (l.type === 'word') { const a = letters(this.wordOf(l) || ' ', l.font), k = Math.min(.3, .86 * A / a.wide, .86 / a.high); return { w: a.wide * k, h: a.high * k * .92, k, a }; }
    if (l.type === 'motif' || l.type === 'all') return { w: A, h: 1 };
    const L = this.mediaOf(l), s = this.media.get(L[first ? 0 : this.turn(l, L.length)]); if (!s) return { w: A, h: 1, id: null }; const c = l.crop || [0, 0, 1, 1], r = s.w * (c[2] - c[0]) / (s.h * (c[3] - c[1])), h = Math.min(1, A / r); return { w: h * r, h, id: s.id };
  }
  // where it rests, for the frame drawn around it: centre and size in heights of the picture, rotation in degrees
  boxOf(l, A) { const b = this.boxSize(l, A), p = l.p; return { x: p.x * A / 2, y: p.y / 2, w: b.w * p.taille, h: b.h * p.taille, r: p.rot }; }
  // its box at 100 %, once made wider or higher. A box of its own keeps its shape while the pictures change in it
  boxSize(l, A, { lx, ly } = l.p, z = null) { if (l.type === 'motif' || l.type === 'all') return { w: A, h: 1 }; if (!z || boxed(l)) z = this.sizeOf(l, A, boxed(l)); return { w: z.w * lx, h: z.h * ly }; }
  // how the picture on show lies in that box, at 100 % (fit.js)
  pictureIn(l, A, b = this.boxSize(l, A), z = this.sizeOf(l, A)) { return lies(l.fit || 0, b.w, b.h, z.w / z.h, l.crop, z.w, z.h); }

  // the copies of a layer with the way it moves: { x, y, s, sx, sy, r, a }
  copies(l, V, z, A) {
    const { beat } = this.sig, t = this.t, f = V.mf, b0 = beat * V.mv, out = [], n = Math.round(V.rn), mv = l.move, kick = mv === 9 ? this.wires.pull(l.id + '.jump', { src: 'kick', mode: 'hit', gain: 1, gate: .1, up: 6, down: 260, every: 1 }) : 0;
    const put = (x, y, s, r, i, flip = 1) => {
      let sx = s * flip, sy = s; const b = b0 + i * .25, H = z.h * s;
      if (mv === 1) { const j = Math.abs(Math.sin(Math.PI * b)); y += j * .16 * f * Math.min(1, .35 + H); const q = (j - .55) * .16 * Math.min(1.5, f); sy *= 1 + q; sx *= 1 - q * .8; y -= (1 - sy / s) * 0; }
      else if (mv === 2) { const q = t * .8 * V.mv + i * 1.7; x += wob(q, 0) * .07 * f; y += wob(q, 3) * .08 * f; r += wob(q * .8, 6) * 9 * f; }
      else if (mv === 3) { const q = 1 + .07 * f * Math.sin(TAU * b / 4); sx *= q; sy *= q; }
      else if (mv === 4) { const q = Math.sin(Math.PI * b) * 13 * f; x += Math.sin(q * rad) * H * .5; y += (1 - Math.cos(q * rad)) * -H * .5; r -= q; }
      else if (mv === 5) { const k = Math.floor(b), u = Math.min(1, (b - k) * 4), e = 1 - (1 - u) ** 3, side = (k % 2 ? 1 : -1) * (e * 2 - 1); x += side * .05 * f; r += side * 8 * f; y += Math.sin(Math.min(1, (b - k) * 2.2) * Math.PI) * .035 * f; }
      else if (mv === 6) r += t * 36 * f * V.mv;
      else if (mv === 7) { const k = Math.floor(t * 22 * V.mv) + i * 9; x += (hash(k) - .5) * .035 * f; y += (hash(k + 5) - .5) * .035 * f; r += (hash(k + 11) - .5) * 5 * f; }
      else if (mv === 8) { const W = A + z.w * s * 1.2, d = t * .16 * f * V.mv; x = (((x + d) / W + .5) % 1 + 1) % 1 * W - W / 2; }
      else if (mv === 9) { y += kick * .13 * f; sy *= 1 + kick * .1 * f; sx *= 1 - kick * .06 * f; }
      out.push({ x, y, sx, sy, r, i });
    };
    const x = V.x * A / 2, y = V.y / 2, s = V.taille, r = -V.rot, go = this.mem(this.view, l.id); go.go = (go.go || 0) + this.view.dt * V.rv; const g = go.go;
    if (l.repeat === 0) put(x, y, s, r, 0);
    else if (l.repeat === 1) { for (let i = 0; i < n; i++) { const a = TAU * (i / n) + g * .5; put(x + Math.cos(a) * A * .4 * V.re, y + Math.sin(a) * .39 * V.re, s * .42, V.rd ? r + a / rad - 90 : r, i); } if (V.rc) put(x, y, s, r, 0); }
    else if (l.repeat === 2) { const c = s * .4, W = Math.max(.03, z.w * c * (1 + (V.re - 1) * .8) + .02), Hh = Math.max(.03, z.h * c * (1 + (V.re - 1) * .8) + .02), nx = Math.min(12, Math.ceil(A / W / 2) + 1), ny = Math.min(9, Math.ceil(1 / Hh / 2) + 1), sh = ((g * .25) % 1 + 1) % 1; let i = 0; for (let j = -ny; j <= ny; j++) for (let k = -nx; k <= nx; k++) { const px = x + (k + (j & 1 ? .5 : 0) + (j & 1 ? sh : -sh)) * W, py = y + j * Hh; if (Math.abs(px) < A / 2 + W && Math.abs(py) < .5 + Hh && out.length < 260) put(px, py, c, r, (i++ % 7)); } }
    else if (l.repeat === 3) for (let i = 0; i < n; i++) { const h = (i * .618034 + .37) % 1, k = .22 + .3 * hash(i + 31), H = 1 + z.h * s * k * 1.4, d = (((g * (.28 + .14 * hash(i + 61)) + i * .754878) % 1) + 1) % 1; put(x + (h - .5) * A * 1.05, y + H / 2 - d * H, s * k, r + (V.rd ? (hash(i + 7) - .5) * 80 + t * 30 * (hash(i + 8) - .5) : 0), i); }
    else if (l.repeat === 4) { const c = s * .5, W = Math.max(.04, z.w * c * (.55 + V.re * .5)), m = Math.min(40, Math.ceil(A / W) + 2), sh = ((g * .4) % 1 + 1) % 1; for (let i = 0; i < m; i++) put(x + (i - m / 2 + sh) * W, y, c, r, i % 8); }
    else if (l.repeat === 5) { const d = Math.max(Math.abs(x), z.w * s * .5 * V.re); put(-d, y, s, r, 0, 1); put(d, y, s, -r, 0, -1); }
    else if (l.repeat === 6) for (let i = 0; i < n; i++) { const a = i * .75 * V.re + g * .5, q = 1 - i / (n + .5); put(x + Math.cos(a) * A * .4 * q, y + Math.sin(a) * .4 * q, s * .45 * (.2 + .8 * q), r + (V.rd ? a / rad - 90 : 0), i); }
    return out;
  }

  // ---- a layer alone, on nothing
  layer(view, l, A) {
    const { G } = this, { gl } = G, defs = defsOf(l), V = this.values(view, l.id, defs, l.p, l.w), out = G.take(view.w, view.h); this.view = view;
    if (l.type === 'motif') {
      const def = MOTIFS[l.motif], k = 'motif/' + def.id; let s = this.src.get(k);
      if (!s) this.src.set(k, s = HEAD + declare(def.p) + 'uniform vec2 at; uniform float zo, ro, op, lum, con, sat, tin;\n' + def.glsl + '\nvoid main(){ vec4 c = un(m(rot(ro) * ((v - .5) * vec2(A, 1.) - at) / zo)); vec3 a = hue((c.rgb - .5) * con + .5 + lum, tin); o = pm(mix(vec3(L(a)), a, sat), c.a) * op; }');
      const q = G.program(s); if (!q) { if (view.main) this.stats.wait++; G.clear(out); return out; }
      const m = this.mem(view, l.id); m.ph += view.dt * (V.vitesse ?? 1); const mo = this.copies({ ...l, repeat: 0 }, V, { w: A, h: 1 }, A)[0];
      G.draw(q, out, this.uniforms(view, def.p, V, { R: [view.w, view.h], px: view.px, T: this.t % 3600, ph: m.ph + 40, seed: m.seed, at: [mo.x, mo.y], zo: Math.max(.02, (mo.sx + mo.sy) / 2), ro: -mo.r * rad, op: V.op, lum: V.lum, con: V.con, sat: V.sat, tin: V.tin * rad, sp: this.spectrum }));
    } else {
      G.clear(out); const z = this.sizeOf(l, A), B = this.boxSize(l, A, V, z), q = G.program(LAYER_F, LAYER_V, true); if (!q) return out;
      const base = { R: [view.w, view.h], A, op: V.op, lum: V.lum, con: V.con, sat: V.sat, tin: V.tin * rad, mask: G.white, inked: 0, ink: [1, 1, 1], tiled: 0, cell: [0, 0, 1, 1] };
      const place = (c, w, h, extra) => { const a = c.r * rad, co = Math.cos(a), si = Math.sin(a), fl = l.mirror ? -1 : 1; return { ...base, m: [co * w * c.sx * fl, -si * h * c.sy, si * w * c.sx * fl, co * h * c.sy], at: [c.x, c.y], ...extra }; };
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const list = this.copies(l, V, B, A); let set = false;
      const draw = (u) => { if (!set) { gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.viewport(0, 0, out.w, out.h); gl.useProgram(q.p); gl.bindVertexArray(G.quad); set = true; } G.set(q, u); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      if (l.type === 'word') {
        const a = z.a; let t = this.tex.get('w:' + a.key); if (!t) this.tex.set('w:' + a.key, t = { tex: this.upload(a.canvas) }); t.used = this.frames; const C = l.cols.map(hex), b = this.sig.beat; for (const c of list) { c.sx *= V.lx; c.sy *= V.ly; }
        for (const c of list) for (const g of a.out) {
          const k = z.k, sp = V.espace * (g.i - (g.n - 1) / 2), lx = g.x + sp, w = g.lw + V.espace * (g.n - 1); let x = lx * k, y = (g.y + g.dy) * k, r = 0;
          if (Math.abs(V.courbe) > .01) { const an = V.courbe * 2.6 * (lx / Math.max(.6, w)), R = w * k / (V.courbe * 2.6); x = Math.sin(an) * (R - y) ; y = R - Math.cos(an) * (R - y); y -= R * (1 - Math.cos(V.courbe * 1.3)) * .5; r = -an / rad; y = -(-y); }
          if (V.danse > .001) { const e = Math.sin(Math.PI * b + g.i * 1.1 + g.j), e2 = Math.sin(TAU * b * .5 + g.i * 2.3); y += Math.abs(e) * .34 * k * V.danse; r += e2 * 16 * V.danse; }
          const an = c.r * rad, co = Math.cos(an), si = Math.sin(an), X = x * c.sx, Y = y * c.sy; draw(place({ ...c, x: c.x + X * co - Y * si, y: c.y + X * si + Y * co, r: c.r + r }, g.w * k, g.h * k, { t, crop: g.crop, ink: C[(g.i + g.j) % C.length], inked: 1 }));
        }
      } else {
        const s = z.id && this.picture(z.id), cut = l.cut && z.id === l.media ? this.picture(l.cut) : null; if (s) {
          const f = this.pictureIn(l, A, B, z), T = f.tiles, u = { t: s.tex, crop: T ? [.5 - T[0] / 2, .5 - T[1] / 2, .5 + T[0] / 2, .5 + T[1] / 2] : f.crop, cell: f.crop, tiled: T ? 1 : 0, mask: cut ? cut.tex : G.white };
          for (const c of list) draw(place(c, f.w, f.h, u));
        } else if (view.main && this.mediaOf(l).some((id) => !this.media.all?.has(id) && !this.media.failed?.has(id))) this.stats.wait++;
      }
      gl.disable(gl.BLEND);
      if (V.contour > .2) { const o = G.program(OUTLINE); if (o) { const b = G.take(view.w, view.h); G.draw(o, b, { t: out, R: [view.w, view.h], w: V.contour * view.px, ink: hex(l.ink) }); G.give(out); return b; } }
    }
    return out;
  }

  // a picture laid on a plain colour; both borrowed ones are given back
  lay(view, pic, colour, to = this.G.take(view.w, view.h)) { const { G } = this, b = G.take(view.w, view.h); G.clear(b, ...hex(colour), 1); G.draw(G.program(BLEND, undefined, true), to, { t: pic, b, mode: 0, op: 1, R: [view.w, view.h] }); G.give(pic); G.give(b); return to; }

  // ---- a whole scene, into a borrowed picture
  scene(view, sc, A, clear = false) {
    const { G } = this; let acc = G.take(view.w, view.h); if (sc.bg && !clear) G.clear(acc, ...hex(sc.bg), 1); else G.clear(acc);
    const lay = G.program(BLEND, undefined, true);
    for (const it of sc.layers) {
      if (!it.on) continue; const l = this.stand?.id === it.id && view.main ? this.stand : it; let pic;
      if (l.type === 'all') { if (!l.fx.some((f) => f.on)) continue; const c = G.take(view.w, view.h); this.copy(acc, c); pic = this.chain(view, l.fx, c); const op = this.values(view, l.id, defsOf(l), l.p, l.w).op, to = G.take(view.w, view.h); if (op > .998 && !l.blend) { G.give(to); G.give(acc); acc = pic; continue; } G.draw(lay, to, { t: pic, b: acc, mode: l.blend, op, R: [view.w, view.h] }); G.give(acc); G.give(pic); acc = to; continue; }
      pic = this.chain(view, l.fx, this.layer(view, l, A)); const to = G.take(view.w, view.h); G.draw(lay, to, { t: pic, b: acc, mode: l.blend, op: 1, R: [view.w, view.h] }); G.give(acc); G.give(pic); acc = to;
    }
    return acc;
  }

  // ---- a picture on the screen
  begin(sig, frozen) { this.frames = (this.frames || 0) + 1; this.sig = sig; this.dt = frozen ? 0 : Math.min(.1, sig.dt || 0); this.t += this.dt; this.stats.fx = this.stats.wait = 0; }
  show(a, w, h, x = 0, y = 0, k = 1) { this.G.draw(this.G.program(SHOW, undefined, true), null, { t: a, k }, w, h, x, y); }
  // from: the scene being left, k: how far into the new one; hold: the picture stays as it is; fresh: something in it was changed meanwhile, it is drawn once more
  draw(view, project, sc, { from = null, k = 1, kind = 0, black = 0, hold = false, fresh = false } = {}) {
    if (this.lost) return; const { G } = this, A = FORMATS[project.format] || view.w / view.h, { width, height } = this.canvas;
    if (hold && this.still && !fresh) return this.show(this.still, width, height, 0, 0, 1 - black);
    view.step(this.t); let a = this.scene(view, sc, A);
    if (from && k < 1) { const b = this.scene(view, from, A), c = G.take(view.w, view.h); G.draw(G.program(PASSAGE, undefined, true), c, { t: b, b: a, k, mode: kind, R: [view.w, view.h], px: view.px }); G.give(a); G.give(b); a = c; }
    this.show(a, width, height, 0, 0, 1 - black);
    if (hold) { if (this.still?.w !== a.w || this.still.h !== a.h) { G.drop(this.still); this.still = G.target(a.w, a.h); } this.copy(a, this.still); } else if (this.still) { G.drop(this.still); this.still = null; }
    G.give(a); if (view.n % 120 === 0) this.sweep(view); G.tidy();
  }
  // lets go of what was not used for a while
  sweep(view) { for (const [id, m] of view.mem) if (view.n - m.n > 110) { this.wipe(m); view.mem.delete(id); } for (const [id, t] of this.tex) if (this.frames - (t.used || 0) > 3000) { this.G.gl.deleteTexture(t.tex); this.tex.delete(id); } }
  // a borrowed picture as pixels, for a file
  pixels(a) { const { G } = this, { gl } = G, px = new Uint8ClampedArray(a.w * a.h * 4), c = G.take(a.w, a.h); G.draw(G.program(FLIP, undefined, true), c, { t: a }); gl.bindFramebuffer(gl.FRAMEBUFFER, c.fb); gl.readPixels(0, 0, a.w, a.h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(px.buffer)); G.give(c); return new ImageData(px, a.w, a.h); }
}
const SHOW = HEAD + 'uniform float k; void main(){ vec4 c = texture(t, v); o = vec4(c.rgb * k, 1.); }';
const FLIP = HEAD + 'void main(){ vec4 c = un(texture(t, vec2(v.x, 1. - v.y))); o = c; }';
