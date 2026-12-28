// Starts everything; then, each time the screen is ready: listen, let the sound pull the wires, draw.
import { S, on, scene } from './state.js';
import { aspect, canvas, ear, engine, media, thumbs, view, wires } from './core.js';
import { Clock } from './gfx/clock.js';
import { play, player } from './player.js';
import { keep, kept } from './store.js';
import { tr } from './lang.js';
import * as fonts from './fonts.js';
import * as looks from './mylooks.js';
import { listen } from './ui/files.js';
import { $, toast } from './ui/dom.js';
import { box, quality, tickStage } from './ui/stage.js';
import * as panel from './ui/panel.js';
import { tick as tickSound } from './ui/sound.js';
import { tick as tickFollow } from './ui/follow.js';
import { tick as tickName } from './ui/logo.js';
import { film, tickFilm } from './ui/export.js';
import { mirror, stagehand } from './ui/live.js';
import { route, tidy } from './ui/home.js';
import './ui/keys.js';
import './ui/top.js';

for (const e of document.querySelectorAll('#atelier > *, #tabs')) e.setAttribute('aria-label', tr(e.getAttribute('aria-label'))); // what index.html says, in the language of the page
const frame = $('#frame'), back = $('#back').getContext('2d', { alpha: false }), { body } = document;
let clock = new Clock(engine.G.gl);
canvas.addEventListener('webglcontextrestored', () => { clock = new Clock(engine.G.gl); });

/* ---------- the size of the picture ---------- */
const LEVELS = [360, 540, 720, 900, 1080, 1440]; // the short side, in pixels, when the page chooses
const auto = { level: Math.min(5, Math.max(0, kept('niveau', 4))), slow: 0, fast: 0, failed: LEVELS.map(() => -1e9), before: 0 };
let size = '', asked = '', askedAt = 0;

// the short side of the picture as it is shown, here or in the window apart
function shown() {
  const f = frame.getBoundingClientRect(), w = stagehand.win, A = aspect(); let s = Math.min(f.width, f.height) * devicePixelRatio;
  if (w && !w.closed) { const high = Math.min(w.innerHeight, w.innerWidth / A); s = Math.max(s, Math.min(high, high * A) * w.devicePixelRatio); } return s;
}
function fitSize(now) {
  const A = aspect(), s = film.on ? film.size : quality.value !== 'auto' ? quality.value : Math.min(LEVELS[auto.level], Math.max(360, Math.round(shown()))), w = 2 * Math.round((A >= 1 ? s * A : s) / 2), h = 2 * Math.round((A >= 1 ? s : s / A) / 2), key = `${w}x${h}`;
  if (key === size && canvas.width === w && canvas.height === h) return; if (key !== asked) { asked = key; askedAt = now; }
  if (size && !film.on && now - askedAt < 220) return; // a window being resized: wait for it to stop
  size = key; fresh = true; quality.now = s; canvas.width = w; canvas.height = h; view.size(w, h); auto.slow = auto.fast = 0;
}
// once a second: smaller when the graphics card is late, larger when it has time to spare
function judge(now, fps, whole) {
  quality.fps = fps; if (quality.value !== 'auto' || film.on || !whole || document.querySelector('dialog[open]')) return;
  const { level } = auto, late = clock.x ? clock.ms > 14 && fps < 52 : fps < 45, room = fps > 56 && (!clock.x || clock.ms < 5.5) && LEVELS[level] < shown();
  auto.slow = late ? auto.slow + 1 : 0; auto.fast = room ? auto.fast + 1 : 0;
  if (auto.slow > 1 && level > 0) { auto.failed[level] = now; auto.level--; auto.slow = 0; keep('niveau', auto.level); } else if (auto.fast > 4 && level < LEVELS.length - 1 && now - auto.failed[level + 1] > 45000) { auto.level++; auto.fast = 0; keep('niveau', auto.level); }
}

