// "suivi": finds shapes in a tiny copy of the picture, follows them, frames them, ties them together.
import { hex } from './gl.js';

const W = 80;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

export class Tracker {
  constructor(E) { this.E = E; this.boxes = []; this.busy = null; this.before = null; this.next = 0; this.id = 0; }
  // a tiny copy is asked for, and read when the graphics card has it: never a wait
  look(src, A) {
    const { gl } = this.E.G, H = Math.max(8, Math.round(W / A));
    if (this.busy) { const s = gl.clientWaitSync(this.busy.sync, 0, 0); if (s === gl.TIMEOUT_EXPIRED || s === gl.WAIT_FAILED) return; const b = this.busy; this.busy = null; gl.deleteSync(b.sync); if (b.H === H && this.px) { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.fresh = true; } gl.deleteBuffer(b.pbo); }
    if (this.H !== H) { this.E.G.drop(this.small); this.small = this.E.G.target(W, H); this.px = new Uint8Array(W * H * 4); this.H = H; this.before = null; }
    this.E.shrink(src, this.small);
    // a buffer of its own each time: one written again and again floods the console with warnings, and hides the true ones
    const pbo = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, W * H * 4, gl.STREAM_READ);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.small.fb); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.busy = { sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), H, pbo }; gl.flush();
  }
  field(mode) {
    const n = W * this.H, l = new Float32Array(n), f = new Float32Array(n), p = this.px;
    for (let i = 0; i < n; i++) l[i] = (p[4 * i] * .3 + p[4 * i + 1] * .59 + p[4 * i + 2] * .11) / 255;
    let lo = 1, hi = 0; for (let i = 0; i < n; i++) if (p[4 * i + 3] > 100) { lo = Math.min(lo, l[i]); hi = Math.max(hi, l[i]); }
    const k = 1 / Math.max(.05, hi - lo), was = mode === 2 && this.moved?.length === n ? this.moved : null; // what moved is remembered a moment
    for (let y = 1; y < this.H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, a = p[4 * i + 3] / 255, v = (l[i] - lo) * k; f[i] = a * (mode === 0 ? v : mode === 1 ? 1 - v : mode === 2 ? Math.max(this.before ? Math.min(1, Math.abs(l[i] - this.before[i]) * 9) : 0, was ? was[i] * .86 : 0) : Math.min(1, (Math.abs(l[i + 1] - l[i - 1]) + Math.abs(l[i + W] - l[i - W])) * k * 2.2)); }
    if (mode === 2) { this.before = l; this.moved = f; } return this.f = f;
  }
  at(x, y) { return this.f[clamp(Math.round(y), 0, this.H - 1) * W + clamp(Math.round(x), 0, W - 1)]; }
  // climbs to the best place nearby
  climb(b, r) { let bx = b.gx, by = b.gy, m = this.sum(bx, by); for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const s = this.sum(b.gx + x, b.gy + y) - (x * x + y * y) * .012; if (s > m) { m = s; bx = b.gx + x; by = b.gy + y; } } b.gx = clamp(bx, 2, W - 3); b.gy = clamp(by, 2, this.H - 3); b.m = m; }
  sum(x, y) { let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += this.at(x + i, y + j); return s / 9; }
  grow(b) { const c = Math.max(.12, b.m * .55); let l = 0, r = 0, u = 0, d = 0; while (l < 16 && this.at(b.gx - l, b.gy) > c) l++; while (r < 16 && this.at(b.gx + r, b.gy) > c) r++; while (u < 12 && this.at(b.gx, b.gy + u) > c) u++; while (d < 12 && this.at(b.gx, b.gy - d) > c) d++; b.tw = clamp((l + r) / W * 1.1, .035, .34); b.th = clamp((u + d) / this.H * 1.1, .05, .5); }
  born(life) {
    let best = null; for (let k = 0; k < 26; k++) { const gx = 3 + Math.random() * (W - 6), gy = 3 + Math.random() * (this.H - 6); let m = this.sum(gx, gy) * (.6 + .4 * Math.random()); for (const b of this.boxes) { const d = Math.hypot((b.gx - gx) / W, (b.gy - gy) / this.H * .6); if (d < .13) m -= (.13 - d) * 5; } if (!best || m > best.m) best = { gx, gy, m }; }
    if (!best || best.m < .16) return null; const b = { ...best, id: this.id++, age: 0, life: life * (.5 + Math.random()), k: Math.random() }; this.climb(b, 2); this.grow(b); b.x = b.gx / W; b.y = b.gy / this.H; b.w = b.tw * .3; b.h = b.th * .3; return b;
  }
  step(V, dt) {
    if (this.fresh) { this.fresh = false; this.field(V.suit); for (const b of this.boxes) { this.climb(b, 2); this.grow(b); } }
    if (!this.f) return; const n = Math.round(V.nombre);
    for (const b of this.boxes) { b.age += dt; const k = 1 - Math.exp(-dt * 9), jx = (Math.random() - .5) * V.hesite * .035, jy = (Math.random() - .5) * V.hesite * .05; b.x += (b.gx / W + jx - b.x) * k; b.y += (b.gy / this.H + jy - b.y) * k; const g = 1 - Math.exp(-dt * 12); b.w += (b.tw - b.w) * g; b.h += (b.th - b.h) * g; if (Math.random() < V.hesite * dt * 1.2) { b.gx = clamp(b.gx + (Math.random() - .5) * 16, 2, W - 3); b.gy = clamp(b.gy + (Math.random() - .5) * 12, 2, this.H - 3); } }
    this.boxes = this.boxes.filter((b) => b.age < b.life && b.m > .08); this.next -= dt;
    if (this.boxes.length > n) this.boxes.length = n;
    if (this.boxes.length < n && this.next <= 0) { const b = this.born(V.vie); if (b) this.boxes.push(b); this.next = Math.min(.12, V.vie / (n * 2)); }
  }
  draw(lines, V, def, px, w, h, words) {
    const c0 = hex(V.cols[0]), c1 = hex(V.cols[1]), T = V.trait * px, B = this.boxes, col = (b) => (b.k > .72 ? c1 : c0), fade = (b) => clamp(Math.min(b.age / .06, (b.life - b.age) / .08));
    if (def.track.lines) for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j], d = Math.hypot((a.x - b.x) * w, (a.y - b.y) * h) / h; if (((a.id * 7 + b.id * 13) % 10) / 10 < V.fils * (1.25 - d)) lines.line(a.x * w, a.y * h, b.x * w, b.y * h, Math.max(1, T * .55), c0, .8 * Math.min(fade(a), fade(b))); }
    if (def.track.boxes) for (const b of B) {
      const s = V.taille, x0 = (b.x - b.w * s / 2) * w, x1 = (b.x + b.w * s / 2) * w, y0 = (b.y - b.h * s / 2) * h, y1 = (b.y + b.h * s / 2) * h, c = col(b), a = fade(b);
      lines.line(x0 - T / 2, y0, x1 + T / 2, y0, T, c, a); lines.line(x0 - T / 2, y1, x1 + T / 2, y1, T, c, a); lines.line(x0, y0, x0, y1, T, c, a); lines.line(x1, y0, x1, y1, T, c, a);
      if (V.noms && words.length) lines.label(words[b.id % words.length], x0 - T / 2, y1 + T / 2, 19 * px, c, a);
    } else for (const b of B) { const r = 3.2 * px + T * .6; lines.line(b.x * w - r, b.y * h, b.x * w + r, b.y * h, r * 2, col(b), fade(b)); }
  }
}

