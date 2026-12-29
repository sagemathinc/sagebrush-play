// The picture: light traced from the equation itself, no mesh. Along a ray the surface is a cubic in s.
// From a point of the surface one root is 0, so what a ray meets next (shadow, mirror image, what hides a line) is a quadratic.
import { R, X } from "./cubic.js";
export const MOST = 27, DOTS = 14, FULL = 192; // lines, points, passes until the picture is finished

const HEAD = `#version 300 es
precision highp float; precision highp int;
`, SCREEN = `${HEAD}
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;

const SCENE = `${HEAD}
const float R = ${R.toFixed(1)}, R2 = R * R;
uniform mat4 forms; uniform float t;               // x0..x3 at (p, 1); x4 is minus their sum
uniform vec3 eye, right, up, ahead; uniform vec3 lens; uniform vec2 whole; // lens: centre and focal length in pixels of the picture
uniform vec4 lineA[${MOST}], lineU[${MOST}], dotP[${DOTS}]; uniform vec3 lineW[${MOST}], dotW[${DOTS}]; // (from, length), (direction, strength), group
uniform vec3 lampC[4], lampX[4], lampY[4], lampE[4];
uniform float clear; uniform vec2 thick;                                // a CSS pixel; the same, or a pixel of the picture if that is larger
uniform int pass;                                  // 0: the quick picture; n > 0: the n-th pass of the slow one
uniform sampler2D old0, old1;
layout(location = 0) out vec4 out0; layout(location = 1) out vec4 out1;
const vec3 CLAY = vec3(.036, .180, .212), THROUGH = vec3(.016, .112, .128);

