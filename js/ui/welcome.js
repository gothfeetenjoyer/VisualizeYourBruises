// For whoever comes for the first time: what the page does, a try with sound at once, and the film that shows how it is used. It can be put away.
import { button, h, icon, iconButton, toast } from './dom.js';
import { asIs, lang, speak, tr } from '../lang.js';
import { VIDEO } from '../video.js';
import { examples } from '../examples.js';
import { keep, kept } from '../store.js';
import { open, openSources } from './sound.js';

const HELP = 'https://github.com/gothfeetenjoyer/VisualizeYourBruises/issues/new';
const tube = /(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live)\/)([\w-]{11})/.exec(VIDEO)?.[1];

// nothing is asked from another site before it is touched
function film() {
  const say = (s) => [h('img', { src: 'img/atelier.webp', alt: '', width: 960, height: 540 }), h('span', null, h('span', null, icon(VIDEO ? 'play' : 'film', 22, !!VIDEO), s))]; if (!VIDEO) return h('.film', null, say('la vidéo arrive bientôt'));
  const el = h('button.film', { type: 'button', onclick: () => el.replaceWith(h('.film', null, tube ? h('iframe', { src: `https://www.youtube-nocookie.com/embed/${tube}?autoplay=1&rel=0`, allow: 'autoplay; fullscreen; picture-in-picture', allowfullscreen: true, title: 'comment ça marche' }) : h('video', { src: VIDEO, controls: true, autoplay: true, playsinline: true }))) }, say('voir comment ça marche')); return el;
}
let place = null; // one for good: a film that plays goes on when the page is drawn again
export const shown = () => kept('accueil', true);
export function welcome(openOne, more, redraw) {
  place ??= film(); const hide = iconButton('x', 'Cacher la présentation', () => { keep('accueil', false); place = null; redraw(); });
  // an example opened, with the loop made here: the sound to choose comes after
  const go = async () => { openOne(examples()[0]); if (await open('demo')) toast('Voilà une boucle de démo. À toi de choisir le son.', { name: 'choisir', act: () => import('./top.js').then((m) => { m.goTab('son'); openSources(document.querySelector('.source')); }), time: 14000 }); };
  return [h('.hello', null, h('p.say', null, 'Tes images bougent avec ton son, en direct.'), h('p', null, 'Un atelier libre et gratuit, dans le navigateur, pour tes sets et tes vidéos. Pas de compte, rien à installer.'), h('.row', null, button('essayer avec du son', go, { icon: 'play', cls: 'red' }), more)), h('.see', null, place, hide)];
}

// ---- the page in the other language, and where to say that something is wrong
export const other = () => { const l = lang === 'en' ? 'fr' : 'en', name = l === 'en' ? 'English' : 'Français'; return h('button.b.soft.outside', { type: 'button', lang: l, onclick: () => speak(l) }, asIs(name)); };
export function trouble() { const u = new URL(HELP); u.searchParams.set('body', `${tr('Ce qui se passe :')}\n\n\n${tr('Ce que tu faisais juste avant :')}\n\n\n${tr('Ton navigateur :')} ${navigator.userAgent}\n`); return u.href; }
