// The projects that come with the site, to look at, open and take apart. Every picture in them was made for it.
import { effect as fx, layer, project, scene } from './model.js';
import { wire } from './audio/wires.js';

// a layer with some of its settings changed: p the settings, w the wires, the rest as it is
const make = (type, base, { p = {}, w = {}, ...more } = {}) => { const l = layer(type, base); Object.assign(l.p, p); Object.assign(l.w, w); return Object.assign(l, more); };
const pic = (id, name, more) => make('image', { media: 'ex:' + id, name }, more);
const motif = (id, more) => make('motif', { motif: id }, more);
const word = (text, font, cols, more) => make('word', { text, font, cols, name: text }, more);
const all = (...list) => make('all', {}, { fx: list });
const show = (name, bg, ...layers) => Object.assign(scene(name, layers), { bg });
const INK = '#efe7e0', BLACK = '#0a0809', PAPER = '#efeae3', RED = '#d3232b';

const list = {
  paupiere: () => project('paupière', [
    show('paupière', BLACK, pic('visage', 'visage', { p: { taille: 1.12, y: -.04 }, w: { taille: wire('bass', 1.2) }, fx: [fx('fumee', { force: .35 }), fx('points', { taille: 2.6, densite: .95, contraste: 1.6 }), fx('fuite', { force: .35 }, { force: wire('bass', .7) }), fx('reperage', { nombre: 8 })] })),
    show('œil', BLACK, pic('oeil', 'œil', { p: { taille: 1.12 }, fx: [fx('fumee', { force: .3 }), fx('loupe', { force: .1, rayon: .55, x: -.03, y: .02 }, { force: wire('kick', .42) }), fx('points', { taille: 3 })] })),
    show('cheveux', BLACK, motif('cheveux')),
    show('barbelé', BLACK, pic('visage', 'visage', { p: { taille: 1.12, op: .55 }, fx: [fx('flou', { force: 10 }), fx('points', { taille: 3 })] }), motif('barbele', { p: { fond: false, trait: 1.8 } })),
    show('nuit', PAPER, word('nuit', 'Anton', ['#0d0a0b'], { p: { taille: 1.15 }, w: { taille: wire('kick', 1.22) }, fx: [fx('bords', { net: .3, force: 50, noir: 0 }), fx('fuite', { force: .8 })] }), all(fx('grain', { force: .3 }))),
  ]),
  clown: () => project('clown de 4 h', [
    show('affiche', '#f5edda', motif('rayons'), pic('clown', 'clown', { p: { taille: 1.12, y: -.12 }, w: { taille: wire('kick', 1.2) }, move: 5 }), all(fx('trame', { taille: 9 }), fx('aberration', { decalage: 3 }))),
    show('tunnel', '#2a0f38', motif('tunnel'), pic('clown', 'clown', { p: { taille: .84, y: -.18 }, w: { taille: wire('kick', 1.05) }, fx: [fx('tordre', { force: 0 }, { force: wire('bass', .5) }), fx('echo', { copies: 4 })] })),
    show('gelée', '#ff78a0', motif('bulles', { p: { fond: true } }), pic('clown', 'clown', { p: { taille: 1.05, y: -.08 }, move: 1, fx: [fx('vagues', { force: 16, taille: 300 }), fx('loupe', { force: .1, y: .05, rayon: .4 })] })),
    show('mandala', BLACK, pic('clown', 'clown', { p: { taille: 1.6 }, fx: [fx('kaleido', { branches: 8 }), fx('teinte', { tourne: 0, vitesse: .1 })] })),
  ]),
  chat: () => project('miaou', [
    show('miaou', '#ffd9e6', motif('degrade'), pic('chat', 'ronde', { repeat: 1, move: 4, p: { taille: .52, rn: 9, rv: .35, rc: false } }), pic('chat', 'chat', { p: { taille: .66, y: .12 }, w: { taille: wire('kick', .74) }, move: 1, fx: [fx('echo', { copies: 3, genre: 0 })] }), word('miaou', 'Bagel Fat One', ['#ff78a0'], { p: { taille: .62, y: -.74, contour: 16, danse: .4 }, w: { danse: wire('bass', 1), taille: wire('kick', .72) }, next: ['prrr', 'ksss', 'mrrraou'] })),
    show('pluie', '#8fd0ff', motif('rayons', { p: { n: 14 } }), pic('chat', 'pluie de chats', { repeat: 3, move: 6, p: { taille: 1.1, rn: 18, rv: 1, rd: true } })),
    show('bulles', '#1c1747', motif('bulles', { p: { forme: 2 } }), pic('chat', 'chat', { p: { taille: .8 }, move: 5, w: { taille: wire('kick', .95) } }), all(fx('kaleido', { branches: 6, zoom: 1.1 }))),
  ]),
  nuit: () => Object.assign(project('nuit', [
    show('nuit', PAPER, word('nu\nit', 'Anton', ['#0d0a0b'], { p: { taille: 1.3 }, fx: [fx('bords', { net: .25, force: 60, noir: 0 }, { net: wire('bass', .6) }), fx('fuite', { force: .9 })] }), all(fx('grain', { force: .34 }))),
    show('rouge', RED, pic('oeil', 'œil', { blend: 1, p: { taille: 1.5 }, fx: [fx('trame', { style: 1, taille: 8, cols: ['#0c0a0b', '#e5291f', '#ffcc19', '#171019', '#ffffff'] })] }), word('encore', 'Federo', [INK], { p: { y: -.78, taille: .8 }, next: ['encore', 'un peu', 'encore', 'reste'], w: { espace: wire('kick', .3) } })),
  ]), { format: '4:5' }),
  radio: () => project('radio', [
    show('radio', BLACK, pic('main', 'main', { p: { taille: 1.18, x: -.02 }, w: { rot: wire('slow', 6, { bars: 4 }) }, fx: [fx('fumee', { force: .35 }), fx('points', { taille: 2.6, densite: 1.5 }), fx('fils', { nombre: 14 })] })),
    show('froid', BLACK, pic('main', 'main', { p: { taille: 1.18 }, fx: [fx('degrade', { cols: ['#05060f', '#16347a', '#6fb6d8', '#f4fbff'] }), fx('halo', { force: 1 }), fx('decalage', { force: .06 })] })),
    show('rouge', BLACK, pic('main', 'main', { crop: [.27, 0, .73, 1], repeat: 5, p: { taille: 1.05 }, fx: [fx('encres', { cols: ['#16040a', RED, '#ffd9c9'] }), fx('trainees', {})] })),
  ]),
  ondes: () => Object.assign(project('ondes', [show('ondes', BLACK, motif('ondes')), show('fumée', BLACK, motif('fumee', { p: { force: 1.7, taille: 1.6 }, w: { force: wire('kick', 2) } })), show('lignes', BLACK, motif('lignes'))]), { format: '9:16' }),
  cheveux: () => project('cheveux', [
    show('cheveux', BLACK, motif('cheveux', { fx: [fx('points', { taille: 2.4 })] })),
    show('spectre', BLACK, motif('fumee', { p: { op: .6 } }), motif('spectre', { p: { forme: 2 } }), all(fx('trainees', { duree: .55 }))),
  ]),
  hypnose: () => Object.assign(project('hypnose', [
    show('hypnose', '#0f5f55', motif('formes')),
    show('œil', BLACK, pic('oeil', 'œil', { p: { taille: 1.7 }, fx: [fx('zoominfini', { genre: 1, ecart: .5 }), fx('degrade')] })),
    show('rayons', '#2a0f38', motif('rayons', { p: { cols: ['#ff5b45', '#2a0f38'], tord: 1.6 } }), all(fx('kaleido', { branches: 10 }))),
  ]), { format: '1:1' }),
};
// new ones each time: whoever opens one works on its own copy
export const examples = () => Object.entries(list).map(([k, f]) => Object.assign(f(), { id: 'ex-' + k, example: true }));
