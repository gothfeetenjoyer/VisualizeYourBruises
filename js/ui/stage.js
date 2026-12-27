// The picture in the middle: the frame around the selected layer, moved, stretched and turned by hand; drawing, erasing, cropping.
import { S, edit, emit, layerNow, on, scene, select } from '../state.js';
import { button, h, icon, iconButton, menu, segments, toast } from './dom.js';
import { tr } from '../lang.js';
import { FORMATS, clone } from '../model.js';
import { aspect, canvas, engine, media } from '../core.js';
import { canvasOf, cutOut } from '../media.js';
import { corde } from './corde.js';
import { keep, kept } from '../store.js';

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
const name = h('span.tag'), corners = ['nw', 'ne', 'sw', 'se'].map((c) => h('i.hd', { 'data-c': c })), turn = h('i.rot', { 'data-c': 'rot' }), rect = h('.box', null, name, ...corners, turn), gv = h('.guide.v'), gh = h('.guide.h'), grid = h('.grid', null, h('i'), h('i'), h('i'), h('i')), ring = h('.ring');
over.append(grid, gv, gh, rect, ring); gv.hidden = gh.hidden = ring.hidden = true; grid.hidden = !kept('grille', false);
const px = (b) => ({ x: (b.x / aspect() + .5) * W, y: (.5 - b.y) * H, w: b.w * H, h: b.h * H, r: b.r });
export function box() {
  const l = layerNow(), full = !l || ['motif', 'all', 'camera'].includes(l.type) && l.p.taille === 1 && !l.p.x && !l.p.y; rect.hidden = !l || full || S.tool !== 'move' && S.tool !== 'crop' || !l.on; over.dataset.tool = S.tool; if (rect.hidden) return;
  const b = px(engine.boxOf(S.tool === 'crop' ? { ...l, ...S.cropBox } : l, aspect())); Object.assign(rect.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px', transform: `translate(-50%, -50%) rotate(${b.r}deg)` }); rect.classList.toggle('locked', !!l.lock); name.textContent = l.name;
  // on a layer larger than the picture its name and what turns it stay on the picture
  const flat = Math.abs(b.r) < 20, top = b.y - b.h / 2, low = b.y + b.h / 2 - H; rect.classList.toggle('high', flat && top < 22); name.style.translate = flat && top < 22 ? `${Math.max(0, b.w / 2 - b.x)}px ${Math.max(0, -top)}px` : ''; turn.style.bottom = flat && low > -14 ? `${low + 14}px` : ''; rect.classList.toggle('crop', S.tool === 'crop');
}
// is this place of the picture (in pixels of the frame) on the layer?
function inside(l, x, y) { const b = px(engine.boxOf(l, aspect())), a = -b.r * rad, dx = x - b.x, dy = y - b.y; return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= b.w / 2 && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= b.h / 2; }
function under_(x, y) {
  const L = [...scene().layers].reverse().filter((l) => l.on && l.type !== 'all' && !l.lock), now = layerNow(); if (now?.on && !now.lock && now.type !== 'motif' && now.type !== 'all' && inside(now, x, y)) return now;
  return L.find((l) => l.type !== 'motif' && inside(l, x, y)) || L.find((l) => l.type === 'motif') || null;
}

// ---- moving, stretching, turning: with one finger or two
const hands = new Map(); let g = null;
const where = (e) => { const r = over.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function start(l, mode, x, y) { const p = clone(l.p), b = px(engine.boxOf(l, aspect())); g = { l: l.id, mode, x, y, p, b, moved: false, key: 'move' + Date.now() }; }
function twoStart(l) { const [a, b] = [...hands.values()]; g = { l: l.id, mode: 'two', p: clone(l.p), a: [...a], b: [...b], moved: true, key: 'move' + Date.now() }; }
function apply(fn) { const l = scene().layers.find((x) => x.id === g.l); if (!l) return; edit(() => fn(l.p, l), { key: g.key, quiet: true }); box(); }
const snap = (v, to, d) => (Math.abs(v - to) < d ? to : v);

over.addEventListener('pointerdown', (e) => {
  if (e.button || !S.project) return; const [x, y] = where(e); hands.set(e.pointerId, [x, y]); over.setPointerCapture(e.pointerId); e.preventDefault(); document.activeElement?.blur?.();
  if (S.tool === 'draw' || S.tool === 'erase') return brushDown(e, x, y); if (S.tool === 'crop') return cropDown(e, x, y);
  const now = layerNow(); if (hands.size === 2 && now && !now.lock) return twoStart(now);
  const c = e.target.dataset?.c; if (c && now && !now.lock) return start(now, c === 'rot' ? 'turn' : 'size', x, y);
  const l = under_(x, y); if (!l) return select(null); if (l.id !== S.layer || S.fx) select(l.id); start(l, 'move', x, y);
});
over.addEventListener('pointermove', (e) => {
  const [x, y] = where(e); if (hands.has(e.pointerId)) hands.set(e.pointerId, [x, y]); if (S.tool === 'draw' || S.tool === 'erase') return brushMove(e, x, y); if (S.tool === 'crop') return cropMove(x, y); if (!g || !hands.has(e.pointerId)) return;
  if (g.mode === 'two') { if (hands.size < 2) return; const [a, b] = [...hands.values()], d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), an = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]) / rad, m = (p, q, i) => (p[i] + q[i]) / 2; return apply((p) => { p.taille = clamp(g.p.taille * d(a, b) / Math.max(20, d(g.a, g.b)), .02, 6); let r = g.p.rot + an(a, b) - an(g.a, g.b); r = ((r + 540) % 360) - 180; p.rot = snap(r, 0, 3); p.x = clamp(g.p.x + (m(a, b, 0) - m(g.a, g.b, 0)) / W * 2, -1.5, 1.5); p.y = clamp(g.p.y - (m(a, b, 1) - m(g.a, g.b, 1)) / H * 2, -1.5, 1.5); }); }
  const dx = x - g.x, dy = y - g.y; if (!g.moved && Math.hypot(dx, dy) < 4) return; g.moved = true;
  if (g.mode === 'move') apply((p) => { p.x = clamp(snap(g.p.x + dx / W * 2, 0, e.altKey ? 0 : .02), -1.5, 1.5); p.y = clamp(snap(g.p.y - dy / H * 2, 0, e.altKey ? 0 : .03), -1.5, 1.5); gv.hidden = p.x !== 0; gh.hidden = p.y !== 0; });
  else if (g.mode === 'size') apply((p) => { p.taille = clamp(snap(g.p.taille * Math.hypot(x - g.b.x, y - g.b.y) / Math.max(4, Math.hypot(g.x - g.b.x, g.y - g.b.y)), 1, .015), .02, 6); });
  else apply((p) => { let r = Math.atan2(y - g.b.y, x - g.b.x) / rad + 90; r = ((r + 540) % 360) - 180; for (const q of [-180, -90, -45, 0, 45, 90, 180]) r = snap(r, q, e.altKey ? 0 : 3); p.rot = Math.round(r * 10) / 10; });
});
const up = (e) => { hands.delete(e.pointerId); if (S.tool === 'draw' || S.tool === 'erase') return brushUp(); if (S.tool === 'crop') return cropUp(); if (g?.mode === 'two' && hands.size === 1) return; if (g?.moved) emit('settled'); g = null; gv.hidden = gh.hidden = true; };
over.addEventListener('pointerup', up); over.addEventListener('pointercancel', up);
over.addEventListener('wheel', (e) => { const l = layerNow(); if (!l || l.lock || S.tool !== 'move' || l.type === 'all') return; e.preventDefault(); edit(() => { l.p.taille = clamp(l.p.taille * Math.exp(-e.deltaY * (e.deltaMode ? .03 : .0012)), .02, 6); }, { key: 'wheel' + l.id, quiet: true }); box(); emit('settled'); }, { passive: false });
// a click where there is nothing, around the picture or in the bars: nothing is selected any more. Never the end of a drag begun elsewhere
const EMPTY = '#atelier :is(#stage, #under, #layers, #layers :is(header, footer, .list, .lay, .fxs, .empty), #sound, #sound :is(.transport, .gap, .lower, .heard, .scenes, header, .row))'; let pressed = null;
addEventListener('pointerdown', (e) => { pressed = e.target; }, true);
addEventListener('click', (e) => { if (e.target === pressed && e.target.matches?.(EMPTY) && S.project && S.tool === 'move') select(null); });
over.addEventListener('dblclick', () => { const l = layerNow(); if (l?.type === 'word') { S.tab = 'mot'; emit('select'); document.querySelector('#panel textarea')?.focus(); } });

