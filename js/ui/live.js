// On stage: the picture alone on the screen, a bar that fades away, and a window apart to share or to project.
import { S, emit, on } from '../state.js';
import { button, h, toast } from './dom.js';
import { tr } from '../lang.js';
import { canvas, ear, wires } from '../core.js';
import { go } from '../player.js';
import { corde } from './corde.js';
import { place } from './stage.js';
import { sceneCell, setFrozen } from './sound.js';
import { thumbs } from '../core.js';

export const stagehand = {
  hold: false, black: 0, dark: false, live: false, win: null,
  // pause: the picture stays as it is, and what the page plays stops with it
  freeze(v = !this.hold) { if (v === this.hold) return; const own = ear.hold(v); this.hold = v; setFrozen(v); bar(); emit('hold', { on: v, own }); },
  blackout(v = !this.dark) { this.dark = v; bar(); },
  // black comes and goes over a third of a second
  step(dt) { const to = this.dark ? 1 : 0; this.black += Math.sign(to - this.black) * Math.min(Math.abs(to - this.black), dt / .3); return this.black; },
};

const box = document.getElementById('live'); let much = null, idle = 0, lock = null, whole = false, back = -1e9; // whole: the stage has had the full screen; back: when the player last came back to this tab
function bar() {
  if (!stagehand.live) return; const strip = h('.row', null, S.project.scenes.map((s, i) => sceneCell(s, i, 224, 132, false)));
  const depth = much = corde({ def: { k: 'depth', n: 'intensité', min: 0, max: 1.5, d: 1, u: '%', c: 1 }, get: () => wires.depth, set: (v) => { wires.depth = v; } });
  box.replaceChildren(strip, depth, h('.acts', null, button('noir', () => stagehand.blackout(), { cls: 'line' + (stagehand.dark ? ' on' : ''), hint: 'N' }), button('pause', () => stagehand.freeze(), { cls: 'line' + (stagehand.hold ? ' on' : ''), hint: 'espace' }), button('sortir (échap)', () => leave(), { cls: 'red' }))); thumbs.clear();
}
const wake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* refused */ } };
// full: over the whole screen; else in its tab, to be shared from there
export function enter(full = true) {
  if (stagehand.live) return; stagehand.live = true; document.body.dataset.live = ''; bar(); show(); place(); wake(); emit('quality');
  if (full) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); else toast('Partage cet onglet, puis va où tu veux : l’image continue. Échap pour revenir à l’atelier.', { time: 7000 });
}
export function leave() { if (!stagehand.live) return; stagehand.live = whole = false; delete document.body.dataset.live; stagehand.dark = false; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); if (!stagehand.win) { lock?.release().catch(() => {}); lock = null; } box.replaceChildren(); document.body.classList.remove('still'); place(); emit('quality'); }
// escape leaves the stage; going to another tab ends the full screen too, but there the picture stays alone: that tab may be shared
document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) { whole = stagehand.live; return; } if (whole) setTimeout(() => { if (!whole || document.fullscreenElement) return; whole = false; if (document.hasFocus() && !document.hidden && performance.now() - back > 1500) leave(); }, 150); });
addEventListener('focus', () => { back = performance.now(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) return; back = performance.now(); if (stagehand.live || stagehand.win) wake(); });
const still = () => { clearTimeout(idle); if (!stagehand.live) return; if (document.hasFocus() && box.matches(':hover')) idle = setTimeout(still, 1000); else document.body.classList.add('still'); };
function show() { document.body.classList.remove('still'); clearTimeout(idle); idle = setTimeout(still, 2600); }
addEventListener('blur', still); document.addEventListener('visibilitychange', still); // gone to play: nothing but the picture
for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, () => stagehand.live && show(), { passive: true });
on('scene', bar); on('project', bar); on('depth', () => much?.isConnected && much.draw());

// ---- the window apart: a plain page with the picture, drawn by this one
export function openWindow() {
  if (stagehand.win && !stagehand.win.closed) return stagehand.win.focus(); const w = open('', 'vyb-ecran', 'popup,width=1280,height=720'); if (!w) return toast('Le navigateur a bloqué la fenêtre. Autorise les fenêtres pour ce site, puis réessaie.', { time: 8000 });
  const d = w.document; d.title = tr('Visualize Your Bruises, écran'); d.body.style.cssText = 'margin:0;background:#000;overflow:hidden;cursor:none'; const c = d.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain'; d.body.replaceChildren(c); stagehand.win = w; stagehand.out = c.getContext('2d', { alpha: false });
  d.addEventListener('dblclick', () => (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen()).catch(() => {})); d.addEventListener('keydown', (e) => { if (/^[1-9]$/.test(e.key)) go(+e.key - 1); else if (e.key === 'n') stagehand.blackout(); else if (e.key === ' ') stagehand.freeze(); else if (e.key === 'f') d.documentElement.requestFullscreen().catch(() => {}); });
  w.addEventListener('pagehide', () => setTimeout(() => { if (stagehand.win?.closed !== false) { stagehand.win = stagehand.out = null; emit('quality'); } }, 50)); wake(); emit('quality'); toast('Partage cette fenêtre, ou mets-la sur le projecteur. Double-clic dessus : plein écran.', { time: 7000 });
}
export function mirror() { const { win, out } = stagehand; if (!win || win.closed) { if (win) { stagehand.win = stagehand.out = null; } return; } const c = out.canvas; if (c.width !== canvas.width || c.height !== canvas.height) { c.width = canvas.width; c.height = canvas.height; } out.drawImage(canvas, 0, 0); }
