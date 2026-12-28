// The picture in the middle: the frame around the selected layer, moved, stretched and turned by hand; drawing, erasing, cropping.
import { S, edit, emit, layerNow, on, scene, select } from '../state.js';
import { button, h, icon, iconButton, menu, segments, toast } from './dom.js';
import { tr } from '../lang.js';
import { FORMATS, clone } from '../model.js';
import { aspect, canvas, engine, media } from '../core.js';
import { canvasOf, cutOut } from '../media.js';
import { corde } from './corde.js';
import { keep, kept } from '../store.js';
import { carry, setFormat, sided, tellFit, within } from './box.js';

const stage = document.getElementById('stage'), frame = document.getElementById('frame'), over = document.getElementById('over'), under = document.getElementById('under');
const rad = Math.PI / 180, clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
let W = 1, H = 1;

// ---- its place
export function place() {
  if (!S.project) return; const A = aspect(); document.documentElement.style.setProperty('--shape', A.toFixed(3)); const bare = document.body.classList.contains('bare') || document.body.dataset.live !== undefined, st = getComputedStyle(stage), pw = stage.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight), ph = stage.clientHeight - (bare ? 0 : under.offsetHeight) - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom);
  W = Math.max(40, Math.min(pw, ph * A)); H = W / A; Object.assign(frame.style, { width: W + 'px', height: H + 'px' }); under.style.width = Math.min(pw, Math.max(W, 460)) + 'px';
  over.style.clipPath = bare ? '' : `inset(-999px -999px -${Math.max(8, under.offsetTop - frame.offsetTop - H)}px)`; // what sticks out of the picture does not cross the words under it
  emit('size', { w: W, h: H }); box();
}
new ResizeObserver(place).observe(stage);

