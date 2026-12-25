// Draws Reina from the small model (body.js) with WebGL 2. Her light is already painted into her picture, except for the share her
// main light brings: that follows her as she turns. Then the glasses' own look: lifted darks, a soft rim, a fade at the bottom (hud.js).
const SUN = [0.6753, 0.5852, 0.4502], SHARE = 0.8; // as in tools/glasses/model.mjs
const LOOK = 0.775, GLOW = 0.75, FADE = 0.22; // hud.js: lift 50, glow 75, fade 22
const SKIN = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 u; layout(location=3) in uvec4 j; layout(location=4) in vec4 w; layout(location=5) in vec4 c;
uniform sampler2D bones; uniform vec4 eye; uniform float line; uniform vec2 span; out vec3 N; out vec2 U; out vec4 C;
void main(){
  vec4 a = vec4(0.), b = a, d = a; vec3 W = vec3(1. - w.y - w.z, w.yz); for (int i = 0; i < 3; i++) { int k = int(j[i]); a += W[i] * texelFetch(bones, ivec2(0, k), 0); b += W[i] * texelFetch(bones, ivec2(1, k), 0); d += W[i] * texelFetch(bones, ivec2(2, k), 0); }
  vec4 P = vec4(p, 1.); N = normalize(vec3(dot(a.xyz, n), dot(b.xyz, n), dot(d.xyz, n))); vec3 q = vec3(dot(a, P), dot(b, P), dot(d, P)) + N * line - eye.xyz;
  if (line > 0.) q *= 1. + .004 / -q.z; // her outline lies just behind her
  U = u; C = c; gl_Position = vec4(q.x * eye.w * span.x - q.z * span.y, q.y * eye.w, (-q.z * 20.1 - 4.) / 19.9, -q.z);
}`;
const PAINT = `#version 300 es
precision highp float; in vec3 N; in vec2 U; in vec4 C; out vec4 o;
uniform sampler2D skin; uniform vec4 at; uniform vec3 tone; uniform vec2 edge; uniform vec4 ink; uniform vec4 hair; uniform vec4 shine; uniform vec3 glow; uniform int mode;
void main(){
  if (mode == 2) { o = vec4(pow(C.rgb, vec3(1. / 2.2)), 1.); return; }
  vec4 c = texture(skin, at.xy + U * at.zw); if (mode == 0) { c.a = clamp((c.a - .5) / max(fwidth(c.a), .01) + .5, 0., 1.); if (c.a < .05) discard; }
  if (ink.a > 0.) { o = vec4(ink.a > 1. ? ink.rgb * c.rgb : ink.rgb, c.a); return; } // the outline of her hair takes the hair's own colour
  vec3 n = normalize(N); float s = clamp((dot(n, vec3(${SUN})) + edge.y + 1. - edge.x) / (2. * (1. - edge.x)), 0., 1.);
  vec3 l = c.rgb * pow(1. - ${SHARE} + ${SHARE} * mix(tone, vec3(1.), s), vec3(1. / 2.2));
  if (shine.w > 0.) { // her hair: both lamps of the room, the edge that catches light, and the band of shine that slides
    float r = clamp((dot(n, vec3(-.4017, .6695, -.6249)) + edge.y + 1. - edge.x) / (2. * (1. - edge.x)), 0., 1.);
    l = pow(pow(c.rgb, vec3(2.2)) * (1.71 * mix(tone, vec3(1.), s) + .91 * mix(tone, vec3(1.), r) + .3) / (2.01 + .91 * tone) + vec3(.16, .12, .1) * pow(clamp(1.1 - n.z, 0., 1.), 5.), vec3(1. / 2.2));
    vec2 h = clamp(mix(hair.xy, hair.zw, U) + vec2(0., shine.x + shine.y * n.x), .02, .98);
    vec3 g = pow(textureLod(skin, vec2(960. + 64. * h.x, 320. + 128. * h.y) / 1024., 0.).rgb, vec3(2.2)) * glow * mix(.45, 1.3, smoothstep(.35, .98, dot(n, vec3(.3015, .2513, .9197))));
    l = pow(pow(l, vec3(2.2)) + g, vec3(1. / 2.2)); }
  o = vec4(l, c.a);
}`;
const FLAT = `#version 300 es
out vec2 u; void main(){ u = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(u * 2. - 1., 0., 1.); }`;
const FINISH = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D t; uniform vec2 span;
void main(){
  vec4 c = texture(t, u); vec3 lit = c.a > .002 ? pow(clamp(c.rgb / c.a, 0., 1.), vec3(${LOOK})) * c.a : vec3(0.); float near = 0., wide = 0.;
  for (int i = 0; i < 12; i++) { float a = float(i) * .5236; vec2 d = vec2(cos(a) * span.x, sin(a)); near += texture(t, u + d * .011).a; wide += texture(t, u + d * .03).a; }
  float rim = c.a * (1. - near / 12.) * 1.1 + (1. - c.a) * wide / 12. * .3;
  o = vec4(min((lit + rim * ${GLOW} * vec3(1., .9, .78)) * smoothstep(0., ${FADE}, u.y) * smoothstep(0., .05, u.x), 1.), 1.);
}`;

