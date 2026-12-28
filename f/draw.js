// The picture: WebGL 2, no library. All bodies live in rooms' coordinates (x, y, z, w) of a space of any curvature (geo.js); seen
// from the point (0, 0, 0, 1), the point (x, y, z, w) lies in the direction (x, y, z), whatever the curvature is. That is the camera.
import { beams, length } from "./geo.js";

const COMMON = `#version 300 es
precision highp float;
uniform float k, stepLen, fogEnd, time, side, sat;
uniform vec4 homeAt, pulseAt[3]; uniform float homeLog; uniform vec4 pulse; uniform vec3 homeDir; uniform mat3 look;
float far(float r, float w) { float q = sqrt(abs(k)); return k > 1e-5 ? asinh(q * r) / q : k < -1e-5 ? atan(q * r, w) / q : r; }
float part(vec4 v, vec4 p) { return abs(k) > 0.02 ? v.w / k : dot(v.xyz, p.xyz) / p.w; } // (the same number for v along the space at p; w may be 0 in a closed space, k is 0 in flat space)
float gap(vec4 p, vec4 h) { // the distance of two points
  float c = p.w * h.w - k * dot(p.xyz, h.xyz); vec4 v = h - p * c;
  return far(sqrt(max(0.0, dot(v.xyz, v.xyz) - part(v, p) * v.w)), c); }
float toHome(vec4 p) { // in rooms; home may be so far that only its logarithm fits
  if (k > 1e-3) { float c = p.w * homeAt.w - k * dot(p.xyz, homeAt.xyz), l = homeLog + log(max(c, 1e-20)); if (l > 2.5) return (l + 0.6931 - exp(-2.0 * l) * 0.25) / sqrt(k) / stepLen; }
  return gap(p, homeAt * exp(min(homeLog, 60.0))) / stepLen; }
vec3 hue(float d) {
  const vec3 a = vec3(1.0, 0.61, 0.27), b = vec3(1.0, 0.36, 0.30), c = vec3(0.80, 0.34, 0.86), e = vec3(0.32, 0.42, 1.0), f = vec3(0.16, 0.80, 0.82);
  vec3 o = mix(a, b, smoothstep(0.7, 2.2, d)); o = mix(o, c, smoothstep(2.0, 4.0, d)); o = mix(o, e, smoothstep(4.0, 6.5, d));
  float t = d - 6.5; return t < 0.0 ? o : mix(mix(e, f, 0.5 - 0.5 * cos(t * 0.9)), c, 0.35 * (0.5 - 0.5 * cos(t * 0.45))); }
vec3 sky(vec3 eye) { vec3 d = normalize(look * eye); float y = d.y;
  vec3 o = mix(vec3(0.030, 0.018, 0.070), vec3(0.004, 0.007, 0.032), smoothstep(-0.05, 0.75, y));
  o = mix(o, vec3(0.003, 0.012, 0.028), smoothstep(0.0, -0.8, y));
  o += vec3(0.095, 0.026, 0.050) * exp(-abs(y - 0.02) * 6.0);
  float s = max(0.0, dot(normalize(eye), homeDir)); o += vec3(0.20, 0.085, 0.018) * (0.35 * pow(s, 9.0) + 0.9 * pow(s, 70.0)); return o; }
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec4 show(vec3 c, float a) { c = c / (1.0 + 0.28 * max(c.r, max(c.g, c.b))); return vec4(pow(max(c, 0.0), vec3(0.4545)) + (grain(gl_FragCoord.xy) - 0.5) / 200.0, a); }
float mist(float d) { return 1.0 - exp(-pow(d / (fogEnd * 0.80), 2.4)) * (1.0 - smoothstep(fogEnd * 0.74, fogEnd, d)); }
`;
const VERT = COMMON.replace("precision highp float;", "precision highp float; uniform vec2 zoom; uniform mat4 view;").replace(/vec4 show[^\n]*\n/, "").replace(/float grain[^\n]*\n/, "") + `
vec4 lens(vec4 q) { float W = -q.z, z = -0.02 * q.w; if (k < -1e-5) z = 0.5 * (z - side * W); return vec4(zoom * q.xy, z, W); }
`;
const FAR = `float cosine(vec4 n, vec4 p) { float a = part(n, p); return -a / max(1e-9, length(p.xyz) * sqrt(max(1e-9, dot(n.xyz, n.xyz) - a * n.w))); }
float away(vec4 q) { float d = far(length(q.xyz), q.w); return (side < 0.0 ? d + 3.14159265 / sqrt(max(-k, 1e-6)) : d) / stepLen; }\n`;

