// The picture: WebGL 2, no library. Points (x, y, z, w) of hyperbolic space are shown in the Poincare ball, (x, y, z)/(1 + w), radius 1,
// and the ball by an ordinary camera at the distance off from its middle. Edges are geodesics, so arcs in the ball.
const COMMON = `#version 300 es
precision highp float; uniform mat3 orbit; uniform vec2 zoom; uniform float lift, off;
vec3 hue(float d) {
  const vec3 a = vec3(1.0, 0.66, 0.27), b = vec3(1.0, 0.36, 0.30), c = vec3(0.80, 0.34, 0.86), e = vec3(0.32, 0.42, 1.0), f = vec3(0.16, 0.80, 0.82);
  vec3 o = mix(a, b, smoothstep(0.0, 2.0, d)); o = mix(o, c, smoothstep(2.0, 4.0, d)); o = mix(o, e, smoothstep(4.0, 6.0, d)); return mix(o, f, smoothstep(6.0, 9.0, d)); }
vec3 sky(float y) { vec3 o = mix(vec3(0.030, 0.018, 0.070), vec3(0.004, 0.007, 0.032), smoothstep(-0.05, 0.75, y)); o = mix(o, vec3(0.003, 0.012, 0.028), smoothstep(0.0, -0.8, y)); return o + vec3(0.095, 0.026, 0.050) * exp(-abs(y - 0.02) * 6.0); }
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec4 show(vec3 c) { c = c / (1.0 + 0.28 * max(c.r, max(c.g, c.b))); return vec4(pow(max(c, 0.0), vec3(0.4545)) + (grain(gl_FragCoord.xy) - 0.5) / 200.0, 1.0); }
`;
const VERT = COMMON.replace(/vec4 show[^\n]*\n/, "").replace(/float grain[^\n]*\n/, "") + `
vec3 before(vec3 y) { return orbit * y - vec3(0.0, 0.0, off); }
vec4 lens(vec3 q) { return vec4(zoom.x * q.x, zoom.y * q.y - lift * q.z, -q.z - 0.5, -q.z); }
`;
const LIGHT = `
vec3 shade(vec3 n, vec3 at, vec3 tint, float bright) {
  vec3 u = normalize(n), v = normalize(-at); float e = max(0.0, dot(u, v)), l = 0.30 + 0.70 * max(0.0, dot(u, normalize(vec3(-0.4, 0.8, 0.5)))), far = clamp(length(at) - off, -1.0, 1.0);
  vec3 c = tint * (0.70 * l + 0.10) * bright + tint * 0.45 * pow(1.0 - e, 2.0) + vec3(1.0, 0.9, 0.8) * 0.30 * pow(max(0.0, dot(reflect(-v, u), normalize(vec3(-0.4, 0.8, 0.45)))), 16.0);
  return mix(c, sky(0.0), 0.26 + 0.40 * far); }
`;
const SKY = [`#version 300 es
layout(location=0) in vec2 p; out vec2 s; void main() { s = p; gl_Position = vec4(p, 0.0, 1.0); }`, COMMON + `in vec2 s; out vec4 o; void main() { o = show(sky((s.y - lift) * 0.9)); }`];
const TUBE = [VERT + `
layout(location=0) in vec2 P; layout(location=1) in vec4 A; layout(location=2) in vec4 B; layout(location=3) in vec4 t; // P: along, around; t: the distances of both ends from home, thickness, brightness
out vec3 n, at, tint; out float bright;
vec4 on(float s) { float c = A.w * B.w - dot(A.xyz, B.xyz), l = acosh(max(1.0, c)); return (sinh((1.0 - s) * l) * A + sinh(s * l) * B) / sinh(max(1e-4, l)); }
vec3 ball(vec4 p) { return p.xyz / (1.0 + p.w); }
void main() { vec4 p = on(P.x); vec3 y = ball(p), d = normalize(ball(on(min(1.0, P.x + 0.01))) - ball(on(max(0.0, P.x - 0.01))));
  vec3 u = normalize(abs(d.y) < 0.9 ? cross(d, vec3(0.0, 1.0, 0.0)) : cross(d, vec3(1.0, 0.0, 0.0))), v = cross(d, u), r = cos(P.y) * u + sin(P.y) * v;
  at = before(y + r * t.z / (1.0 + p.w)); n = orbit * r; tint = hue(mix(t.x, t.y, P.x)); bright = t.w; gl_Position = lens(at); }`,
COMMON + LIGHT + `in vec3 n, at, tint; in float bright; out vec4 o; void main() { o = show(shade(n, at, bright > 1.5 ? vec3(1.0, 0.70, 0.30) : tint, bright)); }`];
const NODE = [VERT + `
layout(location=0) in vec3 P; layout(location=1) in vec4 A; layout(location=2) in vec4 t; // t: distance from home, radius, brightness
out vec3 n, at, tint; out float bright;
void main() { at = before(A.xyz / (1.0 + A.w) + P * t.y / (1.0 + A.w)); n = orbit * P; tint = hue(t.x); bright = t.z; gl_Position = lens(at); }`,
COMMON + LIGHT + `in vec3 n, at, tint; in float bright; out vec4 o; void main() { vec3 c = shade(n, at, tint, bright); if (bright > 1.5) c += tint * 0.5; o = show(c); }`];
const RIM = [VERT + `layout(location=0) in vec2 P; out vec2 s; void main() { s = P * 1.12; float c = 1.0 / off, r = sqrt(1.0 - 1.0 / (off * off)), d = off - c; gl_Position = vec4(zoom * s * r + vec2(0.0, lift * d), 0.0, d); }`,
`#version 300 es
precision highp float; in vec2 s; out vec4 o; void main() { float r = length(s), e = fwidth(r); float line = 1.0 - smoothstep(e, 2.5 * e, abs(r - 1.0)), glow = r < 1.0 ? pow(r, 9.0) * 0.16 : exp(-(r - 1.0) * 26.0) * 0.16; o = vec4(vec3(0.50, 0.62, 1.0) * (glow + 0.40 * line), 0.0); }`];

