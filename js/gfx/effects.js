// The 43 effects. Each one: its settings, what the sound moves when it is added, and its shader, fx(v) -> colour.
// Lengths in 'px' are those of a picture whose short side is 1080: an effect looks the same at every quality.
// bright, dark: what it starts with instead on a bright or a dark picture.
import { wire } from '../audio/wires.js';

export const num = (k, n, min, max, d, u = '', c = 1) => ({ k, n, t: 'num', min, max, d, u, c });
export const pick = (k, n, o, d = 0) => ({ k, n, t: 'pick', o, d });
export const flag = (k, n, d = false) => ({ k, n, t: 'flag', d });
export const cols = (d, min = d.length, max = d.length) => ({ k: 'cols', n: 'couleurs', t: 'cols', d, min, max });
export const text = (k, n, d) => ({ k, n, t: 'text', d });
const xy = [num('x', 'gauche, droite', -1, 1, 0, '%'), num('y', 'haut, bas', -1, 1, 0, '%')];

export const FAMILIES = ['couleur', 'matière', 'déformer', 'lumière', 'mouvement', 'suivi'];
export const EFFECTS = {};
// a setting that may move this much a second at most, so that nothing flashes faster than three times a second
const slowly = (k, max) => (V, m, dt) => { const was = m[k] ?? V[k]; V[k] = m[k] = was + Math.max(-max * dt, Math.min(max * dt, V[k] - was)); };
const add = (fam, id, name, p, w, glsl, more = {}) => { EFFECTS[id] = { id, name, fam, p, w, glsl, ...more }; };

/* ---------- couleur ---------- */
add('couleur', 'contraste', 'contraste', [num('contraste', 'contraste', 0, 3, 1.5, 'x'), num('lumiere', 'lumière', -.6, .6, 0, '%'), num('saturation', 'saturation', 0, 3, 1.2, 'x'), num('ombres', 'ombres', .3, 3, 1, 'x')], { contraste: wire('kick', 2.3) },
  `vec4 fx(vec2 v){ vec4 c = un(texture(t, v)); vec3 a = pow(max(c.rgb, 0.), vec3(1. / p_ombres)); a = (a - .5) * p_contraste + .5 + p_lumiere; return pm(mix(vec3(L(a)), a, p_saturation), c.a); }`);
add('couleur', 'teinte', 'teinte', [num('tourne', 'tourne', 0, 1, .12, '°360'), num('arc', 'arc-en-ciel', 0, 1, 0, '%'), num('saturation', 'saturation', 0, 2, 1.1, 'x'), num('vitesse', 'vitesse', 0, 1, 0, 'x')], { tourne: wire('bass', .4) },
  `vec4 fx(vec2 v){ vec4 c = un(texture(t, v)); vec3 a = hue(c.rgb, TAU * (p_tourne + ph * .5 + p_arc * (v.x * .8 + v.y * .5 + .3 * vn(v * 3. + T * .1)))); return pm(mix(vec3(L(a)), a, p_saturation), c.a); }`);
add('couleur', 'degrade', 'dégradé', [num('glisse', 'glisse', 0, 1, 0, '%'), num('contraste', 'contraste', .2, 3, 1.15, 'x'), cols(['#14062b', '#7a1fa2', '#ff5f6d', '#ffe29a'], 2, 5)], { contraste: wire('kick', 2), glisse: wire('bass', .1) },
  `vec4 fx(vec2 v){ vec4 c = un(texture(t, v)); float l = (L(c.rgb) - .5) * p_contraste + .5; l = clamp(l, 0., 1.) + p_glisse * 2.; return pm(ramp(1. - abs(1. - mod(l, 2.))), c.a); }`);
add('couleur', 'encres', 'deux encres', [num('decalage', 'décalage', 0, 40, 7, 'px'), num('contraste', 'contraste', .3, 3, 1.25, 'x'), num('grain', 'grain', 0, 1, .5, '%'), cols(['#1b2fbf', '#ff5a5f', '#fff1e4'])], { decalage: wire('kick', 24) },
  `vec4 fx(vec2 v){ vec2 d = vec2(p_decalage) / R; vec4 a = un(texture(t, v + d * vec2(-.5, .2))), b = un(texture(t, v + d * vec2(.6, -.3))); vec2 q = floor(v * R / (1.5 * px));
    float x = smoothstep(.62, .12, (L(a.rgb) - .5) * p_contraste + .5), y = smoothstep(.98, .3, (L(b.rgb) - .5) * p_contraste + .5); x = mix(x, step(h21(q) * .96 + .02, x), p_grain); y = mix(y, step(h21(q + 71.) * .96 + .02, y), p_grain);
    return pm(cols[2] * mix(vec3(1), cols[1], y) * mix(vec3(1), cols[0], x), max(a.a, b.a)); }`);
add('couleur', 'negatif', 'négatif', [num('force', 'force', 0, 1, 1, '%'), num('seuil', 'seulement au-dessus de', 0, 1, 0, '%')], { force: wire('drop', 0) },
  `vec4 fx(vec2 v){ vec4 c = un(texture(t, v)); return pm(mix(c.rgb, 1. - c.rgb, p_force * smoothstep(p_seuil - .04, p_seuil + .04, L(c.rgb) + .05)), c.a); }`, { flash: slowly('force', 6) });
add('couleur', 'seuil', 'seuil', [num('niveau', 'niveau', 0, 1, .5, '%'), num('doux', 'douceur', 0, .5, .03, '%'), num('grain', 'grain', 0, 1, .15, '%'), flag('vide', 'sombre transparent'), cols(['#0d0a0b', '#efe8e0'])], { niveau: wire('kick', .34) },
  `vec4 fx(vec2 v){ vec4 c = un(texture(t, v)); float n = (h21(floor(v * R / (1.6 * px)) + floor(T * 12.)) - .5) * p_grain; float m = smoothstep(p_niveau - p_doux - .006, p_niveau + p_doux + .006, L(c.rgb) + n); return p_vide > .5 ? pm(cols[1], c.a * m) : pm(mix(cols[0], cols[1], m), c.a); }`);
add('couleur', 'chaleur', 'chaleur', [num('glisse', 'glisse', -.6, .6, 0, '%'), num('contraste', 'contraste', .3, 3, 1.1, 'x'), num('ondes', 'ondes', 0, 1, .15, '%')], { glisse: wire('bass', .22) },
  `vec4 fx(vec2 v){ vec4 c = un(texture(t, v)); float l = (L(c.rgb) - .5) * p_contraste + .5 + p_glisse + p_ondes * (fbm(v * 4. + T * .15) - .5); l = clamp(l, 0., 1.) * 5.;
    vec3 h[6] = vec3[6](vec3(.03, .01, .12), vec3(.29, .05, .50), vec3(.78, .16, .30), vec3(.98, .45, .12), vec3(1., .80, .20), vec3(1., .99, .84)); int i = int(min(floor(l), 4.)); return pm(mix(h[i], h[i + 1], smoothstep(0., 1., l - float(i))), c.a); }`);

/* ---------- matière ---------- */
add('matière', 'grain', 'grain', [num('force', 'force', 0, 1, .38, '%'), num('taille', 'taille', 1, 10, 1.7, 'px'), num('couleur', 'couleur', 0, 1, 0, '%'), num('images', 'images par seconde', 0, 30, 18, '')], { force: wire('kick', .7) },
  `float g(vec2 q, float s){ return h21(q + s * 17.31) + h21(q + s * 31.7 + 9.) - 1.; }
   vec4 fx(vec2 v){ vec4 c = un(texture(t, v)); vec2 q = floor(v * R / max(1., p_taille)); float s = mod(floor(T * p_images), 61.); vec3 n = mix(vec3(g(q, s)), vec3(g(q, s), g(q + 37., s), g(q + 71., s)), p_couleur); float l = L(c.rgb); return pm(c.rgb + n * p_force * (.3 + .7 * (1. - abs(2. * l - 1.))) * .75, c.a); }`);