const SKY = [`#version 300 es
layout(location=0) in vec2 p; out vec2 s; void main() { s = p; gl_Position = vec4(p, 0.0, 1.0); }`, COMMON + `in vec2 s; out vec4 o; uniform vec2 zoom; void main() { o = show(sky(vec3(s / zoom, -1.0)), 1.0); }`];

const BEAM = [VERT + `
layout(location=0) in vec4 P; layout(location=1) in vec4 N; layout(location=2) in vec2 U; layout(location=3) in vec4 a; layout(location=4) in vec4 b; layout(location=5) in vec4 c; layout(location=6) in vec4 e;
out vec4 vp, vq, vr, vn, vm; out vec2 vu;
void main() { mat4 room = transpose(mat4(a, b, c, e)); vp = P; vn = N; vr = room * P; vq = side * (view * vr); vm = side * (view * (room * N)); vu = U; gl_Position = lens(vq); }`,
COMMON + FAR + `
in vec4 vp, vq, vr, vn, vm; in vec2 vu; out vec4 o; uniform float torn;
vec4 norm(vec4 p) { return p / sqrt(max(1e-9, p.w * p.w - k * dot(p.xyz, p.xyz))); }
void main() {
  if (vq.w * vq.w - k * dot(vq.xyz, vq.xyz) < 1e-7) { o = show(sky(vq.xyz), 1.0); return; }
  vec4 p = norm(vp), q = norm(vq), r = norm(vr);
  float d = away(q); if (d < 0.17 && d < 0.07 + 0.1 * grain(gl_FragCoord.xy)) discard;
  float lamp = max(0.0, cosine(vn, p)), l = length(p.xyz) / stepLen, eye = cosine(vm, q), D = toHome(r);
  vec3 tint = hue(D), stone = vec3(0.80, 0.72, 0.70);
  float nook = 1.0 - 0.72 * pow(abs(vu.x), 5.0), facet = 0.62 + 0.38 * smoothstep(0.55, 1.0, lamp);
  vec3 c = stone * mix(vec3(1.0, 0.90, 0.80), tint, 0.72) * lamp * facet * nook * 0.40 / (0.16 + l * l);
  c += stone * mix(vec3(0.016, 0.020, 0.052), tint * 0.05, 0.5);
  float rim = pow(1.0 - min(1.0, abs(eye)), 3.0); c += tint * rim * 0.13;
  float line = abs(vu.y - 0.5), w = fwidth(vu.y); c += tint * 0.95 * (1.0 - smoothstep(0.035, 0.035 + max(w, 0.03), line)) * min(1.0, 0.08 / max(w, 0.08)) * (1.0 - 0.8 * vu.x * vu.x);
  if (eye < 0.0) { if (d < 0.3 + 0.5 * grain(gl_FragCoord.xy)) discard; c = mix(c, vec3(1.0, 0.33, 0.08) * (0.9 + 0.5 * eye), torn); }
  for (int i = 0; i < 3; i++) if (pulse[i] >= 0.0) { float g = (gap(r, pulseAt[i]) / stepLen - pulse[i]); c += (tint * 0.7 + 0.4) * exp(-g * g * (g > 0.0 ? 260.0 : 26.0)) * 1.1 * max(0.0, 1.0 - pulse.w * pulse[i]); }
  o = show(mix(c, sky(vq.xyz), mist(d)), 1.0);
}`];

const LAMP = [VERT + `
layout(location=0) in vec2 P; layout(location=3) in vec4 at; layout(location=4) in float size; out vec2 s; out vec4 vq; out vec3 tint;
${FAR}
void main() { vec4 q = side * (view * at); vq = q; float d = away(q); tint = hue(toHome(at)) * (1.0 - mist(d)) * smoothstep(size * 0.6, size * 2.6, d); s = P; q.xy += P * size * min(stepLen, 1.0); gl_Position = lens(q); }`,
COMMON + `in vec2 s; in vec4 vq; in vec3 tint; out vec4 o; void main() { float r = dot(s, s); if (!(r < 1.0)) discard; float rim = (1.0 - r) * (1.0 - r), l = 1.0 - sqrt(r);
  vec3 c = tint * (exp(-r * 260.0) * 2.2 + exp(-r * 26.0) * 0.30 + 0.075 * l * l) + vec3(1.0, 0.9, 0.8) * dot(tint, vec3(0.4)) * exp(-r * 420.0) * 2.0; o = vec4(min(pow(max(c, 0.0), vec3(0.75)) * rim, 1.0), 0.0); }`];