// ---- the frame around the layer
const name = h('span.tag'), corners = ['nw', 'ne', 'sw', 'se'].map((c) => h('i.hd', { 'data-c': c })), turn = h('i.rot', { 'data-c': 'rot' }), sides = ['n', 's', 'w', 'e'].map((c) => h('i.sd', { 'data-c': c })), rect = h('.box', null, name, ...corners, turn, ...sides), gv = h('.guide.v'), gh = h('.guide.h'), grid = h('.grid', null, h('i'), h('i'), h('i'), h('i')), ring = h('.ring');
over.append(grid, gv, gh, rect, ring); gv.hidden = gh.hidden = ring.hidden = true; grid.hidden = !kept('grille', false);
const px = (b) => ({ x: (b.x / aspect() + .5) * W, y: (.5 - b.y) * H, w: b.w * H, h: b.h * H, r: b.r });
export function box() {
  const l = layerNow(), full = !l || ['motif', 'all'].includes(l.type) && l.p.taille === 1 && !l.p.x && !l.p.y; rect.hidden = !l || full || S.tool !== 'move' && S.tool !== 'crop' || !l.on; over.dataset.tool = S.tool; if (rect.hidden) return;
  const b = px(engine.boxOf(S.tool === 'crop' ? { ...l, ...S.cropBox } : l, aspect())); Object.assign(rect.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px', transform: `translate(-50%, -50%) rotate(${b.r}deg)` }); rect.classList.toggle('locked', !!l.lock); name.textContent = l.name;
  // on a layer larger than the picture its name, what turns it and its sides stay on the picture
  const flat = Math.abs(b.r) < 20, top = b.y - b.h / 2, low = b.y + b.h / 2 - H; rect.classList.toggle('high', flat && top < 22); name.style.translate = flat && top < 22 ? `${Math.max(0, b.w / 2 - b.x)}px ${Math.max(0, -top)}px` : ''; turn.style.bottom = flat && low > -22 ? `${Math.max(low, 0) + 20}px` : '';
  const straight = Math.abs(b.r) < 2, out = [-top, low, b.w / 2 - b.x, b.x + b.w / 2 - W], mid = (at, half, len) => (straight ? clamp((Math.max(0, at - half) + Math.min(len, at + half)) / 2, 24, len - 24) - at : 0), x = mid(b.x, b.w / 2, W), y = mid(b.y, b.h / 2, H);
  sides.forEach((el, i) => { const flatSide = i < 2, back = straight ? Math.max(0, out[i]) * (i % 2 ? -1 : 1) : 0; el.hidden = !sided(l) || (flatSide ? b.w : b.h) < 44; el.style.translate = flatSide ? `${x}px ${back}px` : `${back}px ${y}px`; }); rect.classList.toggle('crop', S.tool === 'crop');
}
// is this place of the picture (in pixels of the frame) on the layer?
function inside(l, x, y) { const b = px(engine.boxOf(l, aspect())), a = -b.r * rad, dx = x - b.x, dy = y - b.y; return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= b.w / 2 && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= b.h / 2; }
function under_(x, y) {
  const L = [...scene().layers].reverse().filter((l) => l.on && l.type !== 'all' && !l.lock), now = layerNow(); if (now?.on && !now.lock && now.type !== 'motif' && now.type !== 'all' && inside(now, x, y)) return now;
  return L.find((l) => l.type !== 'motif' && inside(l, x, y)) || L.find((l) => l.type === 'motif') || null;
}

// a locked layer does not move: said, or the hand would seem to do nothing
let saidAt = -1e9; export function sayLocked(l) { const now = performance.now(); if (now - saidAt < 4000) return; saidAt = now; toast(`« ${l.name} » est verrouillé.`, { name: 'déverrouiller', act: () => edit(() => { const o = scene().layers.find((q) => q.id === l.id); if (o) delete o.lock; }) }); }

// ---- moving, stretching, turning: with one finger or two
const hands = new Map(); let g = null;
const where = (e) => { const r = over.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function start(l, mode, x, y) { const p = clone(l.p), b = px(engine.boxOf(l, aspect())); g = { l: l.id, mode, x, y, p, w: clone(l.w), b, moved: false, key: 'move' + Date.now() }; }
function twoStart(l) { const [a, b] = [...hands.values()]; g = { l: l.id, mode: 'two', p: clone(l.p), w: clone(l.w), a: [...a], b: [...b], moved: true, key: 'move' + Date.now() }; }
function apply(fn) { const l = scene().layers.find((x) => x.id === g.l); if (!l) return; edit(() => { fn(l.p, l); carry(l, g.p, g.w); }, { key: g.key, quiet: true }); box(); }
const snap = (v, to, d) => (Math.abs(v - to) < d ? to : v);

over.addEventListener('pointerdown', (e) => {
  if (e.button || !S.project) return; const [x, y] = where(e); hands.set(e.pointerId, [x, y]); over.setPointerCapture(e.pointerId); e.preventDefault(); document.activeElement?.blur?.();
  if (S.tool === 'draw' || S.tool === 'erase') return brushDown(e, x, y); if (S.tool === 'crop') return cropDown(e, x, y);
  const now = layerNow(); if (hands.size === 2 && now && !now.lock) return twoStart(now);
  const c = e.target.dataset?.c; if (c && now && !now.lock) return start(now, c === 'rot' ? 'turn' : c.length === 1 ? c : 'size', x, y);
  const l = under_(x, y); if (!l) { const under = scene().layers.findLast((q) => q.on && q.lock && q.type !== 'all' && inside(q, x, y)); if (under) sayLocked(under); return select(null); } if (l.id !== S.layer || S.fx) select(l.id); start(l, 'move', x, y);
});
over.addEventListener('pointermove', (e) => {
  const [x, y] = where(e); if (hands.has(e.pointerId)) hands.set(e.pointerId, [x, y]); if (S.tool === 'draw' || S.tool === 'erase') return brushMove(e, x, y); if (S.tool === 'crop') return cropMove(x, y); if (!g || !hands.has(e.pointerId)) return;
  if (g.mode === 'two') { if (hands.size < 2) return; const [a, b] = [...hands.values()], d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), an = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]) / rad, m = (p, q, i) => (p[i] + q[i]) / 2; return apply((p) => { p.taille = clamp(g.p.taille * d(a, b) / Math.max(20, d(g.a, g.b)), .02, 6); let r = g.p.rot + an(a, b) - an(g.a, g.b); r = ((r + 540) % 360) - 180; p.rot = snap(r, 0, 3); p.x = clamp(g.p.x + (m(a, b, 0) - m(g.a, g.b, 0)) / W * 2, -1.5, 1.5); p.y = clamp(g.p.y - (m(a, b, 1) - m(g.a, g.b, 1)) / H * 2, -1.5, 1.5); }); }
  const dx = x - g.x, dy = y - g.y; if (!g.moved && Math.hypot(dx, dy) < 4) return; g.moved = true;
  if (g.mode === 'move') apply((p) => { p.x = clamp(snap(g.p.x + dx / W * 2, 0, e.altKey ? 0 : .02), -1.5, 1.5); p.y = clamp(snap(g.p.y - dy / H * 2, 0, e.altKey ? 0 : .03), -1.5, 1.5); gv.hidden = p.x !== 0; gh.hidden = p.y !== 0; });
  // one side: it follows the hand, the one across from it stays; with Alt both go
  else if (g.mode.length === 1) apply((p, l) => {
    const { b } = g, a = b.r * rad, co = Math.cos(a), si = Math.sin(a), wide = g.mode === 'w' || g.mode === 'e', way = g.mode === 'e' || g.mode === 's' ? 1 : -1, k = wide ? 'lx' : 'ly', was = wide ? b.w : b.h, both = e.altKey ? 2 : 1, edge = (wide ? b.x : b.y) + way * was / 2, len = wide ? W : H;
    let by = (wide ? dx * co + dy * si : dy * co - dx * si) * way; if (!b.r && !e.altKey) for (const to of [0, len / 2, len]) if (Math.abs(edge + way * by - to) < 7) { by = (to - edge) * way; break; }
    const v = within(k, g.p[k] * Math.max(4, was + by * both) / was), other = g.p[wide ? 'ly' : 'lx']; p[k] = snap(v, other, .012 * other); if (e.altKey) return;
    const d = way * (was * p[k] / g.p[k] - was) / 2; p.x = clamp(g.p.x + d * (wide ? co : -si) / W * 2, -1.5, 1.5); p.y = clamp(g.p.y - d * (wide ? si : co) / H * 2, -1.5, 1.5);
  });
  else if (g.mode === 'size') apply((p) => { p.taille = clamp(snap(g.p.taille * Math.hypot(x - g.b.x, y - g.b.y) / Math.max(4, Math.hypot(g.x - g.b.x, g.y - g.b.y)), 1, .015), .02, 6); });
  else apply((p) => { let r = Math.atan2(y - g.b.y, x - g.b.x) / rad + 90; r = ((r + 540) % 360) - 180; for (const q of [-180, -90, -45, 0, 45, 90, 180]) r = snap(r, q, e.altKey ? 0 : 3); p.rot = Math.round(r * 10) / 10; });
});
const up = (e) => { hands.delete(e.pointerId); if (S.tool === 'draw' || S.tool === 'erase') return brushUp(); if (S.tool === 'crop') return cropUp(); if (g?.mode === 'two' && hands.size === 1) return; if (g?.moved) { emit('settled'); if (g.mode.length === 1) tellFit(layerNow()); } g = null; gv.hidden = gh.hidden = true; };
over.addEventListener('pointerup', up); over.addEventListener('pointercancel', up);
over.addEventListener('wheel', (e) => { const l = layerNow(); if (!l || S.tool !== 'move' || l.type === 'all') return; e.preventDefault(); if (l.lock) return sayLocked(l); edit(() => { const p = clone(l.p), w = clone(l.w); l.p.taille = clamp(l.p.taille * Math.exp(-e.deltaY * (e.deltaMode ? .03 : .0012)), .02, 6); carry(l, p, w); }, { key: 'wheel' + l.id, quiet: true }); box(); emit('settled'); }, { passive: false });
// a click where there is nothing, around the picture or in the bars: nothing is selected any more. Never the end of a drag begun elsewhere
const EMPTY = '#atelier :is(#stage, #under, #layers, #layers :is(header, footer, .list, .lay, .fxs, .empty), #sound, #sound :is(.transport, .gap, .lower, .heard, .scenes, header, .row))'; let pressed = null;
addEventListener('pointerdown', (e) => { pressed = e.target; }, true);
addEventListener('click', (e) => { if (e.target === pressed && e.target.matches?.(EMPTY) && S.project && S.tool === 'move') select(null); });
over.addEventListener('dblclick', () => { const l = layerNow(); if (l?.type === 'word') { S.tab = 'mot'; emit('select'); document.querySelector('#panel textarea')?.focus(); } });