/* ---------- tools ---------- */
const bar = h('#brush', { hidden: true }); stage.append(bar);
const brush = kept('pinceau', { size: 26, color: '#efe7e0', kind: 'feutre', rub: 'gomme' });
let work = null; // the canvas being painted: { c, x, id (the picture it replaces), tmp, last }

export function setTool(t) {
  const l = layerNow(); if (t !== 'move' && !l) return; S.tool = t; engine.stand = null; S.crop = null;
  if (t === 'crop') { S.crop = [...(l.crop || [0, 0, 1, 1])]; openCrop(l); } else if (t !== 'move') { engine.stand = { ...clone(l), move: 0, repeat: 0, w: {}, fx: [], blend: 0 }; }
  bar.hidden = t === 'move'; if (t !== 'move') drawBar(l); emit('tool'); box();
}
on('edit', () => { if (S.tool === 'move') return; const l = layerNow(); if (!l) return setTool('move'); if (S.tool === 'crop') { S.crop = [...(l.crop || [0, 0, 1, 1])]; openCrop(l); } else engine.stand = { ...clone(l), move: 0, repeat: 0, w: {}, fx: [], blend: 0 }; });
for (const e of ['project', 'edit', 'select', 'scene', 'value']) on(e, box);
on('project', place); on('edit', () => { if (frame.dataset.format !== S.project.format) { frame.dataset.format = S.project.format; place(); } });
on('scene', () => S.tool !== 'move' && setTool('move'));

