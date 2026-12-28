// Which scene is on, and how the next one comes.
import { S, emit } from './state.js';

export const CHANGES = [['main', 'à la main'], ['drop', 'au drop'], ['4', 'toutes les 4 mesures'], ['8', 'toutes les 8 mesures'], ['16', 'toutes les 16 mesures'], ['32', 'toutes les 32 mesures'], ['64', 'toutes les 64 mesures']];
export const player = { from: null, start: 0, len: 0, k: 1, bar: null };

// another scene of p comes; on: what remembers the passage, the page's own or that of a film being made. False when it is already there
export function turn(on, p, i, beat = on.beat || 0) {
  const n = p.scenes.length; i = ((i % n) + n) % n; if (i === p.at) return false;
  const cut = p.passage.kind === 4; on.from = cut ? null : p.scenes[p.at]; on.start = beat; on.len = p.passage.bars * 4; on.k = cut ? 1 : 0; p.at = i; return true;
}
// once a picture: the scenes that change by themselves, and how far the passage is; next(): the one after comes
export function advance(on, p, sig, next) {
  if (p.change === 'drop') { if (sig.hits.some((h) => h.kind === 'drop')) next(); }
  else if (p.change !== 'main') { const b = Math.floor(sig.beat / 4 / +p.change); if (on.bar !== null && b === on.bar + 1) next(); on.bar = b; }
  if (on.from) { on.k = Math.min(1, Math.max(0, (sig.beat - on.start) / on.len)); if (on.k >= 1 || sig.beat < on.start - 1 || !p.scenes.includes(on.from)) { on.from = null; on.k = 1; } }
}
export function go(i, beat) { if (turn(player, S.project, i, beat)) { emit('scene'); emit('dirty', 'at'); } }
export function play(sig) { const p = S.project; player.beat = sig.beat; if (p) advance(player, p, sig, () => go(p.at + 1, sig.beat)); }