add('matière', 'points', 'points', [num('taille', 'taille', 1.2, 24, 3.2, 'px', 2), num('densite', 'densité', .2, 3, 1.25, 'x'), num('contraste', 'contraste', .3, 4, 1.35, 'x'), num('tremble', 'tremblement', 0, 1, .25, '%'), flag('couleur', 'garder les couleurs'), cols(['#efe7e0', '#0a0809'])], { densite: wire('kick', 2.1) },
  `vec4 fx(vec2 v){ vec2 P = v * R; float ink = 0.; vec3 tint = cols[0]; float a0 = texture(t, v).a; float al = a0, st = floor(T * 9.);
    for (int k = 0; k < 4; k++) { float f = float(k), a = .4 + f * 1.3, s = max(1.6, p_taille * (1.55 + .22 * f)); mat2 m = rot(a); vec2 g = m * P / s + f * 7.3, id = floor(g), r = h22(id + f * 31.);
      vec2 c = .28 + .44 * r + p_tremble * .22 * (h22(id + st * 3.1 + f) - .5); vec2 w = (transpose(m) * ((id + c - f * 7.3) * s)) / R; vec4 q = un(texture(t, w));
      float l = clamp((L(q.rgb) - .5) * p_contraste + .5, 0., 1.) * p_densite; l *= l * .55 + .45; float on = step(h21(id * 1.7 + f * 11.) * .985 + .015, l) * step(.35, q.a), rad = .2 + .24 * min(1., l), aa = .75 / s, d = length(g - id - c), z = on * smoothstep(rad + aa, rad - aa, d);
      if (z > ink) tint = mix(cols[0], q.rgb * 1.15, p_couleur); ink = max(ink, z); }
    return pm(mix(cols[1], tint, ink), max(al, 0.)); }`);
add('matière', 'trame', 'trame', [num('taille', 'taille des points', 3, 60, 11, 'px', 1.6), num('encre', 'encre', 0, 1.4, 1, '%'), num('decalage', 'décalage', 0, 24, 3, 'px'), num('angle', 'angle', 0, 90, 15, '°'), pick('style', 'style', ['quatre encres', 'une encre', 'lignes']), cols(['#0c61b2', '#e5291f', '#ffcc19', '#171019', '#f7eedb'])], { taille: wire('kick', 17) },
  `float sc(vec2 P, float a, float s){ vec2 q = rot(a) * P * TAU / s; return p_style > 1.5 ? .5 + .5 * cos(q.y) : (cos(q.x) + cos(q.y)) * .25 + .5; }
   float hit(float c, vec2 P, float a){ float s = p_taille; return clamp((c * p_encre - sc(P, a, s)) * max(1.2, s * .32) + .5, 0., 1.) * step(.015, c); }
   vec4 fx(vec2 v){ vec2 P = v * R, d = p_decalage / R; float a = radians(p_angle), al = texture(t, v).a; vec3 pap = cols[4];
    if (p_style > .5) { float k = 1. - L(un(texture(t, v)).rgb); return pm(mix(pap, cols[3], hit(k * .96 + .02, P, a + .5)), al); }
    vec3 c1 = un(texture(t, v + d * vec2(.9, -.6))).rgb, c2 = un(texture(t, v + d * vec2(-.8, .7))).rgb, c3 = un(texture(t, v)).rgb;
    float k = pow(clamp(1. - max(c3.r, max(c3.g, c3.b)), 0., 1.), 1.25), kk = 1. - k + 1e-3; float C = clamp((1. - c1.r - k) / kk, 0., 1.), Ma = clamp((1. - c2.g - k) / kk, 0., 1.), Y = clamp((1. - c3.b - k) / kk, 0., 1.);
    vec3 r = pap; r *= mix(vec3(1), cols[2], hit(Y, P, a - .26) * .95); r *= mix(vec3(1), cols[1], hit(Ma, P, a + 1.05) * .95); r *= mix(vec3(1), cols[0], hit(C, P, a) * .95); r *= mix(vec3(1), cols[3], hit(k, P, a + .52) * .95); return pm(r, al); }`);
add('matière', 'tramage', 'tramage', [num('taille', 'taille', 1, 24, 4, 'px', 1.5), num('contraste', 'contraste', .3, 3, 1.15, 'x'), num('lumiere', 'lumière', -.5, .5, 0, '%'), num('niveaux', 'niveaux', 2, 8, 2, ''), flag('couleur', 'garder les couleurs'), cols(['#0d0a0b', '#efe8e0'])], { lumiere: wire('kick', .22) },
  `float by(vec2 p){ ivec2 q = ivec2(p) & 7; int x = q.x ^ q.y, y = q.y; return (float(((x & 1) << 5) | ((y & 1) << 4) | ((x & 2) << 2) | ((y & 2) << 1) | ((x & 4) >> 1) | ((y & 4) >> 2)) + .5) / 64.; }
   vec4 fx(vec2 v){ float s = max(1., floor(p_taille + .5)); vec2 g = floor(v * R / s); vec4 c = un(texture(t, (g + .5) * s / R)); float n = floor(p_niveaux + .5) - 1., b = by(g); vec3 a = (c.rgb - .5) * p_contraste + .5 + p_lumiere;
    if (p_couleur > .5) return pm(floor(a * n + b) / n, step(.5, c.a)); return pm(mix(cols[0], cols[1], clamp(floor(L(a) * n + b) / n, 0., 1.)), step(.5, c.a)); }`);
add('matière', 'lettres', 'lettres', [num('taille', 'taille', 8, 90, 20, 'px', 1.6), num('contraste', 'contraste', .3, 3, 1.2, 'x'), num('lumiere', 'lumière', -.5, .5, 0, '%'), text('mots', 'lettres, du sombre au clair', ' .:+xo%#@'), flag('couleur', 'garder les couleurs', true), cols(['#efe8e0', '#0c0a0b'])], { lumiere: wire('kick', .25) },
  `uniform sampler2D atlas; uniform float glyphs;
   vec4 fx(vec2 v){ vec2 s = vec2(p_taille * .62, p_taille), g = v * R / s, id = floor(g), f = g - id; vec4 c = un(texture(t, (id + .5) * s / R)); float l = clamp((L(c.rgb) - .5) * p_contraste + .5 + p_lumiere, 0., .999); float k = floor(l * glyphs);
    float m = texture(atlas, vec2((k + clamp(f.x, .02, .98)) / glyphs, 1. - f.y)).a; vec3 ink = p_couleur > .5 ? c.rgb / max(.22, max(c.r, max(c.g, c.b))) * (.42 + .58 * l) : cols[0]; return pm(mix(cols[1], ink, m), step(.4, c.a)); }`, { atlas: true });