function drawBar(l) {
  const save = () => keep('pinceau', brush), size = corde({ def: { k: 'size', n: 'grosseur', min: 2, max: 260, d: 26, u: 'px', c: 2 }, get: () => brush.size, set: (v) => { brush.size = v; }, done: save, half: true }), done = button('c’est bon', () => setTool('move'), { cls: 'line' });
  if (S.tool === 'crop') return bar.replaceChildren(h('span', null, 'tire sur les bords'), button('tout remettre', () => { S.crop = [0, 0, 1, 1]; cropSet(); }), done);
  if (S.tool === 'erase') return bar.replaceChildren(segments([['gomme', 'gommer'], ['baguette', 'enlever une couleur'], ['remettre', 'remettre']], brush.rub, (v) => { brush.rub = v; save(); size.hidden = v === 'baguette'; }, { label: 'Gomme' }), size, l.cut && button('tout remettre', () => { edit(() => { l.cut = null; }); }), done), void (size.hidden = brush.rub === 'baguette');
  const col = h('input', { type: 'color', value: brush.color, 'aria-label': 'Couleur', oninput: () => { brush.color = col.value; chip.style.background = col.value; save(); } }), chip = h('label.chip', { style: { background: brush.color } }, col);
  bar.replaceChildren(segments([['feutre', 'feutre'], ['fumee', 'fumée'], ['points', 'points'], ['gomme', 'gomme']], brush.kind, (v) => { brush.kind = v; save(); }, { label: 'Pinceau' }), size, chip, button('effacer tout', () => { edit(() => { l.media = media.made(canvasOf(1920, 1920 / aspect()), 'dessin'); }); }), done);
}

