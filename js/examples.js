// The projects that come with the site, to look at, open and take apart: motifs and words made by the page itself, and pictures from a museum
// (musee.js), all in the public domain.
import { effect as fx, layer, project, scene } from './model.js';
import { wire } from './audio/wires.js';
import { MUSEUM } from './musee.js';
import { tr } from './lang.js';

// a layer with some of its settings changed: p the settings, w the wires, the rest as it is
const make = (type, base, { p = {}, w = {}, ...more } = {}) => { const l = layer(type, base); Object.assign(l.p, p); Object.assign(l.w, w); return Object.assign(l, more); };
const old = (id, more) => make('image', { media: 'ex:musee/' + id, name: tr(MUSEUM.find((m) => m.id === 'musee/' + id).name) }, more);
const motif = (id, more) => make('motif', { motif: id }, more);
const word = (text, font, cols, more) => make('word', { text, font, cols, name: text.replace(/\n/g, ' ') }, more);
const all = (...list) => make('all', {}, { fx: list });
const show = (name, bg, ...layers) => Object.assign(scene(tr(name), layers), { bg });
const INK = '#efe7e0', BLACK = '#0a0809', PAPER = '#efeae3', RED = '#d3232b', SKIN = ['#160a1c', '#46205a', '#8f4a74', '#c4a04a', '#efcdb8'];

