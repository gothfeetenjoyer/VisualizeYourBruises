// The home page says some things that are true elsewhere: the measures of README.md, the examples, how many effects there are. This writes them
// between the marks of index.html, then makes en/index.html, the same page in English.
//   node tools/accueil.mjs      after a new measure, a new example, or any change to index.html (tests/accueil.test.mjs says when it was forgotten)
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { WORDS, SHAPES } from '../js/en.js';
import { OWN } from './accueil-en.mjs';
import { examples } from '../js/examples.js';
import { MUSEUM, creditOf } from '../js/musee.js';
import { LIST } from '../js/gfx/effects.js';
import { MOTIF_LIST } from '../js/gfx/motifs.js';
import { LOOKS } from '../js/looks.js';
import { mediasOf } from '../js/model.js';

const at = (f) => new URL('../' + f, import.meta.url), SITE = 'https://gothfeetenjoyer.github.io/VisualizeYourBruises/';
export const COUNTS = { presets: LOOKS.length, effets: LIST.length, motifs: MOTIF_LIST.length };

// ---- the measures, read in the tables of the README
export function measures(readme) {
  const rows = /<!-- banc -->([^]*?)<!-- \/banc -->/.exec(readme)[1].split('\n').filter((l) => l.startsWith('|')).map((l) => l.replaceAll('*', '').split('|').slice(1, -1).map((c) => c.trim()));
  const n = (s) => +s.replace(/\s/g, '').replace(',', '.'), pair = (s) => s.split('/').map(n), row = (name, from = 0) => rows.slice(from).find((r) => r[0] === name), set = rows.findIndex((r) => r[1] === 'trouvés / justes');
  const last = rows[set + 2], late = row('retard du kick, la moitié du temps').slice(1).map((s) => parseInt(s, 10));
  return {
    sounds: ['kick', 'clap', 'charley', 'basse', 'acide'].map((name) => { const [, them, us] = row(name); return { name, them: pair(them), us: pair(us) }; }),
    late: { them: late[0], us: late[1] }, ghosts: { them: n(row('outils similaires', set)[2]), us: n(last[2]) }, version: last[0],
  };
}
const say = (x) => x.toFixed(1).replace('.', ','), big = (x) => String(Math.round(x)).replace(/\B(?=(\d{3})+$)/g, '\u202f');
const MANY = { kick: ['kicks', ''], clap: ['claps', ''], charley: ['charleys', ''], basse: ['basses', 'e'], acide: ['acides', ''] }; // its plural, and what it adds to a word that goes with it
function chart(M) {
  const kick = M.sounds[0], key = (value, unit, what, them) => `      <div><dt>${what}</dt><dd><b>${value}</b>${unit ? `<i>${unit}</i>` : ''}</dd><dd>outils similaires : ${them}</dd></div>`;
  const panel = (k, name, help, told) => `      <figure>
        <figcaption><b>${name}</b><span>${help}</span></figcaption>
        <ul class="graphe">
${M.sounds.map((s) => `          <li><span class="lu">${told(MANY[s.name], say(s.us[k]), say(s.them[k]))}</span><span class="son" aria-hidden="true">${s.name}</span><span class="barres" aria-hidden="true"><i class="nous" style="--v: ${s.us[k]}"><b>${say(s.us[k])}</b></i><i class="eux" style="--v: ${s.them[k]}"><b>${say(s.them[k])}</b></i></span></li>`).join('\n')}
        </ul>
        <p class="axe" aria-hidden="true"><span>0</span><span>50</span><span>100 %</span></p>
      </figure>`;
  return `    <dl class="cles">
${key(say(kick.us[0]), '%', 'des kicks trouvés', say(kick.them[0]) + ' %')}
${key(String(M.late.us), 'ms', 'de retard sur un kick', M.late.them + ' ms')}
${key(big(M.ghosts.us), '', 'faux kicks en 10 minutes de set', big(M.ghosts.them))}
    </dl>
    <p class="legende"><span class="nous">cette page</span><span class="eux">outils similaires</span></p>
    <div class="graphes">
${panel(0, 'Trouvés', 'sur 100 sons joués, combien sont vus', ([many, e], us, them) => `Sur 100 ${many} joué${e}s, cette page en voit ${us}. Outils similaires : ${them}.`)}
${panel(1, 'Justes', 'sur 100 sons annoncés, combien sont vrais', ([many, e], us, them) => `Sur 100 ${many} annoncé${e}s par cette page, ${us} sont vrai${e}s. Outils similaires : ${them}.`)}
    </div>
    <details class="tableau">
      <summary>Les mêmes chiffres en tableau</summary>
      <table>
        <thead><tr><th rowspan="2" scope="col">son</th><th colspan="2" scope="colgroup">cette page</th><th colspan="2" scope="colgroup">outils similaires</th></tr><tr><th scope="col">trouvés</th><th scope="col">justes</th><th scope="col">trouvés</th><th scope="col">justes</th></tr></thead>
        <tbody>
${M.sounds.map((s) => `          <tr><th scope="row">${s.name}</th>${[...s.us, ...s.them].map((v) => `<td>${say(v)} %</td>`).join('')}</tr>`).join('\n')}
        </tbody>
      </table>
    </details>`;
}

