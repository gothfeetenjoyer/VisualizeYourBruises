import { Ear } from './ear.js';
import { Loud } from './lag.js';

// the ear, on the audio thread: it goes on listening when the picture is late or the tab is hidden.
// how: the way it listens; the hardtek one here, another in song-worklet.js
export class Hearing extends AudioWorkletProcessor {
  constructor(options, how) {
    super(); this.how = how; this.ear = this.make(); this.mono = new Float32Array(128); this.t0 = null; this.sens = {};
    this.port.onmessage = ({ data }) => { if (data.stop) this.over = true; if (data.sens) this.ear.setSens(this.sens = data.sens); if (data.band) this.ear.setBand(...data.band); if (data.loud) { this.loud = new Loud(sampleRate); this.left = data.loud; } if (data.reset) { const m = this.ear.b.mine; this.ear = this.make(); this.ear.b.mine = m; this.ear.setSens(this.sens); this.t0 = null; } };
  }
  make() { return new Ear(sampleRate, 128, this.how); }
  process([input]) {
    if (this.over) return false;
    const n = input.length ? input[0].length : 128;
    if (this.mono.length !== n) this.mono = new Float32Array(n);
    this.mono.fill(0); for (const ch of input) for (let i = 0; i < n; i++) this.mono[i] += ch[i] / input.length;
    if (this.loud) { const loud = this.loud.run(this.mono); this.port.postMessage({ loud }); if ((this.left -= loud.length) <= 0) this.loud = null; } // lag.js asked
    this.t0 ??= currentTime - this.ear.t;
    this.ear.push(this.mono, (f) => { f.t += this.t0; for (const e of f.ev) e.t += this.t0; this.port.postMessage(f, f.sp ? [f.sp.buffer] : []); });
    return true;
  }
}
registerProcessor('ear', class extends Hearing {});