add('matière', 'contours', 'contours', [num('force', 'force', 0, 5, 1.6, 'x'), num('epaisseur', 'épaisseur', .6, 10, 1.6, 'px'), num('seuil', 'seuil', 0, 1, .12, '%'), num('fond', 'image derrière', 0, 1, 0, '%'), cols(['#efe8e0', '#0c0a0b'])], { force: wire('kick', 3.4) },
  `float g(vec2 p){ vec4 c = texture(t, p); return L(c.rgb) + c.a * .35; }
   vec4 fx(vec2 v){ vec2 e = p_epaisseur / R; float a = g(v + vec2(-e.x, e.y)), b = g(v + vec2(0, e.y)), c = g(v + e), d = g(v - vec2(e.x, 0)), f = g(v + vec2(e.x, 0)), h = g(v - e), i = g(v - vec2(0, e.y)), j = g(v + vec2(e.x, -e.y));
    float m = clamp((length(vec2(a + 2. * d + h - c - 2. * f - j, a + 2. * b + c - h - 2. * i - j)) * .5 - p_seuil * .5) * p_force * 1.6, 0., 1.); vec4 s = texture(t, v); vec4 u = un(s); float al = max(s.a, m); return pm(mix(mix(cols[1], u.rgb, p_fond), cols[0], m), al); }`);
add('matière', 'relief', 'relief', [num('force', 'force', 0, 4, 1.1, 'x'), num('taille', 'taille', .6, 14, 2.4, 'px'), num('angle', 'lumière venue de', 0, 360, 135, '°'), num('gris', 'gris', 0, 1, .35, '%')], { force: wire('kick', 2.6) },
  `vec4 fx(vec2 v){ float a = radians(p_angle); vec2 e = vec2(cos(a), sin(a)) * p_taille / R; float d = L(texture(t, v - e).rgb) - L(texture(t, v + e).rgb) + .5 * (L(texture(t, v - e * 2.2).rgb) - L(texture(t, v + e * 2.2).rgb)); vec4 c = un(texture(t, v)); return pm(mix(c.rgb, vec3(.46), p_gris) + d * p_force, c.a); }`);
add('matière', 'tele', 'télé', [num('lignes', 'lignes', 0, 1, .6, '%'), num('points', 'points de couleur', 0, 1, .5, '%'), num('courbe', 'écran bombé', 0, 1, .3, '%'), num('halo', 'halo', 0, 1, .35, '%'), num('saute', 'saute', 0, 1, 0, '%')], { halo: wire('kick', 1), saute: wire('drop', .8) },
  `vec4 fx(vec2 v){ vec2 q = v - .5; q *= 1. + p_courbe * .55 * dot(q, q); q += .5; q.y = fract(q.y + p_saute * floor(fract(T * 1.7) * 5.) / 5. * step(.02, p_saute)); q.x += p_saute * .05 * (vn(vec2(q.y * 30., T * 20.)) - .5);
    vec2 e = 1.6 * px / R; vec4 c = texture(t, q); vec4 g = vec4(0); for (int i = 0; i < 8; i++) { float k = float(i) / 8. * TAU; g += texture(t, q + vec2(cos(k), sin(k)) * e * 5.) + texture(t, q + vec2(cos(k + .4), sin(k + .4)) * e * 11.); } g /= 16.;
    float s = max(2., 3.2 * px), y = v.y * R.y / s, x = v.x * R.x / max(1., px * 1.15); vec3 m = mix(vec3(1), .55 + .9 * vec3(step(mod(x, 3.), 1.), step(abs(mod(x, 3.) - 1.5), .5), step(2., mod(x, 3.))), p_points * .75); float ln = mix(1., .55 + .6 * (.5 + .5 * cos(y * TAU)), p_lignes);
    vec2 b = smoothstep(vec2(0), vec2(.012), q) * smoothstep(vec2(0), vec2(.012), 1. - q); float in_ = mix(1., b.x * b.y, step(.01, p_courbe)); vec3 r = un(c).rgb * m * ln * 1.08; r = 1. - (1. - min(r, 1.)) * (1. - un(g).rgb * un(g).rgb * p_halo * .7); r *= 1. - .35 * p_courbe * dot(q - .5, q - .5) * 3.; return vec4(clamp(r, 0., 1.) * c.a * in_, c.a); }`);
add('matière', 'vhs', 'vhs', [num('decroche', 'décrochage', 0, 1, .25, '%'), num('bave', 'couleurs qui bavent', 0, 1, .5, '%'), num('bruit', 'neige', 0, 1, .3, '%'), num('vitesse', 'vitesse', 0, 4, 1, 'x')], { decroche: wire('kick', .8) },
  `vec4 fx(vec2 v){ float ln = floor(v.y * R.y / (2. * px)), s = floor(T * 24.); float b = fract(ph * .11 + .3) * 1.3 - .15, d = v.y - b; float band = smoothstep(.09, 0., abs(d)); float j = (vn(vec2(ln * .09, T * 9.)) - .5) * .012 + (h21(vec2(ln, s)) - .5) * .003; j += band * (.05 + .1 * vn(vec2(ln * .4, s))) ; j *= p_decroche * 2.4;
    vec2 q = vec2(v.x + j, v.y); vec4 c = texture(t, q); vec3 y = vec3(0); float e = 13. * px * p_bave / R.x; for (int i = 0; i < 7; i++) y += un(texture(t, q - vec2(e * float(i) - e, 0.))).rgb / 7.; vec3 u = un(c).rgb; float l = L(u); vec3 r = l + (y - L(y)) * 1.35; r = mix(u, r, min(1., p_bave * 2.));
    float n = h21(vec2(floor(v.x * R.x / (3. * px)), ln) + s * 13.) - .5; r += n * p_bruit * .35 + band * p_decroche * step(.72, h21(vec2(floor(v.x * R.x / (22. * px)), ln + s))) * .55; r *= .94 + .06 * cos(v.y * R.y / px * 2.1); return pm(r * .95 + .03, max(c.a, 0.)); }`);
add('matière', 'cellules', 'cellules', [num('taille', 'taille', 5, 70, 11, 'px', 1.5), num('contraste', 'contraste', .2, 3, 1.5, 'x'), num('vie', 'vie', 0, 1, .35, '%'), num('lumiere', 'lumière', -.5, .5, 0, '%'), flag('couleur', 'garder les couleurs'), cols(['#0d0a0b', '#efe8e0'])], { vie: wire('kick', 1), lumiere: wire('bass', .16) },
  { grow: `uniform sampler2D s; uniform float first; uniform vec2 S;
   vec4 fx(vec2 v){ vec4 c = un(texture(t, v)); float l = clamp((L(c.rgb) - .5) * p_contraste + .5 + p_lumiere, 0., 1.); if (first > .5) return vec4(h21(floor(v * S)), 0, 0, 1);
    float a = 0., b = 0., wa = 0., wb = 0.; for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) { float r = float(x * x + y * y); if (r > 12.5) continue; float q = texture(s, v + vec2(x, y) / S).r, g = exp(-r / 2.3), h = exp(-r / 9.); a += q * g; wa += g; b += q * h; wb += h; }
    float u = texture(s, v).r, n = vn(v * S * .22 + vec2(T * .9, -T * .6)) - .5; float to = .5 + (a / wa - b / wb) * 7.5 + (l - .5) * .95 + n * p_vie * .9; return vec4(mix(u, clamp(to, 0., 1.), .32), 0, 0, 1); }`,
    main: `uniform sampler2D s; uniform vec2 S;
   float sm(vec2 p){ vec2 q = p * S - .5, i = floor(q), f = q - i; f = f * f * (3. - 2. * f); return texture(s, (i + f + .5) / S).r; }
   vec4 fx(vec2 v){ float a = sm(v), w = fwidth(a) + .02; float m = smoothstep(.5 - w, .5 + w, a); vec4 c = un(texture(t, v)); return pm(p_couleur > .5 ? mix(c.rgb * .22, c.rgb * 1.15, m) : mix(cols[0], cols[1], m), c.a); }` },
  { run(x) {
    const w = Math.round(x.w / x.V.taille * 6.2), h = Math.round(x.h / x.V.taille * 6.2), W = Math.max(24, Math.min(700, w)), H = Math.max(14, Math.min(700, h)), key = W >> 2;
    if (!x.inst.k || Math.abs(x.inst.k - key) > 1) { x.inst.k = key; x.inst.W = W; x.inst.H = H; x.inst.first = 1; } const S = [x.inst.W, x.inst.H];
    for (let i = 0; i < (x.inst.first ? 12 : 2); i++) { const [a, b] = x.swap('s', S[0], S[1], true); if (!x.pass('grow', b, { s: a, S, first: x.inst.first ? 1 : 0 })) return false; x.inst.first = 0; }
    return x.pass('main', x.out, { s: x.now('s'), S });
  } });

