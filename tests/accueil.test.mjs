// The home page says what is true elsewhere: the measures of the README, the examples, how many effects there are. And it says it in both languages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { COUNTS, build, measures } from '../tools/accueil.mjs';
import { MUSEUM } from '../js/musee.js';

const at = (f) => new URL('../' + f, import.meta.url), read = (f) => readFile(at(f), 'utf8');

test('l’accueil est à jour, dans les deux langues (sinon : node tools/accueil.mjs)', async () => {
  const { fr, en, missed } = await build(); assert.deepEqual(missed, [], 'sans mots anglais'); assert.ok(await read('index.html') === fr, 'index.html'); assert.ok(await read('en/index.html') === en, 'en/index.html');
});
test('les mesures sont celles du README, et le graphique les dit', async () => {
  const m = measures(await read('README.md')), page = await read('index.html'); assert.deepEqual(m.sounds.map((s) => s.name), ['kick', 'clap', 'charley', 'basse', 'acide']);
  for (const s of m.sounds) for (const v of [...s.us, ...s.them]) { assert.ok(v > 0 && v <= 100, `${s.name} ${v}`); assert.ok(page.includes(`--v: ${v}"`), `${s.name} ${v} sur la page`); }
  assert.ok(m.late.us > 0 && m.late.us < 100 && m.late.them > 0 && Number.isFinite(m.ghosts.us) && Number.isFinite(m.ghosts.them));
});
test('chaque image est là, et dit d’où elle vient', async () => {
  const page = await read('index.html'); for (const [, src] of page.matchAll(/<img src="([^"]+)"/g)) await access(at(src));
  for (const m of MUSEUM) { await access(at(`img/${m.id}.webp`)); assert.ok(page.includes(m.link) && m.by && m.year, m.id); } for (const [k, n] of Object.entries(COUNTS)) assert.ok(n > 9, k);
});
