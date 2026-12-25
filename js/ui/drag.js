// Things taken with the hand: a layer, an effect, a scene, a sound. One hand for all of them.
import { h } from './dom.js';

const mark = h('.mark'), ghost = h('.ghost');
const swallow = (e) => { e.preventDefault(); e.stopPropagation(); };
// letting go is not a click
const quiet = () => { addEventListener('click', swallow, { capture: true, once: true }); setTimeout(() => removeEventListener('click', swallow, true)); };

// el can be taken. start() says what is in the hand: { name, over, drop, end, scroll }.
//   over(e): where it would land, or null: { line: [x, y, w, h] } between two things, { into: element } on one, and whatever drop needs
//   drop(place, e): it was let go there; end(): it was let go, there or anywhere; scroll: the list that moves when its edge is reached
// With a finger only the grip takes hold: the rest scrolls.
export function takes(el, start) {
  el.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button'); if (e.button || (b && b !== el) || (e.pointerType === 'touch' && !e.target.closest('.grip'))) return;
    let thing = null, place = null, last = e, lit = null, turn = 0;
    const show = () => {
      place = thing.over(last); const { line, into } = place || {}; mark.hidden = !line; if (line) ['left', 'top', 'width', 'height'].forEach((k, i) => { mark.style[k] = line[i] + 'px'; });
      if (lit !== into) { lit?.classList.remove('into'); (lit = into)?.classList.add('into'); } ghost.style.transform = `translate(${last.clientX + 14}px, ${last.clientY + 12}px)`; ghost.classList.toggle('lost', !place);
    };
    // near an edge of the list, it moves on by itself
    const roll = () => {
      turn = requestAnimationFrame(roll); const s = thing.scroll?.(); if (!s) return; const r = s.getBoundingClientRect(), { clientX: x, clientY: y } = last; if (x < r.left - 40 || x > r.right + 40 || y < r.top - 40 || y > r.bottom + 40) return;
      const go = (p, a, z) => (p < a + 26 ? -7 : p > z - 26 ? 7 : 0), was = s.scrollTop + s.scrollLeft; s.scrollBy(go(x, r.left, r.right), go(y, r.top, r.bottom)); if (s.scrollTop + s.scrollLeft !== was) show();
    };
    const move = (m) => {
      if (m.pointerId !== e.pointerId) return; last = m; if (thing) return show(); if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 6) return;
      thing = start(); ghost.textContent = thing.name; document.body.append(mark, ghost); document.body.classList.add('dragging'); el.classList.add('held'); show(); roll();
    };
    const stop = (drop, m) => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', off); removeEventListener('keydown', keys, true); if (!thing) return;
      cancelAnimationFrame(turn); mark.remove(); ghost.remove(); lit?.classList.remove('into'); el.classList.remove('held'); document.body.classList.remove('dragging'); thing.end?.();
      if (drop) { quiet(); if (place) thing.drop(place, m); }
    };
    const up = (m) => { if (m.pointerId === e.pointerId) stop(true, m); }, off = (m) => { if (m.pointerId === e.pointerId) stop(false); }, keys = (k) => { if (k.key !== 'Escape' || !thing) return; swallow(k); stop(false); addEventListener('pointerup', quiet, { capture: true, once: true }); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', off); addEventListener('keydown', keys, true);
  });
}

// the nearest place between things in a column, or in a row: { id, after, line }
export function between(els, e, { row = false } = {}) {
  let best = null, near = 1e9;
  for (const el of els) {
    const r = el.getBoundingClientRect();
    for (const after of [false, true]) {
      const p = row ? (after ? r.right + 6 : r.left - 7) : after ? r.bottom : r.top, d = row ? Math.hypot(e.clientX - p, Math.max(0, r.top - e.clientY, e.clientY - r.bottom) * 3) : Math.abs(e.clientY - p);
      if (d < near) { near = d; best = { id: el.dataset.id, after, line: row ? [p, r.top, 2, r.height] : [r.left, p - 1, r.width, 2] }; }
    }
  }
  return best;
}
// the list with one of its things put elsewhere: beside the one called id; null when nothing would change
export function put(list, thing, id, after) {
  if (thing.id === id) return null; const next = list.filter((x) => x !== thing), i = next.findIndex((x) => x.id === id); if (i < 0) return null;
  next.splice(i + (after ? 1 : 0), 0, thing); return next.every((x, k) => x === list[k]) ? null : next;
}