vec4 cubic(vec3 o, vec3 v) {
  vec4 a = forms * vec4(o, 1.), d = forms * vec4(v, 0.), aa = a * a, dd = d * d;
  float a4 = -dot(a, vec4(1.)), d4 = -dot(d, vec4(1.));
  return vec4(dot(aa, a) + t * a4 * a4 * a4, 3. * (dot(aa, d) + t * a4 * a4 * d4), 3. * (dot(a, dd) + t * a4 * d4 * d4), dot(dd, d) + t * d4 * d4 * d4);
}
vec3 slope(vec3 p) { vec4 a = forms * vec4(p, 1.); float s = dot(a, vec4(1.)); return ((a * a - t * s * s) * forms).xyz; }
float at(vec4 c, float s) { return ((c.w * s + c.z) * s + c.y) * s + c.x; }
float root(vec4 c, float lo, float hi) { // f(lo) and f(hi) differ in sign, f is monotone between them
  bool low = at(c, lo) < 0.; float s = .5 * (lo + hi);
  for (int i = 0; i < 14; i++) {
    float f = at(c, s); if ((f < 0.) == low) lo = s; else hi = s;
    float n = s - f / ((3. * c.w * s + 2. * c.z) * s + c.y);
    if (!(n > lo && n < hi)) n = .5 * (lo + hi);
    if (abs(n - s) < 2e-7) break; s = n;
  }
  return s;
}
float hit(vec3 o, vec3 v) { // the first root in the ball, or -1
  float b = dot(o, v), h = R2 - dot(o, o) + b * b; if (h <= 0.) return -1.;
  h = sqrt(h); vec3 m = o - b * v; float lo = max(-h, b), hi = h; if (lo >= hi) return -1.; // measured from the middle of the chord
  vec4 c = cubic(m, v); float q = c.z * c.z - 3. * c.w * c.y, s0 = lo, s1 = lo;
  if (q > 0.) { float k = -(c.z + (c.z < 0. ? -1. : 1.) * sqrt(q)), x = k / (3. * c.w), y = c.y / k; s0 = clamp(min(x, y), lo, hi); s1 = clamp(max(x, y), lo, hi); }
  bool a = at(c, lo) < 0., f0 = at(c, s0) < 0., f1 = at(c, s1) < 0., z = at(c, hi) < 0.;
  if (a != f0) return root(c, lo, s0) - b; if (f0 != f1) return root(c, s0, s1) - b; if (f1 != z) return root(c, s1, hi) - b;
  return -1.;
}
float leaves(vec3 p, vec3 v) { float b = dot(p, v); return -b + sqrt(max(0., b * b - dot(p, p) + R2)); }
vec2 others(vec3 p, vec3 v) { // p on the surface: the two other roots, or -1
  vec4 c = cubic(p, v); float q = c.z * c.z - 4. * c.w * c.y; if (q <= 0.) return vec2(-1.);
  float k = -.5 * (c.z + (c.z < 0. ? -1. : 1.) * sqrt(q)); return vec2(k / c.w, c.y / k);
}
float next(vec3 p, vec3 v) {
  float far = leaves(p, v); vec2 s = others(p, v); if (!(s.x > 1.5e-3 && s.x < far)) s.x = 1e9; if (!(s.y > 1.5e-3 && s.y < far)) s.y = 1e9;
  float n = min(s.x, s.y); return n < 1e8 ? n : -1.;
}
// how much light of a line at q comes to the eye: each sheet in front lets a little through
vec2 seen(vec3 q, vec3 o, bool free) { // (the light around it fades softly where a sheet ends)
  vec3 v = o - q; float l = length(v); v /= l; float far = min(l, leaves(q, v)); vec2 s = others(q, v), w = smoothstep(vec2(0.), vec2(.012), s) * step(s, vec2(far)), a = mix(vec2(1.), vec2(.17), w);
  w *= smoothstep(vec2(0.), vec2(.35), vec2(far) - s) * smoothstep(vec2(0.), vec2(.7), s) * smoothstep(0., .3, abs(s.x - s.y)); vec2 b = mix(vec2(1.), vec2(.05), w);
  return pow(vec2(a.x * a.y, free ? 1. : b.x * b.y), vec2(clear)); // (free: beside the surface; there the light comes round the edge)
}
vec3 light(vec3 o, vec3 v, vec2 near, bool free) { // the lines and points themselves, near: thickness of a pixel at distance 1
  vec3 sum = vec3(0.); float far = dot(o, v), out_ = R + 36. * near.x * abs(far); if (dot(o, o) - far * far > out_ * out_) return sum;
  for (int i = 0; i < ${MOST}; i++) {
    float w = lineU[i].w; if (w <= 0.) continue;
    vec3 u = lineU[i].xyz, g = o - lineA[i].xyz; float b = dot(v, u), d = dot(v, g), e = dot(u, g), s = clamp((e - b * d) / max(1e-6, 1. - b * b), 0., lineA[i].w), z = b * s - d; if (z <= .01) continue;
    vec3 q = lineA[i].xyz + u * s; float d1 = length(o + v * z - q) / z, x = d1 / near.x, y = d1 / max(near.y * .62, min(.0034 / z, near.x * 1.8)); if (x > 26.) continue;
    float k = 1. - x / 26.; vec2 f = vec2(1.25 * exp(-y * y), .15 / (1. + x * x * .09) * k * k); if ((f.x + f.y) * w < .002) continue;
    sum += lineW[i] * (w * dot(f, seen(q, o, free)));
  }
  for (int i = 0; i < ${DOTS}; i++) {
    float w = dotP[i].w; if (w <= 0.) continue;
    vec3 g = dotP[i].xyz - o; float z = dot(g, v); if (z <= .01) continue;
    float d1 = length(g - v * z) / z, x = d1 / near.x, y = d1 / max(near.y * 2.4, min(.03 / z, near.x * 6.)); if (x > 34.) continue;
    float k = 1. - x / 34.; vec2 f = vec2(2.4 * exp(-y * y), .5 / (1. + x * x * .05) * k * k);
    sum += dotW[i] * (w * dot(f, seen(dotP[i].xyz, o, free)));
  }
  return sum;
}
vec3 glow(vec3 p) { // what the lines give to the porcelain around them
  vec3 sum = vec3(0.);
  for (int i = 0; i < ${MOST}; i++) { float w = lineU[i].w; if (w <= 0.) continue; vec3 g = p - lineA[i].xyz; g -= lineU[i].xyz * clamp(dot(g, lineU[i].xyz), 0., lineA[i].w); float d = dot(g, g); sum += lineW[i] * (w * (.05 / (1. + d * 300.) / (1. + d * 40.) + .012 / (1. + d * 26.) / (1. + d * 5.))); }
  for (int i = 0; i < ${DOTS}; i++) { float w = dotP[i].w; if (w <= 0.) continue; vec3 g = p - dotP[i].xyz; float d = dot(g, g); sum += dotW[i] * (w * .12 / (1. + d * 120.) / (1. + d * 30.)); }
  return sum;
}
vec3 mirrored(vec3 p, vec3 v, float far) { // lines in the mirror of the glaze
  vec3 sum = vec3(0.);
  for (int i = 0; i < ${MOST}; i++) {
    float w = lineU[i].w; if (w <= 0.) continue;
    vec3 u = lineU[i].xyz, g = p - lineA[i].xyz; float b = dot(v, u), d = dot(v, g), e = dot(u, g), s = clamp((e - b * d) / max(1e-6, 1. - b * b), 0., lineA[i].w), z = b * s - d; if (z < .05 || z > far + .01) continue;
    float x = length(g + v * z - u * s) / (.008 + .012 * z); sum += lineW[i] * (w * exp(-x * x));
  }
  return sum;
}
vec3 room(vec3 v) { float h = dot(v, up); return mix(vec3(.010, .015, .022), vec3(.034, .052, .066), smoothstep(.5, -.9, h)); }
vec3 lamps(vec3 p, vec3 v, float soft) { // the lamps themselves, seen in the glaze
  vec3 sum = room(v) * 1.6;
  for (int i = 0; i < 4; i++) {
    vec3 n = cross(lampX[i], lampY[i]); float k = dot(lampC[i] - p, n) / dot(v, n); if (k <= 0.) continue;
    vec3 g = p + v * k - lampC[i]; vec2 c = abs(vec2(dot(g, lampX[i]) / dot(lampX[i], lampX[i]), dot(g, lampY[i]) / dot(lampY[i], lampY[i])));
    float a = i == 3 ? .75 : soft; vec2 e = 1. - smoothstep(vec2(1. - a), vec2(1. + a), c); sum += lampE[i] * (e.x * e.y);
  }
  return sum;
}
vec3 lit(vec3 p, vec3 n, int i, vec2 c, bool shadow) { // by the point c of the lamp i
  vec3 l = lampC[i] + lampX[i] * c.x + lampY[i] * c.y - p, a = cross(lampX[i], lampY[i]); float d2 = dot(l, l); l /= sqrt(d2);
  float k = dot(n, l), e = 4. * abs(dot(a, l)) / d2 / 3.14159; vec3 f = k > 0. ? CLAY * k : THROUGH * -k;
  if (shadow && next(p, l) > 0.) f *= vec3(.03, .10, .10);
  return f * lampE[i] * e;
}
// the crystal: what stands behind a sheet comes through it, coloured, the less the more it is seen from the side
vec3 through(vec3 n, vec3 v) { return exp(-vec3(1.90, .62, .46) / (.35 + abs(dot(n, v)))); }
vec3 beyond(vec3 p, vec3 v, vec3 ground) {
  vec3 sum = vec3(0.), left = vec3(1.); vec2 s = others(p, v); float far = leaves(p, v), a = min(s.x, s.y), b = max(s.x, s.y);
  for (int i = 0; i < 2; i++) {
    float k = i == 0 ? a : b; if (!(k > 1.5e-3 && k < far)) continue;
    vec3 y = p + v * k, n = normalize(slope(y)), h = vec3(0.); if (dot(n, v) > 0.) n = -n;
    for (int j = 0; j < 4; j++) h += lit(y, n, j, vec2(0.), false);
    vec3 m = reflect(v, n), g = through(n, v); h += room(m) * .5 + pow(1. - abs(dot(n, v)), 3.) * vec3(.05, .16, .22);
    sum += left * h * (1. - .6 * g); left *= g;
  }
  return sum + left * ground;
}
vec3 rim(vec3 n, vec3 v) { float k = 1. - abs(dot(n, v)); return k * k * k * mix(vec3(.05, .34, .40), vec3(.26, .20, .62), smoothstep(-.7, .8, dot(n, right) - .4 * dot(n, up))); }
uint seed; int turn;
float chance() { // one more coordinate of the sample
  seed = seed * 747796405u + 2891336453u; uint w = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u; w = (w >> 22u) ^ w;
  const float STEP[20] = float[20](.41421356, .73205081, .23606798, .64575131, .31662479, .60555128, .12310563, .35889894, .79583152, .38516481, .56776436, .08276253, .40312424, .55743852, .85565460, .28010989, .68114575, .81024968, .18535277, .42614977);
  float a = STEP[turn % 20]; turn++; return fract(float(w >> 8u) / 16777216. + float(pass) * a);
}
vec3 around(vec3 n, vec2 c) { float a = 6.2831853 * c.x, z = 1. - 2. * c.y, r = sqrt(max(0., 1. - z * z)); return normalize(n * 1.0001 + vec3(r * cos(a), r * sin(a), z)); }
void main() {
  bool slow = pass > 0; turn = 0; seed = uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u * 65537u;
  vec2 px = gl_FragCoord.xy; if (slow) px += vec2(chance(), chance()) + vec2(chance(), chance()) - 1.; // (a tent, two pixels wide)
  vec3 v = normalize(ahead + right * ((px.x - lens.x) / lens.z) + up * ((px.y - lens.y) / lens.z));
  vec2 w = px / whole - vec2(.5, .3); vec3 c0 = mix(vec3(.0022, .0026, .0062), vec3(.0095, .0135, .030), exp(-dot(w, w) * 4.)), ground = c0, c1;
  float s = hit(eye, v); c1 = light(eye, v, thick / lens.z, s <= 0.);
  if (s > 0.) {
    vec3 p = eye + v * s, n = normalize(slope(p)); if (dot(n, v) > 0.) n = -n;
    float last = (R - length(p)) / (slow ? .03 : max(.03, 1.6 * s / lens.z)), edge = 0.; // the sheet ends round
    if (last < 1.) { vec3 o = p / R; o = normalize(o - n * dot(o, n)); float k = 1. - last; edge = k * k; n = normalize(n * sqrt(max(.02, 1. - k * k)) + o * k); }
    float f = .04 + .96 * pow(clamp(1. + dot(n, v), 0., 1.), 5.); vec3 m = reflect(v, n), body = vec3(0.), g0 = through(n, v), back0 = beyond(p, v, ground); if (!slow) f *= 1. - edge;
    if (!slow) {
      for (int i = 0; i < 4; i++) body += lit(p, n, i, vec2(0.), i < 2);
      body += CLAY * (.16 + .10 * dot(n, up)); float k = next(p, m);
      c0 = (body * (1. - .6 * g0) + g0 * back0) * (1. - f) + rim(n, v) + f * (k > 0. ? CLAY * .8 : min(lamps(p, m, .12), vec3(9.)));
      c1 += glow(p) + f * 1.2 * mirrored(p, m, k > 0. ? k : 1e3);
    } else {
      // light wanders a little in the porcelain before it comes out
      vec3 g = around(vec3(0.), vec2(chance(), chance())) * (.07 * chance()), q = p + g; vec3 h = slope(q); vec4 cq = cubic(q, vec3(0.)); q -= h * (3. * cq.x / 9. / max(1e-4, dot(h, h)));
      if (dot(q, q) > R2) q = p; vec3 nq = normalize(slope(q)); if (dot(nq, n) < 0.) nq = -nq; if (edge > 0.) nq = n;
      for (int i = 0; i < 4; i++) body += lit(q, nq, i, vec2(chance(), chance()) * 2. - 1., true);
      bool back = chance() < .4; vec3 d = around(back ? -nq : nq, vec2(chance(), chance())), a = back ? THROUGH / .4 : CLAY / .6; float k = next(q, d); int one = int(chance() * 3.99);
      vec2 c = vec2(chance(), chance()) * 2. - 1.;
      if (k > 0.) { vec3 y = q + d * k, ny = normalize(slope(y)); if (dot(ny, d) > 0.) ny = -ny; body += a * (4. * lit(y, ny, one, c, true) + CLAY * .10); c1 += a.g * .8 * glow(y); }
      else body += a * room(d) * 9.;
      m = normalize(m + (around(vec3(0.), vec2(chance(), chance()))) * .018); k = next(p, m); vec3 shine;
      if (k > 0.) { vec3 y = p + m * k, ny = normalize(slope(y)); if (dot(ny, m) > 0.) ny = -ny; shine = CLAY * .25; for (int i = 0; i < 3; i++) shine += lit(y, ny, i, c, true); } else shine = lamps(p, m, .10);
      c0 = (body * (1. - .6 * g0) + g0 * back0) * (1. - f) + rim(n, v) + f * min(shine, vec3(9.)); c1 += glow(p) + f * 1.2 * mirrored(p, m, k > 0. ? k : 1e3);
    }
    c0 += edge * vec3(.20, .42, .50);
  }
  if (pass > 1) { ivec2 i = ivec2(gl_FragCoord.xy); float a = 1. / float(pass); if (!(dot(c0, vec3(1.)) < 1e3 && dot(c1, vec3(1.)) < 1e3)) a = 0.; c0 = a == 0. ? texelFetch(old0, i, 0).rgb : mix(texelFetch(old0, i, 0).rgb, c0, a); c1 = a == 0. ? texelFetch(old1, i, 0).rgb : mix(texelFetch(old1, i, 0).rgb, c1, a); } // (the mean so far)
  out0 = vec4(c0, 1.); out1 = vec4(c1, 1.);
}`;

const SHOW = `${HEAD}
uniform sampler2D quick0, quick1, slow0, slow1; uniform vec2 size, part; uniform float much; uniform vec3 breath; uniform float calm; uniform vec3 colour[3], hand; uniform float near; // hand: where a finger or the mouse is, and how much the light answers
out vec4 colourOut;
vec3 film(vec3 x) { x *= .92; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec2 c = min(gl_FragCoord.xy * part, part * size - .5) / size; vec3 a = texture(quick0, c).rgb, b = texture(quick1, c).rgb;
  if (much > 0.) { ivec2 i = ivec2(gl_FragCoord.xy); a = mix(a, texelFetch(slow0, i, 0).rgb, much); b = mix(b, texelFetch(slow1, i, 0).rgb, much); }
  vec2 g0 = (gl_FragCoord.xy - hand.xy) / near; b *= breath * (1. + hand.z * exp(-dot(g0, g0))); vec3 l = b.x * colour[0] + b.y * colour[1] + b.z * colour[2]; float h = max(max(b.x * calm, b.y), b.z);
  l += vec3(1., .86, .62) * max(0., h - .72) * 1.1;
  vec3 y = pow(film(a + l), vec3(1. / 2.2)); float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  colourOut = vec4(y + (g - .5) / 255., 1.);
}`;

export function lightRoom(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) return null;
  let scene, show, targets = {}, wide = 0, high = 0, kind = null;
  function build(text) {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, SCREEN], [gl.FRAGMENT_SHADER, text]]) { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(p, s); p.shaders = [...(p.shaders ?? []), s]; }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`The picture's program: ${gl.getProgramInfoLog(p)} ${p.shaders.map((s) => gl.getShaderInfoLog(s)).join(" ")}`);
    const at = new Map(); return { p, u: (k) => { if (!at.has(k)) at.set(k, gl.getUniformLocation(p, k)); return at.get(k); } };
  }
  function start() {
    const full = gl.getExtension("EXT_color_buffer_float"), half = full || gl.getExtension("EXT_color_buffer_half_float");
    gl.getExtension("OES_texture_float_linear");
    const sixteen = [gl.RGBA16F, gl.HALF_FLOAT];
    kind = half ? { quick: [sixteen, sixteen], slow: [full ? [gl.RGBA32F, gl.FLOAT] : sixteen, sixteen] } : null;
    scene = build(SCENE); show = build(SHOW); gl.bindVertexArray(gl.createVertexArray()); targets = {};
  }
  function target(formats, filter) {
    const f = gl.createFramebuffer(), t = [0, 1].map(() => gl.createTexture()); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    t.forEach((x, i) => {
      const [format, type] = formats[i]; gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, format, wide, high, 0, gl.RGBA, type, null);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0);
    });
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    return { f, t };
  }
  const drop = (...names) => { for (const k of names) if (targets[k]) { gl.deleteFramebuffer(targets[k].f); targets[k].t.forEach((x) => gl.deleteTexture(x)); delete targets[k]; } };
  const need = (k, w, filter) => (targets[k] ??= target(w, filter));
  const bind = (unit, texture) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture); };
  // s: { t, camera, lines, dots, lamps, css }: what to draw. part: the share of the full size in each direction
  function world(s, part, pass) {
    const u = scene.u, c = s.camera, k = part * s.css; gl.useProgram(scene.p);
    gl.uniformMatrix4fv(u("forms"), false, [0, 1, 2, 3].flatMap((j) => X.map((r) => r[j]))); gl.uniform1f(u("t"), s.t);
    gl.uniform3fv(u("eye"), c.eye); gl.uniform3fv(u("right"), c.r); gl.uniform3fv(u("up"), c.u); gl.uniform3fv(u("ahead"), c.f);
    gl.uniform3f(u("lens"), c.x * k, high * part - c.y * k, c.focus * k); gl.uniform2f(u("whole"), wide * part, high * part); gl.uniform2f(u("thick"), k, Math.max(k, 1));
    gl.uniform4fv(u("lineA"), s.lineA); gl.uniform4fv(u("lineU"), s.lineU); gl.uniform3fv(u("lineW"), s.lineW); gl.uniform4fv(u("dotP"), s.dotP); gl.uniform3fv(u("dotW"), s.dotW);
    for (const n of ["lampC", "lampX", "lampY", "lampE"]) gl.uniform3fv(u(n), s[n]);
    gl.uniform1f(u("clear"), s.clear); gl.uniform1i(u("pass"), pass); gl.uniform1i(u("old0"), 0); gl.uniform1i(u("old1"), 1);
  }
  const room = {
    gl, get slow() { return kind !== null; }, get size() { return [wide, high]; },
    resize(w, h) { if (w === wide && h === high) return false; wide = canvas.width = w; high = canvas.height = h; drop("quick", "a", "b"); return true; },
    rest() { drop("quick", "a", "b"); }, // (let go of the memory)
    quick(s, part) {
      const q = need("quick", kind ? kind.quick : [[gl.RGBA8, gl.UNSIGNED_BYTE], [gl.RGBA8, gl.UNSIGNED_BYTE]], gl.LINEAR); world(s, part, 0); bind(0, null); bind(1, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.viewport(0, 0, Math.round(wide * part), Math.round(high * part)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    // the n-th pass, only the rows from y0 to y1
    slowly(s, n, y0, y1) {
      const a = need("a", kind.slow, gl.NEAREST), b = need("b", kind.slow, gl.NEAREST), [from, to] = n % 2 ? [b, a] : [a, b];
      world(s, 1, n); bind(0, from.t[0]); bind(1, from.t[1]); gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, wide, high);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y0, wide, y1 - y0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST);
    },
    show(part, passes, much, breath, colours, hand) {
      const u = show.u, q = targets.quick, s = passes ? targets[passes % 2 ? "a" : "b"] : null; if (!q) return;
      gl.useProgram(show.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, wide, high);
      bind(0, q.t[0]); bind(1, q.t[1]); bind(2, s ? s.t[0] : null); bind(3, s ? s.t[1] : null);
      ["quick0", "quick1", "slow0", "slow1"].forEach((k, i) => gl.uniform1i(u(k), i));
      gl.uniform2f(u("size"), wide, high); gl.uniform2f(u("part"), Math.round(wide * part) / wide, Math.round(high * part) / high); gl.uniform1f(u("much"), s ? much : 0);
      gl.uniform3fv(u("breath"), breath); gl.uniform3f(u("hand"), hand.x * hand.css, high - hand.y * hand.css, hand.now); gl.uniform1f(u("near"), 46 * hand.css); gl.uniform1f(u("calm"), colours[0] > .9 ? 1 : 0); gl.uniform3fv(u("colour"), colours); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    fence() { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return f; },
    done(f) { if (gl.isContextLost()) return true; const r = gl.clientWaitSync(f, 0, 0); if (r === gl.TIMEOUT_EXPIRED) return false; gl.deleteSync(f); return true; },
  };
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); targets = {}; });
  canvas.addEventListener("webglcontextrestored", () => { start(); room.back?.(); });
  start();
  return room;
}
