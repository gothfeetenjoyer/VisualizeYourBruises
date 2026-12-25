// Words, letter by letter: each letter is a small picture that can dance on its own.
const EM = 220, PAD = 40;
const cache = new Map();

// a font is fetched the first time a word asks for it; until then the word is drawn with another, under another key
const here = new Set();
function loaded(font) { if (here.has(font)) return true; const f = `40px "${font}"`; if (document.fonts.check(f)) { here.add(font); return true; } document.fonts.load(f).catch(() => {}); return false; }

// the letters of a text, drawn once in white on one canvas, and where each one goes (in ems, the block centred on 0,0)
export function letters(text, font) {
  const there = loaded(font), key = (there ? '' : '?') + font + '|' + text; let a = cache.get(key); if (a) return a;
  const lines = text.split(/\n|\s\/\s/).map((l) => [...l]).slice(0, 8), all = [...new Set(lines.flat())].filter((c) => c.trim()), css = `${EM}px "${font}", "Familjen Grotesk", sans-serif`;
  const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = css;
  const cell = {}; let px = 0, py = 0, W = 2048, H = EM * 1.6 + PAD;
  const size = all.map((ch) => { const m = x.measureText(ch); return [ch, Math.ceil(Math.max(m.width, m.actualBoundingBoxRight || 0) + Math.max(0, m.actualBoundingBoxLeft || 0)) + PAD * 2, Math.max(0, m.actualBoundingBoxLeft || 0)]; });
  for (const [ch, w, left] of size) { if (px + w > W) { px = 0; py += H; } cell[ch] = { x: px, y: py, w, left }; px += w; }
  c.width = W; c.height = Math.max(4, py + H); x.font = css; x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; const base = EM * 1.12 + PAD / 2;
  for (const ch of all) x.fillText(ch, cell[ch].x + PAD + cell[ch].left, cell[ch].y + base);
  const out = [], line = 1.02, n = lines.length; let wide = 0;
  lines.forEach((l, j) => {
    const w = x.measureText(l.join('')).width / EM; wide = Math.max(wide, w);
    l.forEach((ch, i) => { if (!cell[ch]) return; const k = cell[ch], at = x.measureText(l.slice(0, i).join('')).width / EM; out.push({ i, j, n: l.length, x: at - w / 2 + (k.w / 2 - PAD - k.left) / EM, y: -(j - (n - 1) / 2) * line, lw: w, w: k.w / EM, h: H / EM, dy: (base - H / 2) / EM - .34, crop: [k.x / W, k.y / c.height, (k.x + k.w) / W, (k.y + H) / c.height] }); });
  });
  a = { canvas: c, out, wide: Math.max(.2, wide), high: n * line, key };
  cache.set(key, a); if (cache.size > 60) cache.delete(cache.keys().next().value);
  return a;
}

// the signs of the "lettres" effect side by side in one strip
export function strip(chars) {
  const l = [...(chars || ' ·')].slice(0, 40), c = document.createElement('canvas'); c.width = l.length * 40; c.height = 64; const x = c.getContext('2d'); x.font = '600 54px "Familjen Grotesk", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; l.forEach((ch, i) => { x.save(); x.beginPath(); x.rect(i * 40, 0, 40, 64); x.clip(); x.fillText(ch, i * 40 + 20, 34, 44); x.restore(); }); return { canvas: c, n: l.length };
}
