// A project in a link comes out as it went in, and the links already sent keep their meaning. node --test tests/share.test.mjs
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import test from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { EFFECTS, LIST } from '../js/gfx/effects.js';
import { MOTIFS } from '../js/gfx/motifs.js';
import { examples } from '../js/examples.js';
import { SRC, wire } from '../js/audio/wires.js';
import { KINDS, clean, defsOf, effect, layer, project, scene } from '../js/model.js';
import { LONG, SIGN, fontsOf, own, pack, unpack } from '../js/share.js';

// what is seen, without the names the browser gives
const bare = (p) => JSON.parse(JSON.stringify(clean(p), (k, v) => (['id', 'made', 'touched'].includes(k) ? undefined : v)));
const back = async (p) => bare(await unpack(await pack(p))), link = (text) => SIGN + deflateRawSync(text).toString('base64url');

test('chaque exemple tient dans un lien, et en revient pareil', async () => { for (const p of examples()) { const s = await pack(p); assert.match(s, /^p=[\w-]+$/); assert.ok(s.length < LONG / 2, `${p.name} : ${s.length}`); assert.deepEqual(await back(p), bare(p), p.name); assert.deepEqual(own(p), []); } });

test('tout ce qui se règle passe dans le lien', async () => {
  const far = (defs) => Object.fromEntries(defs.map((d) => [d.k, d.t === 'num' ? d.min + (d.max - d.min) / 3 : d.t === 'pick' ? d.o.length - 1 : d.t === 'flag' ? !d.d : d.t === 'cols' ? ['#010203', '#040506', '#070809'] : 'été « 1 »'])), layers = [];
  const all = Object.keys(SRC), pulls = (defs) => Object.fromEntries(defs.filter((d) => d.t === 'num').map((d, i) => [d.k, { ...wire(all[i % all.length], d.max), gate: 0, mode: 'flow', every: 3, ...(all[i % all.length] === 'cc' ? { ch: 2, n: 0 } : {}) }]));
  for (const type of Object.keys(KINDS)) for (const motif of type === 'motif' ? Object.keys(MOTIFS) : [undefined]) { const l = layer(type, motif ? { motif } : {}); Object.assign(l, { name: 'é', on: false, lock: true, blend: 2, move: 3, repeat: 1, ink: '#123456', p: far(defsOf(l)), w: pulls(defsOf(l)) }); if ('media' in l) Object.assign(l, { media: 'ex:musee/regard', more: ['ex:musee/parade'], fit: 2, mirror: true, reach: .4, crop: [.1, .2, .8, .9], suite: { src: 'clap', every: 2, chance: true } }); if (type === 'word') Object.assign(l, { text: '', next: ['a', ''], cols: ['#111111', '#222222'], font: 'Anton' }); layers.push(l); }
  LIST.forEach((e, i) => { const f = effect(e.id, far(e.p), pulls(e.p)); Object.assign(f, { on: !(i % 2), mel: .5, zone: 3 }); layers[i % layers.length].fx.push(f); });
  const p = project('a', [scene('une', layers.slice(0, 30)), { ...scene('deux', layers.slice(30)), bg: '' }, scene('vide')]); Object.assign(p, { format: '9:16', at: 1, change: '16', passage: { kind: 2, bars: 4 }, band: [60, 90] });
  const near = (x) => JSON.parse(JSON.stringify(x, (k, v) => (typeof v === 'number' ? +v.toFixed(4) : v))); assert.deepEqual(near(await back(p)), near(bare(p)));
});

// a setting left at its default is not written: the day a default changes, the links already sent would show something else. tests/links.json holds
// what they count on. For a default that must change: leave the old one to the links (`full` in js/share.js), then here. New effects and settings are
// written there by: KEEP=1 node --test tests/share.test.mjs
test('les réglages d’origine n’ont pas bougé', async () => {
  const of = (defs) => Object.fromEntries(defs.map((d) => [d.k, d.d])), plain = ({ id, name, p, w, fx, ...l }) => l, file = new URL('links.json', import.meta.url);
  const now = JSON.parse(JSON.stringify({ effects: Object.fromEntries(LIST.map((e) => [e.id, of(EFFECTS[e.id].p)])), motifs: Object.fromEntries(Object.entries(MOTIFS).map(([k, m]) => [k, of(m.p)])), layers: Object.fromEntries(Object.keys(KINDS).map((k) => [k, { ...of(defsOf(layer(k))), ...plain(layer(k)) }])), wires: Object.fromEntries(Object.keys(SRC).map((k) => [k, wire(k, 0)])) }));
  if (process.env.KEEP) await writeFile(file, JSON.stringify(now, null, 0).replaceAll('},', '},\n') + '\n');
  const kept = JSON.parse(await readFile(file, 'utf8')); for (const [kind, list] of Object.entries(kept)) for (const [id, set] of Object.entries(list)) for (const [k, v] of Object.entries(set)) assert.deepEqual(now[kind][id]?.[k], v, `${id}, ${k} : les liens déjà envoyés comptent dessus`);
  for (const [kind, list] of Object.entries(now)) for (const [id, set] of Object.entries(list)) for (const k of Object.keys(set)) assert.ok(k in (kept[kind][id] || {}), `${id}, ${k} : nouveau, à garder (KEEP=1)`);
});

test('ce qui ne tient pas dans un lien est vu', () => {
  const p = project('a', [scene('s', [layer('image', { media: 'abc', cut: 'def' }), layer('image', { media: 'ex:musee/regard', cut: 'ghi' }), layer('camera', { media: 'camera' }), layer('word', { font: 'Ma police' }), layer('word')])]); assert.deepEqual(own(p), ['abc', 'def', 'ghi']); assert.deepEqual(fontsOf(p), ['Ma police']);
});

test('un lien abîmé, ou écrit par quelqu’un d’autre, ne casse rien', async () => {
  const good = await pack(examples()[0]); for (const x of ['p=', 'p=abc', 'p=%%%', good.slice(0, -40), good.slice(0, 60), link('null'), link('[]'), link('{"scenes":3}'), link('{"scenes":[{"layers":[null]}]}'), link('{"scenes":[{"layers":[{"type":"image","fx":[{"type":"constructor"}]}]}]}'), link(' '.repeat(3e6) + '{"scenes":[]}')]) await assert.rejects(unpack(x), /pas entier/);
  const p = await unpack(link(JSON.stringify({ v: 2, name: '<b>', scenes: [{ layers: [{ type: 'zz' }, { type: 'motif', motif: 'zz' }, { type: 'image', p: { taille: 1e9 }, w: { taille: { src: '__proto__', to: 1 } }, fx: [{ type: 'zz' }, { type: LIST[0].id, w: 4 }] }] }] }))); assert.deepEqual(p.scenes[0].layers.map((l) => l.type), ['image']); assert.equal(p.scenes[0].layers[0].fx.length, 1); assert.ok(p.scenes[0].layers[0].p.taille <= 6);
});