const BODY = [VERT + `
layout(location=0) in vec3 P; layout(location=1) in vec3 N; layout(location=2) in vec4 C; out vec4 vq, vm, col; out vec3 vn, vp; uniform mat4 room; uniform float h, sway;
void main() { vec3 u = P; float top = max(0.0, u.y + 0.42); u.x += sway * top * top * sin(time * 0.9 + u.y * 2.0) * 0.05; u.z += sway * top * top * sin(time * 0.7 + 1.0) * 0.04;
  vp = u; vn = N; col = C; vq = side * (view * (room * vec4(u * h, 1.0))); vm = side * (view * (room * vec4(N, k * h * dot(N, u)))); gl_Position = lens(vq); }`,
COMMON + FAR + `in vec4 vq, vm, col; in vec3 vn, vp; out vec4 o; uniform float ghost;
void main() { vec4 q = vq / sqrt(max(1e-9, vq.w * vq.w - k * dot(vq.xyz, vq.xyz))); float d = away(q); if (d < 0.17 && d < 0.07 + 0.1 * grain(gl_FragCoord.xy)) discard;
  vec3 n = normalize(vn), to = vec3(0.12, 0.62, 0.30) - vp; float l = length(to), a = max(0.0, dot(n, to) / l), e = clamp(cosine(vm, q), 0.0, 1.0);
  vec3 c = col.rgb * (vec3(1.0, 0.78, 0.50) * (0.95 * a / (0.25 + l * l) + 0.16) + vec3(0.10, 0.10, 0.22) * (0.6 + 0.4 * n.y)) + col.rgb * col.a * 1.9;
  c += vec3(1.0, 0.62, 0.3) * pow(1.0 - e, 3.0) * 0.16;
  if (ghost > 0.0) { o = show(vec3(0.62, 0.72, 0.9) * (0.25 + 0.75 * pow(1.0 - e, 1.5)), 0.5 * (1.0 - mist(d))); return; }
  o = show(mix(c, sky(vq.xyz), mist(d)), 1.0); }`];

// the thread: flat pieces along it, and a disc at every joint; first its core, then a glow around it
const THREAD = [VERT + FAR + `
layout(location=0) in vec2 P; layout(location=3) in vec4 A; layout(location=4) in vec4 B; layout(location=5) in vec2 s; out vec4 vq; out vec2 v; out float along; uniform float wide, disc;
void main() { vec4 a = side * A, b = side * B, q; float fat = wide * stepLen; // (thinner close to the eye)
  if (disc > 0.5) { q = b; q.xy += P * fat * smoothstep(0.02, 0.55, away(q)); v = P; along = s.y; }
  else { vec3 n = cross(a.xyz, b.xyz); float l = length(n), t = 0.5 + 0.5 * P.x; n = l > 1e-9 ? n / l : vec3(0.0); q = mix(a, b, t); q.xyz += n * P.y * fat * smoothstep(0.02, 0.55, away(q)); v = vec2(0.0, P.y); along = mix(s.x, s.y, t); }
  vq = q; gl_Position = lens(q); }`,
COMMON + FAR + `in vec4 vq; in vec2 v; in float along; out vec4 o; uniform float glow;
void main() { vec4 q = vq / sqrt(max(1e-9, vq.w * vq.w - k * dot(vq.xyz, vq.xyz))); float d = away(q), x = length(v), m = (1.0 - mist(d * 0.8)) * smoothstep(0.02, 0.14, d);
  if (x > 1.0) discard; float run = 0.5 + 0.5 * sin(along * 9.0 - time * 5.0);
  if (glow > 0.5) { o = vec4(vec3(1.0, 0.30, 0.17) * 0.62 * m * pow(1.0 - x, 2.2), 1.0); return; }
  float e = fwidth(x); o = show(mix(sky(vq.xyz), vec3(1.7, 0.30, 0.16) * (0.8 + 0.5 * run), m), (1.0 - smoothstep(0.15 - e, 0.15 + e, x)) * smoothstep(0.0, 0.25, m)); if (o.a < 0.02) discard; }`];

