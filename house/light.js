// The picture: WebGL 2. Lines and points are light; glass is seen at its rim; walls are dark crystal, solid, lit by what stands in their room; signs are letters in the air.
const HEAD = `#version 300 es
precision highp float;
uniform mat4 cam; uniform vec3 eye, shift; uniform vec2 scr; uniform float focus, dpr, dim, time, fog, thin, grow, glass; uniform vec2 flip;
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec3 put(vec3 x) { x = x * grow + shift; return vec3(x.xy, x.z * flip.x + flip.y); }
float veil(float w) { return dim * exp(-max(0., w - fog) * thin); }
`;
const LINE = [HEAD + `
layout(location=0) in vec3 P; layout(location=1) in vec3 A; layout(location=2) in vec3 B; layout(location=3) in vec3 Q; layout(location=4) in vec4 ca; layout(location=5) in vec4 cb; layout(location=6) in vec4 k; // k: halo, core, s at A, s at B
out vec3 col; out float v, along, much; out vec2 wide;
vec4 to(vec3 x) { return cam * vec4(put(x), 1.); }
void main() {
  vec4 a = to(A), b = to(B), p = to(P), q = to(Q); const float n = .05; gl_Position = vec4(0., 0., 2., 1.);
  if (a.w < n && b.w < n) return;
  float s = float(gl_VertexID & 1), end = float(gl_VertexID >> 1); // side, which end
  if (a.w < n) { a = mix(b, a, (b.w - n) / (b.w - a.w)); p = a; } if (b.w < n) { b = mix(a, b, (a.w - n) / (a.w - b.w)); q = b; } if (p.w < n) p = a; if (q.w < n) q = b;
  vec2 x = a.xy / a.w * scr, y = b.xy / b.w * scr, o = p.xy / p.w * scr, z = q.xy / q.w * scr, d = normalize(y - x + 1e-6), e = end < .5 ? x - o : z - y;
  vec2 t = length(e) > .02 && dot(normalize(e), d) > .3 ? normalize(normalize(e) + d) : d, m = vec2(-t.y, t.x); float c = max(.82, dot(m, vec2(-d.y, d.x)));
  vec4 g = end < .5 ? a : b; float R = clamp(k.x * grow * focus * dpr / g.w, 1.6 * dpr, 26. * dpr);
  wide = vec2(R, clamp(k.y * grow * focus * dpr / g.w, .55 * dpr, 3.2 * dpr)); v = (s * 2. - 1.) * R; along = end < .5 ? k.z : k.w;
  vec4 cc = end < .5 ? ca : cb; col = cc.rgb * cc.a; much = veil(g.w); gl_Position = g; gl_Position.xy += m / c * v / scr * g.w; gl_Position.z -= .1 * (.02 / g.w + .0012); }`,
`#version 300 es
precision highp float; in vec3 col; in float v, along, much; in vec2 wide; out vec4 o; uniform float time, run, breath;
void main() { float x = abs(v), h = max(0., 1. - x / wide.x), core = 1. - smoothstep(wide.y - .6, wide.y + .8, x);
  float w = run > 0. ? .8 + 1.6 * exp(-60. * pow(fract(along - time * run) - .5, 2.)) : 1.;
  vec3 c = col * (core * .86 + h * h * h * .34 * breath) * w; o = vec4(c * much + col * 0. , 0.); }`];
const POINT = [HEAD + `
layout(location=0) in vec3 A; layout(location=1) in vec4 c; layout(location=2) in vec2 k; out vec2 s; out vec3 col; out float R; uniform float live;
void main() { vec4 a = cam * vec4(put(A), 1.); gl_Position = vec4(0., 0., 2., 1.); if (a.w < .05) return; s = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  float want = k.x * grow * focus * dpr / a.w; R = clamp(want, 1.5 * dpr, 90. * dpr); col = c.rgb * c.a * veil(a.w) * min(1., .25 + want / (1.5 * dpr)) * (1. + live * .10 * sin(time * 1.6 + k.y * 6.2831853)); gl_Position = a; gl_Position.xy += s * R / scr * a.w; }`,
`#version 300 es
precision highp float; in vec2 s; in vec3 col; in float R; out vec4 o; void main() { float r = length(s); if (r > 1.) discard; float e = 1. - r, core = 1. - smoothstep(.19 - .8 / R, .19 + 1.2 / R, r);
  o = vec4(col * (core * .75 + e * e * e * .55) + vec3(1., .97, .92) * dot(col, vec3(.34)) * core * (1. - r * 3.) * .9, 0.); }`];