// from a place on the screen to a place in the layer's own picture, 0..1 from its top left
function toPicture(l, x, y) {
  const b = px(engine.boxOf(l, aspect())), a = -b.r * rad, dx = x - b.x, dy = y - b.y; let u = (dx * Math.cos(a) - dy * Math.sin(a)) / b.w + .5; const v = (dx * Math.sin(a) + dy * Math.cos(a)) / b.h + .5, c = l.crop || [0, 0, 1, 1]; if (l.mirror) u = 1 - u;
  return [c[0] + u * (c[2] - c[0]), c[1] + v * (c[3] - c[1]), b.w / (c[2] - c[0])];
}
function brushDown(e, x, y) {
  const l = layerNow(); if (!l || hands.size > 1) return; const [u, v, wide] = toPicture(l, x, y), m = media.get(l.media); if (!m) return;
  if (S.tool === 'erase' && brush.rub === 'baguette') { if (u < 0 || u > 1 || v < 0 || v > 1) return; const { canvas: c } = cutOut(m.source, m.w, m.h, { reach: l.reach ?? .3, seeds: [[u, v]], mask: l.cut && media.get(l.cut)?.source }); const id = media.made(c, 'masque'); return edit(() => { l.cut = id; }); }
  let src = m, id = l.media;
  if (S.tool === 'erase') { const old = l.cut && media.get(l.cut); if (!old) { const k = Math.min(1, 1200 / Math.max(m.w, m.h)), c = canvasOf(m.w * k, m.h * k), y2 = c.getContext('2d'); y2.fillStyle = '#fff'; y2.fillRect(0, 0, c.width, c.height); id = media.made(c, 'masque'); src = media.get(id); edit(() => { l.cut = id; }); engine.stand = { ...clone(l), move: 0, repeat: 0, w: {}, fx: [], blend: 0 }; } else { src = old; id = l.cut; } }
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
  if (!work) return; const l = layerNow(), all = e.getCoalescedEvents?.() || [e]; for (const q of all.length ? all : [e]) { const [u, v] = toPicture(l, ...where(q)); stroke(q, u * work.c.width, v * work.c.height); } media.live(work.tmp, work.c);
}
function brushUp() {
  if (!work) return; const { l: lid, c, id, tmp } = work; work = null; const nid = media.made(c, S.tool === 'erase' ? 'masque' : 'dessin'), l = scene().layers.find((x) => x.id === lid); engine.instead.delete(id); engine.drop(tmp); media.drop(tmp);
  if (l) edit(() => { if (S.tool === 'erase') l.cut = nid; else l.media = nid; }); if (engine.stand) engine.stand = { ...clone(l), move: 0, repeat: 0, w: {}, fx: [], blend: 0 };
}
over.addEventListener('pointerleave', () => { ring.hidden = true; });

