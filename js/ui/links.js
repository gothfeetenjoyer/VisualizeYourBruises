// What leads out of the workshop: the first page of the site, the other language, the code, and where to say that something is wrong.
import { h } from './dom.js';
import { asIs, lang, speak, tr } from '../lang.js';

export const FRONT = lang === 'en' ? 'en/' : './', CODE = 'https://github.com/gothfeetenjoyer/VisualizeYourBruises';
export const other = () => { const l = lang === 'en' ? 'fr' : 'en', name = l === 'en' ? 'English' : 'Français'; return h('button.b.soft.outside', { type: 'button', lang: l, onclick: () => speak(l) }, asIs(name)); };
export function trouble() { const u = new URL(CODE + '/issues/new'); u.searchParams.set('body', `${tr('Ce qui se passe :')}\n\n\n${tr('Ce que tu faisais juste avant :')}\n\n\n${tr('Ton navigateur :')} ${navigator.userAgent}\n`); return u.href; }