/* ---------- tools ---------- */
const bar = h('#brush', { hidden: true }); stage.append(bar);
const brush = kept('pinceau', { size: 26, color: '#efe7e0', kind: 'feutre', rub: 'gomme' });
const plain = (l) => ({ ...clone(l), move: 0, repeat: 0, w: {}, fx: [], blend: 0 }); // the layer as a tool shows it: still, and without its effects
// A change made by the tool that is out. Any other one puts the tool away: it would not be seen on the layer shown plain
let own = false; const change = (fn) => { own = true; try { edit(fn); } finally { own = false; } };
let work = null; // the canvas being painted: { c, x, id (the picture it replaces), tmp, last }

export function setTool(t) {
  const l = layerNow(); if (t !== 'move' && !l) return; S.tool = t; engine.stand = null; S.crop = null;
  if (t === 'crop') openCrop(l); else if (t !== 'move') engine.stand = plain(l);
  bar.hidden = t === 'move'; if (t !== 'move') drawBar(l); emit('tool'); box();
}
on('value', () => { if (S.tool !== 'move') setTool('move'); });
on('edit', (back) => { if (S.tool === 'move') return; const l = layerNow(); if (!l || !(own || back)) return setTool('move'); if (S.tool === 'crop') openCrop(l); else engine.stand = plain(l); });
for (const e of ['project', 'edit', 'select', 'scene', 'value']) on(e, box);
on('project', place); on('edit', () => { if (frame.dataset.format !== S.project.format) { frame.dataset.format = S.project.format; place(); } });
on('scene', () => S.tool !== 'move' && setTool('move'));

