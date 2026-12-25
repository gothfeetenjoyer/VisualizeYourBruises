// The little that is needed of WebGL2: programs compiled aside, a pool of pictures to draw into, blurs, lines.
export const VERT = `#version 300 es
in vec2 p; out vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

export class GL {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2');
    this.float = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); this.later = gl.getExtension('KHR_parallel_shader_compile'); this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    this.max = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)); this.pool = []; this.progs = new Map(); this.count = 0;
    this.quad = gl.createVertexArray(); gl.bindVertexArray(this.quad); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.white = this.texture(1, 1, new Uint8Array([255, 255, 255, 255])); this.none = this.texture(1, 1, new Uint8Array([0, 0, 0, 0]));
  }
  // a program by its source; compiled without waiting when the browser can: null while it is not ready
  program(fs, vs = VERT, wait = false) {
    let q = this.progs.get(fs); const { gl } = this;
    if (!q) {
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      q = { p: gl.createProgram(), v: sh(gl.VERTEX_SHADER, vs), f: sh(gl.FRAGMENT_SHADER, fs), u: null, bad: false };
      gl.attachShader(q.p, q.v); gl.attachShader(q.p, q.f); gl.bindAttribLocation(q.p, 0, 'p'); gl.linkProgram(q.p); this.progs.set(fs, q);
      if (this.later && !wait) return null;
    }
    if (q.bad) return null; if (q.u) return q;
    if (this.later && !wait && !gl.getProgramParameter(q.p, this.later.COMPLETION_STATUS_KHR)) return null;
    if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.error((gl.getShaderInfoLog(q.f) || '') + (gl.getShaderInfoLog(q.v) || '') + (gl.getProgramInfoLog(q.p) || '') + '\n' + fs.split('\n').map((l, i) => `${i + 1}: ${l}`).slice(-60).join('\n')); q.bad = true; return null; }
    q.u = {}; const n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(q.p, i), name = a.name.replace('[0]', ''); q.u[name] = { at: gl.getUniformLocation(q.p, a.name), type: a.type, size: a.size }; }
    gl.deleteShader(q.v); gl.deleteShader(q.f); return q;
  }
  texture(w, h, data = null, { float = false, filter = this.gl.LINEAR, wrap = this.gl.CLAMP_TO_EDGE } = {}) {
    const { gl } = this, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (float && this.float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  target(w, h, float = false) {
    const { gl } = this; w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const t = { w, h, float: float && this.float, tex: this.texture(w, h, null, { float }), fb: gl.createFramebuffer() }; this.count++;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0); this.clear(t); return t;
  }
  drop(t) { if (!t) return; this.gl.deleteTexture(t.tex); this.gl.deleteFramebuffer(t.fb); this.count--; }
  // borrowed pictures: take() one, give() it back in the same frame
  take(w, h, float = false) { w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); float = float && this.float; const i = this.pool.findIndex((t) => t.w === w && t.h === h && t.float === float); const t = i < 0 ? this.target(w, h, float) : this.pool.splice(i, 1)[0]; t.idle = 0; return t; }
  give(t) { if (t) this.pool.push(t); }
  tidy() { for (let i = this.pool.length; i--;) if (++this.pool[i].idle > 240) { this.drop(this.pool[i]); this.pool.splice(i, 1); } }
  clear(t, r = 0, g = 0, b = 0, a = 0) { const { gl } = this; gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.clearColor(r, g, b, a); gl.clear(gl.COLOR_BUFFER_BIT); }
  // draws a full picture with program q into dst; u: its uniforms (textures as {tex} or WebGLTexture)
  // dst null: the screen, or a part of it
  draw(q, dst, u, w, h, x = 0, y = 0) {
    const { gl } = this; gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null); gl.viewport(x, y, dst ? dst.w : w, dst ? dst.h : h); gl.useProgram(q.p); this.set(q, u); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  set(q, u) {
    const { gl } = this; let unit = 0;
    for (const k in q.u) {
      const { at, type, size } = q.u[k]; let v = u[k];
      if (type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, (v && v.tex) || v || this.none); gl.uniform1i(at, unit++); continue; }
      if (v === undefined) continue;
      if (type === gl.FLOAT) size > 1 ? gl.uniform1fv(at, v) : gl.uniform1f(at, +v); else if (type === gl.FLOAT_VEC2) gl.uniform2fv(at, v); else if (type === gl.FLOAT_VEC3) gl.uniform3fv(at, v); else if (type === gl.FLOAT_VEC4) gl.uniform4fv(at, v); else if (type === gl.INT || type === gl.BOOL) gl.uniform1i(at, +v);
    }
    gl.activeTexture(gl.TEXTURE0);
  }
}

export const hex = (c) => { const n = parseInt((c || '#000000').slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