/* ---------- déformer ---------- */
add('déformer', 'vagues', 'vagues', [num('force', 'force', 0, 160, 24, 'px', 1.4), num('taille', 'taille', 30, 900, 260, 'px', 1.5), num('vitesse', 'vitesse', 0, 4, .7, 'x'), num('sens', 'sens', 0, 180, 60, '°')], { force: wire('bass', 62) },
  `vec4 fx(vec2 v){ vec2 P = v * R, d = vec2(cos(radians(p_sens)), sin(radians(p_sens))), n = vec2(-d.y, d.x); float a = dot(P, d) / p_taille * TAU, b = dot(P, n) / p_taille * TAU * .83; P += n * p_force * sin(a + ph * 2.) + d * p_force * .8 * sin(b - ph * 1.7 + .6 * sin(a * .5)); return M(P / R); }`);
// each kick sends a wave across the picture, which goes on after it; the bass holds a swell under it as long as it lasts (made for the 808)
add('déformer', 'ondule', 'ondulation', [num('coup', 'vague lancée', 0, 1, 0, '%'), num('force', 'hauteur des vagues', 0, 160, 44, 'px', 1.4), num('houle', 'houle', 0, 120, 5, 'px', 1.4), num('taille', 'longueur d’onde', 60, 900, 300, 'px', 1.5), num('vitesse', 'vitesse', .1, 4, 1, 'x'), num('duree', 'durée', .2, 4, 1.3, 's'), pick('depart', 'les vagues partent', ['du centre', 'du bas', 'de la gauche', 'des deux côtés']), num('reflet', 'reflet', 0, 1, .3, '%')], { coup: wire('kick', 1), houle: wire('bass', 34) },
  `uniform vec2 waves[6];
   vec4 fx(vec2 v){ vec2 q = (v - .5) * vec2(A, 1.), D = vec2(0.); float l = p_taille / R.y, slope = 0., k = TAU / l;
     vec2 way = vec2(0., 1.); float d = q.y + .5; if (p_depart < .5) { d = length(q); way = q / max(d, 1e-3) * smoothstep(0., l * .5, d); } else if (p_depart > 2.5) { d = .5 * A - abs(q.x); way = vec2(-sign(q.x) * smoothstep(0., l * .3, abs(q.x)), 0.); } else if (p_depart > 1.5) { d = q.x + .5 * A; way = vec2(1., 0.); }
     vec2 n = vec2(-way.y, way.x); float bend = d + .05 * (vn(q * 3. + seed) - .5);
     for (int i = 0; i < 6; i++) { float s = waves[i].y; if (s <= 0.) continue; float x = bend - waves[i].x * .85, e = exp(-x * x / (l * l * (.7 + waves[i].x))) * s; D += way * e * sin(k * x); slope += e * cos(k * x); }
     D *= p_force; float a = k * .62 * q.x + ph * 1.9, b = k * .5 * q.y - ph * 1.5, h1 = sin(b + .7 * sin(a * .5)), h2 = sin(a + .6 * sin(b * .7)); D += p_houle * vec2(h1, h2 * .8); slope = slope * min(1., p_force / (30. * px)) + .5 * cos(a + .6 * sin(b * .7)) * min(1., p_houle / (30. * px));
     vec4 c = M(v + D / R); c.rgb *= 1. + p_reflet * .8 * slope; c.rgb = min(c.rgb, vec3(c.a)); return c; }`,
  { run(x) {
    const { V, inst: I, ph } = x, L = I.waves ??= [], rise = V.coup - (I.was ?? V.coup); I.was = V.coup;
    if (rise > .12 && !(x.T - I.last < .07)) { L.unshift([ph, .35 + .65 * V.coup]); I.last = x.T; L.length = Math.min(6, L.length); }
    // how far each one has gone and what is left of it; one that comes from before the clock turned round is over
    const waves = new Float32Array(12); L.forEach(([p0, s], i) => { const age = (ph - p0) / Math.max(.1, V.vitesse); if (age >= 0 && age < V.duree) waves.set([ph - p0, s * (1 - age / V.duree) ** 1.5], i * 2); }); return x.pass('main', x.out, { waves });
  } });
add('déformer', 'loupe', 'loupe', [num('force', 'force', -1, 1, .45, '%'), num('rayon', 'taille', .05, 1.4, .5, '%'), ...xy, num('bord', 'bord coloré', 0, 1, .2, '%')], { force: wire('kick', .85) },
  `vec4 at(vec2 q, vec2 c, float k){ float r = length(q - c) / p_rayon; if (r < 1.) { float s = p_force * k, z = s > 0. ? mix(1. - .82 * s, 1., pow(r, 1.6)) : 1. - s * 1.6 * (1. - r) * (1. - r); q = c + (q - c) * z; } return M(q / vec2(A, 1.) + .5); }
   vec4 fx(vec2 v){ vec2 q = (v - .5) * vec2(A, 1.), c = vec2(p_x * A, p_y) * .5; vec4 a = at(q, c, 1.); if (p_bord < .01) return a; vec4 r = at(q, c, 1. + p_bord * .3), b = at(q, c, 1. - p_bord * .3); return vec4(r.r, a.g, b.b, max(a.a, max(r.a, b.a))); }`);
add('déformer', 'fondre', 'fondre', [num('force', 'force', 0, 1, .4, '%'), num('taille', 'largeur des gouttes', 20, 500, 130, 'px', 1.5), num('depuis', 'depuis le haut', 0, 1, .3, '%'), num('vitesse', 'vitesse', 0, 3, .4, 'x')], { force: wire('bass', .72) },
  `vec4 fx(vec2 v){ float x = v.x * R.x / p_taille, y = 1. - v.y, n = vn(vec2(x, ph * .3)) * .7 + vn(vec2(x * 2.7 + 9., ph * .5)) * .3, y0 = p_depuis * (.5 + n), d = max(0., y - y0); float off = d * p_force * smoothstep(.22, .7, n) * 1.05; float wob = sin(v.y * 9. + ph * 1.3 + n * 6.) * .012 * p_force * smoothstep(0., .3, d); return M(vec2(v.x + wob, 1. - (y - off))); }`);
