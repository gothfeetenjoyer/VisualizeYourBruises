// The common part of every shader: noise, colours, the place where an effect acts, and how much.
export const HEAD = `#version 300 es
precision highp float; precision highp int;
in vec2 v; out vec4 o;
uniform sampler2D t; uniform vec2 R; uniform float px, T, ph, seed, dt; uniform vec3 cols[5]; uniform int ncols;
#define A (R.x / R.y)
#define TAU 6.2831853
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + 1.), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.1; a *= .5; } return s / .9375; }
vec2 curl(vec2 p){ float e = .08; return vec2(fbm(p + vec2(0, e)) - fbm(p - vec2(0, e)), fbm(p - vec2(e, 0)) - fbm(p + vec2(e, 0))) / (2. * e); }
float L(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
vec4 un(vec4 c){ return vec4(c.rgb / max(c.a, 1e-4), c.a); }
vec4 pm(vec3 c, float a){ return vec4(clamp(c, 0., 1.) * a, a); }
vec4 over(vec4 a, vec4 b){ return a + b * (1. - a.a); }
vec2 mir(vec2 p){ return 1. - abs(1. - mod(p, 2.)); }
vec4 M(vec2 p){ return texture(t, mir(p)); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
vec3 hue(vec3 c, float a){ const vec3 k = vec3(.57735); return c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1. - cos(a)); }
vec3 ramp(float x){ if (ncols < 2) return cols[0]; x = clamp(x, 0., 1.) * float(ncols - 1); int i = int(min(floor(x), float(ncols - 2))); return mix(cols[i], cols[i + 1], smoothstep(0., 1., x - float(i))); }
`;

// where an effect acts
export const ZONES = ['partout', 'au centre', 'sur les bords', 'en haut', 'en bas', 'à gauche', 'à droite', 'dans les clairs', 'dans les sombres'];
export const MIX = `
uniform int zone; uniform float mel;
float where(vec4 a){
  vec2 d = (v - .5) * vec2(A, 1.); float r = length(d);
  if (zone == 1) return 1. - smoothstep(.16, .46, r); if (zone == 2) return smoothstep(.2, .52, r);
  if (zone == 3) return smoothstep(.38, .72, v.y); if (zone == 4) return 1. - smoothstep(.28, .62, v.y);
  if (zone == 5) return 1. - smoothstep(.3, .62, v.x); if (zone == 6) return smoothstep(.38, .7, v.x);
  float l = L(un(a).rgb); if (zone == 7) return smoothstep(.42, .68, l); if (zone == 8) return 1. - smoothstep(.3, .58, l);
  return 1.;
}
void main(){ vec4 a = texture(t, v); o = mix(a, fx(v), where(a) * mel); }`;
export const PLAIN = '\nvoid main(){ o = fx(v); }';

export const BLENDS = ['normal', 'écran', 'produit', 'addition', 'incrustation', 'lumière douce', 'différence', 'plus clair', 'plus sombre', 'couleur', 'exclusion'];
// one picture over another; premultiplied on both sides
export const BLEND = HEAD + `
uniform sampler2D b; uniform int mode; uniform float op;
float ov(float x, float y){ return x < .5 ? 2. * x * y : 1. - 2. * (1. - x) * (1. - y); }
float so(float x, float y){ return y < .5 ? x - (1. - 2. * y) * x * (1. - x) : x + (2. * y - 1.) * ((x < .25 ? ((16. * x - 12.) * x + 4.) * x : sqrt(x)) - x); }
void main(){
  vec4 B = texture(b, v), S = texture(t, v) * op; vec3 x = un(B).rgb, y = un(S).rgb, r = y;
  if (mode == 1) r = 1. - (1. - x) * (1. - y); else if (mode == 2) r = x * y; else if (mode == 3) r = min(vec3(1), x + y);
  else if (mode == 4) r = vec3(ov(x.r, y.r), ov(x.g, y.g), ov(x.b, y.b)); else if (mode == 5) r = vec3(so(x.r, y.r), so(x.g, y.g), so(x.b, y.b));
  else if (mode == 6) r = abs(x - y); else if (mode == 7) r = max(x, y); else if (mode == 8) r = min(x, y);
  else if (mode == 9) { r = y + L(x) - L(y); float l = L(r), n = min(r.r, min(r.g, r.b)), m = max(r.r, max(r.g, r.b)); if (n < 0.) r = l + (r - l) * l / (l - n); if (m > 1.) r = l + (r - l) * (1. - l) / (m - l); }
  else if (mode == 10) r = x + y - 2. * x * y;
  o = vec4((1. - B.a) * S.rgb + B.a * S.a * r + (1. - S.a) * B.rgb, S.a + B.a * (1. - S.a));
}`;

