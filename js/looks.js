// The presets. A look is a chain of effects, ready made; a variant is one effect set another way.
import { wire } from './audio/wires.js';
import { effect } from './model.js';

const kick = (to, more) => wire('kick', to, more), bass = (to, more) => wire('bass', to, more), voice = (to, more) => wire('voice', to, more), air = (to, more) => wire('air', to, more), slow = (to, bars = 4) => wire('slow', to, { bars }), drop = (to) => wire('drop', to), clap = (to, more) => wire('clap', to, more);

export const PALETTES = [
  ['os et encre', '#efe7e0', '#0a0809', '#8e1220', '#aea39d', '#3a2a2c'], ['sang', '#0c0506', '#5a0a12', '#d3232b', '#ff7a70', '#f7e9e4'], ['peau', '#2b1418', '#7d4a4a', '#cf9a86', '#f1d3c2', '#fff5ec'], ['ecchymose', '#120914', '#43204f', '#7b3f6b', '#b98a4e', '#e8dfb0'],
  ['nuit', '#060816', '#1b2fbf', '#5e7bff', '#c9d4ff', '#ffffff'], ['acide', '#14062b', '#7a1fa2', '#ff5f6d', '#ffe29a', '#c6ff00'], ['bonbon', '#ff78a0', '#ffc7dc', '#c9c4ff', '#bfeee0', '#fff3c9'], ['cirque', '#f7a823', '#d3232b', '#17407a', '#fff0cf', '#171019'],
  ['forêt', '#06130e', '#0f5f55', '#5fae6a', '#d9e8a0', '#f2c230'], ['minitel', '#00140d', '#00593c', '#00c07f', '#7dffcf', '#f2fff9'], ['gris', '#0a0a0a', '#3b3b3b', '#7a7a7a', '#bdbdbd', '#f5f5f5'],
];

export const FAMS = ['ondulé', 'éthéré', 'imprimé', 'écran', 'psyché', 'mignon', 'mouvement'];
export const LOOKS = [];
const NB = { saturation: 0, contraste: 1.25 }; // black and white
const look = (fam, id, name, ...fx) => LOOKS.push({ id, fam, name, make: (tone) => fx.map(([type, p = {}, w = null]) => effect(type, typeof p === 'function' ? p(tone) : p, w, tone)) });

// made for the trap mode: the kick sends waves, the 808 carries them
look('ondulé', 'houle', 'houle', ['ondule', {}, null], ['grain', { force: .24 }, {}]);
look('ondulé', 'membrane', 'membrane', ['ondule', { taille: 170, force: 34, houle: 0, duree: .9, vitesse: 1.5, reflet: .5 }, { coup: kick(1), houle: bass(12) }], ['camera', { force: 0, zoom: 1.02, flou: .3 }, { zoom: bass(1.1) }], ['points', { taille: 2.4, densite: 1.5 }, {}]);
look('ondulé', 'drap', 'drap mouillé', ['contraste', { ...NB, contraste: 1.2 }, {}], ['ondule', { depart: 1, taille: 420, force: 80, houle: 10, reflet: .7, duree: 1.8 }, { coup: kick(1), houle: bass(56) }], ['grain', { force: .3 }, {}]);
look('ondulé', 'sirop', 'sirop', ['ondule', { taille: 620, force: 60, houle: 14, vitesse: .45, duree: 3, reflet: .15 }, { coup: kick(1), houle: bass(70) }], ['trainees', { duree: .7, zoom: 1.003, dy: -1 }, { zoom: bass(1.014) }], ['degrade', { contraste: 1.5, cols: ['#07040d', '#2c1548', '#8f4a94', '#f0cfe4'] }, {}], ['grain', { force: .3 }, {}]);
look('ondulé', 'grave', 'très grave', ['contraste', { ...NB, contraste: 1.3 }, {}], ['ondule', { depart: 3, taille: 240, force: 50, houle: 4, reflet: .4 }, { coup: kick(1), houle: bass(30) }], ['echo', { copies: 2, ecart: .08, dy: 0, dx: 10, fondu: .5 }, { dx: bass(46) }], ['bords', { force: 24, net: .62, noir: .6 }, { net: kick(.95) }]);
look('ondulé', 'tirage', 'tirage qui gondole', ['ondule', { depart: 2, taille: 360, force: 40, houle: 6, reflet: .25 }, { coup: kick(1), houle: bass(36) }], ['encres', { decalage: 5, grain: .8, contraste: 1.35, cols: ['#0d0a0b', '#d3232b', '#efe7e0'] }, { decalage: clap(26) }]);