add('déformer', 'coulures', 'coulures', [num('longueur', 'longueur', 0, 1, .72, '%'), num('vitesse', 'vitesse', .1, 5, 1.2, 'x'), num('seuil', 'depuis', 0, 1, .55, '%'), pick('quoi', 'coule', ['les clairs', 'les sombres']), num('sens', 'sens', 0, 360, 270, '°')], { vitesse: wire('kick', 3.6) },
  { flow: `uniform sampler2D s;
   vec4 fx(vec2 v){ float a = radians(p_sens); vec2 d = vec2(cos(a), sin(a)), n = vec2(-d.y, d.x), P = v * R; float lane = floor(dot(P, n) / (2.5 * px)), sp = (.25 + 1.5 * pow(h11(lane + 3.), 2.)) * (.5 + vn(vec2(lane * .06, T * .4))); vec2 q = v - d * sp * p_vitesse * dt * 420. * px / R; vec4 p = texture(s, q); if (q != clamp(q, 0., 1.)) p.a = 0.;
    vec4 c = un(texture(t, v)); float l = L(c.rgb); if (p_quoi > .5) l = 1. - l; float k = smoothstep(p_seuil - .03, p_seuil + .05, l) * c.a, w = p.a * exp(-dt * mix(9., .35, p_longueur) * (.4 + 1.2 * h11(lane + 40.))); return k >= w ? vec4(c.rgb, k) : vec4(p.rgb, w); }`,
    main: `uniform sampler2D s; vec4 fx(vec2 v){ vec4 c = texture(t, v), p = texture(s, v); float w = smoothstep(.02, .35, p.a); return over(vec4(p.rgb, 1.) * w, c); }` },
  { run(x) { const [a, b] = x.swap('s', x.w, x.h); return x.pass('flow', b, { s: a }) && x.pass('main', x.out, { s: b }); }, bright: { quoi: 1 } });
add('déformer', 'eparpiller', 'éparpiller', [num('force', 'force', 0, 1, .28, '%'), num('taille', 'taille des grains', 1, 80, 4, 'px', 2), num('nuage', 'par endroits', 0, 1, .6, '%'), num('vitesse', 'vitesse', 0, 12, 2, 'x')], { force: wire('kick', .75) },
  `vec4 fx(vec2 v){ vec2 P = v * R, g = floor(P / max(1., p_taille)); float st = floor(ph * 3.), m = smoothstep(mix(-.3, .42, p_nuage), mix(.2, .72, p_nuage), fbm(v * vec2(A, 1.) * 3.2 + vec2(ph * .06, 2.))); vec2 r = h22(g + st * 7.) - .5; float far = pow(h21(g + 5.), 3.); return M(v + r * m * p_force * (90. + 520. * far) * px / R); }`);
add('déformer', 'kaleido', 'kaléidoscope', [num('branches', 'branches', 2, 24, 6, ''), num('zoom', 'zoom', .3, 3, 1, 'x'), num('tourne', 'angle', 0, 360, 0, '°'), num('vitesse', 'vitesse', -2, 2, .15, 'x'), ...xy, flag('plein', 'remplir l’image', true)], { zoom: wire('kick', 1.35) },
  `vec4 fx(vec2 v){ vec2 q = (v - .5) * vec2(A, 1.); float r = length(q) / p_zoom; if (p_plein > .5) r = abs(mod(r + .4, .8) - .4); float s = TAU / floor(p_branches + .5), a = atan(q.y, q.x) + ph * .4; a = abs(mod(a, s) - s * .5) + radians(p_tourne) - ph * .25; return M(vec2(cos(a), sin(a)) * r / vec2(A, 1.) + .5 + vec2(p_x, p_y) * .5); }`);
add('déformer', 'tordre', 'tordre', [num('force', 'force', -1, 1, .22, '%'), num('rayon', 'taille', .1, 1.6, .75, '%'), ...xy, num('vitesse', 'vitesse', -2, 2, 0, 'x')], { force: wire('bass', .55) },
  `vec4 fx(vec2 v){ vec2 c = vec2(p_x * A, p_y) * .5, q = (v - .5) * vec2(A, 1.) - c; float r = length(q) / p_rayon; q = rot((p_force * 1.5 + sin(ph) * .25 * step(.001, abs(p_vitesse))) * TAU * .6 * exp(-r * r * 3.2)) * q; return M((q + c) / vec2(A, 1.) + .5); }`);
add('déformer', 'carreaux', 'carreaux', [num('taille', 'taille', 4, 240, 34, 'px', 1.6), pick('forme', 'forme', ['carrés', 'ronds', 'triangles', 'losanges']), num('ecart', 'écart', 0, .8, 0, '%')], { taille: wire('kick', 70) },
  `vec4 fx(vec2 v){ vec2 P = v * R, c; float s = p_taille, m = 1., e = 1.3 / s; if (p_forme > 1.5 && p_forme < 2.5) { vec2 g = vec2(P.x / s, P.y / (s * .866)), i = floor(g), f = g - i; float od = mod(i.x + i.y, 2.), up = od < .5 ? step(f.y, 1. - abs(f.x - 0.) ) : 0.; vec2 h = vec2(g.x, i.y); float k = floor(h.x + (mod(i.y + floor(h.x), 2.) < .5 ? 0. : 0.)); float sl = mod(i.y + i.x, 2.) < .5 ? f.x : 1. - f.x; float side = step(f.y, sl); c = vec2((i.x + (side > .5 ? (sl == f.x ? .72 : .28) : (sl == f.x ? .28 : .72))) * s, (i.y + (side > .5 ? .33 : .67)) * s * .866); }
    else if (p_forme > 2.5) { vec2 q = vec2(P.x + P.y, P.x - P.y) / s, i = floor(q), f = q - i; c = vec2(i.x + i.y + 1., i.x - i.y) * s * .5; vec2 b = min(f, 1. - f); m = smoothstep(p_ecart * .5 - e, p_ecart * .5 + e, min(b.x, b.y) + 1e-4); }
    else { vec2 i = floor(P / s), f = P / s - i; c = (i + .5) * s; vec2 b = min(f, 1. - f); if (p_forme > .5) m = smoothstep(.5 * (1. - p_ecart) + e, .5 * (1. - p_ecart) - e, length(f - .5)); else m = p_ecart < .005 ? 1. : smoothstep(p_ecart * .5 - e, p_ecart * .5 + e, min(b.x, b.y)); }
    float k = s * .22; vec4 a = texture(t, c / R) + texture(t, (c + vec2(k, k)) / R) + texture(t, (c + vec2(-k, k)) / R) + texture(t, (c - vec2(k, k)) / R) + texture(t, (c + vec2(k, -k)) / R); return a / 5. * m; }`);

/* ---------- lumière ---------- */
add('lumière', 'halo', 'halo', [num('force', 'force', 0, 3, 1.1, 'x'), num('taille', 'taille', 4, 240, 60, 'px', 1.5), num('seuil', 'depuis', 0, 1, .38, '%'), flag('teinter', 'teinter'), cols(['#ff6a5e'])], { force: wire('kick', 2) },
  { bright: `vec4 fx(vec2 v){ vec4 c = texture(t, v); return c * smoothstep(p_seuil - .15, p_seuil + .25, L(un(c).rgb)); }`,
    main: `uniform sampler2D g; vec4 fx(vec2 v){ vec4 c = texture(t, v), h = texture(g, v); vec3 k = h.rgb; if (p_teinter > .5) k = L(k) * cols[0] * 1.7; k = 1. - exp(-k * p_force * .95); vec3 r = 1. - (1. - c.rgb) * (1. - k); return vec4(r, clamp(max(c.a, L(k) * 1.4), 0., 1.)); }` },
  { run(x) { const h = x.take(x.w / 2, x.h / 2); if (!x.pass('bright', h)) { x.give(h); return false; } const g = x.blur(h, x.V.taille / 2); const ok = x.pass('main', x.out, { g }); x.give(h, g); return ok; } });