const GLASS = [HEAD + `
layout(location=0) in vec3 A; layout(location=1) in vec3 N; layout(location=2) in vec4 c; out vec3 n, p; out vec4 col; out float much;
void main() { p = put(A); n = vec3(N.xy, N.z * flip.x); vec4 a = cam * vec4(p, 1.); col = c; much = veil(a.w); gl_Position = a; }`,
`#version 300 es
precision highp float; in vec3 n, p; in vec4 col; in float much; out vec4 o; uniform vec3 eye;
void main() { vec3 v = normalize(eye - p), m = normalize(n); float f = 1. - abs(dot(v, m)), l = pow(max(0., dot(reflect(-v, m), normalize(vec3(-.4, -.5, .8)))), 24.); o = vec4((col.rgb * (.055 + .62 * f * f * f) + vec3(.8, .85, 1.) * l * .16) * col.a * much, 0.); }`];
const WALL = [HEAD + `
layout(location=0) in vec3 A; layout(location=1) in vec3 N; out vec3 n, p; out float much;
void main() { p = A; n = N; vec4 a = cam * vec4(p, 1.); much = veil(a.w); gl_Position = a; }`,
HEAD + `in vec3 n, p; in float much; out vec4 o; uniform vec3 hue, la, lb; uniform float power, tiles;
void main() { if (glass > .003 && grain(gl_FragCoord.xy) < glass * 1.02) discard;
  vec3 v = eye - p, m = normalize(n), w = normalize(v); float front = step(0., dot(m, w)); m = front > .5 ? m : -m;
  vec3 e = lb - la; float t = clamp(dot(p - la, e) / max(dot(e, e), 1e-6), 0., 1.); vec3 l = la + t * e - p; float d = length(l); l /= d;
  float lit = max(0., dot(m, l)) * power / (1.2 + .05 * d * d), f = pow(1. - abs(dot(m, w)), 4.);
  vec3 q = reflect(-w, m); float s = pow(max(0., dot(q, l)), 22.) * power / (1. + .06 * d * d);
  vec3 c = vec3(.024, .027, .082) + hue * hue * (.24 * lit + .06 * f) * front + mix(hue, vec3(1.), .25) * (.15 * s) * front + vec3(.05, .06, .17) * f * .5;
  if (m.z > .5 && tiles > 0.) { vec2 g = abs(fract(p.xy + .5) - .5) / fwidth(p.xy), z = 1. - smoothstep(vec2(.4), vec2(1.3), g); c += (hue * .13 + .02) * tiles * max(z.x, z.y) * exp(-length(v) * .10) * front; }
  c = mix(vec3(.016, .019, .052), c, much * mix(.55, 1., front)); o = vec4(c + (grain(gl_FragCoord.xy + 3.) - .5) / 200., 1.); }`];
// light that lies on a floor or a wall: kind 0 a round pool, 1 what falls through a door (u across, v away from it)
const POOL = [HEAD + `
layout(location=0) in vec3 A; layout(location=1) in vec3 u; layout(location=2) in vec4 c; out vec3 uv; out vec3 col;
void main() { uv = u; vec4 a = cam * vec4(put(A), 1.); col = c.rgb * c.a * veil(a.w); gl_Position = a; gl_Position.z -= .1 * (.015 / max(a.w, .4) + .0008); }`,
HEAD + `in vec3 uv, col; out vec4 o; void main() { float r = 1. - dot(uv.xy, uv.xy), k = uv.z < .5 ? pow(max(0., r), 2.) : (1. - smoothstep(.45, 1., abs(uv.x))) * (1. - smoothstep(.0, 1., uv.y)) * (.35 + .65 * exp(-uv.y * 2.));
  o = vec4(col * k * (1. - glass) + (grain(gl_FragCoord.xy) - .5) / 255. * step(.001, k), 0.); }`];
