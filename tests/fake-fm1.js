// An FM-1 running TAWA made of nothing but its answers (tests/fm1.json): fakeFm1(data, clock) gives what answers a question; clock says the ms since it plays.
globalThis.fakeFm1 = (data, clock) => {
  const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), cols = bytes(data.cols), head = bytes(data.head), N = cols.length / 4, first = 1000;
  const pack = (b) => { const o = []; for (let i = 0; i < b.length; i += 7) { const g = b.slice(i, i + 7); o.push(g.reduce((a, x, j) => a | (x >> 7) << j, 0), ...g.map((x) => x & 127)); } return o; }, unpack = (s) => { const o = []; for (let i = 0; i < s.length; i += 8) for (let j = 1; j < 8 && i + j < s.length; j++) o.push(s[i + j] | (s[i] >> (j - 1) & 1) << 7); return o; };
  const say = (cmd, b) => [0xf0, 0x7d, 0x43, 0x48, cmd | 0x40, 0, ...pack([...b]), 0xf7], last = (list, t) => list.findLast((x) => x[0] <= t) || list[0];
  return (q) => {
    if (q[0] !== 0xf0 || q[2] !== 0x43) return null; const ms = clock(); if (q[4] === 0x32 || q[4] === 0x39) return say(q[4], bytes(last(q[4] === 0x32 ? data.now : data.kit, ms % (N * data.per))[1]));
    if (q[4] !== 0x0d) return null; const u = unpack(q.slice(5, -1)), since = (u[2] | u[3] << 8 | u[4] << 16 | u[5] << 24) >>> 0, n = Math.floor(ms / data.per), w = first + n, from = u[1] && w - since >= 0 && w - since <= 240 ? since : w - 240, b = [...head], [, step, bar, playing] = last(data.steps, n % N);
    b[2] = playing; b[9] = step; b[25] = w & 255; b[26] = w >> 8 & 255; b[27] = w >> 16 & 255; b[28] = 0; b[29] = bar & 255; b[30] = bar >> 8; b[31] = w - from; for (let c = from; c < w; c++) for (let k = 0; k < 4; k++) b.push(c < first ? 0 : cols[(c - first) % N * 4 + k]); return say(q[4], b);
  };
};
