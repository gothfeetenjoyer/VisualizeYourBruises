// The language of the page. The code speaks French; in English what is shown goes through the words of en.js, read only then. The home page is written
// in one language and says it (data-lang); in the workshop the address says it (?lang=en), else what was chosen here before, else the browser.
const KEEP = 'vyb-langue', page = typeof document === 'object';
export const LANGS = { fr: 'français', en: 'English' };
const known = (l) => (Object.hasOwn(LANGS, l ?? '') ? l : null), kept = () => { try { return localStorage.getItem(KEEP); } catch { return null; } };
const asked = page ? known(document.documentElement.dataset?.lang) || known(new URLSearchParams(location.search).get('lang')) : null;
export const lang = !page ? 'fr' : asked || known(kept()) || (/^fr/i.test(navigator.language || 'fr') ? 'fr' : 'en');
if (page) document.documentElement.lang = lang; if (asked) keepLang(asked);
export function keepLang(l) { try { localStorage.setItem(KEEP, l); } catch { /* asked again the next time */ } }
// the other one, from the start: what is made in a language keeps it
export function speak(l) { keepLang(l); const u = new URL(location.href); u.searchParams.delete('lang'); if (u.href === location.href) location.reload(); else location.replace(u); }

const EN = lang === 'en' ? await import('./en.js') : null, made = new Map();
export const missed = new Set(); // what en.js does not know: the tests want none
// a sentence with something in it: * is left as it is, ~ is said in English too
const shapes = EN?.SHAPES.map(([fr, en]) => { const kind = fr.match(/[*~]/g); let i = 0; return { re: new RegExp('^' + fr.replace(/[.?+^$()[\]{}|\\]/g, '\\$&').replace(/[*~]/g, '([^]*?)') + '$'), say: (m) => { i = 0; return en.replace(/[*~]/g, () => { const x = m[++i]; return kind[i - 1] === '~' ? tr(x, true) : x; }); } }; });
export function tr(s, quiet) {
  if (!EN || typeof s !== 'string' || !/\p{L}{2}|à/u.test(s)) return s; let t = made.get(s); if (t !== undefined) return t;
  const [, before, core, after] = /^(\s*)([^]*?)(\s*)$/.exec(s);
  if (Object.hasOwn(EN.WORDS, core)) t = EN.WORDS[core]; else { for (const { re, say } of shapes) { const m = re.exec(core); if (m) { t = say(m); break; } } if (t === undefined) { if (!quiet) missed.add(core); t = core; } }
  t = before + t + after; if (made.size > 2000) made.clear(); made.set(s, t); return t;
}
// what the player named, or what is already said: never looked up
export const asIs = (s) => new Text(s ?? '');
