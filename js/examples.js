// The projects that come with the site, to look at, open and take apart. Nothing but motifs and words, made by the page itself; one picture, the
// hand, made for it.
import { effect as fx, layer, project, scene } from './model.js';
import { wire } from './audio/wires.js';
import { tr } from './lang.js';

// a layer with some of its settings changed: p the settings, w the wires, the rest as it is
const make = (type, base, { p = {}, w = {}, ...more } = {}) => { const l = layer(type, base); Object.assign(l.p, p); Object.assign(l.w, w); return Object.assign(l, more); };
const pic = (id, name, more) => make('image', { media: 'ex:' + id, name: tr(name) }, more);
const motif = (id, more) => make('motif', { motif: id }, more);
const word = (text, font, cols, more) => make('word', { text, font, cols, name: text.replace(/\n/g, ' ') }, more);
const all = (...list) => make('all', {}, { fx: list });
const show = (name, bg, ...layers) => Object.assign(scene(tr(name), layers), { bg });
const INK = '#efe7e0', BLACK = '#0a0809', PAPER = '#efeae3', RED = '#d3232b', SKIN = ['#160a1c', '#46205a', '#8f4a74', '#c4a04a', '#efcdb8'];

const list = {
  blanche: () => project('nuit blanche', [
    show('nuit blanche', BLACK, motif('fumee', { p: { force: .8, op: .5 } }), word('nuit\nblanche', 'UnifrakturCook', [INK], { p: { taille: 1.4 }, w: { taille: wire('kick', 1.52) }, fx: [fx('fumee', { force: .5 })] }), all(fx('points', { taille: 2.4, densite: 1.7 }))),
    show('encore', PAPER, word('encore', 'Butcherman', ['#0d0a0b'], { p: { taille: 1.35 }, w: { taille: wire('kick', 1.48) }, fx: [fx('fuite', { force: 1 }), fx('fondre', { force: .25, taille: 60 })] }), all(fx('grain', { force: .35 }))),
    show('debout', PAPER, word('je suis\nencore\ndebout', 'Special Elite', ['#0d0a0b'], { p: { taille: 1.25 }, w: { espace: wire('kick', .16) }, fx: [fx('decalage', { force: .03, tranches: 30 })] }), all(fx('stopmotion', {}), fx('seuil', { niveau: .48, doux: .12, grain: .9 }))),
  ]),
  soir: () => project('ce soir', [
    show('ce soir', '#f5edda', motif('rayons', { p: { n: 16, tord: 1.2, cols: ['#ff5a5f', '#f5edda'] } }), word('ce\nsoir', 'Anton', ['#17407a'], { p: { taille: 1.35 }, w: { taille: wire('kick', 1.5) }, fx: [fx('echo', { copies: 3 })] }), all(fx('encres', { decalage: 8 }), fx('aberration', { decalage: 3 }, { decalage: wire('kick', 20) }))),
    show('spirale', '#0f5f55', motif('formes'), all(fx('trame', { taille: 7 }))),
    show('soleil', '#ffd23f', motif('formes', { p: { cotes: 9, n: 10, tourne: 6, ecart: .8, cols: [RED, '#ffd23f'] } }), all(fx('trame', { style: 1, taille: 12, cols: ['#0c61b2', '#e5291f', '#ffcc19', RED, '#ffd23f'] }))),
  ]),
  radio: () => project('radio', [
    show('radio', BLACK, pic('main', 'main', { p: { taille: 1.18, x: -.02 }, w: { rot: wire('slow', 6, { bars: 4 }) }, fx: [fx('fumee', { force: .35 }), fx('points', { taille: 2.6, densite: 1.5 }), fx('fils', { nombre: 14 })] })),
    show('froid', BLACK, pic('main', 'main', { p: { taille: 1.18 }, fx: [fx('degrade', { cols: ['#05060f', '#16347a', '#6fb6d8', '#f4fbff'] }), fx('halo', { force: 1 }), fx('decalage', { force: .06 })] })),
    show('rouge', BLACK, pic('main', 'main', { crop: [.27, 0, .73, 1], repeat: 5, p: { taille: 1.05 }, fx: [fx('encres', { cols: ['#16040a', RED, '#ffd9c9'] }), fx('trainees', {})] })),
  ]),
  barbele: () => project('barbelé', [
    show('barbelé', BLACK, motif('fumee', { p: { op: .7, force: 1.2 } }), motif('barbele', { p: { fond: false, trait: 2.2, n: 5 } }), all(fx('points', { taille: 2.4, densite: 1.6 }), fx('fuite', { force: .5 }))),
    show('papier', PAPER, motif('barbele', { p: { fond: false, trait: 3, n: 4, cols: ['#0d0a0b', PAPER, RED] } }), all(fx('fuite', { force: .9 }), fx('grain', { force: .34 }))),
  ]),
  bleu: () => project('un bleu', [
    show('un bleu', SKIN[4], motif('fumee', { p: { taille: .75, force: 1.7, grain: 0, cols: ['#000000', '#ffffff'] }, w: { force: wire('kick', 2) }, fx: [fx('flou', { force: 44 }, {})] }), all(fx('degrade', { cols: SKIN, contraste: 1.1 }, { glisse: wire('bass', .05) }), fx('grain', { force: .5, taille: 2 }))),
    show('fièvre', BLACK, motif('fumee', { p: { force: 1.5, taille: .8, grain: 0 }, w: { force: wire('kick', 2) } }), all(fx('chaleur', { contraste: 1.6 }), fx('flou', { force: 6 }), fx('tele', { lignes: .35, points: .2, courbe: 0 }))),
  ]),
  fond: () => project('ce qui fond', [
    show('ce qui fond', '#000000', motif('lignes', { p: { n: 30, force: 1.2, cols: [INK, BLACK] } }), all(fx('fondre', { force: .45, taille: 90 }), fx('grain', { force: .3 }))),
    show('rouge', RED, motif('rayons', { p: { n: 24, tord: 2, cols: [INK, RED] } }), all(fx('fondre', { force: .5, taille: 90 }), fx('grain', { force: .3 }))),
  ]),
  bisou: () => project('bisou', [
    show('bisou', '#ff78a0', motif('bulles', { p: { forme: 2, n: 3.2, taille: .8, cols: ['#ffc7dc', '#ffffff', '#c9c4ff', RED, '#ff78a0'] } }), word('bisou', 'Bagel Fat One', ['#ffffff'], { p: { taille: 1.35, contour: 20, danse: .4 }, ink: RED, w: { danse: wire('bass', 1), taille: wire('kick', 1.5) }, next: ['encore', 'smack', 'bisou'] }), all(fx('loupe', { force: .1 }))),
    show('fleurs', '#c9c4ff', motif('degrade'), motif('bulles', { p: { forme: 3, n: 4, taille: .9, fond: false, cols: ['#ffffff', '#ff78a0', '#ffd23f'] } }), all(fx('stopmotion', { images: 8, tremble: .15 }))),
    show('cœurs', '#1c1747', motif('bulles', { p: { forme: 2, n: 5 } }), all(fx('kaleido', { branches: 6, zoom: 1.1 }))),
  ]),
  ondes: () => Object.assign(project('ondes', [show('ondes', BLACK, motif('ondes')), show('fumée', BLACK, motif('fumee', { p: { force: 1.7, taille: 1.6 }, w: { force: wire('kick', 2) } })), show('lignes', BLACK, motif('lignes'))]), { format: '9:16' }),
  cheveux: () => project('cheveux', [
    show('cheveux', BLACK, motif('cheveux', { fx: [fx('points', { taille: 2.4 })] })),
    show('spectre', BLACK, motif('fumee', { p: { op: .6 } }), motif('spectre', { p: { forme: 2 } }), all(fx('trainees', { duree: .55 }))),
  ]),
  hypnose: () => Object.assign(project('hypnose', [
    show('hypnose', '#2a0f38', motif('tunnel', { p: { n: 10 } }), all(fx('kaleido', { branches: 8 }))),
    show('rayons', '#2a0f38', motif('rayons', { p: { cols: ['#ff5b45', '#2a0f38'], tord: 1.6 } }), all(fx('kaleido', { branches: 10 }))),
    show('lettres', BLACK, motif('tunnel', { p: { n: 10, prof: 3 } }), all(fx('lettres', { couleur: false, taille: 26, cols: ['#7dffcf', '#00140d'] }), fx('halo', { force: .9, taille: 26, seuil: .25 }))),
  ]), { format: '1:1' }),
};
// new ones each time: whoever opens one works on its own copy
export const examples = () => Object.entries(list).map(([k, f]) => { const p = f(); return Object.assign(p, { id: 'ex-' + k, name: tr(p.name), example: true }); });