// ---- the examples, each with where its picture comes from: twelve, for full rows (the thirteenth, words like « ce soir », is in the workshop)
function cards() {
  const works = [...new Map(MUSEUM.map((m) => [m.link, m])).values()];
  return `    <ul class="grille">
${examples().filter((p) => p.id !== 'ex-blanche').map((p) => `      <li><a href="atelier.html#${p.id}"><span class="cadre" data-ex="${p.id}"><img src="img/ex/${p.id.slice(3)}.webp" alt="" width="640" height="360" loading="lazy"></span><b>${p.name}</b><small>${creditOf(mediasOf(p))}</small></a></li>`).join('\n')}
    </ul>
    <details class="sources">
      <summary>D’où viennent les images</summary>
      <ul>
${works.map((m) => `        <li><a href="${m.link}">${m.title}</a><span>${m.by}, ${m.year}</span></li>`).join('\n')}
      </ul>
    </details>`;
}
const between = (page, mark, text) => page.replace(new RegExp(`(<!-- ${mark} -->\n)[^]*?(<!-- /${mark} -->)`), (_, a, b) => a + text + '\n' + b);
export function french(page, readme) {
  let s = between(between(page, 'mesures', chart(measures(readme))), 'exemples', cards());
  for (const [k, n] of Object.entries(COUNTS)) s = s.replaceAll(new RegExp(`(<b data-n="${k}">)\\d*(</b>)`, 'g'), `$1${n}$2`);
  return s;
}

// ---- the same in English: each text by the words of js/en.js and those of this page
const own = OWN.split('\n').filter(Boolean).map((l) => { const i = l.indexOf(' = '); return [l.slice(0, i), l.slice(i + 3)]; });
const words = { ...WORDS, ...Object.fromEntries(own.filter(([fr]) => !fr.includes('*'))) }, shapes = [...own.filter(([fr]) => fr.includes('*')), ...SHAPES.filter(([fr]) => !fr.includes('~'))].map(([fr, en]) => [new RegExp('^' + fr.replace(/[.?+^$()[\]{}|\\]/g, '\\$&').replaceAll('*', '([^]*?)') + '$'), en]);
const figures = (s) => s.replace(/(\d),(\d)/g, '$1.$2').replace(/(\d)\u202f(\d{3})/g, '$1,$2').replace(/(\d) %/g, '$1%');
export const missed = new Set();
function english(s) {
  const [, before, core, after] = /^(\s*(?:&nbsp;)?)([^]*?)((?:&nbsp;)?\s*)$/.exec(s); if (!/\p{L}{2}|%|\d/u.test(core)) return s; if (!/\p{L}{2}/u.test(core)) return before + figures(core) + after;
  let t = Object.hasOwn(words, core) ? words[core] : null; for (const [re, en] of t === null ? shapes : []) { const m = re.exec(core); if (m) { let i = 0; t = en.replaceAll('*', () => figures(m[++i])); break; } }
  if (t === null) { if (/^\d+ (ms|%)$/.test(core)) t = figures(core); else { missed.add(core); t = core; } } return before + t + after;
}
export function translated(page) {
  const [open, ...rest] = page.split(/(?=<\/head>)/), away = (tag) => tag.replace(/ (href|src)="(?!https?:|#|data:|mailto:)(?:\.\/)?([^"]*)"/g, ' $1="../$2"');
  const texts = (s) => s.replace(/(<script>[^]*?<\/script>|<!--[^]*?-->)|(<[^>]+>)|([^<]+)/g, (_, skip, tag, text) => (skip ? skip : tag ? away(tag.replace(/ (title|aria-label|alt|content)="([^"]+)"/g, (all, k, v) => (k !== 'content' || /<meta (name|property)="(description|og:title|og:description|og:image:alt)"/.test(tag) ? ` ${k}="${english(v)}"` : all))) : english(text)));
  let head = texts(open.replace(/<script>[^]*?<\/script>/, '<script>\n// An address with a project in it is for the workshop. Whoever comes here reads English, from now on.\n(() => {\n  const h = location.hash.slice(1); try { localStorage.setItem(\'vyb-langue\', \'en\'); } catch {}\n  if (h && !/^(comment|mesures|exemples|set|questions)$/.test(h)) location.replace(\'../atelier.html?lang=en\' + location.hash);\n})();\n</script>'));
  head = head.replace(/<!-- The home page[^]*?-->/, '<!-- Made from index.html by tools/accueil.mjs: change that one. -->').replace('<html lang="fr" data-lang="fr">', '<html lang="en" data-lang="en">').replace(`rel="canonical" href="${SITE}"`, `rel="canonical" href="${SITE}en/"`).replace(`og:url" content="${SITE}"`, `og:url" content="${SITE}en/"`).replace('og:locale" content="fr_FR"', 'og:locale" content="en_US"').replace('og:locale:alternate" content="en_US"', 'og:locale:alternate" content="fr_FR"');
  return head + texts(rest.join('')).replace(/<a ([^>]*)href="\.\.\/en\/"([^>]*)>English<\/a>/g, (_, a, b) => `<a ${a}href="../?lang=fr"${b.replaceAll('"en"', '"fr"')}>Français</a>`).replaceAll('href="../"', 'href="./"');
}

export async function build() { const [page, readme] = await Promise.all(['index.html', 'README.md'].map((f) => readFile(at(f), 'utf8'))), fr = french(page, readme); missed.clear(); return { fr, en: translated(fr), missed: [...missed] }; }
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { fr, en, missed: no } = await build(); await writeFile(at('index.html'), fr); await writeFile(at('en/index.html'), en);
  if (no.length) { console.error('sans mots anglais (tools/accueil-en.mjs) :\n' + no.map((s) => '  ' + s).join('\n')); process.exitCode = 1; } else console.log('index.html, en/index.html');
}
