// The name of the place, as if printed in dust: letters worn through in places, red coming at the end, grains that leave them.
import { h } from './dom.js';
import { ear } from '../core.js';

const NAME = 'Visualize Your Bruises', INK = [239, 231, 224], PINK = [236, 164, 154], RED = [214, 34, 42], SHEETS = 3;
const mix = (a, b, k) => a + (b - a) * k, step = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

// smooth noise, always the same: the logo is worn at the same places every day
let seed = 20; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, TILE = Float32Array.from({ length: 4096 }, rnd);
function cloud(x, y) {
  let v = 0, a = .5; for (let o = 0; o < 4; o++) { const i = Math.floor(x), j = Math.floor(y), fx = step(0, 1, x - i), fy = step(0, 1, y - j), at = (p, q) => TILE[((j + q) & 63) * 64 + ((i + p) & 63)]; v += a * mix(mix(at(0, 0), at(1, 0), fx), mix(at(0, 1), at(1, 1), fx), fy); a *= .5; x = x * 2.03 + 11.7; y = y * 2.03 + 5.1; } return v / .94;
}
const all = [], still = matchMedia('(prefers-reduced-motion: reduce)');

// lines: how the name is cut; size: of the letters, in pixels; grains: how many leave them at a time
export function logo({ lines = [NAME], size = 26, grains = 24 } = {}) {
  const el = h('canvas.vyb', { role: 'img', 'aria-label': NAME }), pen = el.getContext('2d'), it = { el, pen, sheets: [], from: [], dust: [], grains, t: 0 };
  const draw = () => { print(it, lines, size, Math.min(2, devicePixelRatio || 1)); turn(it, 0, 0); };
  document.fonts.load(`${size}px Federo`).then(draw, draw); all.push(it); return el;
}

function print(it, lines, size, k) {
  const { el } = it, s = size * k, lead = s * .96, pad = Math.round(lines.length > 1 ? s * .42 : s * .5), text = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), font = `${s}px Federo, serif`;
  text.font = font; const wide = Math.max(...lines.map((l) => text.measureText(l).width)), W = Math.ceil(wide + pad * 2.4), H = Math.ceil(lead * lines.length + pad * 2);
  text.canvas.width = W; text.canvas.height = H; text.font = font; text.fillStyle = '#fff'; text.textBaseline = 'alphabetic'; lines.forEach((l, i) => text.fillText(l, pad, pad + lead * (i + .8)));
  const M = text.getImageData(0, 0, W, H).data, N = W * H, body = new Float32Array(N), haze = new Float32Array(N), warm = new Float32Array(N), one = lines.length === 1, red0 = one ? pad + text.measureText('Visualize Your B').width : pad + text.measureText('Bru').width * .6, red1 = one ? pad + text.measureText('Visualize Your Bruis').width : pad + text.measureText('Bruise').width;
  // the slow shapes are worked out every third pixel: enough for them, and nine times shorter
  const CW = Math.ceil(W / 3), field = (f) => Float32Array.from({ length: CW * Math.ceil(H / 3) }, (_, i) => f((i % CW) * 3 / s, Math.floor(i / CW) * 3 / s));
  const wear = field((u, v) => step(.34, .6, cloud(u * .8 + 3.2, v * .9 + 8.4) * .75 + cloud(u * 3.1, v * 3.1 + 20) * .25)), smoke = field((u, v) => step(.4, .8, cloud(u * .7 + 40, v * .9 + 2)));
  it.from = [];
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const at = Math.floor(y / 3) * CW + Math.floor(x / 3), m = M[i * 4 + 3] / 255;
    // red comes at the end of the last line, and a little pink at the end of the one before
    const red = step(red0, red1, x + s * .12 * Math.sin(y / s * 5)), row = (y - pad) / lead - lines.length; warm[i] = one ? red : mix(.38 * step(s * 1.5, s * 2.3, x - pad) * step(-2.2, -1.8, row), red, step(-1.25, -.75, row));
    body[i] = m * mix(one ? .62 : .36, 1, Math.max(wear[at], warm[i] * .7));
    // the ground: a thin smoke of points, thicker behind the letters
    const ex = (x - W * .46) / (W * .46), ey = (y - H * .5) / (H * .46), edge = Math.max(0, 1 - ex * ex * ex * ex - ey * ey * ey * ey) ** 1.5; haze[i] = edge * smoke[at] * (one ? .1 : .3);
    if (m > .6 && it.from.length < 4000 && (i * 7919) % 23 === 0) it.from.push(x, y, warm[i]);
  }
  it.sheets = Array.from({ length: still.matches ? 1 : SHEETS }, () => {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
    for (let i = 0, p = 0; i < N; i++, p += 4) {
      const b = body[i], q = haze[i]; if (b < .01 && q < .01) continue; const n = Math.random(), r = Math.random(), w = warm[i];
      // where a letter is thin it holds by its grains
      const a = b * (n < .16 + b ? 1 : .3) * (1 - .34 * r * r), z = n < q * .8 ? .1 + .3 * r : q * .16, A = Math.max(a, z), dark = 1 - .3 * w * TILE[(i >> 3) & 4095] - .12 * n;
      for (let o = 0; o < 3; o++) d[p + o] = (w < .5 ? mix(INK[o], PINK[o], w * 2) : mix(PINK[o], RED[o], w * 2 - 1)) * dark; d[p + 3] = A * 255;
    } g.putImageData(img, 0, 0); return c;
  });
  el.width = W; el.height = H; el.style.width = `${W / k}px`; el.style.height = `${H / k}px`; el.style.setProperty('--pad', `${pad / k}px`); it.k = k; it.dust = [];
}

function turn(it, dt, kick) {
  const { pen, el, sheets, from, dust, k } = it; if (!sheets.length) return; it.t += dt; const { width: W, height: H } = el;
  pen.clearRect(0, 0, W, H); pen.drawImage(sheets[Math.floor(it.t * 7) % sheets.length], 0, 0); if (still.matches || !from.length) return;
  while (dust.length < it.grains) { const j = Math.floor(Math.random() * from.length / 3) * 3; dust.push({ x: from[j], y: from[j + 1], w: from[j + 2], vx: 3 + 12 * Math.random(), vy: -2 - 8 * Math.random(), t: dust.length < it.grains - 3 && !it.old ? Math.random() * 4 : 0, end: 2.5 + 4 * Math.random(), s: (Math.random() < .2 ? 1.9 : 1.1) * k, p: Math.random() * 9 }); } it.old = true;
  for (let i = dust.length - 1; i >= 0; i--) {
    const q = dust[i], go = 1 + 5 * kick; q.t += dt; if (q.t > q.end) { dust.splice(i, 1); continue; }
    q.x += (q.vx + 9 * Math.sin(q.t * 1.3 + q.p)) * dt * k * go; q.y += (q.vy + 7 * Math.cos(q.t * 1.1 + q.p * 2)) * dt * k * go;
    const c = q.w > .5 ? RED : q.w > .15 ? PINK : INK; pen.fillStyle = `rgba(${c},${(.85 * Math.sin(Math.PI * q.t / q.end)).toFixed(2)})`; pen.fillRect(q.x, q.y, q.s, q.s);
  }
}
let before = 0;
export function tick(now) {
  if (now - before < 32) return; const dt = Math.min(.1, (now - before) / 1000); before = now;
  if (!still.matches) for (const it of all) if (it.el.offsetParent) turn(it, dt, ear.now('kick'));
}
