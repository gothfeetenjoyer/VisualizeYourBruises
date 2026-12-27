// The still pictures of the home page, drawn by the engine itself: what is seen before the page moves, and where it cannot. After a change to an example
// or to the scenes at the top:   node tools/vignettes.mjs [ex|haut|essai|apercu|atelier]      (Playwright, like the tests)
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { serve } from '../tests/serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright'), at = (f) => new URL('../img/' + f, import.meta.url), want = process.argv.slice(2), all = (k) => !want.length || want.includes(k);
const site = await serve(), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 1200, height: 630 }, locale: 'fr-FR' });
page.on('pageerror', (e) => console.error(e.stack)); await page.goto(site.url + 'tests/bench.html'); await page.waitForFunction(() => window.ready);
// make: written here, run in the page, it gives a project; at: the picture kept, thirty of them a second
const draw = (make, w, h, { at: n = 16, quality = .8, type = 'image/webp' } = {}) => page.evaluate(async ([make, w, h, n, quality, type]) => {
  const B = window.bench, [E, V, L, W] = await Promise.all(['examples', 'vitrine', 'looks', 'audio/wires'].map((f) => import(`../js/${f}.js`))), p = await eval(make)(E.examples, V, L.LOOKS, B.model, W.wire);
  for (const id of B.model.mediasOf(p)) await B.image(id, '../img/' + id.slice(3) + '.webp'); B.size(w, h); const [a] = await B.play(p, { at: 4.2, n, url: [type, quality] }); return a;
}, [make.toString(), w, h, n, quality, type]);
const put = async (file, data) => { const buf = Buffer.from(data.split(',')[1], 'base64'); await writeFile(at(file), buf); console.log(file, Math.round(buf.length / 1024), 'Ko'); };

if (all('ex')) {
  const ids = await page.evaluate(async () => (await import('../js/examples.js')).examples().map((p) => p.id));
  for (const id of ids) await put(`ex/${id.slice(3)}.webp`, await draw(`(ex) => ex().find((p) => p.id === '${id}')`, 640, 360));
  await put('ex/danse-nuit.webp', await draw((ex) => Object.assign(ex().find((p) => p.id === 'ex-danse'), { at: 1 }), 1280, 720, { quality: .6 }));
}
if (all('haut')) await put('accueil.webp', await draw((ex, V) => V.fit(V.vitrine(), 2, true), 1200, 600, { quality: .5 }));
if (all('essai')) {
  await put('essai.webp', await draw((ex, V, L, M, wire) => { const l = M.layer('image', { media: 'ex:musee/squelette' }); l.p.taille = 1.02; l.fx = L.find((k) => k.id === 'peau').make('dark'); return M.project('', [M.scene('', [l])]); }, 960, 540, { quality: .7 }));
  const crops = { squelette: [.6, .02, .37], grenouille: [.02, .22, .96], regard: [.05, .4, .72], danse: [.4, .02, .5], parade: [.36, .1, .75] }; // left, top, side, in widths then heights of the picture
  for (const [id, [x, y, s]] of Object.entries(crops)) await put(`essai/${id}.webp`, await page.evaluate(async ([id, x, y, s]) => {
    const im = new Image(); im.src = `../img/musee/${id}.webp`; await im.decode(); const side = id === 'danse' || id === 'parade' || id === 'squelette' ? s * im.naturalHeight * (id === 'squelette' ? 1.3 : 1) : s * im.naturalWidth, c = Object.assign(document.createElement('canvas'), { width: 160, height: 160 }), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.fillStyle = '#0a0809'; g.fillRect(0, 0, 160, 160); g.drawImage(im, x * im.naturalWidth, y * im.naturalHeight, side, side, 0, 0, 160, 160); return c.toDataURL('image/webp', .8);
  }, [id, x, y, s]));
}
// what a shared link shows: the skeleton, and the name in its worn letters
if (all('apercu')) {
  const back = await draw((ex, V) => { const p = V.fit(V.vitrine(), 1200 / 630, true), l = p.scenes[0].layers.find((x) => x.name === 'squelette'); l.p.taille = l.w.taille.to = .94; l.p.x = .46; return p; }, 1200, 630, { quality: .95 }), p = await b.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' }); await p.goto(site.url + 'atelier.html'); await p.waitForSelector('.card');
  await p.evaluate(async (back) => {
    const { logo } = await import('./js/ui/logo.js'), name = logo({ lines: ['Visualize', 'Your', 'Bruises'], size: 122, grains: 120 }), dark = document.createElement('div'), im = new Image(); im.src = back; await im.decode(); const s = document.createElement('style'); s.textContent = 'body::after { display: none }'; await new Promise((r) => setTimeout(r, 900));
    im.style.cssText = 'position: fixed; inset: 0; width: 1200px; height: 630px'; dark.style.cssText = 'position: fixed; inset: 0; background: linear-gradient(90deg, #0a0809 34%, #0a080900 62%)'; name.style.cssText = 'position: fixed; left: 28px; top: 50%; translate: 0 -50%'; document.head.append(s); document.body.replaceChildren(im, dark, name);
  }, back); await p.waitForTimeout(300); await writeFile(at('apercu.jpg'), await p.screenshot({ type: 'jpeg', quality: 86 })); console.log('apercu.jpg'); await p.close();
}
// the workshop at work, for the home page and the README
if (all('atelier')) {
  const p = await b.newPage({ viewport: { width: 1440, height: 810 }, locale: 'fr-FR' }); await p.addInitScript(() => localStorage.setItem('vyb-qualite', '720')); await p.goto(site.url + 'atelier.html#ex-regard'); await p.waitForFunction(() => document.body.dataset.view === 'atelier'); await p.waitForTimeout(3000);
  await p.evaluate(() => [...document.querySelectorAll('.lrow')].find((e) => e.textContent.includes('regard')).click()); await p.waitForTimeout(9000); const png = (await p.screenshot()).toString('base64');
  const data = await page.evaluate(async (png) => { const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode(); const c = Object.assign(document.createElement('canvas'), { width: 1440, height: 810 }); c.getContext('2d').drawImage(im, 0, 0); return c.toDataURL('image/webp', .6); }, png); await put('atelier.webp', data); await put('../docs/atelier.webp', data); await p.close();
}
await b.close(); site.close();