/* ---------- one picture ---------- */
let last = 0, n = 0, told = false, before = 0, frozen = null, fresh = false, since = performance.now(), count = 0, whole = true;
function picture(now) {
  if (film.making) return; // the engine is at work on a film (making.js)
  // paused, the sounds pull no more: the picture stays as they left it, and is only drawn again when something in it is changed
  const heard = ear.frame(), { hold } = stagehand, dt = Math.min(.1, (now - before) / 1000); before = now; if (!hold) frozen = null; else frozen ??= { ...heard, dt: 0, hits: [], lv: heard.lv.slice() };
  const sig = frozen || heard; wires.begin(sig); if (!hold) engine.spectrum = ear.spectrum; else if (engine.spectrum === ear.spectrum) engine.spectrum = ear.spectrum.slice(); engine.begin(sig, hold); play(sig); n++;
  if (document.hidden && !stagehand.win) return; // nobody is watching: only go on listening
  const p = S.project, still = body.classList.contains('still');
  if (p) {
    fitSize(now); clock.begin(); if (!still) thumbs.run(now, document.querySelector('dialog[open]') ? 9 : 3);
    engine.draw(view, p, scene(), { from: player.from, k: player.k, kind: p.passage.kind, black: stagehand.step(dt), hold, fresh }); fresh = hold && (S.tool !== 'move' || engine.stats.wait > 0); clock.end(); mirror(); tickFilm(heard);
    if (body.dataset.live === undefined) { panel.tick(); tickFollow(); tickSound(); tickStage(); }
  } else thumbs.run(now, 8);
  if (body.dataset.live === undefined) tickName(now);
  if (n % 6 === 0 && !still) { const from = p ? canvas : $('#home canvas'); if (from) { back.globalAlpha = .3; back.drawImage(from, 0, 0, 24, 15); } }
  count++; if (now - since > 1000) { judge(now, count * 1000 / (now - since), whole); since = now; count = 0; whole = true; }
}

// The window that is seen gives the rhythm: this one, or the window apart when this one is hidden.
let turn = 0;
function loop(t) {
  if (t !== turn) return; const w = stagehand.win, from = !document.hidden ? window : w && !w.closed && !w.document.hidden ? w : null; from?.requestAnimationFrame(() => loop(t));
  const now = performance.now(); if (now - last < 9) return; last = now; // no more than a hundred a second
  try { picture(now); } catch (e) { if (!told) { told = true; console.error(e); } }
}
setInterval(() => { if (performance.now() - last > 240) { whole = false; loop(++turn); } }, 250);
document.addEventListener('visibilitychange', () => { whole = false; loop(++turn); });

/* ---------- what happens around ---------- */
on('project', () => { if (S.project.band) ear.setBand(...S.project.band); player.from = null; player.k = 1; });
on('settled', () => panel.redraw());
media.addEventListener('ready', () => { fresh = true; if (S.project) box(); });
for (const e of ['project', 'edit', 'value', 'select', 'tool', 'depth', 'settled']) on(e, () => { fresh = true; });
on('scene', () => { fresh = true; if (stagehand.hold) { player.from = null; player.k = 1; } }); // paused: the other scene at once, no passage
on('hold', ({ on: held }) => media.hold(held));
media.addEventListener('full', () => toast('Le navigateur n’a plus de place pour cette image. Garde ton projet dans un fichier.', { time: 9000 }));
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => ear.wake(), { capture: true, passive: true });
addEventListener('pointermove', (e) => { const r = frame.getBoundingClientRect(); if (r.width) wires.mouse = [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (r.bottom - e.clientY) / r.height))]; }, { passive: true });

listen(); await Promise.all([fonts.start(), looks.start()]); await route(); loop(++turn);
ear.again(); setTimeout(tidy, 20000);
if ('serviceWorker' in navigator && location.protocol === 'https:') // not on a developer's own machine
  navigator.serviceWorker.register('sw.js').catch(() => {});
