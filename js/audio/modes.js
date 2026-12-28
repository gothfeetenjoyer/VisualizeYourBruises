// Two ways of listening, one at a time. The hardtek ear is made for the FM-1 and must stay as it is; the other one (songs-tables.js) learned on trap,
// rap and songs. Both tell the same six sounds, so a project moves in one mode as in the other: only the names change, "acid" being the melody of a song.
import { DEMO_BPM, demo, mime, mimeLevels } from './demo.js';
import * as trap from './trap.js';
import { SRC } from './wires.js';

const KEEP = 'vyb-mode';
export const MODES = {
  techno: { name: 'techno', help: 'hardtek, tribe, acid : le FM-1', loop: { BPM: DEMO_BPM, demo, mime, mimeLevels, name: 'démo hardtek' }, sens: 'vyb-oreille', says: { bass: ['basse', 'la basse'], acid: ['acide', 'l’acide'], clap: ['clap', 'le clap'] } },
  trap: { name: 'trap', help: 'trap, rap, chansons', loop: { ...trap, name: 'démo trap' }, sens: 'vyb-oreille-trap', worklet: './song-worklet.js', ear: 'ear-songs', says: { bass: ['808', 'la basse 808'], acid: ['mélodie', 'la mélodie'], clap: ['snare', 'la snare'] } },
};
export function names(mode) { for (const [k, [name, say]] of Object.entries(MODES[mode].says)) Object.assign(SRC[k], { name, say }); }
export const kept = () => { try { const m = localStorage.getItem(KEEP); return Object.hasOwn(MODES, m ?? '') ? m : 'techno'; } catch { return 'techno'; } };
export const keep = (mode) => { try { localStorage.setItem(KEEP, mode); } catch { /* asked again the next time */ } };