add('lumière', 'flou', 'flou', [num('force', 'force', 0, 160, 14, 'px', 1.6), pick('genre', 'genre', ['doux', 'en ligne', 'en zoom', 'en rond']), num('angle', 'angle', 0, 180, 0, '°')], { force: wire('kick', 46) },
  { main: `uniform sampler2D g; vec4 fx(vec2 v){ if (p_genre < .5) return texture(g, v); vec4 s = vec4(0); float n = h21(v * R + fract(T) * 60.), w = 0.; vec2 q = (v - .5) * vec2(A, 1.); for (int i = 0; i < 20; i++) { float k = ((float(i) + n) / 20. - .5) * 2.; vec2 p; if (p_genre < 1.5) p = v + vec2(cos(radians(p_angle)), sin(radians(p_angle))) * k * p_force / R; else if (p_genre < 2.5) p = .5 + q * (1. + k * p_force / R.y * 1.8) / vec2(A, 1.); else p = .5 + rot(k * p_force / R.y * 1.8) * q / vec2(A, 1.); s += M(p); w += 1.; } return s / w; }` },
  { run(x) { if (x.V.genre) return x.pass('main', x.out); const g = x.blur(x.src, x.V.force), ok = x.pass('main', x.out, { g }); x.give(g); return ok; } });
add('lumière', 'bords', 'bords flous', [num('force', 'force', 0, 120, 42, 'px', 1.4), num('net', 'partie nette', 0, 1.2, .42, '%'), num('noir', 'assombrir', 0, 1, .35, '%'), ...xy], { net: wire('kick', .7) },
  { main: `uniform sampler2D g; vec4 fx(vec2 v){ vec4 c = texture(t, v), b = texture(g, v); vec2 q = (v - .5) * vec2(A * .78, 1.) - vec2(p_x * A * .78, p_y) * .5; float m = smoothstep(p_net * .5, p_net * .5 + .34, length(q)); vec4 r = mix(c, b, m); r.rgb *= 1. - p_noir * m * .9; return r; }` },
  { run(x) { const g = x.blur(x.src, x.V.force), ok = x.pass('main', x.out, { g }); x.give(g); return ok; } });
add('lumière', 'aberration', 'aberration', [num('decalage', 'décalage', 0, 120, 9, 'px', 1.6), pick('genre', 'genre', ['en ligne', 'depuis le centre']), num('angle', 'angle', 0, 180, 0, '°'), num('etale', 'étalement', 0, 1, .4, '%')], { decalage: wire('kick', 38) },
  `vec4 fx(vec2 v){ vec2 d = p_genre < .5 ? vec2(cos(radians(p_angle)), sin(radians(p_angle))) * p_decalage / R : (v - .5) * p_decalage / R.y * 3.; vec4 r = M(v - d), g = M(v), b = M(v + d); vec4 h = vec4(r.r, g.g, b.b, max(g.a, max(r.a, b.a))); if (p_etale < .02) return h; vec3 s = vec3(0), w = vec3(0); float a = 0.;
    for (int i = 0; i < 9; i++) { float x = float(i) / 8.; vec3 k = vec3(max(0., 1. - x * 1.7), max(0., 1. - abs(x - .5) * 2.6), max(0., x * 1.7 - .7)); vec4 c = M(v + d * (x * 2. - 1.) * 1.25); s += c.rgb * k; w += k; a = max(a, c.a); } return mix(h, vec4(s / w, a), p_etale); }`);
add('lumière', 'fuite', 'fuite', [num('force', 'force', 0, 1, .6, '%'), num('etendue', 'étendue', 4, 160, 42, 'px', 1.4), pick('quoi', 'sort', ['des sombres', 'des clairs']), num('nuage', 'par endroits', 0, 1, .6, '%'), num('vitesse', 'vitesse', 0, 3, .3, 'x'), cols(['#8e1220', '#e39a98'])], { force: wire('bass', 1) },
  { key: `vec4 fx(vec2 v){ vec4 c = un(texture(t, v)); float l = L(c.rgb); if (p_quoi < .5) l = 1. - l; return vec4(smoothstep(.42, .8, l) * c.a); }`,
    main: `uniform sampler2D g, h; vec4 fx(vec2 v){ vec4 c = texture(t, v), u = un(c); float n = fbm(v * vec2(A, 1.) * 3. + vec2(ph * .08, -ph * .05) + seed), here = smoothstep(mix(-.2, .46, p_nuage), mix(.3, .64, p_nuage), n), deep = smoothstep(.6, .76, n) * p_nuage;
    float wide = texture(g, v).r, near = texture(h, v).r, open = 1. - smoothstep(.55, 1., wide), edge = smoothstep(.15, .95, 4. * near * (1. - near)); float a = clamp(wide * 2.4 * open * here * p_force * (1. - .9 * smoothstep(.35, .85, near)), 0., 1.), b = clamp((edge * here * .9 + deep * smoothstep(.25, .75, near) * open * 1.4) * p_force * 1.3, 0., 1.);
    vec3 r = mix(u.rgb, mix(cols[1], cols[1] * u.rgb * 1.6, .35), a * .9); r = mix(r, cols[0], b); return pm(r, max(c.a, max(a, b))); }` },
  { run(x) { const k = x.take(x.w / 2, x.h / 2); if (!x.pass('key', k)) { x.give(k); return false; } const g = x.blur(k, x.V.etendue / 2), h = x.blur(k, x.V.etendue / 7), ok = x.pass('main', x.out, { g, h }); x.give(k, g, h); return ok; }, dark: { quoi: 1 } });
add('lumière', 'fumee', 'fumée', [num('force', 'quantité', 0, 1, .5, '%'), num('monte', 'monte', -2, 2, .6, 'x'), num('tourne', 'tourbillons', 0, 2, 1, 'x'), num('duree', 'durée', 0, 1, .7, '%'), pick('quoi', 'sort', ['des clairs', 'des sombres', 'de partout'])], { force: wire('kick', 1), tourne: wire('bass', 1.6) },
  { flow: `uniform sampler2D s; uniform vec2 S;
   vec4 fx(vec2 v){ vec2 q = v * vec2(A, 1.); vec2 u = curl(q * 2.1 + vec2(seed, -T * .06)) * .16 * p_tourne + curl(q * 6.3 + vec2(3., T * .11)) * .035 * p_tourne + vec2(.02 * sin(T * .3), .16 * p_monte); vec2 b = v - u * dt * 1.6 / vec2(A, 1.); vec4 p = texture(s, b); if (b != clamp(b, 0., 1.)) p = vec4(0);
    vec4 c = texture(t, v); float l = L(un(c).rgb), k = p_quoi < .5 ? smoothstep(.2, .7, l) : p_quoi < 1.5 ? smoothstep(.6, .15, l) : 1.; k *= c.a * smoothstep(.42, .68, fbm(q * 5. + vec2(0., -T * .5))); float e = clamp(k * p_force * dt * 9., 0., 1.); vec4 n = vec4(un(c).rgb, 1.) * e; return n + p * (1. - e) * exp(-dt * mix(4., .28, p_duree)); }`,
    // thin over the shape it comes from, whose own shadows must stay readable; full around it
    main: `uniform sampler2D s, g; vec4 fx(vec2 v){ vec4 c = texture(t, v), k = texture(s, v), h = texture(g, v); float m = p_quoi < .5 ? L(h.rgb) : p_quoi < 1.5 ? h.a - L(h.rgb) : h.a * .4; k = clamp(k * 1.7, 0., 1.) * (1. - .88 * smoothstep(.05, .38, m)); vec3 r = c.rgb * (1. - k.a * .55) + k.rgb * (p_quoi < 1.5 && p_quoi > .5 ? vec3(.8) : 1. - c.rgb * .5); return vec4(min(r, 1.), max(c.a, k.a)); }` },
  { run(x) { const W = x.w / 2, H = x.h / 2, [a, b] = x.swap('s', W, H, true); if (!x.pass('flow', b, { s: a })) return false; const g = x.blur(x.src, 40), ok = x.pass('main', x.out, { s: b, g }); x.give(g); return ok; }, bright: { quoi: 1 } });