// home: a small island with a golden tree and a house, in the room's own coordinates (the room is the cube from -1 to 1)
function home() {
  const P = [], N = [], C = [];
  let seed = 7; const any = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const tri = (a, b, c, col, glow = 0) => { const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; for (const p of [a, b, c]) { P.push(...p); N.push(...n.map((x) => x / l)); C.push(...col, glow); } };
  const quad = (a, b, c, d, col, g) => { tri(a, b, c, col, g); tri(a, c, d, col, g); };
  const ring = (cx, y, cz, r, m, rough) => Array.from({ length: m }, (_, i) => { const f = 2 * Math.PI * i / m, q = r * (1 - rough * any()); return [cx + q * Math.cos(f), y - rough * 0.05 * any(), cz + q * Math.sin(f)]; });
  const join = (a, b, col, vary = 0) => a.forEach((_, i) => { const j = (i + 1) % a.length, s = 1 - vary * any(), c = col.map((x) => x * s); quad(a[i], a[j], b[j], b[i], c); });
  // (rings run from the top down, so that the outside is the front)
  const m = 18, r0 = ring(0, -0.42, 0, 0.56, m, 0.12), r1 = ring(0, -0.47, 0, 0.55, m, 0.14), r2 = ring(0, -0.62, 0, 0.36, m, 0.3), r3 = ring(0.02, -0.80, 0, 0.15, m, 0.4);
  for (let i = 0; i < m; i++) { const s = 0.85 + 0.3 * any(); tri([0, -0.40, 0], r0[(i + 1) % m], r0[i], [0.20 * s, 0.36 * s, 0.20 * s]); }
  join(r0, r1, [0.15, 0.27, 0.15], 0.3); join(r1, r2, [0.34, 0.24, 0.24], 0.35); join(r2, r3, [0.26, 0.18, 0.22], 0.35);
  for (let i = 0; i < m; i++) tri(r3[i], r3[(i + 1) % m], [0.03, -0.92, 0.01], [0.2, 0.14, 0.2]);
  const limb = (pts) => { let last = null; for (const [x, y, z, r] of pts) { const g = ring(x, y, z, r, 7, 0); if (last) join(g, last, [0.36, 0.22, 0.16], 0.2); last = g; } };
  limb([[-0.14, -0.43, 0, 0.055], [-0.12, -0.30, 0.01, 0.036], [-0.15, -0.16, 0.02, 0.03], [-0.11, 0.0, 0.0, 0.022]]);
  limb([[-0.14, -0.18, 0.02, 0.022], [-0.26, -0.05, 0.05, 0.015]]); limb([[-0.14, -0.14, 0.02, 0.02], [0.01, 0.0, -0.05, 0.013]]);
  const t = (1 + Math.sqrt(5)) / 2, ico = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((v) => v.map((x) => x / Math.hypot(1, t)));
  const face = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const mid = (a, b) => { const v = a.map((x, i) => x + b[i]), l = Math.hypot(...v); return v.map((x) => x / l); };
  const leaf = (x, y, z, r, g) => { const bump = (v) => { const s = r * (1 + 0.13 * Math.sin(v[0] * 7 + x * 40) * Math.sin(v[1] * 6 + y * 30) + 0.08 * Math.sin(v[2] * 11)); return [x + s * v[0], y + 0.82 * s * v[1], z + s * v[2]]; };
    let fs = face.map((f) => f.map((i) => ico[i])); for (let q = 0; q < 2; q++) fs = fs.flatMap(([a, b, c]) => { const d = mid(a, b), e = mid(b, c), f = mid(c, a); return [[a, d, f], [d, b, e], [f, e, c], [d, e, f]]; });
    for (const f of fs) { const s = 0.8 + 0.35 * any(); tri(...f.map(bump), [0.98 * s, (0.52 + 0.1 * any()) * s, 0.14 * s], g); } };
  leaf(-0.13, 0.12, 0, 0.20, 0.16); leaf(-0.30, 0.02, 0.06, 0.13, 0.1); leaf(0.05, 0.05, -0.05, 0.14, 0.1); leaf(-0.16, 0.05, 0.15, 0.12, 0.12); leaf(-0.10, 0.06, -0.15, 0.13, 0.08);
  const x0 = 0.12, x1 = 0.34, z0 = 0.04, z1 = 0.22, y0 = -0.43, y1 = -0.27, yr = -0.17, zm = 0.13, wall = [0.86, 0.78, 0.70], roof = [0.62, 0.20, 0.17];
  quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], wall); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], wall);
  quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], wall); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], wall); tri([x1, y1, z1], [x1, y1, z0], [x1, yr, zm], wall); tri([x0, y1, z0], [x0, y1, z1], [x0, yr, zm], wall);
  const a = 0.025, b = 0.018; quad([x0 - a, y1 - b, z1 + a], [x1 + a, y1 - b, z1 + a], [x1 + a, yr + 0.012, zm], [x0 - a, yr + 0.012, zm], roof); quad([x1 + a, y1 - b, z0 - a], [x0 - a, y1 - b, z0 - a], [x0 - a, yr + 0.012, zm], [x1 + a, yr + 0.012, zm], roof);
  const g = z1 + 0.002, w = [1, 0.72, 0.3]; quad([0.155, -0.36, g], [0.205, -0.36, g], [0.205, -0.305, g], [0.155, -0.305, g], w, 1); quad([0.255, -0.42, g], [0.305, -0.42, g], [0.305, -0.32, g], [0.255, -0.32, g], [0.9, 0.42, 0.2], 0.6);
  const e = z0 - 0.002; quad([0.26, -0.36, e], [0.20, -0.36, e], [0.20, -0.305, e], [0.26, -0.305, e], w, 1);
  return { P: new Float32Array(P), N: new Float32Array(N), C: new Float32Array(C) };
}