// blur by halves: down (5 looks), then up (8 looks)
export const DOWN = HEAD + 'uniform vec2 h; void main(){ o = texture(t, v) * .5 + (texture(t, v + h) + texture(t, v - h) + texture(t, v + vec2(h.x, -h.y)) + texture(t, v - vec2(h.x, -h.y))) * .125; }';
export const UP = HEAD + 'uniform vec2 h; void main(){ o = (texture(t, v + vec2(-h.x * 2., 0.)) + texture(t, v + vec2(h.x * 2., 0.)) + texture(t, v + vec2(0., h.y * 2.)) + texture(t, v - vec2(0., h.y * 2.)) + 2. * (texture(t, v + h) + texture(t, v - h) + texture(t, v + vec2(h.x, -h.y)) + texture(t, v - vec2(h.x, -h.y)))) / 12.; }';
export const COPY = HEAD + 'void main(){ o = texture(t, v); }';

// a layer's picture, placed: one draw a copy. tiled: v counts tiles, and each shows the part `cell` of the picture; the slope is told apart, or a line would show between two tiles
export const LAYER_V = `#version 300 es
in vec2 p; out vec2 v; uniform vec4 m; uniform vec2 at; uniform float A; uniform vec4 crop;
void main(){ vec2 c = vec2[4](vec2(0, 0), vec2(1, 0), vec2(0, 1), vec2(1, 1))[gl_VertexID]; v = mix(crop.xy, crop.zw, vec2(c.x, 1. - c.y)); vec2 q = c - .5; q = vec2(q.x * m.x + q.y * m.y, q.x * m.z + q.y * m.w) + at; gl_Position = vec4(q.x * 2. / A, q.y * 2., 0., 1.); }`;
export const LAYER_F = HEAD.replace('in vec2 v;', 'in vec2 v;') + `
uniform sampler2D mask; uniform float op, lum, con, sat, tin, soft; uniform vec3 ink; uniform float inked, tiled; uniform vec4 cell;
vec4 pic(sampler2D s){ if (tiled < .5) return texture(s, v); vec2 k = cell.zw - cell.xy; return textureGrad(s, cell.xy + fract(v) * k, dFdx(v) * k, dFdy(v) * k); }
void main(){ vec4 c = un(pic(t)); c.a *= pic(mask).r; vec3 a = mix(c.rgb, ink, inked); a = hue((a - .5) * con + .5 + lum, tin); a = mix(vec3(L(a)), a, sat); o = pm(a, c.a) * op; }`;

// a line all around what is not transparent
export const OUTLINE = HEAD + `
uniform float w; uniform vec3 ink;
void main(){ vec4 c = texture(t, v); float a = c.a; for (int i = 0; i < 28; i++) { float k = float(i) / 28. * TAU; vec2 d = vec2(cos(k), sin(k)) / R; a = max(a, max(texture(t, v + d * w).a, texture(t, v + d * w * .55).a)); } o = c + vec4(ink, 1.) * a * (1. - c.a); }`;

// from one scene to the next
export const PASSAGES = ['fondu', 'grain', 'fumée', 'fondre', 'coupe'];
export const PASSAGE = HEAD + `
uniform sampler2D b; uniform float k; uniform int mode;
void main(){
  vec4 x = texture(t, v), y = texture(b, v); float e = k * k * (3. - 2. * k);
  if (mode == 1) { float n = h21(floor(v * R / (2.4 * px)) + 3.) * .55 + fbm(v * vec2(A, 1.) * 3.) * .45; o = mix(x, y, smoothstep(n - .08, n + .08, k * 1.16 - .08)); }
  else if (mode == 2) { float n = fbm(v * vec2(A, 1.) * 2.6 + vec2(0, -k)); vec2 d = curl(v * vec2(A, 1.) * 2. + 4.) * .16; float s = smoothstep(n - .16, n + .16, k * 1.32 - .16); x = texture(t, v + d * e); y = texture(b, v - d * (1. - e)); o = mix(x, y, s); }
  else if (mode == 3) { float n = fbm(vec2(v.x * A * 7., 2.)), d = max(0., k * 1.9 - n * .9) * 1.05; vec2 q = v + vec2(0., d); o = q.y > 1. ? y : texture(t, q); }
  else o = mix(x, y, e);
}`;
