// What a project is made of: scenes, layers, their settings. Plain data, saved as it is.
import { BLENDS } from './gfx/glsl.js';
import { EFFECTS, cols, defaults, flag, num, pick, text } from './gfx/effects.js';
import { FITS } from './gfx/fit.js';
import { MOTIFS } from './gfx/motifs.js';
import { wire } from './audio/wires.js';
import { tr } from './lang.js';

export const VERSION = 2;
let count = 0;
export const uid = () => (Date.now().toString(36).slice(-5) + (count++).toString(36) + Math.random().toString(36).slice(2, 6));
export const clone = (o) => structuredClone(o);

export const FORMATS = { '16:9': 16 / 9, '9:16': 9 / 16, '1:1': 1, '4:5': 4 / 5, '4:3': 4 / 3, '21:9': 21 / 9 };
export const KINDS = { image: 'image', video: 'vidéo', camera: 'caméra', word: 'mot', draw: 'dessin', motif: 'motif', all: 'tout' };
export const MOVES = ['ne bouge pas', 'rebondit', 'flotte', 'respire', 'se balance', 'danse', 'tourne', 'tremble', 'traverse', 'saute au kick'];
export const REPEATS = ['une fois', 'en ronde', 'en grille', 'en pluie', 'en file', 'en miroir', 'en spirale'];
export const FONTS = [['Familjen Grotesk', 'simple'], ['Federo', 'art nouveau'], ['Bagel Fat One', 'tout rond'], ['Rubik Wet Paint', 'peinture fraîche'], ['Anton', 'affiche'], ['UnifrakturCook', 'gothique'], ['Rubik Glitch', 'cassé'], ['Special Elite', 'machine à écrire'], ['DotGothic16', 'pixels'], ['Reenie Beanie', 'stylo'], ['Playfair Display', 'magazine'], ['Butcherman', 'boucherie']];

// the settings every layer has, by tab
export const PLACE = [num('taille', 'taille', .02, 6, 1, '%', 2.2), num('lx', 'largeur', .05, 8, 1, '%', 2.2), num('ly', 'hauteur', .05, 8, 1, '%', 2.2), num('x', 'gauche, droite', -1.5, 1.5, 0, '%'), num('y', 'haut, bas', -1.5, 1.5, 0, '%'), num('rot', 'rotation', -180, 180, 0, '°'), num('op', 'opacité', 0, 1, 1, '%'), num('contour', 'contour', 0, 60, 0, 'px', 1.6)];
export const COLOUR = [num('lum', 'lumière', -.6, .6, 0, '%'), num('con', 'contraste', 0, 3, 1, 'x'), num('sat', 'saturation', 0, 3, 1, 'x'), num('tin', 'teinte', -180, 180, 0, '°')];
export const MOVE = [num('mf', 'force', 0, 3, 1, '%'), num('mv', 'vitesse', .125, 4, 1, 'x', 2)];
export const REPEAT = [num('rn', 'copies', 1, 40, 8, ''), num('re', 'écart', .1, 3, 1, '%'), num('rv', 'défile', -4, 4, .5, 'x'), flag('rd', 'tourner les copies', false), flag('rc', 'garder celle du milieu', true)];
export const WORD = [num('espace', 'espacement', -.2, 1.2, 0, '%'), num('danse', 'danse des lettres', 0, 1.5, 0, '%'), num('courbe', 'courbe', -1, 1, 0, '%')];
export const LAYER_P = [...PLACE, ...COLOUR, ...MOVE, ...REPEAT];

export const defsOf = (l) => [...LAYER_P, ...(l.type === 'word' ? WORD : []), ...(l.type === 'motif' ? MOTIFS[l.motif]?.p || [] : [])];

