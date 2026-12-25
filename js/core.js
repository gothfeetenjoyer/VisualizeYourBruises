// The one of each: pictures, ear, wires, engine, thumbnails, the big view.
import { Listener } from './audio/listen.js';
import { Wires } from './audio/wires.js';
import { Engine, View } from './gfx/engine.js';
import { Thumbs } from './gfx/thumbs.js';
import { FORMATS } from './model.js';
import { Media } from './media.js';
import { kept } from './store.js';
import { S } from './state.js';

export const canvas = document.getElementById('screen');
export const media = new Media(), ear = new Listener(), wires = new Wires();
export const engine = new Engine(canvas, wires, media), thumbs = new Thumbs(engine), view = new View(1280, 720);
engine.calm = kept('doux', true); view.main = true;
export const aspect = (p = S.project) => FORMATS[p?.format] || 16 / 9;

canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
canvas.addEventListener('webglcontextrestored', () => { engine.start(); for (const v of [view, ...[...thumbs.list].map((i) => i.view)]) v.mem.clear(); });

// a layer with its effects, on nothing: for its small picture
export const layerPicture = (l, fx = l.fx) => (v) => (l.type === 'all' ? null : engine.chain(v, fx, engine.layer(v, l, v.w / v.h)));
export const scenePicture = (sc) => (v) => engine.scene(v, sc, v.w / v.h);
// what a layer shows, whether bright or dark: effects start differently on one and the other
export function toneOf(l) {
  if (!l) return ''; if (l.type === 'word') return ''; if (l.type === 'motif') return ['degrade', 'rayons'].includes(l.motif) ? 'bright' : 'dark';
  const r = media.get(l.media); return !r || r.lum === undefined ? '' : r.lum > .56 ? 'bright' : r.lum < .36 ? 'dark' : '';
}
