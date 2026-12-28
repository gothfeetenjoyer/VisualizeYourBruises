// A picture in the box of its layer. The box may be wider or higher than the picture (its settings lx and ly): this says how the picture then lies in it.
export const FITS = ['remplir', 'adapter', 'étirer', 'mosaïque'];

// W, H: the box; r: how many times as wide as high the picture is (what is kept of it); crop: what is kept, 0..1 from its top left; w, h: one tile, for the mosaic.
// Gives the rectangle where it is drawn, the part of the picture seen there, and for the mosaic how many times it is repeated
export function lies(fit, W, H, r, crop = null, w = W, h = H) {
  const c = crop || [0, 0, 1, 1], k = W / H / r;
  if (fit === 1) return k > 1 ? { w: H * r, h: H, crop: c, tiles: null } : { w: W, h: W / r, crop: c, tiles: null };
  if (fit === 3) return { w: W, h: H, crop: c, tiles: [W / w, H / h] };
  if (fit === 2 || Math.abs(k - 1) < 1e-4) return { w: W, h: H, crop: c, tiles: null };
  // it fills its box: what is too much goes, the same on both sides
  const u = (c[2] - c[0]) * Math.min(1, k) / 2, v = (c[3] - c[1]) * Math.min(1, 1 / k) / 2, x = (c[0] + c[2]) / 2, y = (c[1] + c[3]) / 2;
  return { w: W, h: H, crop: [x - u, y - v, x + u, y + v], tiles: null };
}
// has the layer a box of its own, or is it as large as its picture?
export const boxed = (l) => !!l.fit || l.p.lx !== 1 || l.p.ly !== 1 || !!l.w?.lx || !!l.w?.ly;