export class WebGLRenderer {
  constructor({ canvas }) {
    const g = this.g = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!g) throw new Error('no WebGL 2');
    this.canvas = canvas; this.skin = this.program(SKIN, PAINT); this.last = this.program(FLAT, FINISH); this.empty = g.createVertexArray(); this.sheets(); canvas.sharpness = (h) => { canvas.height = h; canvas.width = Math.round(h * (1 + (canvas.lead || 0))); this.sheets(); };
  }
  sheets() { // what she is drawn on, at the canvas's size
    const { g } = this, { width: W, height: H } = this.canvas; for (const x of this.old || []) g.deleteRenderbuffer(x); if (this.view) { g.deleteTexture(this.view); g.deleteFramebuffer(this.soft); g.deleteFramebuffer(this.flat); } this.old = [];
    const keep = (kind, format, samples) => { const b = g.createRenderbuffer(); this.old.push(b); g.bindRenderbuffer(g.RENDERBUFFER, b); g.renderbufferStorageMultisample(g.RENDERBUFFER, samples, format, W, H); g.framebufferRenderbuffer(g.FRAMEBUFFER, kind, g.RENDERBUFFER, b); };
    this.soft = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.soft); keep(g.COLOR_ATTACHMENT0, g.RGBA8, 4); keep(g.DEPTH_ATTACHMENT, g.DEPTH_COMPONENT24, 4);
    this.flat = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.flat); this.view = this.texture(g.LINEAR); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, W, H, 0, g.RGBA, g.UNSIGNED_BYTE, null); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.view, 0);
  }
  setPixelRatio() {} setSize() {} // model.js sets the size
  program(...src) {
    const { g } = this, p = g.createProgram(); src.forEach((s, i) => { const o = g.createShader(i ? g.FRAGMENT_SHADER : g.VERTEX_SHADER); g.shaderSource(o, s); g.compileShader(o); g.attachShader(p, o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); });
    g.linkProgram(p); const u = { p }; for (let i = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i--;) { const { name } = g.getActiveUniform(p, i); u[name] = g.getUniformLocation(p, name); } return u;
  }
  texture(filter) { const { g } = this, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, filter], [g.TEXTURE_MAG_FILTER, filter === g.NEAREST ? filter : g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; }
  // one set of points: [data, numbers in each, whole or fraction]
  points(list, index) {
    const { g } = this, o = { vao: g.createVertexArray(), b: [] }; g.bindVertexArray(o.vao);
    list.forEach((x, i) => { if (!x) return; const [data, n] = x, f = data instanceof Float32Array; o.b[i] = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, o.b[i]); g.bufferData(g.ARRAY_BUFFER, data, f ? g.DYNAMIC_DRAW : g.STATIC_DRAW); g.enableVertexAttribArray(i);
      if (i === 3) g.vertexAttribIPointer(i, n, g.UNSIGNED_BYTE, 0, 0); else g.vertexAttribPointer(i, n, f ? g.FLOAT : data instanceof Uint16Array ? g.UNSIGNED_SHORT : g.UNSIGNED_BYTE, !f, 0, 0); });
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, Uint16Array.from(index), g.STATIC_DRAW); g.bindVertexArray(null); o.n = index.length; return o;
  }
  fresh(buffer, data) { const { g } = this; g.bindBuffer(g.ARRAY_BUFFER, buffer); g.bufferSubData(g.ARRAY_BUFFER, 0, data); }

  start(B) { // her points and picture go to the graphics chip once
    const { g } = this; this.body = this.points([[B.P, 3], [B.N, 3], [B.U, 2], [B.J, 4], [B.W, 4]], B.I);
    this.atlas = this.texture(g.LINEAR_MIPMAP_LINEAR); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, B.picture); g.generateMipmap(g.TEXTURE_2D);
    const e = g.getExtension('EXT_texture_filter_anisotropic'); if (e) g.texParameterf(g.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    this.poses = this.texture(g.NEAREST); this.pose = new Float32Array(B.bones.length * 12);
    const G = B.shadow?.geometry; if (G) { const a = G.attributes; this.shade = this.points([[a.position.array, 3], null, null, [Uint8Array.from(a.skinIndex.array), 4], [Uint8Array.from(a.skinWeight.array, (x) => x * 255), 4], [a.color.array, 4]], G.index.array); }
  }
  render(scene, camera) {
    const B = scene.children.find((o) => o.body)?.body; if (!B) return; if (!this.body) this.start(B);
    const { g, skin: u, pose } = this, { width: W, height: H } = this.canvas, wide = [H / W, 1 - H / W]; B.shape(); // wide: her canvas reaches further to the left than to the right (lead)
    B.bones.forEach((b, i) => { const m = b.matrixWorld.elements, r = b.rest; for (let k = 0; k < 3; k++) { const a = m[k], c = m[k + 4], d = m[k + 8], o = i * 12 + k * 4; pose[o] = a; pose[o + 1] = c; pose[o + 2] = d; pose[o + 3] = m[k + 12] - a * r.x - c * r.y - d * r.z; } });
    this.fresh(this.body.b[0], B.P); this.fresh(this.body.b[1], B.N);
    g.bindFramebuffer(g.FRAMEBUFFER, this.soft); g.viewport(0, 0, W, H); g.depthMask(true); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.disable(g.BLEND);
    g.useProgram(u.p); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, this.poses); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, 3, B.bones.length, 0, g.RGBA, g.FLOAT, pose); g.uniform1i(u.bones, 1); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.atlas);
    const c = camera.position; g.uniform4f(u.eye, c.x, c.y, c.z, 1 / Math.tan(camera.fov * Math.PI / 360)); g.uniform3fv(u.glow, B.glow); g.uniform2fv(u.span, wide); g.uniform4f(u.shine, 0, 0, 0, 0); g.bindVertexArray(this.body.vao);
    const part = (p) => { g.uniform4f(u.at, (p.at[0] + 3) / 1024, (p.at[1] + 3) / 1024, (p.at[2] - 6) / 1024 * 65535 / 1023, (p.at[3] - 6) / 1024 * 65535 / 1023); g.uniform3f(u.tone, ...p.shade); g.uniform2f(u.edge, p.shade[3], p.shade[4]); g.drawElements(g.TRIANGLES, p.count, g.UNSIGNED_SHORT, p.first * 2); }; g.enable(g.SAMPLE_ALPHA_TO_COVERAGE); // soft edges where her clothes are cut out by the picture
    const solid = this.solid ||= B.parts.filter((p) => !p.blend), clear = this.clear ||= B.parts.filter((p) => p.blend).sort((a, b) => a.blend - b.blend);
    g.uniform1i(u.mode, 0); g.uniform1f(u.line, 0); g.uniform4f(u.ink, 0, 0, 0, 0);
    for (const p of solid) { const hair = p.name === 'Hair_00_HAIR'; if (hair) { g.uniform4fv(u.hair, p.box.map((x, i) => (i > 1 ? p.box[i - 2] + (x - p.box[i - 2]) * 65535 / 1023 : x))); g.uniform4f(u.shine, ...B.shine(), 0, 1); } part(p); if (hair) g.uniform4f(u.shine, 0, 0, 0, 0); }
    g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(2.5, 0); // and further back where she curves away
    for (const p of solid) if (p.line) { g.uniform1f(u.line, p.line); g.uniform4f(u.ink, (p.ink >> 16) / 255, (p.ink >> 8 & 255) / 255, (p.ink & 255) / 255, p.name === 'Hair_00_HAIR' ? 2 : 1); part(p); }
    g.uniform1f(u.line, 0); g.uniform4f(u.ink, 0, 0, 0, 0); g.enable(g.BLEND); g.depthMask(false); g.disable(g.SAMPLE_ALPHA_TO_COVERAGE);
    if (this.shade) { const a = B.shadow.geometry.attributes; this.fresh(this.shade.b[0], a.position.array); this.fresh(this.shade.b[5], a.color.array); g.bindVertexArray(this.shade.vao); g.uniform1i(u.mode, 2); g.blendFuncSeparate(g.ZERO, g.SRC_COLOR, g.ZERO, g.ONE); g.polygonOffset(-2, -40); g.drawElements(g.TRIANGLES, this.shade.n, g.UNSIGNED_SHORT, 0); g.bindVertexArray(this.body.vao); }
    g.disable(g.POLYGON_OFFSET_FILL); g.uniform1i(u.mode, 1); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE_MINUS_SRC_ALPHA); for (const p of clear) part(p);
    g.bindFramebuffer(g.READ_FRAMEBUFFER, this.soft); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, this.flat); g.blitFramebuffer(0, 0, W, H, 0, 0, W, H, g.COLOR_BUFFER_BIT, g.NEAREST);
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.disable(g.DEPTH_TEST); g.disable(g.BLEND); g.useProgram(this.last.p); g.uniform2fv(this.last.span, wide); g.bindTexture(g.TEXTURE_2D, this.view); g.bindVertexArray(this.empty); g.drawArrays(g.TRIANGLES, 0, 3); g.bindVertexArray(null);
  }
}