const SIGN = [HEAD + `
layout(location=0) in vec3 A; layout(location=1) in vec3 B; layout(location=2) in vec4 c; layout(location=3) in vec4 k; out vec2 uv; out vec3 col; // k: u, v, height, wide
void main() { vec4 a = cam * vec4(mix(A, B, glass), 1.); gl_Position = vec4(0., 0., 2., 1.); if (a.w < .15) return; vec2 s = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  float h = clamp(k.z * focus / a.w, mix(6., 17., glass), k.w < 0. ? 27. : 62.) * dpr; uv = vec2(k.x + (.5 + (s.x - .5)) * .25, k.y + (1. - s.y) / 16.); col = c.rgb * c.a * mix(smoothstep(abs(k.w), abs(k.w) * .62, a.w) * smoothstep(.5, 1.5, a.w), step(0., k.w), glass); gl_Position = a; gl_Position.xy += (s * 2. - 1.) * vec2(h, h * .5) / scr * a.w * 1.6; }`,
`#version 300 es
precision highp float; in vec2 uv; in vec3 col; out vec4 o; uniform sampler2D letters; void main() { vec4 t = texture(letters, uv); float k = max(col.r, max(col.g, col.b)); o = vec4(col * t.r + col * t.b * .35, t.g * smoothstep(.2, .9, k)); }`];
const BOARD = [HEAD + `
layout(location=0) in vec3 A; layout(location=1) in vec2 u; out vec2 uv; void main() { uv = u; gl_Position = cam * vec4(put(A), 1.); }`,
`#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D letters; uniform float dim; void main() { vec4 t = texture(letters, uv); o = dim * vec4(vec3(.96, .95, 1.) * t.r + vec3(.6, .65, 1.) * t.b * .16, max(t.g * .9, min(1., t.b * 1.6) * .8)); }`];
const SKY = [`#version 300 es
out vec2 s; void main() { s = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(s, 0., 1.); }`,
`#version 300 es
precision highp float; in vec2 s; out vec4 o; uniform vec3 R, U, F; uniform vec2 lens, mid; uniform float glass, black; float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 stars(vec3 d) { vec3 a = abs(d); vec2 q = a.z > max(a.x, a.y) ? d.xy / a.z : a.x > a.y ? d.yz / a.x + 7. : d.xz / a.y + 19.; q *= 26.; vec2 i = floor(q), at = vec2(hash(i), hash(i + 31.)) * .7 + .15; float h = hash(i + 77.), r = length(fract(q) - at), w = clamp(1.1 * length(fwidth(d)) * 26., .05, .14); return mix(vec3(.75, .82, 1.), vec3(1., .86, .7), hash(i + 5.)) * (h > .55 ? pow((h - .55) / .45, 5.) + .06 : 0.) * (1. - smoothstep(w * .3, w, r)); }
void main() { if (black > 0.) { o = vec4(0., 0., 0., black); return; } vec3 d = normalize(F + R * (s.x - mid.x) / lens.x + U * (s.y - mid.y) / lens.y); float z = d.z; vec3 c = z > 0. ? mix(vec3(.105, .098, .265), vec3(.018, .021, .058), pow(min(1., z * 1.35), .55)) : mix(vec3(.040, .042, .112), vec3(.016, .019, .048), min(1., -z * 6.));
  if (z > 0.) c += stars(d) * smoothstep(0., .25, z) * (1. - glass); float r = length((s - mid) * vec2(.8, .75)); c = mix(c, mix(vec3(.085, .100, .235), vec3(.020, .023, .060), smoothstep(0., 1.2, r)), glass); o = vec4(c + (grain(gl_FragCoord.xy) - .5) / 180., 1.); }`];