export function layer(type, more = {}) {
  const l = { id: uid(), type, name: tr(KINDS[type]), on: true, p: defaults({ p: LAYER_P }), w: {}, blend: 0, move: 0, repeat: 0, ink: '#ffffff', fx: [] };
  if (type === 'word') Object.assign(l, { text: 'nuit', font: 'Federo', cols: ['#efe7e0'], next: [], suite: { src: 'kick', every: 4, chance: false } }, { p: { ...l.p, ...defaults({ p: WORD }) } });
  if (['image', 'draw', 'video', 'camera'].includes(type)) Object.assign(l, { media: null, more: [], suite: { src: 'kick', every: 4, chance: false }, cut: null });
  if (type === 'motif') { const m = MOTIFS[more.motif] || MOTIFS.ondes; Object.assign(l, { motif: m.id, name: tr(m.name), p: { ...l.p, ...defaults(m) }, w: clone(m.w) }); }
  return Object.assign(l, more);
}
// the same again, under names of its own
export const copyOf = (l) => { const c = clone(l); c.id = uid(); c.fx.forEach((f) => { f.id = uid(); }); return c; };
// another picture in the place of a layer: where it is, its colours, its movements, its effects and what they follow all stay
export function replaced(l, type, media, more = []) {
  const n = layer(type, { ...Object.fromEntries(['id', 'name', 'on', 'blend', 'move', 'repeat', 'ink', 'fx'].map((k) => [k, l[k]])), media, more });
  for (const { k } of LAYER_P) { n.p[k] = l.p[k]; if (l.w[k]) n.w[k] = l.w[k]; }
  if (l.suite) n.suite = l.suite; if (l.fit) n.fit = l.fit; for (const k of ['mirror', 'lock']) if (l[k]) n[k] = true; return n;
}
// tone: 'bright' or 'dark', the picture it is put on
export function effect(type, p = {}, w = null, tone = '') { const d = EFFECTS[type]; return { id: uid(), type, on: true, p: { ...defaults(d), ...d[tone], ...p }, w: clone(w || d.w), mel: 1, zone: 0 }; }
export const scene = (name = 'scène', layers = []) => ({ id: uid(), name, bg: '#0a0809', layers });
export function project(name = 'sans titre', scenes = [scene('une')]) { return { v: VERSION, id: uid(), name, format: '16:9', scenes, at: 0, change: 'main', passage: { kind: 0, bars: 1 }, made: Date.now(), touched: Date.now() }; }