look('éthéré', 'peau', 'peau de grain', ['points', { taille: 2.6, densite: 1.35, tremble: .3 }, { densite: kick(2.3) }], ['halo', { force: .5, taille: 90, seuil: .3 }, { force: kick(1.3) }]);
look('éthéré', 'fantome', 'fantôme', ['contraste', { ...NB, contraste: 1.1 }, {}], ['fumee', { force: .75, monte: .5, duree: .85 }, { force: kick(1), tourne: bass(1.7) }], ['bords', { force: 60, net: .3, noir: .55 }, { net: kick(.62) }], ['grain', { force: .3 }, {}]);
look('éthéré', 'fond', 'ce qui fond', ['contraste', { ...NB, contraste: 1.15 }, {}], ['fondre', { force: .36, taille: 110, depuis: .25, vitesse: .3 }, { force: bass(.8) }], ['points', { taille: 2.2, densite: 1.6 }, {}]);
look('éthéré', 'sang', 'sang', ['contraste', NB, {}], ['fuite', { force: .85, etendue: 46, nuage: .7, vitesse: .35 }, { force: kick(1.0), etendue: bass(80) }], ['grain', { force: .34 }, { force: kick(.55) }]);
look('éthéré', 'radio', 'radiographie', ['contraste', { ...NB, contraste: 1.35 }, {}], ['negatif', {}, {}], ['teinte', { tourne: .0, saturation: 1 }, {}], ['encres', { decalage: 2, contraste: 1.1, grain: .7, cols: ['#0a1018', '#274052', '#dfeef2'] }, { decalage: kick(12) }], ['halo', { force: .7, taille: 80, seuil: .4 }, { force: kick(1.6) }]);
look('éthéré', 'surveille', 'sous surveillance', ['points', { taille: 2.4, densite: 1.5 }, { densite: kick(2.2) }], ['reperage', { nombre: 9, taille: 1, fils: .5, trait: 1.8, vie: 1.4 }, { taille: bass(1.45), fils: kick(1), hesite: air(.7) }]);
look('éthéré', 'eau', 'sous l’eau', ['vagues', { force: 14, taille: 340, vitesse: .5 }, { force: bass(46) }], ['flou', { force: 5 }, { force: kick(20) }], ['aberration', { decalage: 8, genre: 1, etale: .7 }, { decalage: kick(26) }], ['grain', { force: .22 }, {}]);
look('éthéré', 'tache', 'tache d’encre', ['contraste', { ...NB, contraste: 1.5 }, {}], ['kaleido', { branches: 2, vitesse: 0, tourne: 90, zoom: 1.1 }, { zoom: kick(1.3), x: slow(.35, 8) }], ['vagues', { force: 10, taille: 220, vitesse: .4 }, { force: bass(40) }], ['seuil', { niveau: .42, doux: .1, grain: .5 }, { niveau: kick(.3) }]);
look('éthéré', 'poussiere', 'poussière', ['eparpiller', { force: .22, taille: 2, nuage: .75, vitesse: 2.4 }, { force: kick(.72) }], ['trainees', { duree: .55, zoom: 1.002, dy: 2 }, { zoom: kick(1.012) }], ['contraste', { saturation: .25, contraste: 1.2 }, {}]);
look('éthéré', 'nerf', 'à vif', ['contraste', { ...NB, contraste: 1.3 }, {}], ['contours', { force: 1.8, epaisseur: 1.4, fond: .35, seuil: .08 }, { force: kick(4) }], ['trainees', { duree: .5, zoom: 1.002, dy: 0 }, { zoom: kick(1.02) }], ['fils', { nombre: 11, fils: .5, trait: 1.4 }, { fils: bass(1) }]);

