// The whole workshop in a real browser, as someone would use it: node tests/site.mjs [name…]
import { createRequire } from 'node:module';
import { mkdtemp, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { demo } from '../js/audio/demo.js';
import { serve } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const is = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what} : ${JSON.stringify(a)}, attendu ${JSON.stringify(b)}`); };
const ok = (what, x) => { if (!x) throw new Error(what); };
const until = async (what, fn, ms = 15000) => { const t = Date.now(); let v; while (Date.now() - t < ms) { v = await fn(); if (v) return v; await wait(80); } throw new Error(`jamais arrivé : ${what}`); };
const dir = await mkdtemp(join(tmpdir(), 'vyb-'));

// the hardtek demo as a file: what the fake USB input plays
const wav = (rate = 48000) => { const d = demo(rate), b = Buffer.alloc(44 + d.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + d.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(d.length * 2, 40); d.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2)); return b; };
await writeFile(join(dir, 'fm1.wav'), wav());

// a page at work: modules of the page are reached with use(name, fn): the very ones it runs with
async function open(site, { hash = '', args = [], ...context } = {}) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', ...args] });
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, ...context }), errors = [], page = await c.newPage();
  const listen = (p) => { p.on('console', (m) => { if (m.type() === 'error' || /INVALID_|WebGL: /.test(m.text())) errors.push(m.text()); }); p.on('pageerror', (e) => errors.push(e.stack)); }; listen(page);
  await c.addInitScript(() => { for (const [k, v] of [['vyb-qualite', '360'], ['vyb-film-taille', '360']]) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); window.midi = 0; Navigator.prototype.requestMIDIAccess = () => { window.midi++; return Promise.reject(new Error('no')); }; });
  await page.goto(site.url + hash); await page.waitForFunction(() => document.body.dataset.view !== 'wait');
  const now = (fn, arg) => page.evaluate(`(async () => { const [{ S, scene, layerNow, fxNow }, core, { player }] = await Promise.all([import('./js/state.js'), import('./js/core.js'), import('./js/player.js')]); return (${fn})({ S, scene, layerNow, fxNow, player, ...core }, ${JSON.stringify(arg)}); })()`);
  return { page, b, c, now, errors, key: (k) => page.keyboard.press(k), say: (t) => page.getByText(t, { exact: true }) };
}
// a file dropped on the page
const drop = (page, name, type, b64) => page.evaluate(([name, type, b]) => { const f = new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], name, { type }), d = new DataTransfer(); d.items.add(f); for (const t of ['dragenter', 'dragover', 'drop']) document.body.dispatchEvent(new DragEvent(t, { dataTransfer: d, bubbles: true, cancelable: true })); }, [name, type, b64]);
const GIF = 'R0lGODlhGAAQAIEAAOYeHgAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAFAAAACwAAAAAGAAQAAAIIgABCBxIsKDBgwgTKlzIsKHDhxAjSpxIsaLFixgzatxoMCAAIfkEARQAAQAsAAAAABgAEACBHjzmAAAAAAAAAAAACCIAAQgcSLCgwYMIEypcyLChw4cQI0qcSLGixYsYM2rcaDAgADs='; // red, then blue
const dirty = async (x) => { await x.key('ArrowRight'); };

const T = {
  async horsligne(x) {
    const { page, c } = x, kept = [...(await readFile(new URL('../sw.js', import.meta.url), 'utf8')).match(/FILES = \[(.*?)\n\]/s)[1].matchAll(/'(\w+\/[^']+)'/g)].map((m) => m[1]), disk = [];
    for (const d of ['css', 'js', 'fonts', 'img']) for (const f of await readdir(new URL(`../${d}`, import.meta.url), { recursive: true })) if (/\.\w+$/.test(f) && !f.startsWith('licences')) disk.push(`${d}/${f}`);
    is('fichiers gardés', kept.sort(), disk.sort());
    await page.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })); });
    await c.setOffline(true); const t = Date.now(); await page.reload(); await page.waitForFunction(() => document.body.dataset.view === 'home'); ok(`sans réseau en ${Date.now() - t} ms`, Date.now() - t < 6000); await until('exemples', async () => (await page.locator('.card').count()) === 8);
    await page.locator('.card .open').nth(2).click(); await until('le projet', () => page.evaluate(() => document.body.dataset.view === 'atelier')); await c.setOffline(false);
  },
  async projets(x) {
    const { page, now } = x; is('exemples', await page.locator('.card').count(), 8); await page.locator('.card .open').nth(1).click();
    is('projet ouvert', await now(({ S }) => S.project.name), 'clown de 4 h'); ok('adresse', page.url().endsWith('#ex-clown'));
    await dirty(x); await until('exemple devenu projet', () => now(({ S }) => !S.project.example)); await wait(1000); const id = await now(({ S }) => S.project.id);
    await page.locator('.logo').click(); await until('projets', () => page.locator('.card').count()); is('le mien est le premier', await page.locator('.card').count(), 9); ok('nom', (await page.locator('.card').first().innerText()).startsWith('clown de 4 h'));
    await page.goBack(); await until('retour au projet', () => now(({ S }, id) => S.project?.id === id, id)); await page.reload(); await until('rouvert', () => now(({ S }, id) => S.project?.id === id, id));
    is('gardé', await now(({ layerNow, scene }) => scene().layers.at(-1).type), 'all');
  },
  async reglages(x) {
    const { page, now, key } = x; await page.locator('.lrow').nth(1).click(); is('calque', await now(({ layerNow }) => layerNow().name), 'clown');
    const t = page.locator('#panel .track').nth(1), r = await t.boundingBox(); await page.mouse.move(r.x + r.width / 2, r.y + 9); await page.mouse.down(); await page.mouse.move(r.x + r.width * .75, r.y + 9, { steps: 5 }); await page.mouse.up();
    const v = await now(({ layerNow }) => layerNow().p.x); ok(`déplacé à droite (${v})`, v > .5 && v < 1); await key('Control+z'); is('annulé', await now(({ layerNow }) => layerNow().p.x), 0); await key('Control+Shift+z'); is('refait', await now(({ layerNow }) => layerNow().p.x), v);
    await page.locator('#panel .val').nth(1).click(); await page.keyboard.type('-20'); await key('Enter'); is('écrit', await now(({ layerNow }) => layerNow().p.x), -.2);
    // a wire
    await page.locator('#panel .plug').nth(3).click(); is('branché', await now(({ layerNow }) => layerNow().w.rot.src), 'kick'); await page.getByRole('radio', { name: 'basse' }).click(); is('la basse', await now(({ layerNow }) => layerNow().w.rot.src), 'bass'); await page.getByRole('radio', { name: 'à chaque coup' }).click(); is('coups', await now(({ layerNow }) => layerNow().w.rot.mode), 'hit');
    await until('le fil tire', () => now(({ wires, layerNow }) => wires.pull(layerNow().id + '.rot', layerNow().w.rot) > .3)); await x.say('débrancher').click(); is('débranché', await now(({ layerNow }) => 'rot' in layerNow().w), false);
    // layers by the keyboard
    await key('Control+d'); is('double', await now(({ scene }) => scene().layers.length), 4); await key('Delete'); is('enlevé', await now(({ scene }) => scene().layers.length), 3); await key('Tab'); ok('tout caché', await page.evaluate(() => document.body.classList.contains('bare'))); await key('Tab'); ok('remis', await page.evaluate(() => !document.body.classList.contains('bare')));
  },
  async effets(x) {
    const { page, now, key } = x; await page.locator('.lrow').nth(1).click(); await key('e'); is('presets', await page.locator('.cells .cell').count(), 37); await page.locator('.cells .cell', { hasText: 'fantôme' }).click(); const list = await now(({ layerNow }) => layerNow().fx.map((f) => f.type)); ok('look posé : ' + list, list.length > 1);
    await key('e'); await page.getByRole('tab', { name: 'effets, 42' }).click(); is('effets', await page.locator('.cells .cell').count(), 42); await page.getByPlaceholder('chercher').fill('trame'); await page.locator('.cells .cell', { hasText: /^trame$/ }).click(); is('effet choisi', await now(({ fxNow }) => fxNow().type), 'trame');
    await x.say('garder ce look').click(); await page.keyboard.type(' à moi'); await key('Enter'); await key('e'); await page.getByRole('tab', { name: 'mes looks' }).click(); await until('mon look', async () => (await page.locator('.cells .own').count()) === 1); await key('Escape');
    await page.locator('#panel .sel').first().click(); const n = await page.locator('.menu button').count(); ok('des variantes ' + n, n > 3); await page.locator('.menu button').nth(2).click(); await until('les images bougent', () => now(({ engine }) => engine.stats.fx > 0));
  },
  async reagit(x) {
    const { page, now, key } = x, src = () => now(({ scene }) => scene().layers.at(-1).fx.map((f) => [...new Set(Object.values(f.w).map((w) => w.src))].join())), tags = page.locator('.fxrow .hears'); is('ce qu’ils suivent', await src(), ['kick', 'kick']);
    ok('c’est écrit', (await tags.allInnerTexts()).every((t) => t.trim() === 'kick')); await tags.first().click(); await page.getByRole('menuitemradio', { name: 'acide' }).click(); is('la trame suit l’acide', await src(), ['acid', 'kick']); is('et le dit', (await tags.first().innerText()).trim(), 'acide');
    await until('elle bouge avec lui', () => now(({ wires, scene }) => { const f = scene().layers.at(-1).fx[0], k = Object.keys(f.w)[0]; return wires.pull(`${f.id}.${k}`, f.w[k]) > .3; }));
    // the same from its settings, and nothing at all
    await page.locator('.fxrow .nm').first().click(); const to = (name) => page.locator('.react').getByRole('radio', { name, exact: true }).click(); await to('rien'); is('plus rien', await src(), ['', 'kick']); await to('clap'); is('le clap', await src(), ['clap', 'kick']); await key('Control+z'); await key('Control+z'); is('annulé', await src(), ['acid', 'kick']);
    // how easily a sound is heard, kept for next time
    await page.locator('.names [data-k=acid]').click(); await page.locator('.menu .track').focus(); for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight'); await page.reload(); await until('sensibilité gardée', () => now(({ ear }) => Math.abs(ear.sens.acid - .6) < .01));
  },
  async images(x) {
    const { page, now, key } = x; const red = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#3a7'; g.fillRect(0, 0, 400, 300); g.fillStyle = '#e22'; g.beginPath(); g.arc(200, 150, 90, 0, 7); g.fill(); return c.toDataURL('image/png').split(',')[1]; });
    await drop(page, 'rond rouge.png', 'image/png', red);
    await until('image posée', () => now(({ layerNow }) => layerNow()?.name === 'rond rouge')); is('un projet pour elle', await now(({ S }) => S.project.name), 'rond rouge');
    await x.page.getByText('enlever le fond').click(); await until('fond enlevé', () => now(({ layerNow }) => !!layerNow().cut));
    const cut = await now(({ media, layerNow }) => { const m = media.get(layerNow().cut), c = document.createElement('canvas'); c.width = m.w; c.height = m.h; const g = c.getContext('2d'); g.drawImage(m.source, 0, 0); const p = (u, v) => g.getImageData(u * m.w | 0, v * m.h | 0, 1, 1).data[0]; return [p(.5, .5), p(.05, .05), p(.95, .9)]; }); is('le rond reste, le fond part', cut, [255, 0, 0]);
    is('un visage qui touche le bord reste', await page.evaluate(async () => { const { cutOut } = await import('./js/media.js'), c = document.createElement('canvas'); c.width = 200; c.height = 150; const g = c.getContext('2d'); g.fillRect(0, 0, 200, 150); g.fillStyle = '#c9a583'; g.fillRect(0, 0, 140, 150); const m = cutOut(c, 200, 150).canvas; return [.3, .9].map((u) => m.getContext('2d').getImageData(u * m.width, m.height / 2, 1, 1).data[0]); }), [255, 0]);
    await wait(1200); await page.reload(); await until('rouvert avec son image', () => now(({ media, layerNow, scene }) => media.get(scene().layers.at(-1).media)?.w === 400));
    // erasing, then cropping
    await page.locator('.lrow').first().click(); const f = await page.locator('#frame').boundingBox(); await page.getByRole('button', { name: 'Gommer' }).click(); await page.mouse.move(f.x + f.width / 2 - 30, f.y + f.height / 2); await page.mouse.down(); await page.mouse.move(f.x + f.width / 2 + 30, f.y + f.height / 2, { steps: 6 }); await page.mouse.up();
    is('gommé au milieu', await now(({ media, layerNow }) => { const m = media.get(layerNow().cut), c = document.createElement('canvas'); c.width = m.w; c.height = m.h; const g = c.getContext('2d'); g.drawImage(m.source, 0, 0); return g.getImageData(m.w / 2, m.h / 2, 1, 1).data[0]; }), 0); await key('Escape');
    await page.getByRole('button', { name: 'Recadrer' }).click(); const im = await now(({ engine, layerNow }) => engine.boxOf(layerNow(), 16 / 9)), left = f.x + f.width / 2 - im.w * f.height / 2; await page.mouse.move(left + 2, f.y + f.height / 2); await page.mouse.down(); await page.mouse.move(left + im.w * f.height * .25, f.y + f.height / 2, { steps: 6 }); await page.mouse.up(); const crop = await now(({ layerNow }) => layerNow().crop); ok('recadré ' + crop, crop && Math.abs(crop[0] - .25) < .03 && crop[2] === 1); await key('Escape');
    // moving by hand on the picture
    await now(({ layerNow }) => { layerNow().p.x = 0; }); await page.mouse.move(f.x + f.width / 2, f.y + f.height / 2); await page.mouse.down(); await page.mouse.move(f.x + f.width * .75, f.y + f.height / 2, { steps: 5 }); await page.mouse.up(); const mx = await now(({ layerNow }) => layerNow().p.x); ok('déplacé sur l’image ' + mx, mx > .4 && mx < .6);
    // drawing
    await key('c'); await page.getByRole('button', { name: /dessin/ }).click(); await page.mouse.move(f.x + 200, f.y + 200); await page.mouse.down(); await page.mouse.move(f.x + 400, f.y + 300, { steps: 8 }); await page.mouse.up(); ok('dessiné', await now(({ media, layerNow }) => { const m = media.get(layerNow().media), c = document.createElement('canvas'); c.width = 64; c.height = 36; const g = c.getContext('2d'); g.drawImage(m.source, 0, 0, 64, 36); return g.getImageData(0, 0, 64, 36).data.some((v, i) => i % 4 === 3 && v > 40); }));
  },
  async medias(x) {
    const { page, now, key } = x, moves = (what, id) => until(what, async () => { const a = await now(({ media }, id) => media.get(id)?.stamp, id); await wait(150); return a !== await now(({ media }, id) => media.get(id)?.stamp, id); });
    await drop(page, 'néon.gif', 'image/gif', GIF); await until('le GIF est posé', () => now(({ layerNow }) => layerNow()?.name === 'néon')); await moves('le GIF bouge', await now(({ layerNow }) => layerNow().media));
    const film = await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 64; c.height = 36; const g = c.getContext('2d'), r = new MediaRecorder(c.captureStream(20), { mimeType: 'video/webm' }), out = []; r.ondataavailable = (e) => out.push(e.data); r.start(); for (let i = 0; i < 20; i++) { g.fillStyle = `rgb(${i * 12},20,200)`; g.fillRect(0, 0, 64, 36); await new Promise((ok) => setTimeout(ok, 50)); } const end = new Promise((ok) => { r.onstop = ok; }); r.stop(); await end; return btoa(String.fromCharCode(...new Uint8Array(await new Blob(out).arrayBuffer()))); });
    await drop(page, 'essai.webm', 'video/webm', film); await until('la vidéo est posée', () => now(({ layerNow }) => layerNow().type === 'video')); await moves('la vidéo joue', await now(({ layerNow }) => layerNow().media));
    await key('c'); await page.getByRole('button', { name: /^caméra/ }).click(); await until('la caméra est posée', () => now(({ layerNow }) => layerNow().type === 'camera')); await moves('la caméra filme', 'camera');
    const [d] = await Promise.all([page.waitForEvent('download'), now(() => import('./js/ui/export.js').then((m) => m.picture(true, 360)))]), f = join(dir, 'image.png'); await d.saveAs(f); const b = await readFile(f); is('une image PNG', [b.toString('latin1', 1, 4), b.readUInt32BE(16), b.readUInt32BE(20)], ['PNG', 640, 360]);
    // the graphics card gives up, then comes back
    await now(({ engine }) => { const e = engine.G.gl.getExtension('WEBGL_lose_context'); e.loseContext(); setTimeout(() => { const g = document.getElementById('back').getContext('2d'); g.globalAlpha = 1; g.fillRect(0, 0, 99, 99); e.restoreContext(); }, 400); }); await wait(700);
    await until('l’image revient', () => page.evaluate(() => document.getElementById('back').getContext('2d').getImageData(0, 0, 24, 15).data.reduce((s, v, i) => (i % 4 < 3 ? s + v : s), 0) > 3000));
  },
  async scenes(x) {
    const { page, now, key } = x; is('scènes', await now(({ S }) => { S.project.passage.bars = 4; return S.project.scenes.length; }), 5); await key('2'); is('la deuxième', await now(({ S }) => S.project.at), 1); ok('en passage', await now(({ player }) => !!player.from)); await until('passage fini', () => now(({ player }) => !player.from));
    await page.locator('.scene.add').click(); await x.say('une copie de celle-ci').click(); is('une copie', await now(({ S }) => [S.project.scenes.length, S.project.at]), [6, 2]); await page.locator('.scenes header .b').first().click(); await x.say('toutes les 4 mesures').click(); const at = await now(({ S }) => S.project.at); await until('la scène change seule', () => now(({ S }, at) => S.project.at !== at, at), 12000);
    await page.locator('.scenes header .b').first().click(); await x.say('à la main').click(); await key('p'); ok('en scène', await page.evaluate(() => document.body.dataset.live !== undefined)); await page.mouse.move(400, 400); await page.mouse.move(420, 420); await key('n');
    await until('noir', async () => now(() => import('./js/ui/live.js').then((m) => m.stagehand.black > .99))); await key('n'); await until('lumière', async () => now(() => import('./js/ui/live.js').then((m) => m.stagehand.black < .01))); await key('Escape'); await until('sorti', () => page.evaluate(() => document.body.dataset.live === undefined));
    // the shared tab: the picture alone, and still alone when the player goes to another tab
    const live = () => page.evaluate(() => [document.body.dataset.live !== undefined, document.body.classList.contains('still')]); await key('x'); await page.getByRole('button', { name: /^cet onglet/ }).click(); is('en scène sans plein écran', await page.evaluate(() => [document.body.dataset.live !== undefined, !!document.fullscreenElement]), [true, false]);
    await page.mouse.move(700, 860); await page.evaluate(() => dispatchEvent(new Event('blur'))); const other = await x.c.newPage(); await other.goto('about:blank'); await other.bringToFront(); await wait(1200); is('toujours seule', await live(), [true, true]); await other.close(); await page.bringToFront(); await key('Escape'); await until('revenu à l’atelier', () => page.evaluate(() => document.body.dataset.live === undefined));
  },
  async usb(x) {
    const { page, now } = x; await page.locator('.source').click(); await page.getByRole('menuitemradio', { name: /FM-1 en USB/ }).click(); await until('l’entrée est ouverte', () => now(({ ear }) => ear.src === 'usb')); const raw = await now(({ ear }) => { const s = ear.node.mediaStream.getAudioTracks()[0].getSettings(); return [s.echoCancellation, s.noiseSuppression, s.autoGainControl]; }); is('son brut', raw, [false, false, false]);
    const bpm = await until('le tempo', () => now(({ ear }) => ear.sure > .5 && Math.round(ear.tempo)), 20000); ok(`165 entendu (${bpm})`, Math.abs(bpm - 165) < 2); await now(({ ear }) => { window.kicks = 0; const f = ear.heard.bind(ear); ear.heard = (d) => { window.kicks += d.ev.filter((e) => e.kind === 'kick').length; f(d); }; }); await wait(5000); const k = await page.evaluate(() => window.kicks); ok(`des kicks (${k} en 5 s)`, k >= 9 && k <= 16);
    is('muet par défaut', await now(({ ear }) => ear.out.gain.value), 0); is('jamais de MIDI', await page.evaluate(() => window.midi), 0);
    await page.reload(); await until('rouverte toute seule', () => now(({ ear }) => ear.src === 'usb')); is('toujours pas de MIDI', await page.evaluate(() => window.midi), 0);
  },
  async exporter(x) {
    const { page, now, key } = x; const get = async (act) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 40000 }), act()]), f = join(dir, d.suggestedFilename()); await d.saveAs(f); return f; };
    await key('x'); const file = await get(() => page.getByRole('button', { name: /^projet un fichier/ }).click()); ok(file, file.endsWith('miaou.vyb')); is('un zip', (await readFile(file)).subarray(0, 2).toString(), 'PK');
    await page.locator('.logo').click(); const [ch] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'ouvrir un fichier' }).click()]); await ch.setFiles(file); await until('rouvert', () => now(({ S }) => S.project?.name === 'miaou' && !S.project.example)); is('les mêmes calques', await now(({ S }) => S.project.scenes[0].layers.map((l) => l.name)), ['dégradé', 'ronde', 'chat', 'miaou']);
    await now(({ ear }) => ear.open('demo')); await key('r'); await wait(7000); const v = await get(() => key('r')), size = (await stat(v)).size; ok(`film ${v} ${size}`, /\.(mp4|webm)$/.test(v) && size > 20000);
    const kind = await page.evaluate(async (b) => { const a = new AudioContext(), d = await a.decodeAudioData(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer); let m = 0; for (const s of d.getChannelData(0)) m = Math.max(m, Math.abs(s)); return [d.duration, m]; }, (await readFile(v)).toString('base64')); ok(`avec le son (${kind})`, kind[0] > 2 && kind[1] > .2);
  },
  async fenetre(x) {
    const { page, now, key, c } = x; await key('x'); const [w] = await Promise.all([c.waitForEvent('page'), page.getByRole('button', { name: /fenêtre à part/ }).click()]); await until('la fenêtre est dessinée', () => w.evaluate(() => { const v = document.querySelector('canvas'); if (!v || v.width < 300) return false; const g = v.getContext('2d'), d = g.getImageData(0, 0, v.width, v.height).data; let s = 0; for (let i = 0; i < d.length; i += 4001) s += d[i]; return s > 100; }));
    await w.keyboard.press('3'); is('les scènes par la fenêtre', await now(({ S }) => S.project.at), 2); await w.close(); await until('fermée', () => now(() => import('./js/ui/live.js').then((m) => !m.stagehand.win)));
  },
  async telephone(x) {
    const { page, now } = x; const seen = (s) => page.locator(s).isVisible(); ok('calques', await seen('#layers') && !await seen('#panel')); await page.locator('.lrow').nth(1).tap(); await page.locator('#tabs button').nth(2).tap(); ok('réglages', await seen('#panel') && !await seen('#layers')); await page.locator('#tabs button').nth(3).tap(); ok('son', await seen('.transport') && !await seen('.scenes')); await page.locator('#tabs button').nth(4).tap(); ok('scènes', await seen('.scenes') && !await seen('.transport'));
    is('rien ne dépasse', await page.evaluate(() => document.documentElement.scrollWidth), 390); await page.locator('#tabs button').nth(1).tap(); await until('effets', () => page.locator('dialog .cell').count()); await page.locator('dialog .cell').nth(4).tap(); ok('posé', await now(({ layerNow }) => layerNow().fx.length > 0));
  },
};
const SET = { projets: {}, reglages: { hash: '#ex-clown' }, effets: { hash: '#ex-clown' }, reagit: { hash: '#ex-clown' }, images: {}, medias: { permissions: ['camera'], args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }, scenes: { hash: '#ex-paupiere' }, exporter: { hash: '#ex-chat' }, fenetre: { hash: '#ex-clown' }, telephone: { hash: '#ex-clown', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  usb: { hash: '#ex-clown', permissions: ['microphone'], args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${join(dir, 'fm1.wav')}`] } };

const site = await serve(), names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(T), left = [...names]; let bad = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (left.length) {
    const n = left.shift(), t = Date.now(); let x, e = null; try { x = await open(site, SET[n]); await Promise.race([T[n](x), wait(75000).then(() => { throw new Error('trop long'); })]); if (x.errors.length) e = new Error([...new Set(x.errors)].slice(0, 4).join('\n')); } catch (q) { e = q; if (x) { await x.page.screenshot({ path: join(dir, n + '.png') }).catch(() => {}); if (x.errors.length) e.message += '\n' + [...new Set(x.errors)].slice(0, 4).join('\n'); } }
    await x?.b.close(); if (e) bad++; console.log(e ? `✗ ${n} (${((Date.now() - t) / 1000).toFixed(0)} s)\n   ${(e.message || String(e)).slice(0, 1500)}\n   ${join(dir, n + '.png')}` : `✓ ${n} (${((Date.now() - t) / 1000).toFixed(0)} s)`);
  }
}));
site.close(); process.exit(bad ? 1 : 0);