function drawBar(l) {
  const save = () => keep('pinceau', brush), size = corde({ def: { k: 'size', n: 'grosseur', min: 2, max: 260, d: 26, u: 'px', c: 2 }, get: () => brush.size, set: (v) => { brush.size = v; }, done: save, half: true }), done = button('c’est bon', () => setTool('move'), { cls: 'line' });
  if (S.tool === 'crop') return bar.replaceChildren(h('span', null, 'tire sur les bords'), button('tout remettre', () => { S.crop = [0, 0, 1, 1]; cropSet(); }), done);
  if (S.tool === 'erase') return bar.replaceChildren(segments([['gomme', 'gommer'], ['baguette', 'enlever une couleur'], ['remettre', 'remettre']], brush.rub, (v) => { brush.rub = v; save(); size.hidden = v === 'baguette'; }, { label: 'Gomme' }), size, l.cut && button('tout remettre', () => { change(() => { l.cut = null; }); }), done), void (size.hidden = brush.rub === 'baguette');
  const col = h('input', { type: 'color', value: brush.color, 'aria-label': 'Couleur', oninput: () => { brush.color = col.value; chip.style.background = col.value; save(); } }), chip = h('label.chip', { style: { background: brush.color } }, col);
  bar.replaceChildren(segments([['feutre', 'feutre'], ['fumee', 'fumée'], ['points', 'points'], ['gomme', 'gomme']], brush.kind, (v) => { brush.kind = v; save(); }, { label: 'Pinceau' }), size, chip, button('effacer tout', () => { change(() => { l.media = media.made(canvasOf(1920, 1920 / aspect()), 'dessin'); }); }), done);
}