// whatever a file held, made safe to draw: unknown things dropped, numbers kept inside their limits
const N = (v, d) => { let x = Number.isFinite(+v) ? +v : d.d; return Math.min(d.max, Math.max(d.min, x)); };
const HEX = /^#[0-9a-f]{6}$/i;
function settings(p, defs) {
  const o = {};
  for (const d of defs) { const v = p?.[d.k]; o[d.k] = d.t === 'num' ? N(v ?? d.d, d) : d.t === 'pick' ? Math.min(d.o.length - 1, Math.max(0, Math.round(+v) || 0)) : d.t === 'flag' ? (v === undefined ? d.d : !!v) : d.t === 'cols' ? (Array.isArray(v) && v.length >= d.min && v.every((c) => HEX.test(c)) ? v.slice(0, 5) : [...d.d]) : String(v ?? d.d).slice(0, 400); }
  return o;
}
function wires(w, defs) {
  const o = {};
  for (const d of defs) { const x = w?.[d.k]; if (d.t !== 'num' || !x || typeof x !== 'object') continue; try { const c = wire(x.src, 0); o[d.k] = { ...c, mode: x.mode === 'flow' ? 'flow' : 'hit', to: N(x.to, d), gain: Math.min(3, Math.max(0, +x.gain || 1)), gate: Math.min(.95, Math.max(0, +x.gate || 0)), up: Math.min(4000, Math.max(1, +x.up || c.up)), down: Math.min(20000, Math.max(c.down ? 10 : 0, +x.down || c.down || 0)), every: Math.max(1, Math.min(64, Math.round(+x.every) || 1)), bars: Math.min(64, Math.max(.125, +x.bars || 1)), ...(x.axis === 'y' ? { axis: 'y' } : {}), ...(x.src === 'cc' && x.ch >= 1 && x.ch <= 16 && x.n >= 0 && x.n < 128 ? { ch: Math.round(+x.ch), n: Math.round(+x.n) } : {}) }; } catch { /* an unknown sound */ } }
  return o;
}
const S = (v, d, n = 80) => (typeof v === 'string' ? v.slice(0, n) : d);
const suite = (s) => ({ src: ['kick', 'clap', 'beat', 'drop', 'bass', 'acid', 'air', 'voice'].includes(s?.src) ? s.src : 'kick', every: Math.max(1, Math.min(64, Math.round(+s?.every) || 4)), chance: !!s?.chance });
export const MANY = 16; // effects on one layer, at most
export const cleanFx = (list) => (Array.isArray(list) ? list : []).filter((f) => f && EFFECTS[f.type]).slice(0, MANY).map((f) => ({ id: S(f.id, uid(), 24), type: f.type, on: f.on !== false, p: settings(f.p, EFFECTS[f.type].p), w: wires(f.w, EFFECTS[f.type].p), mel: N(f.mel ?? 1, { min: 0, max: 1, d: 1 }), zone: Math.min(8, Math.max(0, Math.round(+f.zone) || 0)) }));
export function cleanLayer(l) {
  if (!l || !KINDS[l.type] || (l.type === 'motif' && !MOTIFS[l.motif])) return null;
  const b = layer(l.type, l.type === 'motif' ? { motif: l.motif } : {}), defs = defsOf(b); b.id = S(l.id, b.id, 24); b.name = S(l.name, b.name); b.on = l.on !== false; b.p = settings(l.p, defs); b.w = wires(l.w, defs); b.blend = Math.min(BLENDS.length - 1, Math.max(0, Math.round(+l.blend) || 0)); b.move = Math.min(MOVES.length - 1, Math.max(0, Math.round(+l.move) || 0)); b.repeat = Math.min(REPEATS.length - 1, Math.max(0, Math.round(+l.repeat) || 0)); if (HEX.test(l.ink)) b.ink = l.ink; if (l.lock) b.lock = true; b.fx = cleanFx(l.fx);
  if (l.type === 'word') { b.text = S(l.text, '', 300); b.font = S(l.font, b.font, 60); b.cols = Array.isArray(l.cols) && l.cols.length && l.cols.every((x) => HEX.test(x)) ? l.cols.slice(0, 5) : b.cols; b.next = (Array.isArray(l.next) ? l.next : []).filter((x) => typeof x === 'string').map((x) => x.slice(0, 300)).slice(0, 40); b.suite = suite(l.suite); }
  if ('media' in b) { b.media = S(l.media, null, 60); b.more = (Array.isArray(l.more) ? l.more : []).filter((x) => typeof x === 'string').slice(0, 200); b.suite = suite(l.suite); b.cut = S(l.cut, null, 60); if (l.reach >= 0 && l.reach <= 1) b.reach = +l.reach; if (l.mirror) b.mirror = true; if (FITS[l.fit] && l.fit) b.fit = +l.fit; if (Array.isArray(l.crop) && l.crop.length === 4 && l.crop.every((x) => x >= 0 && x <= 1) && l.crop[2] - l.crop[0] > .02 && l.crop[3] - l.crop[1] > .02) b.crop = l.crop.map(Number); }
  return b;
}
export function clean(j) {
  // up to version 1 what was called the voices was in fact the acid: a project made then goes on moving to it
  if (j && !(j.v >= 2)) j = JSON.parse(JSON.stringify(j).replaceAll('"src":"voice"', '"src":"acid"'));
  const o = project(S(j?.name, 'sans titre')); o.id = S(j?.id, o.id, 24); o.format = FORMATS[j?.format] ? j.format : '16:9'; o.change = ['main', 'drop', '4', '8', '16', '32', '64'].includes(j?.change) ? j.change : 'main';
  o.passage = { kind: Math.min(4, Math.max(0, Math.round(+j?.passage?.kind) || 0)), bars: Math.min(8, Math.max(.25, +j?.passage?.bars || 1)) }; o.made = +j?.made || o.made; o.touched = +j?.touched || o.touched;
  if (Array.isArray(j?.band) && j.band.length === 2 && j.band.every((x) => x >= 20 && x <= 20000) && j.band[0] < j.band[1]) o.band = j.band.map(Number);
  const list = (Array.isArray(j?.scenes) ? j.scenes : []).slice(0, 64).map((s) => {
    const c = scene(S(s?.name, 'scène')); c.id = S(s?.id, c.id, 24); c.bg = HEX.test(s?.bg) ? s.bg : s?.bg === '' ? '' : c.bg;
    c.layers = (Array.isArray(s?.layers) ? s.layers : []).slice(0, 40).map(cleanLayer).filter(Boolean);
    return c;
  });
  if (list.length) o.scenes = list; o.at = Math.min(o.scenes.length - 1, Math.max(0, Math.round(+j?.at) || 0)); return o;
}
// every picture some layers use, or a project
export const mediasIn = (layers) => [...new Set(layers.flatMap((l) => [l.media, l.cut, ...(l.more || [])]).filter(Boolean))];
export const mediasOf = (p) => mediasIn(p.scenes.flatMap((s) => s.layers));
