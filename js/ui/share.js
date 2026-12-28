// Giving a project to someone: a link when the site has everything it shows, a file when the player's own pictures are in it.
import { S } from '../state.js';
import { button, dialog, h, toast } from './dom.js';
import { lang } from '../lang.js';
import { projectFile, save, slug } from './export.js';
import { HEAVY, LONG, fontsOf, own, pack } from '../share.js';

async function copy(field) {
  try { await navigator.clipboard.writeText(field.value); } catch { field.select(); if (!document.execCommand('copy')) return toast('Copie le lien à la main : il est sélectionné.', { time: 6000 }); }
  toast('Lien copié');
}
// by the phone's own list of people and applications, where there is one; closing it is not a failure
const hand = (what) => navigator.share(what).catch((e) => { if (e.name !== 'AbortError') toast('L’envoi n’a pas marché. Passe par le lien ou le fichier.', { time: 6000 }); });
const here = (hash = '') => new URL('atelier.html' + hash, document.baseURI).href, note = (...t) => h('p.note', null, ...t);

export async function openShare(p = S.project) {
  const alone = !own(p).length, fonts = fontsOf(p), title = 'partager ce projet', missing = fonts.length > 0 && note(`La police « ${fonts.join(', ')} » ne part pas avec : une autre la remplacera.`);
  const field = (value, label) => h('input.t', { type: 'text', readonly: true, value, 'aria-label': label, onfocus: (e) => e.target.select() });
  if (alone) {
    const url = here('#' + await pack(p)), f = field(url, 'Lien du projet');
    dialog(title, h('', null, h('p', null, 'Tout le projet est dans ce lien. Il s’ouvre dans l’atelier, sans compte, et rien n’est gardé ailleurs.'), f,
      url.length > LONG && note(`Ce lien fait ${url.length} caractères. Discord n’en prend que ${LONG} : là, envoie plutôt le fichier.`), missing,
      h('.row.end', null, button('en fichier', async () => { save(await projectFile(p), slug(p.name) + '.vyb'); toast('Projet gardé dans un fichier'); }, { cls: 'soft' }), navigator.share && button('envoyer', () => hand({ title: p.name, url }), { cls: 'line' }), button('copier le lien', () => copy(f), { cls: 'red' }))), { cls: 'small' });
    return;
  }
  // made before it is asked for: a browser only sends what is ready when it is clicked
  const blob = await projectFile(p), file = new File([blob], slug(p.name) + '.vyb', { type: 'application/zip' }), sends = !!navigator.canShare?.({ files: [file] }), f = field(here(), 'Adresse de l’atelier'), size = (blob.size / 1e6).toFixed(1).replace('.', lang === 'en' ? '.' : ',');
  dialog(title, h('', null, h('p', null, 'Tes images sont trop lourdes pour un lien : ce projet part en fichier, avec elles dedans.'),
    h('p', null, 'L’autre personne va dans l’atelier et choisit « ouvrir un fichier ».'), f,
    blob.size > HEAVY && note(`Ce fichier fait ${size} Mo. Discord n’en prend que ${HEAVY / 1e6} sans abonnement.`), missing,
    h('.row.end', null, button('copier l’adresse', () => copy(f), { cls: 'soft' }), sends && button('envoyer', () => hand({ files: [file] }), { cls: 'line' }), button('garder le fichier', () => { save(blob, file.name); toast('Projet gardé dans un fichier'); }, { cls: 'red' }))), { cls: 'small' });
}