look('imprimé', 'journal', 'journal', ['trame', { style: 1, taille: 8, encre: 1.05, angle: 20, cols: ['#0c61b2', '#e5291f', '#ffcc19', '#1a1412', '#efe6d4'] }, { taille: kick(13) }], ['stopmotion', { images: 8, tremble: .15, ligne: .2 }, { tremble: kick(.6) }]);
look('imprimé', 'affiche', 'affiche', ['contraste', { contraste: 1.25, saturation: 1.4 }, {}], ['trame', { taille: 10, encre: 1.05, decalage: 4 }, { taille: kick(16), decalage: bass(12) }]);
look('imprimé', 'riso', 'risographie', ['encres', { decalage: 6, grain: .7, contraste: 1.3 }, { decalage: kick(26) }]);
look('imprimé', 'rouge', 'encre rouge', ['encres', { decalage: 5, grain: .8, contraste: 1.4, cols: ['#0d0a0b', '#d3232b', '#efe7e0'] }, { decalage: kick(30) }]);
look('imprimé', 'copie', 'photocopie', ['contraste', { ...NB, contraste: 1.4 }, {}], ['seuil', { niveau: .48, doux: .12, grain: .9 }, { niveau: kick(.32) }], ['stopmotion', { images: 9, tremble: .25, ligne: .3 }, {}]);
look('imprimé', 'gravure', 'gravure', ['trame', { style: 2, taille: 7, encre: 1.1, angle: 35, cols: ['#0c61b2', '#e5291f', '#ffcc19', '#1d1716', '#ece4d8'] }, { angle: slow(60, 8), encre: kick(1.35) }]);

look('écran', 'tele', 'vieille télé', ['tele', { lignes: .7, points: .6, courbe: .45, halo: .45 }, { halo: kick(1), saute: drop(.9) }], ['vhs', { decroche: .15, bave: .35, bruit: .25 }, { decroche: kick(.6) }]);
look('écran', 'cassette', 'cassette', ['vhs', { decroche: .3, bave: .7, bruit: .35 }, { decroche: kick(1) }], ['trainees', { duree: .45, zoom: 1, dx: 3, dy: 0 }, {}]);
look('écran', 'bug', 'bug', ['glitch', { force: .22, taille: 70, couleurs: .6 }, { force: kick(.95) }], ['decalage', { force: .02, tranches: 28 }, { force: clap(.5) }]);
look('écran', 'minitel', 'minitel', ['lettres', { taille: 18, couleur: false, contraste: 1.4, cols: ['#7dffcf', '#00140d'] }, { lumiere: kick(.28) }], ['halo', { force: .9, taille: 26, seuil: .25 }, { force: kick(2) }], ['tele', { lignes: .4, points: 0, courbe: .3, halo: .2 }, {}]);
look('écran', 'thermique', 'caméra thermique', ['chaleur', {}, { glisse: bass(.24) }], ['flou', { force: 5 }, {}], ['tele', { lignes: .35, points: .2, courbe: 0, halo: .3 }, { halo: kick(.9) }]);
look('écran', 'pixel', 'gros pixels', ['tramage', { taille: 6, niveaux: 3, couleur: true, contraste: 1.3 }, { taille: kick(16) }]);

look('psyché', 'mandala', 'mandala', ['kaleido', { branches: 8, vitesse: .25 }, { zoom: kick(1.4) }], ['teinte', { tourne: 0, arc: .5, saturation: 1.5, vitesse: .15 }, { tourne: bass(.3) }]);
look('psyché', 'acide', 'acide', ['degrade', { contraste: 1.3, cols: ['#14062b', '#7a1fa2', '#ff5f6d', '#ffe29a', '#c6ff00'] }, { glisse: bass(.4) }], ['vagues', { force: 24, vitesse: 1 }, { force: kick(80) }]);
look('psyché', 'neon', 'néon', ['contours', { force: 2.4, epaisseur: 2.2 }, { force: kick(5) }], ['teinte', { tourne: 0, arc: 1, saturation: 2, vitesse: .3 }, {}], ['encres', { grain: 0, decalage: 0 }, {}]);
look('psyché', 'hypnose', 'hypnose', ['zoominfini', { vitesse: .5, tourne: 14 }, { vitesse: kick(2.2) }], ['tordre', { force: .15, rayon: 1.1 }, { force: slow(-.15, 4) }]);
look('psyché', 'vivant', 'vivant', ['cellules', { taille: 9, contraste: 1.7 }, { vie: kick(1), lumiere: bass(.18) }], ['halo', { force: .5, taille: 30, seuil: .4 }, { force: kick(1.5) }]);