// the picture of a layer as it lies in its box, in pixels of the frame: its middle, its size, the part of it that is seen; of a mosaic, one tile
function lying(l) { const A = aspect(), b = px(engine.boxOf(l, A)), f = engine.pictureIn(l, A), k = l.p.taille * H, [nx, ny] = f.tiles || [1, 1]; return { x: b.x, y: b.y, r: b.r, w: f.w * k / nx, h: f.h * k / ny, crop: f.crop, tiled: !!f.tiles }; }
// from a place on the screen to a place in the layer's own picture, 0..1 from its top left, and how wide the whole picture is there
function toPicture(l, x, y) {
  const b = lying(l), a = -b.r * rad, dx = x - b.x, dy = y - b.y, c = b.crop; let u = (dx * Math.cos(a) - dy * Math.sin(a)) / b.w, v = (dx * Math.sin(a) + dy * Math.cos(a)) / b.h; if (l.mirror) u = -u;
  u += .5; v += .5; if (b.tiled) { u -= Math.floor(u); v -= Math.floor(v); }
  return [c[0] + u * (c[2] - c[0]), c[1] + v * (c[3] - c[1]), b.w / (c[2] - c[0])];
}
function brushDown(e, x, y) {
  const l = layerNow(); if (!l || hands.size > 1) return; const [u, v, wide] = toPicture(l, x, y), m = media.get(l.media); if (!m) return;
  if (S.tool === 'erase' && brush.rub === 'baguette') { if (u < 0 || u > 1 || v < 0 || v > 1) return; const { canvas: c } = cutOut(m.source, m.w, m.h, { reach: l.reach ?? .3, seeds: [[u, v]], mask: l.cut && media.get(l.cut)?.source }); const id = media.made(c, 'masque'); return change(() => { l.cut = id; }); }
  let src = m, id = l.media;
  if (S.tool === 'erase') { const old = l.cut && media.get(l.cut); if (!old) { const k = Math.min(1, 1200 / Math.max(m.w, m.h)), c = canvasOf(m.w * k, m.h * k), y2 = c.getContext('2d'); y2.fillStyle = '#fff'; y2.fillRect(0, 0, c.width, c.height); id = media.made(c, 'masque'); src = media.get(id); change(() => { l.cut = id; }); engine.stand = plain(l); } else { src = old; id = l.cut; } }
  const c = canvasOf(src.w, src.h), cx = c.getContext('2d'); cx.drawImage(src.source, 0, 0); work = { l: l.id, c, x: cx, id, tmp: 'live:' + id, last: [u * c.width, v * c.height], k: c.width / wide, dirty: true }; cx.lineCap = cx.lineJoin = 'round'; stroke(e, ...work.last); media.live(work.tmp, c); engine.instead.set(id, work.tmp);
}
function stroke(e, x, y) {
  const { x: c, last, k } = work, press = e.pointerType === 'pen' && e.pressure ? .3 + 1.2 * e.pressure : 1, w = brush.size * press * k * (W / 1000), kind = S.tool === 'erase' ? brush.rub : brush.kind; c.globalCompositeOperation = kind === 'gomme' && S.tool === 'draw' ? 'destination-out' : 'source-over';
  const line = (color, width, blur = 0) => { c.strokeStyle = color; c.lineWidth = Math.max(.5, width); c.shadowBlur = blur; c.shadowColor = color; c.beginPath(); c.moveTo(...last); c.lineTo(x + .01, y); c.stroke(); c.shadowBlur = 0; };
  if (S.tool === 'erase') line(kind === 'remettre' ? '#fff' : '#000', w, w * .18); else if (kind === 'feutre' || kind === 'gomme') line(brush.color, w);
  else { const n = Math.ceil(Math.hypot(x - last[0], y - last[1]) / Math.max(1, w * .12)) + (kind === 'points' ? 2 : 1); c.fillStyle = brush.color; for (let i = 0; i < n; i++) { const t = i / n, a = last[0] + (x - last[0]) * t, b = last[1] + (y - last[1]) * t; if (kind === 'fumee') { const gr = c.createRadialGradient(a, b, 0, a, b, w); gr.addColorStop(0, brush.color + '16'); gr.addColorStop(1, brush.color + '00'); c.fillStyle = gr; c.fillRect(a - w, b - w, 2 * w, 2 * w); } else for (let j = 0; j < 5; j++) { const r = w * Math.sqrt(Math.random()), an = Math.random() * 7; c.globalAlpha = .4 + .6 * Math.random(); c.beginPath(); c.arc(a + r * Math.cos(an), b + r * Math.sin(an), Math.max(.6, k * W / 900 * (.6 + Math.random())), 0, 7); c.fill(); } c.globalAlpha = 1; } }
  work.last = [x, y];
}
function brushMove(e, x, y) {
  ring.hidden = brush.rub === 'baguette' && S.tool === 'erase' || e.pointerType === 'touch'; const d = brush.size * W / 1000; Object.assign(ring.style, { left: x + 'px', top: y + 'px', width: d + 'px', height: d + 'px' });
  if (!work) return; const l = layerNow(), all = e.getCoalescedEvents?.() || [e]; for (const q of all.length ? all : [e]) { const [u, v] = toPicture(l, ...where(q)), at = [u * work.c.width, v * work.c.height]; if (l.fit === 3 && Math.hypot(at[0] - work.last[0], at[1] - work.last[1]) > work.c.width / 2) work.last = at; /* from one tile to the next */ stroke(q, ...at); } media.live(work.tmp, work.c);
}
function brushUp() {
  if (!work) return; const { l: lid, c, id, tmp } = work; work = null; const nid = media.made(c, S.tool === 'erase' ? 'masque' : 'dessin'), l = scene().layers.find((x) => x.id === lid); engine.instead.delete(id); engine.drop(tmp); media.drop(tmp);
  if (l) change(() => { if (S.tool === 'erase') l.cut = nid; else l.media = nid; }); if (engine.stand) engine.stand = plain(l);
}
over.addEventListener('pointerleave', () => { ring.hidden = true; });