add('lumière', 'strobe', 'strobe', [num('force', 'force', 0, 1, .25, '%'), num('vitesse', 'éclairs par seconde', 1, 10, 3, ''), pick('genre', 'vers', ['le noir', 'le blanc', 'le négatif']), num('ouvert', 'durée allumée', .1, .9, .5, '%')], { force: wire('drop', 1) },
  `vec4 fx(vec2 v){ vec4 c = texture(t, v); float k = p_force * step(p_ouvert, fract(ph)); if (p_genre < .5) return vec4(c.rgb * (1. - k), c.a); if (p_genre < 1.5) return vec4(mix(c.rgb, vec3(c.a), k), c.a); return vec4(mix(c.rgb, c.a - c.rgb, k), c.a); }`, { warn: 'Les éclairs peuvent déclencher une crise d’épilepsie. Ils sont limités à trois par seconde tant que « flashs doux » est allumé.', flash: (V) => { V.vitesse = Math.min(V.vitesse, 3); } });

/* ---------- mouvement ---------- */
add('mouvement', 'trainees', 'traînées', [num('duree', 'durée', 0, 1, .6, '%'), num('zoom', 'zoom', .9, 1.12, 1.004, 'x3'), num('dx', 'glisse de côté', -40, 40, 0, 'px'), num('dy', 'glisse vers le haut', -40, 40, 3, 'px'), num('tourne', 'tourne', -12, 12, 0, '°'), num('teinte', 'change de couleur', 0, 1, 0, '%'), pick('genre', 'laisse', ['les clairs', 'les sombres', 'tout'])], { zoom: wire('kick', 1.024) },
  { flow: `uniform sampler2D s; vec4 fx(vec2 v){ vec2 q = (v - .5) * vec2(A, 1.); float f = dt * 60.; q = rot(-radians(p_tourne) * f * .25) * q / (1. + (p_zoom - 1.) * f); q = q / vec2(A, 1.) + .5 - vec2(p_dx, p_dy) * f * .5 / R; vec4 p = texture(s, q), c = texture(t, v); if (p_teinte > .002) p.rgb = clamp(hue(p.rgb, p_teinte * .12 * f), 0., 1.);
    float k = exp(-dt / (.03 + p_duree * p_duree * 1.6)); if (p_genre < .5) return max(c, p * k - .0016); if (p_genre < 1.5) { p *= k; return vec4(min(p.rgb * c.a, c.rgb * p.a) + p.rgb * (1. - c.a) + c.rgb * (1. - p.a), p.a + c.a - p.a * c.a); } return mix(c, p, k); }`,
    main: `uniform sampler2D s; vec4 fx(vec2 v){ return texture(s, v); }` },
  { run(x) { const [a, b] = x.swap('s', x.w, x.h, true); return x.pass('flow', b, { s: a }) && x.pass('main', x.out, { s: b }); }, bright: { genre: 1 } });
add('mouvement', 'echo', 'écho', [num('copies', 'copies', 1, 6, 3, ''), num('ecart', 'écart', .02, .6, .1, 's'), num('dx', 'décalage de côté', -160, 160, 0, 'px'), num('dy', 'décalage en hauteur', -160, 160, 20, 'px'), num('fondu', 'fondu', 0, 1, .5, '%'), pick('genre', 'copies', ['derrière', 'plus claires', 'plus sombres'], 1)], { dy: wire('kick', 64) },
  { main: `uniform sampler2D e0, e1, e2, e3, e4, e5; vec4 E(int i, vec2 p){ if (p != clamp(p, 0., 1.)) return vec4(0); return i == 0 ? texture(e0, p) : i == 1 ? texture(e1, p) : i == 2 ? texture(e2, p) : i == 3 ? texture(e3, p) : i == 4 ? texture(e4, p) : texture(e5, p); }
   vec4 fx(vec2 v){ vec4 c = texture(t, v); int n = int(p_copies + .5); for (int i = 0; i < n; i++) { float f = pow(1. - p_fondu * .75, float(i + 1)) * (1. - .12 * float(i)); vec4 e = E(i, v - vec2(p_dx, p_dy) * float(i + 1) / R) * f; if (p_genre < .5) c = c + e * (1. - c.a); else if (p_genre < 1.5) c = max(c, e); else c = vec4(min(c.rgb, mix(vec3(1), un(e).rgb, f)), c.a); } return c; }` },
  { run(x) {
    const N = 16, W = Math.round(x.w / 2), H = Math.round(x.h / 2), I = x.inst; I.at ??= new Float64Array(N).fill(-9); I.i ??= 0; const gap = .6 * 6 / N;
    if (x.T - I.last > Math.min(gap, Math.max(.03, x.V.ecart * x.V.copies / (N - 2))) || !(x.T >= I.last)) { I.i = (I.i + 1) % N; I.last = x.T; I.at[I.i] = x.T; x.copy(x.src, x.keep('e' + I.i, W, H)); }
    const u = {}; for (let k = 0; k < 6; k++) { const want = x.T - x.V.ecart * (k + 1); let b = I.i, d = 1e9; for (let j = 0; j < N; j++) { const q = Math.abs(I.at[j] - want); if (I.at[j] > 0 && q < d) { d = q; b = j; } } u['e' + k] = x.keep('e' + b, W, H); }
    return x.pass('main', x.out, u);
  }, bright: { genre: 2 } });
add('mouvement', 'camera', 'caméra', [num('force', 'flotte', 0, 1, .3, '%'), num('secousse', 'secousse', 0, 1, 0, '%'), num('vitesse', 'vitesse', .1, 4, .8, 'x'), num('zoom', 'zoom', 1, 2, 1.06, 'x'), num('flou', 'flou de bougé', 0, 1, .5, '%')], { secousse: wire('kick', .6), zoom: wire('kick', 1.12) },
  `uniform vec4 was, is; vec2 cam(vec2 v, vec4 c){ return rot(c.z) * ((v - .5) * vec2(A, 1.)) / c.w / vec2(A, 1.) + .5 + c.xy; }
   vec4 fx(vec2 v){ vec2 a = cam(v, is), b = cam(v, mix(is, was, p_flou)); vec4 s = vec4(0); float n = h21(v * R); for (int i = 0; i < 6; i++) s += M(mix(a, b, (float(i) + n) / 6.)); return s / 6.; }`,
  { run(x) {
    const { V, inst: I } = x, p = x.ph + 7 * x.seed, n = (q, k) => Math.sin(q * 1.3 + k) * .5 + Math.sin(q * 2.17 + k * 2.3) * .3 + Math.sin(q * 3.71 + k * 4.1) * .2, k = V.force * .045, j = V.secousse * .035, r = () => Math.random() * 2 - 1;
    const is = [n(p, 0) * k + r() * j, n(p, 3) * k + r() * j, n(p * .8, 6) * V.force * .07 + r() * j * .7, V.zoom + V.force * .06 + V.secousse * .05]; const ok = x.pass('main', x.out, { is, was: I.was || is }); I.was = is; return ok;
  } });