look('mignon', 'gelee', 'gelée', ['loupe', { force: .16, rayon: .8, bord: 0 }, { force: kick(.6) }], ['vagues', { force: 5, taille: 300, vitesse: 1.4 }, { force: bass(20) }]);
look('mignon', 'savon', 'bulle de savon', ['loupe', { force: .35, rayon: .9, bord: .7 }, { force: kick(.7) }], ['teinte', { tourne: 0, arc: .3, saturation: 1.2, vitesse: .1 }, {}], ['halo', { force: .4, taille: 50, seuil: .5 }, { force: kick(1) }]);
look('mignon', 'crayon', 'dessin animé', ['stopmotion', { images: 7, tremble: .25, ligne: .8, poses: .8 }, { tremble: kick(1) }], ['contours', { force: 1.6, epaisseur: 3, fond: 1, seuil: .3, cols: ['#171019', '#fff6ea'] }, {}]);
look('mignon', 'perles', 'perles', ['carreaux', { taille: 22, forme: 1, ecart: .08 }, { taille: kick(34) }]);
look('mignon', 'photomaton', 'pastel', ['degrade', { contraste: .9, cols: ['#ff78a0', '#ffb5cf', '#c9c4ff', '#bfeee0', '#fff3c9'] }, { glisse: bass(.12) }], ['grain', { force: .18 }, {}]);

look('mouvement', 'coup', 'coup de kick', ['camera', { force: .15, secousse: 0, zoom: 1.03 }, { secousse: kick(.8), zoom: kick(1.16) }], ['aberration', { decalage: 0, genre: 1 }, { decalage: kick(40) }]);
look('mouvement', 'coma', 'traînes', ['trainees', { duree: .75, zoom: 1.006, dy: 1 }, { zoom: kick(1.03) }]);
look('mouvement', 'pluie', 'pluie de pixels', ['coulures', { longueur: .75, seuil: .5 }, { vitesse: kick(4) }]);
look('mouvement', 'camera', 'caméra à la main', ['camera', { force: .55, vitesse: .9, zoom: 1.1 }, { secousse: kick(.35) }], ['bords', { force: 30, net: .55, noir: .3 }, {}]);
look('mouvement', 'triple', 'vision triple', ['echo', { copies: 2, ecart: .1, dx: 48, dy: 0, fondu: .42 }, { dx: kick(150), dy: slow(40, 2) }], ['aberration', { decalage: 5, etale: 0 }, { decalage: kick(22) }]);