export function painter(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const MAX = 1200, ALONG = 10, ROUND = 8, tubes = new Float32Array(MAX * 12), nodes = new Float32Array(MAX * 8);
  let sky, tube, node, rim, lost = false;
  const make = ([v, f]) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0; i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
  const buffer = (data, kind = gl.ARRAY_BUFFER, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, use); return b; };
  const attribute = (b, i, n, stride = 0, off = 0, each = 0) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(i, each); };
  const vao = (f) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; };
  const grid = (n, m, f) => { const P = [], T = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) P.push(...f(i / n, j / m)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, c = a + m + 1; T.push(a, c, a + 1, a + 1, c, c + 1); } return { P: new Float32Array(P), T: new Uint16Array(T) }; };
  function build() {
    sky = make(SKY); tube = make(TUBE); node = make(NODE); rim = make(RIM);
    const quad = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])), a = grid(ALONG, ROUND, (x, y) => [x, 2 * Math.PI * y]), b = grid(12, 18, (x, y) => [Math.sin(Math.PI * x) * Math.cos(2 * Math.PI * y), Math.cos(Math.PI * x), Math.sin(Math.PI * x) * Math.sin(2 * Math.PI * y)]);
    sky.v = vao(() => attribute(quad, 0, 2)); rim.v = vao(() => attribute(quad, 0, 2));
    tube.b = buffer(tubes, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); tube.n = a.T.length; tube.v = vao(() => { attribute(buffer(a.P), 0, 2); for (let i = 0; i < 3; i++) attribute(tube.b, 1 + i, 4, 48, 16 * i, 1); buffer(a.T, gl.ELEMENT_ARRAY_BUFFER); });
    node.b = buffer(nodes, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); node.n = b.T.length; node.v = vao(() => { attribute(buffer(b.P), 0, 3); for (let i = 0; i < 2; i++) attribute(node.b, 1 + i, 4, 32, 16 * i, 1); buffer(b.T, gl.ELEMENT_ARRAY_BUFFER); });
  }
  build();
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener("webglcontextrestored", () => { build(); lost = false; });
  // s: { T: the turn (9 numbers, row by row), zoom, lift, off, tubeCount, nodeCount }; tubes and nodes are filled by the caller
  return { tubes, nodes, paint(s) {
    if (lost || gl.isContextLost()) return;
    const T = s.T, m3 = new Float32Array([T[0], T[3], T[6], T[1], T[4], T[7], T[2], T[5], T[8]]);
    const use = (g) => { gl.useProgram(g.p); const u = g.u; gl.uniform1f(u.off, s.off); gl.uniform1f(u.lift, s.lift); gl.uniform2fv(u.zoom, s.zoom); gl.uniformMatrix3fv(u.orbit, false, m3); };
    gl.viewport(0, 0, canvas.width, canvas.height); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    use(sky); gl.bindVertexArray(sky.v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.DEPTH_TEST);
    gl.bindBuffer(gl.ARRAY_BUFFER, tube.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, tubes, 0, 12 * s.tubeCount); gl.bindBuffer(gl.ARRAY_BUFFER, node.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, nodes, 0, 8 * s.nodeCount);
    use(tube); gl.bindVertexArray(tube.v); gl.drawElementsInstanced(gl.TRIANGLES, tube.n, gl.UNSIGNED_SHORT, 0, s.tubeCount);
    use(node); gl.bindVertexArray(node.v); gl.drawElementsInstanced(gl.TRIANGLES, node.n, gl.UNSIGNED_SHORT, 0, s.nodeCount);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.disable(gl.DEPTH_TEST);
    use(rim); gl.bindVertexArray(rim.v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  } };
}
