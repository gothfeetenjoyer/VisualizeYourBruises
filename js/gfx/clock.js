// How long the graphics card works on one picture, when the browser lets it be known.
export class Clock {
  constructor(gl) { this.gl = gl; this.x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.asked = []; this.open = null; this.ms = 0; }
  begin() { if (!this.x || this.asked.length > 3) return; this.open = this.gl.createQuery(); this.gl.beginQuery(this.x.TIME_ELAPSED_EXT, this.open); }
  end() {
    const { gl, x } = this; if (!x) return;
    if (this.open) { gl.endQuery(x.TIME_ELAPSED_EXT); this.asked.push(this.open); this.open = null; }
    while (this.asked.length && gl.getQueryParameter(this.asked[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = this.asked.shift(); if (!gl.getParameter(x.GPU_DISJOINT_EXT)) this.ms += (gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6 - this.ms) * .1; gl.deleteQuery(q);
    }
  }
}