// ---- cropping: the whole picture is shown, dimmed outside what is kept
let cg = null;
function openCrop(l) {
  const b = engine.boxOf(l, aspect()), c = S.crop, m = media.get(l.media), fw = b.w / (c[2] - c[0]), fh = b.h / (c[3] - c[1]), ox = (l.mirror ? -1 : 1) * ((c[0] + c[2]) / 2 - .5) * fw, oy = -((c[1] + c[3]) / 2 - .5) * fh, a = -l.p.rot * rad, A = aspect(), r = m ? m.w / m.h : A, h1 = Math.min(1, A / r);
  const cx = b.x - (ox * Math.cos(a) - oy * Math.sin(a)), cy = b.y - (ox * Math.sin(a) + oy * Math.cos(a)); engine.stand = { ...clone(l), crop: null, move: 0, repeat: 0, w: {}, fx: [], blend: 0, p: { ...clone(l.p), taille: fh / h1, x: cx * 2 / A, y: cy * 2, op: 1 } }; S.cropBox = { crop: l.crop, p: l.p }; shade();
}
function shade() { const c = S.crop, m = layerNow()?.mirror, s = engine.stand; S.cropBox = { crop: null, p: s.p }; box(); rect.style.setProperty('--l', (m ? 1 - c[2] : c[0]) * 100 + '%'); rect.style.setProperty('--r', (m ? c[0] : 1 - c[2]) * 100 + '%'); rect.style.setProperty('--t', c[1] * 100 + '%'); rect.style.setProperty('--b', (1 - c[3]) * 100 + '%'); }
function cropDown(e, x, y) { const s = engine.stand; if (!s) return; const [u, v] = toPicture(s, x, y), c = S.crop, near = (a, b) => Math.abs(a - b) < .06; cg = { u, v, c: [...c], side: [near(u, c[0]) && 'l', near(u, c[2]) && 'r', near(v, c[1]) && 't', near(v, c[3]) && 'b'].filter(Boolean) }; if (!cg.side.length && (u < c[0] || u > c[2] || v < c[1] || v > c[3])) cg = null; }
function cropMove(x, y) { if (!cg) return; const [u, v] = toPicture(engine.stand, x, y), c = S.crop, o = cg.c, du = u - cg.u, dv = v - cg.v; if (!cg.side.length) { const w = o[2] - o[0], q = o[3] - o[1]; c[0] = clamp(o[0] + du, 0, 1 - w); c[2] = c[0] + w; c[1] = clamp(o[1] + dv, 0, 1 - q); c[3] = c[1] + q; } if (cg.side.includes('l')) c[0] = clamp(o[0] + du, 0, c[2] - .05); if (cg.side.includes('r')) c[2] = clamp(o[2] + du, c[0] + .05, 1); if (cg.side.includes('t')) c[1] = clamp(o[1] + dv, 0, c[3] - .05); if (cg.side.includes('b')) c[3] = clamp(o[3] + dv, c[1] + .05, 1); shade(); }
function cropUp() { if (!cg) return; cg = null; cropSet(); }
function cropSet() {
  const l = layerNow(), s = engine.stand, c = S.crop, A = aspect(), b = engine.boxOf(s, A), m = media.get(l.media), r = m.w * (c[2] - c[0]) / (m.h * (c[3] - c[1])), h1 = Math.min(1, A / r), a = -l.p.rot * rad, ox = (l.mirror ? -1 : 1) * ((c[0] + c[2]) / 2 - .5) * b.w, oy = -((c[1] + c[3]) / 2 - .5) * b.h;
  edit(() => { l.crop = c.some((v, i) => Math.abs(v - (i > 1)) > .002) ? c.map((v) => +v.toFixed(4)) : null; l.p.taille = clamp(b.h * (c[3] - c[1]) / h1, .02, 6); l.p.x = clamp((b.x + ox * Math.cos(a) - oy * Math.sin(a)) * 2 / A, -1.5, 1.5); l.p.y = clamp((b.y + ox * Math.sin(a) + oy * Math.cos(a)) * 2, -1.5, 1.5); });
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
const fmt = button('16:9', () => menu(fmt, Object.keys(FORMATS).map((k) => ({ text: k, on: S.project.format === k, do: () => edit((p) => { p.format = k; }) })))), qual = button('qualité', () => menu(qual, [{ title: 'taille de l’image' }, ...NAMES.map(([k, n]) => ({ text: k === 'auto' ? 'auto, selon l’ordinateur' : n, on: quality.value === k, do: () => { quality.value = k; keep('qualite', k); emit('quality'); } })), '-', { text: 'flashs doux', hint: engine.calm ? 'allumé' : 'éteint', do: () => { engine.calm = !engine.calm; keep('doux', engine.calm); toast(engine.calm ? 'Flashs doux : jamais plus de trois par seconde.' : 'Attention : au-delà de trois flashs par seconde, l’image peut déclencher une crise d’épilepsie dans le public.', { time: 7000 }); } }])), gridB = button('grille', () => { grid.hidden = !grid.hidden; keep('grille', !grid.hidden); gridB.classList.toggle('on', !grid.hidden); }), hide = button('cacher tout (tab)', () => bareNow());
under.append(fmt, qual, gridB, h('span.gap'), hide); gridB.classList.toggle('on', !grid.hidden);
export function bareNow(on = !document.body.classList.contains('bare')) { document.body.classList.toggle('bare', on); place(); if (on) toast('Tab pour tout remettre', { time: 2500 }); }
let said = '';
export function tickStage() { const s = `qualité ${quality.value === 'auto' ? 'auto' : NAMES.find((n) => n[0] === quality.value)?.[1] || quality.value}, ${Math.round(quality.fps)} i/s`; if (s !== said) { said = s; qual.lastChild.textContent = tr(s); } if (fmt.lastChild.textContent !== S.project.format) fmt.lastChild.textContent = S.project.format; }