// thin rectangles and little words, all in one draw
const LV = `#version 300 es
in vec2 p; in vec4 c; in vec2 uv; out vec4 k; out vec2 w; uniform vec2 R; void main(){ k = c; w = uv; gl_Position = vec4(p / R * 2. - 1., 0., 1.); }`;
const LF = `#version 300 es
precision mediump float; in vec4 k; in vec2 w; out vec4 o; uniform sampler2D t; void main(){ float a = w.x < 0. ? k.a : k.a * texture(t, w).a; o = vec4(k.rgb * a, a); }`;
export class Lines {
  constructor(G) { this.G = G; const { gl } = G; this.v = []; this.vao = gl.createVertexArray(); this.buf = gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); this.q = null; this.words = new Map(); this.canvas = document.createElement('canvas'); this.canvas.width = 512; this.canvas.height = 512; this.x = this.canvas.getContext('2d'); this.y = 0; this.px = 0; }
  quad(a, c, u) { const { v } = this, o = [0, 1, 2, 2, 1, 3]; for (const i of o) v.push(a[2 * i], a[2 * i + 1], c[0], c[1], c[2], c[3], u ? u[2 * i] : -1, u ? u[2 * i + 1] : -1); }
  line(x0, y0, x1, y1, w, c, a = 1) { const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * w / 2, ny = (x1 - x0) / l * w / 2; this.quad([x0 + nx, y0 + ny, x1 + nx, y1 + ny, x0 - nx, y0 - ny, x1 - nx, y1 - ny], [...c, a]); }
  word(s) { let k = this.words.get(s); if (k) return k; const { x } = this; x.font = '500 30px "Familjen Grotesk", sans-serif'; const w = Math.min(300, Math.ceil(x.measureText(s).width) + 4); if (this.px + w > 512) { this.px = 0; this.y += 42; } if (this.y > 470) { this.words.clear(); x.clearRect(0, 0, 512, 512); this.y = this.px = 0; } x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(s, this.px + 2, this.y + 21, w); k = { x: this.px / 512, y: this.y / 512, w }; this.px += w + 4; this.words.set(s, k); this.dirty = true; return k; }
  label(s, x, y, h, c, a) { const k = this.word(s), w = k.w * h / 34, W = w + h * .5, H = h * 1.12, ink = c[0] * .3 + c[1] * .59 + c[2] * .11 > .5 ? [.06, .04, .05] : [1, .95, .93]; this.quad([x, y + H, x + W, y + H, x, y, x + W, y], [...c, a]); this.quad([x + h * .25, y + H, x + h * .25 + w, y + H, x + h * .25, y, x + h * .25 + w, y], [...ink, a], [k.x, k.y, k.x + k.w / 512, k.y, k.x, k.y + 42 / 512, k.x + k.w / 512, k.y + 42 / 512]); }
  flush(dst) {
    const { gl } = this.G; if (!this.v.length) return; this.q ??= this.G.program(LF, LV, true); if (!this.q) return void (this.v.length = 0);
    if (!this.tex) this.tex = this.G.texture(512, 512); if (this.dirty) { gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.canvas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); this.dirty = false; }
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.v), gl.STREAM_DRAW);
    if (!this.set) { this.set = true; for (const [n, k, o] of [['p', 2, 0], ['c', 4, 8], ['uv', 2, 24]]) { const l = gl.getAttribLocation(this.q.p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, 32, o); } }
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb); gl.viewport(0, 0, dst.w, dst.h); gl.useProgram(this.q.p); this.G.set(this.q, { t: this.tex, R: [dst.w, dst.h] }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, this.v.length / 8); gl.disable(gl.BLEND); this.v.length = 0;
  }
}