add('mouvement', 'stopmotion', 'stop motion', [num('images', 'images par seconde', 1, 24, 7, ''), num('tremble', 'tremblement', 0, 1, .3, '%'), num('ligne', 'trait qui vit', 0, 1, .35, '%'), num('poses', 'aplats', 0, 1, 0, '%')], { tremble: wire('kick', .9) },
  { main: `uniform sampler2D s; uniform vec4 j; vec4 fx(vec2 v){ vec2 q = rot(j.z) * ((v - .5) * vec2(A, 1.)) / j.w / vec2(A, 1.) + .5 + j.xy; q += (vec2(vn(q * R / (46. * px) + seed * 9.), vn(q * R / (46. * px) + 40. + seed * 9.)) - .5) * 26. * px * p_ligne / R; vec4 c = un(q == clamp(q, 0., 1.) ? texture(s, q) : M(q)); float n = mix(24., 3., p_poses); vec3 r = p_poses > .01 ? floor(c.rgb * n + .5) / n : c.rgb; return pm(r, c.a); }` },
  { run(x) { const I = x.inst, r = () => Math.random() * 2 - 1, k = x.V.tremble; if (!(x.T - I.last < 1 / x.V.images) || x.T < I.last) { I.last = x.T; I.j = [r() * .018 * k, r() * .022 * k, r() * .07 * k, 1 + r() * .035 * k]; I.s = Math.random() * 50; x.copy(x.src, x.keep('s', x.w, x.h)); } return x.pass('main', x.out, { s: x.keep('s', x.w, x.h), j: I.j, seed: I.s }); } });
add('mouvement', 'decalage', 'décalage', [num('force', 'force', 0, 1, .18, '%'), num('tranches', 'tranches', 2, 90, 16, ''), pick('sens', 'sens', ['de côté', 'en hauteur']), num('vitesse', 'vitesse', 0, 8, 1, 'x'), num('ordre', 'en vague', 0, 1, .4, '%')], { force: wire('kick', .7) },
  `vec4 fx(vec2 v){ vec2 q = p_sens < .5 ? v : v.yx; float id = floor(q.y * floor(p_tranches)), st = floor(ph), f = smoothstep(.0, .35, fract(ph)); float r = mix(h21(vec2(id, st)), h21(vec2(id, st + 1.)), f) * 2. - 1.; r = mix(r, sin(id * .7 + ph * 1.6), p_ordre); q.x += r * p_force * .45; return M(p_sens < .5 ? q : q.yx); }`);
add('mouvement', 'zoominfini', 'zoom infini', [num('vitesse', 'vitesse', -3, 3, .35, 'x'), pick('genre', 'copies', ['fondues', 'emboîtées']), num('ecart', 'taille de la suivante', .3, .92, .55, '%'), num('copies', 'copies', 1, 9, 5, ''), num('tourne', 'tourne', -45, 45, 0, '°'), ...xy], { vitesse: wire('kick', 1.8) },
  `vec4 fx(vec2 v){ vec2 c = vec2(p_x * A, p_y) * .5, q = (v - .5) * vec2(A, 1.) - c; float z = fract(ph * .5); vec4 r = vec4(0);
    if (p_genre < .5) { float w = 0.; for (int k = 0; k < 3; k++) { float e = float(k) - z, s = pow(p_ecart, e - .5), g = .5 - .5 * cos(TAU * (float(k) + 1. - z) / 3.); g *= g * g; r += M((rot(radians(p_tourne) * e) * q / s + c) / vec2(A, 1.) + .5) * g; w += g; } return r / w; }
    int n = int(p_copies + .5) + 1; for (int k = 0; k < n; k++) { float e = float(k) - z, s = pow(p_ecart, e); vec2 u = rot(radians(p_tourne) * e) * q / s; u = (u + c) / vec2(A, 1.) + .5; vec2 b = smoothstep(vec2(0), vec2(.004) / s, u) * smoothstep(vec2(0), vec2(.004) / s, 1. - u); vec4 p = texture(t, clamp(u, 0., 1.)) * b.x * b.y; if (k == n - 1) p *= z; r = p + r * (1. - p.a); } return r; }`);
add('mouvement', 'glitch', 'glitch', [num('force', 'force', 0, 1, .3, '%'), num('taille', 'taille des blocs', 6, 240, 60, 'px', 1.4), num('couleurs', 'couleurs', 0, 1, .5, '%'), num('vitesse', 'vitesse', 1, 30, 11, '')], { force: wire('kick', .95) },
  `vec4 fx(vec2 v){ float s = floor(ph) + 1.; vec2 P = v * R; float y = P.y / p_taille, r1 = floor(y * .6 + h11(s) * 9.), r2 = floor(y * 2.7 + h11(s + 4.) * 5.); float a = h21(vec2(r1, s)), b = h21(vec2(r2, s + 9.)); float d = (step(1. - p_force * .75, a) * (h21(vec2(r1, s + 2.)) - .5) * .42 + step(1. - p_force * .5, b) * (h21(vec2(r2, s + 5.)) - .5) * .16) * p_force; vec2 bl = floor(P / (p_taille * vec2(2.2, .8))), k = h22(bl + s * 3.); vec2 q = v + vec2(d, 0.); if (k.x > 1. - p_force * .16) q += (h22(bl + s) - .5) * .3; float c = (abs(d) * .5 + .012 * p_force) * p_couleurs; vec4 g = M(q), r = M(q + vec2(c, 0.)), u = M(q - vec2(c, 0.)); vec4 o = vec4(r.r, g.g, u.b, max(g.a, max(r.a, u.a))); if (k.y > 1. - p_force * .05 * p_couleurs) o.rgb = o.a - o.rgb; return o; }`);

/* ---------- suivi ---------- */
const track = (id, name, boxes, lines, w) => add('suivi', id, name, [
  num('nombre', 'nombre', 1, 24, boxes && lines ? 9 : 12, ''), ...(boxes ? [num('taille', 'taille des cadres', .2, 3, 1, '%')] : []), ...(lines ? [num('fils', 'fils entre eux', 0, 1, .55, '%')] : []),
  num('hesite', 'hésitation', 0, 1, .25, '%'), num('trait', 'épaisseur', .6, 10, 2, 'px'), num('vie', 'durée de vie', .15, 5, 1.2, 's'), num('image', 'image derrière', 0, 1, 1, '%'),
  pick('suit', 'suit', ['les formes claires', 'les formes sombres', 'ce qui bouge', 'les contours']), ...(boxes ? [flag('noms', 'étiquettes', !!lines), text('mots', 'mots des étiquettes', 'ici, là, encore, presque, peau, nuit')] : []), cols(['#efe7e0', '#d3232b'])], w,
  { main: `vec4 fx(vec2 v){ vec4 c = texture(t, v); return vec4(c.rgb * p_image, c.a); }` }, { track: { boxes, lines } });
track('reperage', 'repérage', true, true, { taille: wire('bass', 1.5), fils: wire('kick', 1) });
track('cadres', 'cadres', true, false, { taille: wire('kick', 1.7) });
track('fils', 'fils', false, true, { fils: wire('kick', 1) });

export const LIST = Object.values(EFFECTS);
export const defaults = (def) => Object.fromEntries(def.p.map((q) => [q.k, Array.isArray(q.d) ? [...q.d] : q.d]));