export function light(canvas) {
 const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, stencil: true, powerPreference: "high-performance" });
 if (!gl) return null;
 const make = ([v, f]) => {
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); }
  gl.linkProgram(p); const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i)["name"]; at[u] = gl.getUniformLocation(p, u); } return { p, at };
 };
 const prog = { line: make(LINE), point: make(POINT), glass: make(GLASS), wall: make(WALL), pool: make(POOL), sign: make(SIGN), board: make(BOARD), sky: make(SKY) }, none = gl.createVertexArray(), sheet = gl.createTexture(), count = { calls: 0, tris: 0 };
 // an array of floats with its attributes [size, size, ...]; each: 1 for one row a piece (instances), 0 for one row a corner
 function item(kind, data, sizes, each, index) {
  const vao = gl.createVertexArray(), buffers = [gl.createBuffer()], row = sizes.reduce((a, b) => a + b, 0); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  let off = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 4 * row, 4 * off); gl.vertexAttribDivisor(i, each); off += n; });
  if (index) { buffers.push(gl.createBuffer()); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(index), gl.STATIC_DRAW); }
  gl.bindVertexArray(null);
  return { kind, vao, n: index ? index.length : data.length / row, dim: 1, run: 0, free() { gl.deleteVertexArray(vao); buffers.forEach((b) => gl.deleteBuffer(b)); } };
 }
 const rgba = (c, a = 1) => [c[0], c[1], c[2], c[3] ?? a];
 return {
  // lines: [{ pts, col or cols (one for each point), halo, core, closed }]
  lines(list) {
   const d = [];
   for (const { pts, col, cols, halo = 0.05, core = 0.006, closed } of list) {
    const n = pts.length, m = closed ? n : n - 1, at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]), c = (i) => rgba(cols ? cols[i % n] : col);
    for (let i = 0; i < m; i++) d.push(...at(i - 1), ...at(i), ...at(i + 1), ...at(i + 2), ...c(i), ...c(i + 1), halo, core, i / m, (i + 1) / m);
   }
   return item("line", d, [3, 3, 3, 3, 4, 4, 4], 1);
  },
  points(list) { return item("point", list.flatMap(({ at, col, size = 0.06 }, i) => [...at, ...rgba(col), size, (i * 0.618) % 1]), [3, 4, 2], 1); },
  glass(rows, index) { return item("glass", rows, [3, 3, 4], 0, index); }, // place, normal, colour
  walls(rows, index) { return item("wall", rows, [3, 3], 0, index); }, // place, normal
  pools(rows, index) { return item("pool", rows, [3, 3, 4], 0, index); }, // place, u v kind, colour
  signs(list) { return item("sign", list.flatMap(({ at, over, col, cell, size = 0.5, far = 46 }) => [...at, ...(over ?? at), ...rgba(col), (cell % 4) / 4, Math.floor(cell / 4) / 16, size, far]), [3, 3, 4, 4], 1); },
  letters(canvas) { gl.bindTexture(gl.TEXTURE_2D, sheet); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }, // 4 x 16 cells; red: the letter, blue: its glow
  board(rows, canvas) { const it = item("board", rows, [3, 2], 0, [0, 1, 2, 0, 2, 3]), t = gl.createTexture(), free = it.free; it.texture = t; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.bindTexture(gl.TEXTURE_2D, sheet); it.free = () => { gl.deleteTexture(t); free(); }; return it; }, // place, u v
  size(w, h, dpr) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); },
  // things: [{ item, shift, dim, grow }]
  // c: a camera of move.js
  draw(c, things, how) {
   const W = canvas.width, H = canvas.height, w = W / how.dpr, h = H / how.dpr, n = 0.05, f = how.far ?? 400, fx = (2 * c.focus) / w, fy = (2 * c.focus) / h, mid = [(2 * c.x) / w - 1, 1 - (2 * c.y) / h], A = (f + n) / (f - n), B = (2 * f * n) / (f - n);
   gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.pass({ r: c.r, u: c.u, d: c.d, eye: c.eye, lens: [fx, fy], mid, A, B, rect: [0, 0, W, H], focus: c.focus, dpr: how.dpr, first: true }, things, how);
  },
  // one eye: the axes, the place, the lens (2 / width, 2 / height at distance 1), its middle, the depth (A, B), the part of the picture
  pass({ r, u, d, eye: e, lens: [fx, fy], mid: [ox, oy], A, B, rect, focus, dpr, first }, things, { time, live, fog, thin = 0.03, glass = 0, mirrors = [], black = 0 }) {
   const [, , W, H] = rect, m = new Float32Array(16), dot = (a) => a[0] * e[0] + a[1] * e[1] + a[2] * e[2]; // rows: x, y, z, w with depth -d
   const row = [[0, 1, 2].map((i) => fx * r[i] - ox * d[i]), [0, 1, 2].map((i) => fy * u[i] - oy * d[i]), d.map((x) => -A * x), d.map((x) => -x)];
   row.forEach((v, i) => { for (let j = 0; j < 3; j++) m[4 * j + i] = v[j]; m[12 + i] = -dot(v) - (i === 2 ? B : 0); });
   gl.viewport(...rect); gl.bindVertexArray(none); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); if (first) { gl.clearStencil(0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); count.calls = count.tris = 0; } 
   gl.useProgram(prog.sky.p); gl.uniform2f(prog.sky.at.mid, ox, oy); gl.uniform2f(prog.sky.at.lens, fx, fy); gl.uniform3fv(prog.sky.at.R, r); gl.uniform3fv(prog.sky.at.U, u); gl.uniform3fv(prog.sky.at.F, d.map((x) => -x)); gl.uniform1f(prog.sky.at.glass, glass); gl.uniform1f(prog.sky.at.black, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
   gl.enable(gl.DEPTH_TEST);
   const set = (kind, flip) => { const { p, at } = prog[kind]; gl.useProgram(p); gl.uniformMatrix4fv(at.cam, false, m); gl.uniform3fv(at.eye, e); gl.uniform2f(at.scr, W / 2, H / 2); gl.uniform1f(at.focus, focus); gl.uniform1f(at.dpr, dpr); gl.uniform1f(at.time, time); gl.uniform1f(at.fog, fog); gl.uniform1f(at.live, live); gl.uniform1f(at.thin, thin); gl.uniform1f(at.glass, glass); gl.uniform1f(at.breath, 1 + live * 0.09 * Math.sin(time * 1.4)); gl.uniform2f(at.flip, ...flip); return at; };
   const one = (t, at, kind, more = 1) => { const { item } = t, dim = t.dim * item.dim * more; if (!item.n || dim < 0.004) return;
    if (kind === "wall") { gl.uniform3fv(at.hue, item.hue); gl.uniform3fv(at.la, item.la); gl.uniform3fv(at.lb, item.lb); gl.uniform1f(at.power, item.power); gl.uniform1f(at.tiles, item.tiles ?? 1); gl.stencilFunc(gl.ALWAYS, t.mirror ?? 0, 255); }
    gl.uniform1f(at.dim, dim); gl.uniform3fv(at.shift, t.shift ?? [0, 0, 0]); gl.uniform1f(at.grow, t.grow ?? 1); if (kind === "line") gl.uniform1f(at.run, live ? item.run : 0);
    gl.bindVertexArray(item.vao); if (kind === "line" || kind === "point" || kind === "sign") gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, item.n); else gl.drawElements(gl.TRIANGLES, item.n, gl.UNSIGNED_INT, 0); count.calls++; count.tris += kind === "line" || kind === "point" || kind === "sign" ? 2 * item.n : item.n / 3; };
   if (glass < 0.99) { gl.enable(gl.STENCIL_TEST); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); const at = set("wall", [1, 0]); for (const t of things) if (t.item.kind === "wall") one(t, at, "wall"); gl.disable(gl.STENCIL_TEST); }
   gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); gl.depthMask(false);
   if (glass < 0.5 && mirrors.length) { // the floor is polished: what stands in its room is seen in it, faintly
    gl.enable(gl.STENCIL_TEST); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.disable(gl.DEPTH_TEST);
    for (const q of mirrors) { gl.stencilFunc(gl.EQUAL, q.id, 255); for (const kind of ["glass", "line", "point"]) { const at = set(kind, [-1, 2 * q.z]); for (const t of q.things) if (t.item.kind === kind) one(t, at, kind, 0.30 * (1 - 2 * glass)); } }
    gl.disable(gl.STENCIL_TEST); gl.enable(gl.DEPTH_TEST);
   }
   for (const kind of ["pool", "glass", "line", "point", "sign", "board"]) { if (kind === "sign") gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const at = set(kind, [1, 0]); for (const t of things) if (t.item.kind === kind) { if (kind === "board") gl.bindTexture(gl.TEXTURE_2D, t.item.texture); one(t, at, kind); } }
   gl.bindTexture(gl.TEXTURE_2D, sheet);
   if (black > 0) { gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(none); gl.useProgram(prog.sky.p); gl.uniform1f(prog.sky.at.black, black); gl.drawArrays(gl.TRIANGLES, 0, 3); } // (dark for the moment of a jump)
   gl.depthMask(true); gl.bindVertexArray(null);
  },
  gl, count,
  lose: (f) => canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); f(); }),
 };
}
