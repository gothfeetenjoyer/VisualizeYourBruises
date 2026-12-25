// The demo: a hardtek loop made here, sample by sample (kick, rolling bass, hats, clap, acid), 32 beats, a break at the end.
export const DEMO_BPM = 165, DEMO_BEATS = 32;
const NOTES = [0, 0, 3, 0, 0, 7, 0, 5, 0, 0, 3, 0, 10, 0, 7, 3];

export function demo(rate) {
  const beat = 60 / DEMO_BPM, n = Math.round(rate * beat * DEMO_BEATS), out = new Float32Array(n);
  let seed = 7; const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
  let bassP = 0, bassL = 0, acidP = 0, f1 = 0, f2 = 0, hp = 0, c1 = 0, c2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate, b = t / beat, step = Math.floor(b * 4), s4 = step % 4, on = (b % 1) * beat, in16 = (b * 4 % 1) * beat / 4, pause = b >= 28; let v = 0;
    if (!pause) {
      v += Math.tanh(4.2 * Math.sin(2 * Math.PI * (48 * on + (1 - Math.exp(-on * 34)) * 5.2))) * Math.exp(-on * 7.5) * .62;
      v += noise() * Math.exp(-on * 500) * .35;
      if (s4) { bassP += 49 / rate; const saw = (bassP % 1) * 2 - 1; bassL += (saw - bassL) * .07 * Math.exp(-in16 * 9); v += bassL * .75 * Math.exp(-in16 * 5); }
    }
    const r = noise(); hp = r - hp * .4;
    if (s4 === 2) v += hp * .13 * Math.exp(-in16 * 30);
    if (step % 2) v += hp * .04 * Math.exp(-in16 * 70);
    c1 += .16 * (r - c1); c2 += .06 * (c1 - c2); // the hands: noise around 1 kHz, three times in 20 ms, then the room
    if (!pause && Math.floor(b) % 2) v += (c1 - c2) * .9 * (on < .021 ? Math.exp(-(on % .0105) * 300) : Math.exp(-(on - .021) * 20));
    const f = 196 * 2 ** (NOTES[step % 16] / 12) * (b > 16 ? 1 : .5); acidP += f / rate;
    const sq = acidP % 1 < .5 ? 1 : -1, cut = .05 + .32 * Math.exp(-in16 * 16) * (.4 + .6 * (b % 16) / 16) + (pause ? .2 * (b - 28) / 4 : 0);
    f1 += cut * (sq - f1 + .74 * (f1 - f2)); f2 += cut * (f1 - f2); v += f2 * .17 * Math.exp(-in16 * 4);
    out[i] = Math.tanh(v) * .8;
  }
  return out;
}

// the same without a sound: what the ear would say, from the clock alone, so that a project moves as soon as it opens
export function mime(t0, t1, out) {
  const beat = 60 / DEMO_BPM, hit = (kind, s, t) => out.push({ kind, s, t });
  for (let k = Math.ceil(t0 / beat * 4); k / 4 * beat < t1; k++) {
    const t = k / 4 * beat, s4 = k % 4, b = Math.floor(k / 4), pause = b % 32 >= 28;
    if (s4 === 0 && !pause) hit('kick', 1, t);
    if (s4 && !pause) hit('bass', .55 + .25 * (s4 === 2), t);
    if (s4 === 2) hit('air', .9, t); else if (k % 2) hit('air', .4, t);
    if (s4 === 0 && b % 2 && !pause) hit('clap', .9, t);
    if (NOTES[k % 16]) hit('acid', .45 + .05 * NOTES[k % 16], t);
    if (s4 === 0 && (b % 16 === 14 || b % 32 === 28 || b % 32 === 30)) hit('voice', .8, t);
    if (s4 === 0) hit('volume', .9, t);
    if (k % 128 === 0 && k) hit('drop', 1, t);
    hit('mine', .3 + .07 * NOTES[k % 16], t);
  }
}
export function mimeLevels(t) {
  const b = t * DEMO_BPM / 60, f = b % 1, pause = b % 32 >= 28, q = (b * 4) % 1, w = .5 + .5 * Math.sin(b * .39) * Math.sin(b * .13 + 1);
  const acid = .15 + .75 * w * (.6 + .4 * (1 - q)), said = b % 16 >= 14 && b % 16 < 15.6 || b % 32 >= 28 && b % 2 < 1.4 ? .55 + .4 * Math.sin(b * 9) ** 2 : 0;
  return [pause ? .05 : f < .16 ? .95 : .35 + .5 * (1 - q), said, Math.max(f > .5 ? 1 - (f - .5) * 3 : 0, .5 * (1 - q) * (Math.floor(b * 4) % 2)), pause ? .4 : .55 + .4 * (1 - f), .2 + .6 * w, acid];
}
// and its spectrum, 64 bars
export function mimeSpectrum(t, lv, out) {
  const bell = (x, at, w) => Math.exp(-(((x - at) / w) ** 2));
  for (let i = 0; i < out.length; i++) { const x = i / out.length; out[i] = Math.max(0, .15 + .75 * lv[0] * bell(x, .16, .09) + .5 * Math.max(lv[1], lv[5]) * bell(x, .52, .16) + .55 * lv[2] * bell(x, .88, .1) + .1 * Math.sin(i * 7.3 + t * 9)); }
}