const list = {
  memento: () => project('memento mori', [
    show('memento mori', BLACK, motif('fumee', { p: { force: 1.1, op: .55 } }), old('squelette', { p: { taille: .99 }, w: { rot: wire('kick', 1.6), taille: wire('kick', 1.04) }, fx: [fx('fumee', { force: .3 })] }), all(fx('points', { taille: 2.2, densite: 1.6 }))),
    show('rouge', RED, old('squelette', { p: { taille: 1.9, x: -.62, y: .42 }, w: { x: wire('slow', -.42, { bars: 8 }) }, fx: [fx('decalage', { force: .02, tranches: 26 }, { force: wire('kick', .35) })] }), all(fx('seuil', { niveau: .46, doux: .1, grain: .5, cols: ['#c81f28', '#f7ece4'] }, { niveau: wire('kick', .36) }))),
    show('ils dansent', PAPER, old('squelette', { p: { taille: 1.7, re: .75, rv: .4, lum: -.1 }, repeat: 4, move: 5, blend: 2 }), all(fx('fuite', { force: .7 }), fx('grain', { force: .34 }))),
  ]),
  soir: () => project('ce soir', [
    show('ce soir', '#f5edda', motif('rayons', { p: { n: 16, tord: 1.2, cols: ['#ff5a5f', '#f5edda'] } }), word('ce\nsoir', 'Anton', ['#17407a'], { p: { taille: 1.35 }, w: { taille: wire('kick', 1.5) }, fx: [fx('echo', { copies: 3 })] }), all(fx('encres', { decalage: 8 }), fx('aberration', { decalage: 3 }, { decalage: wire('kick', 20) }))),
    show('spirale', '#0f5f55', motif('formes'), all(fx('trame', { taille: 7 }))),
    show('soleil', '#ffd23f', motif('formes', { p: { cotes: 9, n: 10, tourne: 6, ecart: .8, cols: [RED, '#ffd23f'] } }), all(fx('trame', { style: 1, taille: 12, cols: ['#0c61b2', '#e5291f', '#ffcc19', RED, '#ffd23f'] }))),
  ]),
  // for the trap mode: the kick sends waves, the 808 carries them
  basses: () => project('basses', [
    show('808', BLACK, motif('lignes', { p: { n: 34, force: .5, noir: .3 }, w: { force: wire('bass', 1.1) } }), word('808', 'UnifrakturCook', [INK], { p: { taille: 2.1 }, blend: 6, w: { taille: wire('bass', 2.2) } }), all(fx('ondule', { taille: 240, force: 62, reflet: .45 }), fx('grain', { force: .34 }))),
    show('linceul', BLACK, old('squelette', { p: { taille: 1.12 }, fx: [fx('contraste', { contraste: 1.25, saturation: 0 }, {}), fx('ondule', { depart: 1, taille: 420, force: 84, houle: 10, reflet: .7, duree: 1.8 }, { coup: wire('kick', 1), houle: wire('bass', 56) })] }), all(fx('grain', { force: .34 }, { force: wire('clap', .8) }))),
    show('rouge profond', BLACK, old('regard', { p: { taille: 1.75, y: .36 }, fx: [fx('ondule', { depart: 3, taille: 300, force: 50 })] }), all(fx('encres', { decalage: 5, grain: .8, contraste: 1.35, cols: ['#0d0a0b', RED, INK] }, { decalage: wire('clap', 26) }))),
  ]),
  chaines: () => project('chaînes', [
    show('chaînes', BLACK, old('chaines', { crop: [0, .02, 1, .77], repeat: 5, p: { taille: 1.04 }, w: { y: wire('kick', .05), rot: wire('bass', 1.2) }, fx: [fx('contraste', { contraste: 1.1, lumiere: .06, saturation: 0 }, {}), fx('tramage', { taille: 5, niveaux: 5, contraste: 1.25 }, { taille: wire('kick', 11), lumiere: wire('kick', .12) })] })),
    show('en rang', BLACK, motif('chaines', { p: { n: 6 } })),
    show('barbelé', BLACK, motif('fumee', { p: { op: .7, force: 1.2 } }), motif('barbele', { p: { fond: false, trait: 2.6 } })),
  ]),
  danse: () => project('danse des morts', [
    show('danse des morts', PAPER, old('danse', { p: { taille: 1.08 }, fx: [fx('stopmotion', { images: 8, tremble: .2 }), fx('decalage', { force: .015, tranches: 9 }, { force: wire('kick', .16) })] })),
    show('nuit', BLACK, old('danse', { p: { taille: 1.08 }, fx: [fx('contraste', { contraste: 1.6, saturation: 0 }, {}), fx('negatif', {}, {}), fx('fumee', { force: .4 }), fx('points', { taille: 2.2, densite: 1.5 })] })),
    show('affiche', PAPER, old('danse', { p: { taille: 1.08 }, fx: [fx('encres', { decalage: 9, contraste: 1.6, cols: ['#17407a', '#ff5a5f', '#f5edda'] })] })),
  ]),
  radio: () => project('radiographie', [
    show('radiographie', BLACK, motif('fumee', { p: { op: .35 } }), old('grenouille', { p: { taille: 1.12, x: .28 }, move: 5 }), old('grenouille-2', { p: { taille: 1.12, x: -.3 }, move: 5, w: { taille: wire('kick', 1.2) } }), all(fx('points', { taille: 2.2, densite: 1.7 }), fx('fils', { nombre: 12 }))),
    show('froid', '#04060f', old('grenouille-2', { p: { taille: 1.35, rot: 90 }, w: { rot: wire('bass', 80) } }), all(fx('degrade', { cols: ['#05060f', '#16347a', '#6fb6d8', '#f4fbff'] }), fx('halo', { force: 1 }), fx('trainees', { duree: .5 }))),
    show('ronde', BLACK, old('grenouille', { repeat: 1, p: { taille: 1.05, rn: 9, re: .55, rd: true, rc: false, rv: .5 }, w: { re: wire('kick', .72) } }), all(fx('encres', { cols: ['#16040a', RED, '#ffd9c9'] }))),
  ]),
  bisou: () => project('bisou', [
    show('bisou', '#ff78a0', motif('bulles', { p: { forme: 2, n: 3.2, taille: .8, cols: ['#ffc7dc', '#ffffff', '#c9c4ff', RED, '#ff78a0'] } }), word('bisou', 'Bagel Fat One', ['#ffffff'], { p: { taille: 1.35, contour: 20, danse: .4 }, ink: RED, w: { danse: wire('bass', 1), taille: wire('kick', 1.5) }, next: ['encore', 'smack', 'bisou'] }), all(fx('loupe', { force: .1 }))),
    show('fleurs', '#c9c4ff', motif('degrade'), motif('bulles', { p: { forme: 3, n: 4, taille: .9, fond: false, cols: ['#ffffff', '#ff78a0', '#ffd23f'] } }), all(fx('stopmotion', { images: 8, tremble: .15 }))),
    show('cœurs', '#1c1747', motif('bulles', { p: { forme: 2, n: 5 } }), all(fx('kaleido', { branches: 6, zoom: 1.1 }))),
  ]),
  orage: () => project('orage', [
    show('orage', BLACK, old('tolede', { p: { taille: 1.12, con: 1.25 }, w: { x: wire('slow', .08, { bars: 16 }) }, fx: [fx('vagues', { force: 5, taille: 420, vitesse: .4 }, { force: wire('bass', 34) }), fx('contraste', { contraste: 1.1, saturation: 1.15 }, { contraste: wire('kick', 1.9), lumiere: wire('clap', .3) })] }), all(fx('grain', { force: .3 }))),
    show('éclairs', BLACK, old('tolede', { p: { taille: 1.12, con: 1.5 }, fx: [fx('contours', { force: 2.2, epaisseur: 1.4, cols: ['#cfe4ff', '#05070d'] }), fx('halo', { force: .9, taille: 40 })] })),
  ]),
  blanche: () => project('nuit blanche', [
    show('nuit blanche', BLACK, motif('fumee', { p: { force: .8, op: .5 } }), word('nuit\nblanche', 'UnifrakturCook', [INK], { p: { taille: 1.4 }, w: { taille: wire('kick', 1.52) }, fx: [fx('fumee', { force: .5 })] }), all(fx('points', { taille: 2.4, densite: 1.7 }))),
    show('encore', PAPER, word('encore', 'Butcherman', ['#0d0a0b'], { p: { taille: 1.35 }, w: { taille: wire('kick', 1.48) }, fx: [fx('fuite', { force: 1 }), fx('fondre', { force: .25, taille: 60 })] }), all(fx('grain', { force: .35 }))),
    show('debout', PAPER, word('je suis\nencore\ndebout', 'Special Elite', ['#0d0a0b'], { p: { taille: 1.25 }, w: { espace: wire('kick', .16) }, fx: [fx('decalage', { force: .03, tranches: 30 })] }), all(fx('stopmotion', {}), fx('seuil', { niveau: .48, doux: .12, grain: .9 }))),
  ]),
  parade: () => project('parade', [
    show('parade', BLACK, old('parade', { p: { taille: 1.05, sat: 1.7, con: 1.35 }, fx: [fx('eparpiller', { force: .12, taille: 5 }, { force: wire('kick', .6) }), fx('trainees', { duree: .45 })] })),
    show('lampions', BLACK, old('parade', { p: { taille: 1.05, sat: 1.6, con: 1.4, lum: .14 }, fx: [fx('carreaux', { taille: 15, forme: 1 }, { taille: wire('kick', 34) }), fx('halo', { force: .6, taille: 40, seuil: .5 })] })),
  ]),
  regard: () => project('regard', [
    show('regard', BLACK, motif('fumee', { p: { op: .5 } }), old('regard', { p: { taille: 1.75, y: .36 }, w: { taille: wire('kick', 1.86), rot: wire('bass', 3) } }), all(fx('reperage', { nombre: 7 }), fx('grain', { force: .3 }))),
    show('partout', BLACK, old('regard', { crop: [.1, .56, .43, .78], repeat: 2, p: { taille: 1.2, re: .9, rv: .4 }, move: 3 }), all(fx('encres', { cols: ['#12060a', RED, '#ffe7dc'] }))),
  ]),
  bougie: () => project('bougies', [
    show('bougies', BLACK, old('madeleine', { p: { taille: 1.06, con: 1.15 }, w: { lum: wire('kick', .1) }, fx: [fx('halo', { force: .5, taille: 110, seuil: .45, teinter: true, cols: ['#ff9a3d'] }, { force: wire('kick', 1.7) })] }), motif('fumee', { p: { fond: false, op: .35, taille: .8 }, blend: 1 }), all(fx('grain', { force: .32 }))),
    show('flammes', BLACK, old('madeleine', { crop: [.56, .43, .935, 1], p: { taille: 1.45, con: 1.2, y: .1 }, w: { taille: wire('kick', 1.53) }, fx: [fx('fumee', { force: .7, quoi: 0 }), fx('degrade', { cols: ['#120406', '#8e1220', '#f08a3c', '#fff0c9'], contraste: 1.25 }), fx('halo', { force: .8, taille: 60 })] })),
  ]),
  bleu: () => project('un bleu', [
    show('un bleu', SKIN[4], motif('fumee', { p: { taille: .75, force: 1.7, grain: 0, cols: ['#000000', '#ffffff'] }, w: { force: wire('kick', 2) }, fx: [fx('flou', { force: 44 }, {})] }), all(fx('degrade', { cols: SKIN, contraste: 1.1 }, { glisse: wire('bass', .05) }), fx('grain', { force: .5, taille: 2 }))),
    show('fièvre', BLACK, motif('fumee', { p: { force: 1.5, taille: .8, grain: 0 }, w: { force: wire('kick', 2) } }), all(fx('chaleur', { contraste: 1.6 }), fx('flou', { force: 6 }), fx('tele', { lignes: .35, points: .2, courbe: 0 }))),
  ]),
};
// new ones each time: whoever opens one works on its own copy
export const examples = () => Object.entries(list).map(([k, f]) => { const p = f(); return Object.assign(p, { id: 'ex-' + k, name: tr(p.name), example: true }); });
