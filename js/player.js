// Which scene is on, and how the next one comes.
import { S, emit, scene } from './state.js';

export const CHANGES = [['main', 'à la main'], ['drop', 'au drop'], ['4', 'toutes les 4 mesures'], ['8', 'toutes les 8 mesures'], ['16', 'toutes les 16 mesures'], ['32', 'toutes les 32 mesures'], ['64', 'toutes les 64 mesures']];
export const player = { from: null, start: 0, len: 0, k: 1, bar: null };

export function go(i, beat = player.beat || 0) {
  const p = S.project, n = p.scenes.length; i = ((i % n) + n) % n; if (i === p.at) return;
  const cut = p.passage.kind === 4; player.from = cut ? null : scene(); player.start = beat; player.len = p.passage.bars * 4; player.k = cut ? 1 : 0; p.at = i; emit('scene'); emit('dirty', 'at');
}
// once a picture
export function play(sig) {
  const p = S.project; player.beat = sig.beat; if (!p) return;
  if (p.change === 'drop') { if (sig.hits.some((h) => h.kind === 'drop')) go(p.at + 1, sig.beat); }
  else if (p.change !== 'main') { const b = Math.floor(sig.beat / 4 / +p.change); if (player.bar !== null && b === player.bar + 1) go(p.at + 1, sig.beat); player.bar = b; }
  if (player.from) { player.k = Math.min(1, Math.max(0, (sig.beat - player.start) / player.len)); if (player.k >= 1 || sig.beat < player.start - 1 || !p.scenes.includes(player.from)) { player.from = null; player.k = 1; } }
}