// motes in the air of each room: where (within the cube), how large, how fast they twinkle
const MOTES = Array.from({ length: 11 }, (_, i) => { const f = (a) => 2 * ((i * a + 0.31) % 1) - 1; return [0.8 * f(0.7548), 0.8 * f(0.5698), 0.8 * f(0.3247), 0.035 + 0.03 * ((i * 0.618) % 1), 0.7 + (i * 0.37) % 1.3]; });
export function painter(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;
  let sky, beam, lamp, body, thread, lost = false, shape = null;
  const LODS = [[18, 6], [10, 3], [6, 1]], MAX = 4096, SEG = 1024;
  const make = ([v, f]) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0; i--;) { const n = gl.getActiveUniform(p, i).name.replace("[0]", ""); u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
  const buffer = (data, kind = gl.ARRAY_BUFFER, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, use); return b; };
  const attribute = (b, i, n, stride = 0, off = 0, each = 0) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(i, each); };
  const vao = (f) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; };
  function build() {
    sky = make(SKY); beam = make(BEAM); lamp = make(LAMP); body = make(BODY); thread = make(THREAD);
    const full = buffer(new Float32Array([-1, -1, 3, -1, -1, 3])), quad = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    sky.v = vao(() => attribute(full, 0, 2));
    beam.lods = LODS.map(() => { const l = { P: buffer(4, undefined, gl.DYNAMIC_DRAW), N: buffer(4, undefined, gl.DYNAMIC_DRAW), U: buffer(4), T: null, n: 0 };
      l.sides = [0, 1].map(() => { const d = { M: buffer(MAX * 64, undefined, gl.DYNAMIC_DRAW), data: new Float32Array(MAX * 16), n: 0 };
        d.v = vao(() => { attribute(l.P, 0, 4); attribute(l.N, 1, 4); attribute(l.U, 2, 2); for (let i = 0; i < 4; i++) attribute(d.M, 3 + i, 4, 64, 16 * i, 1); if (l.T) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, l.T); else l.T = buffer(4, gl.ELEMENT_ARRAY_BUFFER); }); return d; });
      return l; });
    lamp.data = new Float32Array(MAX * 5); lamp.b = buffer(MAX * 20, undefined, gl.DYNAMIC_DRAW); lamp.v = vao(() => { attribute(quad, 0, 2); attribute(lamp.b, 3, 4, 20, 0, 1); attribute(lamp.b, 4, 1, 20, 16, 1); });
    const h = home(); body.count = h.P.length / 3; body.v = vao(() => { attribute(buffer(h.P), 0, 3); attribute(buffer(h.N), 1, 3); attribute(buffer(h.C), 2, 4); });
    thread.data = new Float32Array(SEG * 10); thread.b = buffer(SEG * 40, undefined, gl.DYNAMIC_DRAW); thread.v = vao(() => { attribute(quad, 0, 2); attribute(thread.b, 3, 4, 40, 0, 1); attribute(thread.b, 4, 4, 40, 16, 1); attribute(thread.b, 5, 2, 40, 32, 1); });
    shape = null;
  }
  build();
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener("webglcontextrestored", () => { build(); lost = false; });

  const f16 = (m) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[4 * j + i] = m[4 * i + j]; return o; }; // (columns)
  // s: { b, view, turn, count, rooms, fogEnd, time, home: [4], homeLog, homeDir, homeRoom, ghost, pulses, torn, segs, segCount, taut, still }
  return { gl, get lost() { return lost || gl.isContextLost(); }, paint(s) {
    if (lost || gl.isContextLost()) return;
    const { b, view } = s, w = canvas.width, h = canvas.height, big = Math.max(w, h), small = Math.min(w, h), t = Math.min(0.56 * big / small, 0.98), per = t / big, zoom = [1 / (per * w), 1 / (per * h)];
    if (shape !== b.C) { shape = b.C; LODS.forEach(([a, c], i) => { const m = beams(b, a, c), l = beam.lods[i]; for (const n of "PNU") { gl.bindBuffer(gl.ARRAY_BUFFER, l[n]); gl.bufferData(gl.ARRAY_BUFFER, m[n], gl.DYNAMIC_DRAW); } gl.bindVertexArray(l.sides[0].v); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.T, gl.DYNAMIC_DRAW); l.n = m.T.length; gl.bindVertexArray(null); }); }
    // which rooms can be seen (c x + s z is how far the point is from a side of the picture, in every one of these spaces), and how finely
    const round = b.k < -1e-5, v = view, S = s.rooms, tx = 1 / zoom[0], ty = 1 / zoom[1], cx = 1 / Math.hypot(1, tx), cy = 1 / Math.hypot(1, ty), whole = round ? 2 * Math.PI / Math.sqrt(-b.k) / b.step : 0, sides = round ? [1, -1] : [1];
    for (const l of beam.lods) for (const d of l.sides) d.n = 0;
    let lamps = 0;
    const light = (x, y, z, q, size) => { if (lamps < MAX) { const p = 5 * lamps++; lamp.data[p] = x; lamp.data[p + 1] = y; lamp.data[p + 2] = z; lamp.data[p + 3] = q; lamp.data[p + 4] = size; } };
    s.drawn = 0;
    for (let i = 0; i < s.count; i++) {
      const o = 16 * i, x = S[o + 3], y = S[o + 7], z = S[o + 11], q = S[o + 15];
      const ez = v[8] * x + v[9] * y + v[10] * z + v[11] * q, ex = v[0] * x + v[1] * y + v[2] * z + v[3] * q, ey = v[4] * x + v[5] * y + v[6] * z + v[7] * q, ew = v[12] * x + v[13] * y + v[14] * z + v[15] * q;
      const r = Math.sqrt(ex * ex + ey * ey + ez * ez), d1 = length(r, ew, b.k) / b.step;
      let lit = false;
      for (let e = 0; e < sides.length; e++) {
        const d = e ? whole - d1 : d1;
        if (d > s.fogEnd + 0.8 || (d > 1.15 && s.count > 8 && ((Math.abs(ex) + tx * (e ? -ez : ez)) * cx > 1.05 || (Math.abs(ey) + ty * (e ? -ez : ez)) * cy > 1.05))) continue;
        const L = beam.lods[d < 1.5 || s.count === 8 ? 0 : d < 2.6 ? 1 : 2].sides[e];
        if (L.n < MAX) { const p = 16 * L.n++; for (let j = 0; j < 16; j++) L.data[p + j] = S[o + j]; s.drawn++; }
        if (lit) continue;
        lit = true; light(x, y, z, q, 0.34);
        if (d < 1.9 || s.count === 8) for (const m of MOTES) { const u = m[0] * b.h, f = m[1] * b.h, g = m[2] * b.h, w = 1 / Math.sqrt(1 - b.k * (u * u + f * f + g * g)); light(...[0, 4, 8, 12].map((c) => (S[o + c] * u + S[o + c + 1] * f + S[o + c + 2] * g + S[o + c + 3]) * w), m[3] * (0.75 + 0.25 * Math.sin(s.time * m[4] + m[4] * 40 + i))); }
      }
    }
    for (const m of s.lights) light(...m);
    for (const l of beam.lods) for (const d of l.sides) if (d.n) { gl.bindBuffer(gl.ARRAY_BUFFER, d.M); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.data, 0, 16 * d.n); }
    gl.bindBuffer(gl.ARRAY_BUFFER, lamp.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, lamp.data, 0, 5 * lamps);
    if (s.segCount) { gl.bindBuffer(gl.ARRAY_BUFFER, thread.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.segs, 0, 10 * s.segCount); }

    const V = f16(view), T = s.turn, look = new Float32Array([T[0], T[4], T[8], T[1], T[5], T[9], T[2], T[6], T[10]]), pa = new Float32Array(12), pr = [-1, -1, -1, 0];
    s.pulses.slice(-3).forEach((p, i) => { pa.set(p.at, 4 * i); pr[i] = p.r; pr[3] = 1 / p.end; });
    const use = (g, sd) => { gl.useProgram(g.p); const u = g.u; gl.uniform1f(u.k, b.k); gl.uniform1f(u.stepLen, b.step); gl.uniform1f(u.fogEnd, s.fogEnd); gl.uniform1f(u.time, s.time); gl.uniform1f(u.side, sd); gl.uniform4fv(u.homeAt, s.home); gl.uniform1f(u.homeLog, s.homeLog); gl.uniform4fv(u.pulseAt, pa); gl.uniform4fv(u.pulse, pr); gl.uniform3fv(u.homeDir, s.homeDir); gl.uniformMatrix3fv(u.look, false, look); gl.uniform2fv(u.zoom, zoom); gl.uniformMatrix4fv(u.view, false, V); };
    gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    use(sky, 1); gl.bindVertexArray(sky.v); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    for (const sd of sides) {
      if (s.homeRoom) { use(body, sd); gl.uniform1f(body.u.h, s.homeSize); gl.uniform1f(body.u.ghost, 0); gl.uniform1f(body.u.sway, s.still ? 0 : 1); gl.uniformMatrix4fv(body.u.room, false, f16(s.homeRoom)); gl.bindVertexArray(body.v); gl.drawArrays(gl.TRIANGLES, 0, body.count); }
      use(beam, sd); gl.uniform1f(beam.u.torn, s.torn);
      for (const l of beam.lods) { const e = l.sides[sd > 0 ? 0 : 1]; if (e.n) { gl.bindVertexArray(e.v); gl.drawElementsInstanced(gl.TRIANGLES, l.n, gl.UNSIGNED_SHORT, 0, e.n); } }
    }
    gl.enable(gl.BLEND); gl.depthMask(false);
    for (const sd of sides) {
      if (s.ghost) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); use(body, sd); gl.uniform1f(body.u.h, s.homeSize); gl.uniform1f(body.u.ghost, 1); gl.uniform1f(body.u.sway, 0); gl.uniformMatrix4fv(body.u.room, false, f16(s.ghost)); gl.bindVertexArray(body.v); gl.drawArrays(gl.TRIANGLES, 0, body.count); }
      if (s.segCount) {
        use(thread, sd); gl.uniform1f(thread.u.wide, 0.044 - 0.014 * s.taut); gl.bindVertexArray(thread.v);
        const both = (g) => { gl.uniform1f(thread.u.glow, g); for (const c of [0, 1]) { gl.uniform1f(thread.u.disc, c); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.segCount); } };
        gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); both(0); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        gl.enable(gl.BLEND); gl.depthMask(false); gl.blendEquation(gl.MAX); both(1); gl.blendEquation(gl.FUNC_ADD);
      }
      gl.blendFunc(gl.ONE, gl.ONE); use(lamp, sd); gl.bindVertexArray(lamp.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lamps);
    }
    gl.bindVertexArray(null);
  } };
}