// ---- cropping: the whole picture is shown, dimmed outside what is kept
let cg = null;
function openCrop(l) {
  const A = aspect(), b = lying(l), c = S.crop = [...b.crop], m = media.get(l.media), r = m ? m.w / m.h : A, h1 = Math.min(1, A / r), fw = b.w / H / (c[2] - c[0]), fh = b.h / H / (c[3] - c[1]), at = engine.boxOf(l, A), [ox, oy] = turned(l, ((c[0] + c[2]) / 2 - .5) * fw, ((c[1] + c[3]) / 2 - .5) * fh);
  engine.stand = { ...plain(l), crop: null, fit: 2, p: { ...clone(l.p), taille: fh / h1, lx: fw / fh / r, ly: 1, x: (at.x - ox) * 2 / A, y: (at.y - oy) * 2, op: 1 } }; shade();
}
// from the middle of a picture, so much to its right and down: how far that is on the screen, to the right and up
function turned(l, x, y) { const a = -l.p.rot * rad, u = l.mirror ? -x : x, v = -y; return [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)]; }
function shade() { const c = S.crop, m = layerNow()?.mirror, s = engine.stand; S.cropBox = s; box(); rect.style.setProperty('--l', (m ? 1 - c[2] : c[0]) * 100 + '%'); rect.style.setProperty('--r', (m ? c[0] : 1 - c[2]) * 100 + '%'); rect.style.setProperty('--t', c[1] * 100 + '%'); rect.style.setProperty('--b', (1 - c[3]) * 100 + '%'); }
function cropDown(e, x, y) { const s = engine.stand; if (!s) return; const [u, v] = toPicture(s, x, y), c = S.crop, near = (a, b) => Math.abs(a - b) < .06; cg = { u, v, c: [...c], side: [near(u, c[0]) && 'l', near(u, c[2]) && 'r', near(v, c[1]) && 't', near(v, c[3]) && 'b'].filter(Boolean) }; if (!cg.side.length && (u < c[0] || u > c[2] || v < c[1] || v > c[3])) cg = null; }
function cropMove(x, y) { if (!cg) return; const [u, v] = toPicture(engine.stand, x, y), c = S.crop, o = cg.c, du = u - cg.u, dv = v - cg.v; if (!cg.side.length) { const w = o[2] - o[0], q = o[3] - o[1]; c[0] = clamp(o[0] + du, 0, 1 - w); c[2] = c[0] + w; c[1] = clamp(o[1] + dv, 0, 1 - q); c[3] = c[1] + q; } if (cg.side.includes('l')) c[0] = clamp(o[0] + du, 0, c[2] - .05); if (cg.side.includes('r')) c[2] = clamp(o[2] + du, c[0] + .05, 1); if (cg.side.includes('t')) c[1] = clamp(o[1] + dv, 0, c[3] - .05); if (cg.side.includes('b')) c[3] = clamp(o[3] + dv, c[1] + .05, 1); shade(); }
function cropUp() { if (!cg) return; cg = null; cropSet(); }
function cropSet() {
  const l = layerNow(), c = S.crop, A = aspect(), b = engine.boxOf(engine.stand, A), m = media.get(l.media), w = b.w * (c[2] - c[0]), hh = b.h * (c[3] - c[1]), r = m.w * (c[2] - c[0]) / (m.h * (c[3] - c[1])), h1 = Math.min(1, A / r), [ox, oy] = turned(l, ((c[0] + c[2]) / 2 - .5) * b.w, ((c[1] + c[3]) / 2 - .5) * b.h);
  change(() => {
    l.crop = c.some((v, i) => Math.abs(v - (i > 1)) > .002) ? c.map((v) => +v.toFixed(4)) : null; l.p.taille = within('taille', hh / h1); l.p.x = within('x', (b.x + ox) * 2 / A); l.p.y = within('y', (b.y + oy) * 2);
    if (l.fit !== 3) { l.p.lx = l.fit === 2 ? within('lx', w / hh / r) : 1; l.p.ly = 1; } // the box is what was kept; a mosaic keeps its number of tiles
  });
}

