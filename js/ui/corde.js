// A slider that is a string: the diamond is where the setting rests, the red knot where the sound takes it,
// and the string between them vibrates with the sound.
import { bars, h, read, say } from './dom.js';
import { SRC } from '../audio/wires.js';

const NS = 'http://www.w3.org/2000/svg', clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const toPos = (d, v) => { const x = clamp((v - d.min) / (d.max - d.min), 0, 1); return d.c && d.c !== 1 ? x ** (1 / d.c) : x; };
export const toVal = (d, p) => d.min + (d.max - d.min) * (d.c && d.c !== 1 ? clamp(p, 0, 1) ** d.c : clamp(p, 0, 1));
const round = (d, v) => { const s = d.max - d.min; return d.u === '' && s > 3 ? Math.round(v) : +v.toFixed(s > 40 ? 1 : s > 2 ? 3 : 4); };

// def: the setting (js/gfx/effects.js num); get, set: its value; wire(): its wire or null; onwire: opens the sound of it.
// done: called when the hand lets go. Returns the element, with tick(pull) for the picture of the sound.
export function corde({ def, name = def.n, get, set, wire = () => null, onwire, setTo, done = () => {}, half = false }) {
  const val = h('button.val', { type: 'button', title: 'Écrire la valeur' }), w = wire();
  const plug = onwire && h('button.plug', { type: 'button', class: w ? 'on' : '', 'aria-label': w ? `${name} suit ${SRC[w.src].say}, régler` : `Brancher ${name} sur le son`, title: w ? `Suit ${SRC[w.src].say}` : 'Brancher sur le son', onclick: onwire }, bars(), w && h('span', null, SRC[w.src].name));
  const svg = document.createElementNS(NS, 'svg'), mk = (t, c) => { const e = document.createElementNS(NS, t); e.setAttribute('class', c); svg.append(e); return e; };
  const line = mk('path', 'l'), fill = mk('path', 'f'), s2 = w && mk('path', 's2'), s1 = w && mk('path', 's1'), live = w && mk('path', 'live'), rest = mk('path', 'rest'), knot = w && mk('circle', 'knot');
  const track = h('.track', { tabIndex: 0, role: 'slider', 'aria-label': name, 'aria-valuemin': def.min, 'aria-valuemax': def.max }, svg);
  const el = h('.corde', { class: (w ? 'wired' : '') + (half ? ' half' : '') }, h('.top', null, h('span.name', null, name), plug, val), track);
  let W = 0, x0 = 0, x1 = 0, ph = Math.random() * 9;
  const H = 18, y = H / 2, PAD = 6;
  function draw() {
    W = track.clientWidth || W || 264; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); const v = get(); x0 = PAD + (W - 2 * PAD) * toPos(def, v); val.textContent = say(v, def.u); track.setAttribute('aria-valuenow', v); track.setAttribute('aria-valuetext', val.textContent);
    line.setAttribute('d', `M0 ${y}H${W}`); rest.setAttribute('d', `M${x0.toFixed(1)} ${y - 5}l5 5-5 5-5-5z`);
    if (w) { x1 = PAD + (W - 2 * PAD) * toPos(def, w.to); knot.setAttribute('cx', x1); knot.setAttribute('cy', y); knot.setAttribute('r', 5); tick(0); } else fill.setAttribute('d', `M0 ${y}H${x0.toFixed(1)}`);
  }
  function tick(pull) {
    if (!w || !W) return; ph += .55; const a = x0, b = x1, n = Math.max(6, Math.round(Math.abs(b - a) / 6)), amp = (.12 + .88 * Math.min(1, pull)) * 7; let p1 = '', p2 = '';
    for (let i = 0; i <= n; i++) { const k = i / n, x = (a + (b - a) * k).toFixed(1), e = Math.sin(Math.PI * k); p1 += `${i ? 'L' : 'M'}${x} ${(y + amp * e * Math.sin(i * .9 + ph)).toFixed(1)}`; p2 += `${i ? 'L' : 'M'}${x} ${(y - amp * .7 * e * Math.sin(i * .9 + ph * 1.1 + .7)).toFixed(1)}`; }
    s1.setAttribute('d', p1); s2.setAttribute('d', p2); const l = a + (b - a) * pull; live.setAttribute('d', `M${l.toFixed(1)} ${y - 7}V${y + 7}`);
  }
  // the hand
  let hand = null;
  const at = (e) => { const r = track.getBoundingClientRect(); return clamp((e.clientX - r.left - PAD) / (r.width - 2 * PAD), 0, 1); };
  const put = (p) => { const v = round(def, toVal(def, p)); if (hand?.to) { w.to = v; setTo(v); } else set(v); draw(); if (hand?.to) val.textContent = '→ ' + say(v, def.u); };
  track.addEventListener('pointerdown', (e) => {
    if (e.button) return; const p = at(e), a = toPos(def, get()), b = w ? toPos(def, w.to) : 9, to = !!w && Math.abs(p - b) < Math.abs(p - a), from = to ? b : a, near = Math.abs(p - from) * (W - 2 * PAD) < 14;
    hand = { to, off: near ? from - p : 0, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', moved: !near && e.pointerType !== 'touch' }; track.setPointerCapture(e.pointerId); if (hand.moved) put(p); track.focus({ preventScroll: true });
  });
  track.addEventListener('pointermove', (e) => { if (!hand) return; if (!hand.moved && Math.abs(e.clientX - hand.x) < 4) return; if (!hand.moved && hand.touch) hand.off = toPos(def, hand.to ? w.to : get()) - at(e); hand.moved = true; const p = at(e) + hand.off; put(e.shiftKey ? (toPos(def, hand.to ? w.to : get()) * 9 + p) / 10 : p); });
  const up = () => { if (!hand) return; const m = hand.moved; hand = null; draw(); if (m) done(); };
  track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up); track.addEventListener('lostpointercapture', up);
  track.addEventListener('dblclick', () => { set(def.d); draw(); done(); });
  track.addEventListener('keydown', (e) => {
    const st = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]; let p = toPos(def, get());
    if (e.key === 'Home') p = 0; else if (e.key === 'End') p = 1; else if (st) { const one = def.u === '' && def.max - def.min > 3 ? 1 / (def.max - def.min) : .01; p += st * one * (e.shiftKey ? .2 : 1); } else return;
    e.preventDefault(); e.stopPropagation(); put(p); done();
  });
  val.addEventListener('click', () => {
    const i = h('input.t', { type: 'text', value: say(get(), def.u).replace(/[^\d,.−-]/g, ''), 'aria-label': `${name}, valeur`, inputmode: 'decimal' }); let over = false;
    const end = (ok) => { if (over) return; over = true; const v = ok ? read(i.value, def.u) : null; i.replaceWith(val); if (v !== null) { set(round(def, clamp(v, def.min, def.max))); done(); } draw(); };
    i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); }); i.addEventListener('blur', () => end(true)); val.replaceWith(i); i.select();
  });
  el.draw = draw; el.tick = tick; el.wire = w; el.def = def; requestAnimationFrame(draw); draw(); return el;
}