/* ---------- one effect, set another way ---------- */
export const VARIANTS = {
  contraste: [['noir et blanc', { saturation: 0, contraste: 1.4 }], ['délavé', { contraste: .7, lumiere: .08, saturation: .5 }, { lumiere: kick(.25) }], ['brûlé', { contraste: 2.2, saturation: 1.6 }, { contraste: kick(3) }]],
  teinte: [['arc-en-ciel', { tourne: 0, arc: 1, saturation: 1.4, vitesse: .3 }, {}], ['tourne sans fin', { vitesse: .5 }, {}], ['un cran par kick', { tourne: 0 }, { tourne: wire('chance', 1) }]],
  degrade: [['sang', { cols: ['#0c0506', '#5a0a12', '#d3232b', '#ff7a70', '#f7e9e4'] }], ['ecchymose', { cols: ['#120914', '#43204f', '#7b3f6b', '#b98a4e', '#e8dfb0'] }], ['nuit', { cols: ['#060816', '#1b2fbf', '#5e7bff', '#c9d4ff'] }], ['bonbon', { cols: ['#ff78a0', '#ffc7dc', '#c9c4ff', '#bfeee0'], contraste: .9 }]],
  encres: [['rouge et noir', { cols: ['#0d0a0b', '#d3232b', '#efe7e0'], grain: .8 }], ['vert et rose', { cols: ['#0f5f55', '#ff78a0', '#fff6ea'] }], ['sans grain', { grain: 0 }]],
  negatif: [['au kick', { force: 0 }, { force: kick(1, { every: 2 }) }], ['solarisé', { seuil: .5 }, { seuil: bass(.2) }]],
  seuil: [['encre rouge', { cols: ['#120608', '#d3232b'] }], ['papier', { cols: ['#efe8e0', '#0d0a0b'] }], ['découpe', { vide: true, doux: .02, grain: 0 }], ['brume', { doux: .35, grain: .8 }]],
  chaleur: [['fièvre', { contraste: 1.6, glisse: .1 }, { glisse: kick(.4) }], ['eau qui bout', { ondes: .8 }]],
  grain: [['pellicule', { force: .22, taille: 1.4, images: 24 }, {}], ['neige', { force: .8, taille: 3 }], ['couleur', { couleur: 1, force: .4 }]],
  points: [['fins', { taille: 1.8, densite: 1.6 }], ['gros', { taille: 9, densite: 1.1, tremble: .4 }], ['couleur', { couleur: true, taille: 4, densite: 1.6 }], ['rouge', { cols: ['#ff5a4e', '#0c0506'] }], ['sur papier', { cols: ['#140f10', '#ece4da'], contraste: 1.1 }]],
  trame: [['journal', { style: 1, taille: 8 }], ['lignes', { style: 2, taille: 8, angle: 35 }], ['très gros', { taille: 34 }, { taille: kick(52) }], ['décalée', { decalage: 14 }, { decalage: kick(24) }]],
  tramage: [['couleur', { couleur: true, niveaux: 3 }], ['console', { taille: 7, cols: ['#0f380f', '#9bbc0f'] }], ['rouge', { cols: ['#120608', '#ff5a4e'] }], ['minuscule', { taille: 2 }]],
  lettres: [['minitel', { couleur: false, cols: ['#7dffcf', '#00140d'], taille: 16 }], ['mots doux', { mots: ' ♡', taille: 26 }], ['chiffres', { mots: ' 1234567890', taille: 18 }], ['machine', { couleur: false, cols: ['#1a1412', '#ece4da'], mots: '@%#o+:. ', taille: 18 }]],
  contours: [['à l’encre', { cols: ['#120d0e', '#efe8e0'], force: 2.2 }], ['sur l’image', { fond: 1, cols: ['#d3232b', '#0c0a0b'] }], ['épais', { epaisseur: 6, force: 2.4 }]],
  relief: [['plâtre', { gris: 1, force: 1.6 }], ['métal', { gris: .6, force: 3, taille: 4 }], ['lumière qui tourne', { gris: .5 }, { angle: slow(360, 2) }]],
  tele: [['plate', { courbe: 0 }], ['cassée', { saute: .5, halo: .6 }], ['tout près', { points: 1, lignes: 1 }]],
  vhs: [['usée', { decroche: .8, bruit: .7, bave: .8 }], ['propre', { decroche: .08, bruit: .12, bave: .6 }, {}]],
  cellules: [['corail', { cols: ['#2a0a12', '#ff7a70'] }], ['couleur', { couleur: true }], ['larges', { taille: 26 }], ['calmes', { vie: 0 }, { lumiere: bass(.1) }]],
  vagues: [['huile', { taille: 420, force: 46, vitesse: .4 }], ['frisson', { taille: 60, force: 5, vitesse: 3 }, { force: kick(24) }], ['drapeau', { sens: 0, taille: 520, force: 30 }]],
  ondule: [['ronds dans l’eau', { taille: 130, force: 22, duree: 2.2, houle: 0 }, { coup: kick(1) }], ['grande houle', { force: 0, houle: 12, taille: 700, vitesse: .6 }, { houle: bass(90) }], ['fouet', { depart: 2, taille: 200, force: 110, vitesse: 2.4, duree: .7 }], ['pris en étau', { depart: 3, force: 70 }]],
  loupe: [['pincé', { force: -.4 }, { force: kick(-.9) }], ['goutte', { rayon: .28, force: .7 }, { x: slow(.6, 2) }], ['tout l’écran', { rayon: 1.4, force: .4 }]],
  fondre: [['cire', { taille: 60, force: .3, depuis: .1 }], ['lent', { vitesse: .12, force: .5 }, { force: slow(.95, 8) }], ['tout s’écroule', { force: .2, depuis: 0 }, { force: drop(1) }]],
  coulures: [['vers le haut', { sens: 90 }], ['de côté', { sens: 0 }], ['longues', { longueur: .95, vitesse: .8 }], ['courtes', { longueur: .3 }]],
  eparpiller: [['poussière', { taille: 1.5, force: .2 }], ['confettis', { taille: 16, nuage: .3 }], ['explose au drop', { force: .02 }, { force: drop(1) }]],
  kaleido: [['miroir', { branches: 2, vitesse: 0, tourne: 90 }], ['étoile', { branches: 5 }], ['flocon', { branches: 16, zoom: .7 }]],
  tordre: [['petit', { rayon: .35, force: .5 }], ['va et vient', { force: .4 }, { force: slow(-.4, 2) }], ['vortex', { rayon: 1.4, force: .8 }]],
  carreaux: [['ronds', { forme: 1, ecart: .1 }], ['triangles', { forme: 2, taille: 60 }, { taille: kick(100) }], ['losanges', { forme: 3, taille: 50 }], ['mosaïque', { taille: 18, ecart: .14 }]],
  halo: [['rouge', { teinter: true }], ['rêve', { taille: 160, seuil: .15, force: .8 }], ['serré', { taille: 14, force: 1.6 }]],
  flou: [['de vitesse', { genre: 1, force: 20 }, { force: kick(90) }], ['zoom', { genre: 2, force: 8 }, { force: kick(80) }], ['tourne', { genre: 3, force: 6 }, { force: kick(60) }], ['léger', { force: 4 }, { force: kick(14) }]],
  bords: [['tunnel', { net: .15, noir: .9 }], ['doux', { noir: 0, force: 26 }]],
  aberration: [['depuis le centre', { genre: 1, etale: 1 }], ['arc-en-ciel', { etale: 1, decalage: 24 }], ['au clap', { decalage: 0 }, { decalage: clap(50) }]],
  fuite: [['bleue', { cols: ['#10206b', '#9fb4ff'] }], ['partout', { nuage: 0, force: .5 }], ['large', { etendue: 130 }]],
  fumee: [['encens', { force: .3, monte: 1.2, duree: .9 }], ['encre noire', { quoi: 1, monte: -.6 }], ['tempête', { tourne: 1.9, monte: .2, force: .8 }]],
  strobe: [['blanc au drop', { genre: 1, force: 0 }, { force: drop(.8) }], ['négatif doux', { genre: 2, force: .15, vitesse: 2 }, {}]],
  trainees: [['longues', { duree: .92 }], ['arc-en-ciel', { teinte: .7, duree: .8 }], ['spirale', { tourne: 3, duree: .8 }], ['tombent', { dy: -8, zoom: 1 }, {}]],
  echo: [['fantômes', { copies: 5, ecart: .22, fondu: .4, dy: 0 }], ['de côté', { dy: 0, dx: 30 }, { dx: kick(90) }], ['serré', { ecart: .04, copies: 6, dy: 8 }]],
  camera: [['ivre', { force: 1, vitesse: .4 }], ['séisme', { secousse: .15 }, { secousse: kick(1) }], ['respire', { force: 0, zoom: 1 }, { zoom: slow(1.18, 2) }]],
  stopmotion: [['saccadé', { images: 3, tremble: .6 }], ['trait vivant', { ligne: 1, tremble: .1 }], ['aplats', { poses: .8 }]],
  decalage: [['store', { tranches: 40, ordre: 1 }], ['en hauteur', { sens: 1 }], ['gros morceaux', { tranches: 5, force: .3 }]],
  zoominfini: [['à reculons', { vitesse: -.35 }, { vitesse: kick(-1.8) }], ['emboîtées', { genre: 1, ecart: .6 }], ['spirale', { tourne: 24 }]],
  glitch: [['couleurs', { couleurs: 1, force: .2 }], ['petits blocs', { taille: 18 }], ['seulement au drop', { force: 0 }, { force: drop(1) }]],
  reperage: [['cadres rouges', { cols: ['#d3232b', '#d3232b'] }], ['calme', { hesite: 0, vie: 3, nombre: 5 }], ['nerveux', { hesite: .9, vie: .4, nombre: 18 }], ['image cachée', { image: 0 }], ['ce qui bouge', { suit: 2 }]],
  cadres: [['un seul', { nombre: 1, taille: 1.6, trait: 3 }], ['essaim', { nombre: 24, taille: .5 }], ['image cachée', { image: 0 }]],
  fils: [['toile', { nombre: 24, fils: .9, trait: 1.2 }], ['trois points', { nombre: 3, fils: 1, trait: 3 }], ['image cachée', { image: 0 }]],
};