// ---- taking the background away in one go
// the mask for it, how far it reaches, and how much of the picture goes; null while the picture is not there
export function cutting(l, reach = l.reach ?? .3) {
  const m = media.get(l.media); if (!m) return null;
  let { canvas: c, gone } = cutOut(m.source, m.w, m.h, { reach }); if (!l.cut) for (const r of [.2, .12, .06]) { if (gone < .9) break; ({ canvas: c, gone } = cutOut(m.source, m.w, m.h, { reach: reach = r })); } // the first time: less, if all of it goes
  return { cut: media.made(c, 'masque'), reach, gone };
}
export function cutNow(l, on, reach) {
  if (!on) return edit(() => { l.cut = null; }); const made = cutting(l, reach); if (!made) return; const { gone } = made;
  edit(() => { l.cut = made.cut; l.reach = made.reach; });
  if (gone < .03) toast('Je ne trouve pas de fond uni autour. Monte « jusqu’où enlever », ou prends la gomme.', { time: 6000 }); else if (gone > .92) toast('Presque tout est parti. Baisse « jusqu’où enlever ».', { time: 6000 });
}

/* ---------- under the picture ---------- */
export const quality = { value: kept('qualite', 'auto'), now: 1080, fps: 60 };
const NAMES = [['auto', 'auto'], [540, '540'], [720, '720'], [1080, '1080'], [1440, '1440'], [2160, '4K']];
const fmt = button('16:9', () => menu(fmt, Object.keys(FORMATS).map((k) => ({ text: k, on: S.project.format === k, do: () => setFormat(k) })))), qual = button('qualité', () => menu(qual, [{ title: 'taille de l’image' }, ...NAMES.map(([k, n]) => ({ text: k === 'auto' ? 'auto, selon l’ordinateur' : n, on: quality.value === k, do: () => { quality.value = k; keep('qualite', k); emit('quality'); } })), '-', { text: 'flashs doux', hint: engine.calm ? 'allumé' : 'éteint', do: () => { engine.calm = !engine.calm; keep('doux', engine.calm); toast(engine.calm ? 'Flashs doux : jamais plus de trois par seconde.' : 'Attention : au-delà de trois flashs par seconde, l’image peut déclencher une crise d’épilepsie dans le public.', { time: 7000 }); } }])), gridB = button('grille', () => { grid.hidden = !grid.hidden; keep('grille', !grid.hidden); gridB.classList.toggle('on', !grid.hidden); }), hide = button('cacher tout (tab)', () => bareNow());
under.append(fmt, qual, gridB, h('span.gap'), hide); gridB.classList.toggle('on', !grid.hidden);
export function bareNow(on = !document.body.classList.contains('bare')) { document.body.classList.toggle('bare', on); place(); if (on) toast('Tab pour tout remettre', { time: 2500 }); }
let said = '', waits = 0; // the first time an effect is used, the graphics card may need a few seconds for it
export function tickStage() { const s = `qualité ${quality.value === 'auto' ? 'auto' : NAMES.find((n) => n[0] === quality.value)?.[1] || quality.value}, ${engine.stats.wait > 0 && ++waits > 20 ? 'l’effet se prépare' : `${Math.round(quality.fps)} i/s`}`; if (!engine.stats.wait) waits = 0; if (s !== said) { said = s; qual.lastChild.textContent = tr(s); } if (fmt.lastChild.textContent !== S.project.format) fmt.lastChild.textContent = S.project.format; }
