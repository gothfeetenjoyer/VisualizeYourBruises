// The keyboard, and the page that says what it does.
import { S, clone, edit, layerNow, redo, scene, select, undo } from '../state.js';
import { dialog, h, toast } from './dom.js';
import { closeWire } from './panel.js';
import { duplicateNow, moveNow, removeNow } from './layers.js';
import { addEffect, addLayer } from './pickers.js';
import { bareNow, sayLocked, setTool } from './stage.js';
import { carry } from './box.js';
import { enter, leave, stagehand } from './live.js';
import { filmNow, openExport } from './export.js';
import { keepNow } from './home.js';
import { go } from '../player.js';
import { ear } from '../core.js';

const LIST = [[['pendant le set', [['1 à 9', 'aller à une scène'], ['P', 'en scène : l’image seule'], ['N', 'noir'], ['espace', 'pause : l’image et la musique'], ['T', 'taper le tempo'], ['R', 'enregistrer une vidéo, arrêter'], ['échap', 'sortir']]], ['sur un réglage', [['glisser', 'le losange : au repos. Le nœud rouge : jusqu’où va le son'], ['maj', 'doucement'], ['double-clic', 'comme au début'], ['clic sur le nombre', 'l’écrire']]]], [['dans l’atelier', [['C', 'ajouter un calque'], ['E', 'ajouter un effet'], ['tab', 'cacher tout'], ['flèches', 'déplacer le calque (maj : plus loin)'], ['molette', 'sa taille, sur l’image'], ['Ctrl Z', 'annuler'], ['Ctrl maj Z', 'refaire'], ['Ctrl D', 'dupliquer'], ['Ctrl ↑ ↓', 'monter, descendre'], ['échap', 'ne plus rien sélectionner'], ['suppr', 'supprimer'], ['Ctrl S', 'garder (c’est déjà fait tout seul)']]]], [['à la souris', [['un calque, une scène', 'se glissent pour changer d’ordre'], ['un effet', 'se glisse sur un autre calque (Ctrl : une copie)'], ['un son', 'se glisse sur un réglage ou un effet, qui le suit'], ['un fichier', 'posé sur un calque : il le remplace ; sur une scène : il y va']]]]]; // three columns
export const openKeys = () => dialog('raccourcis', h('.keys', null, LIST.map((col) => h('div', null, col.map(([t, l]) => h('section', null, h('h2', null, t), h('dl', null, l.map(([k, v]) => [h('dt', null, k), h('dd', null, v)]))))))));

const typing = (e) => e.target.closest?.('input:not([type=checkbox]):not([type=color]), textarea, [contenteditable]');
addEventListener('keydown', (e) => {
  if (!S.project || typing(e) || document.querySelector('dialog[open], .menu')) return; const cmd = e.ctrlKey || e.metaKey, k = e.key.length === 1 ? e.key.toLowerCase() : e.key, live = stagehand.live, stop = () => e.preventDefault();
  if (cmd) { if (k === 'z') { stop(); (e.shiftKey ? redo() : undo()) || toast(e.shiftKey ? 'Rien à refaire' : 'Rien à annuler', { time: 1500 }); } else if (k === 'y') { stop(); redo(); } else if (k === 'd') { stop(); duplicateNow(); } else if (k === 's') { stop(); keepNow().then(() => toast('Gardé dans ce navigateur', { time: 1600 })); } else if (k === 'ArrowUp' || k === 'ArrowDown') { stop(); moveNow(k === 'ArrowUp' ? 1 : -1); } return; }
  if (e.altKey) return;
  if (/^[1-9]$/.test(k)) { if (scene() && +k <= S.project.scenes.length) go(+k - 1); return; }
  if (k === 'Escape') { if (live) return leave(); if (closeWire()) return; if (S.tool !== 'move') return setTool('move'); if (document.body.classList.contains('bare')) return bareNow(false); return select(null); }
  if (k === ' ' && !e.target.closest?.('button, [role=button]')) { stop(); return stagehand.freeze(); }
  if (k === 'n') return stagehand.blackout(); if (k === 't') return ear.tapNow(); if (k === 'r') return filmNow(); if (k === 'p') return live ? leave() : enter(); if (live) return;
  if (k === 'Tab' && (document.activeElement === document.body || !document.activeElement)) { stop(); return bareNow(); }
  if (k === 'c') { stop(); return addLayer(); } if (k === 'e') { stop(); return addEffect(); } if (k === 'x') return openExport(); if (k === '?') return openKeys(); if (k === 'Delete' || k === 'Backspace') { stop(); return removeNow(); }
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[k], l = layerNow(); if (d && l && !e.target.closest?.('[role=slider]')) { stop(); if (l.lock) return sayLocked(l); const s = e.shiftKey ? .05 : .01; edit(() => { const p = { ...l.p }, w = clone(l.w); l.p.x = Math.max(-1.5, Math.min(1.5, l.p.x + d[0] * s)); l.p.y = Math.max(-1.5, Math.min(1.5, l.p.y + d[1] * s)); carry(l, p, w); }, { key: 'nudge' + l.id }); }
});
// a click leaves nothing holding the keyboard: space and tab go on meaning what they mean here
addEventListener('pointerup', () => setTimeout(() => { const a = document.activeElement; if (a && a.matches('button, input[type=checkbox], .lrow, .fxrow') && !a.closest('dialog, .menu')) a.blur(); }));
