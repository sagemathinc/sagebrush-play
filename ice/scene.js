// The picture: the computed ice with a quarter cut out; on the two cuts the grains that flow with it, and Halfar's solution as a line.
import { ink, theatre } from "./look.js";
import { way } from "./solver.js";

export const UP = 180; // heights are drawn 180 times too large
const WIDE = 2.6e-6, FULL = 150, CUTS = 260, AROUND = 288, PARTS = 80, TAIL = 9; // m -> units; the difference (m) with the full colour; points of a cut, of a ring, of a way, of a tail
const COLUMNS = [0.07, 0.17, 0.27, 0.37, 0.47, 0.57, 0.67, 0.77, 0.87, 0.95], LEVELS = [0.04, 0.1, 0.17, 0.25, 0.34, 0.44, 0.55, 0.67, 0.79, 0.9, 0.985];
const LIGHT = "\n#include <colorspace_fragment>\n}";

export function scenery(T, canvas) {
 const t = theatre(T, canvas);
 if (!t) return null;
 const group = new T.Group(), tint = (k) => new T.Color(ink(k)), glow = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide };
 t.spin.add(group); group.position.y = -0.12;
 const buffer = (n, size = 3) => new T.BufferAttribute(new Float32Array(n * size), size);
 const add = (geometry, material, to = group) => { const m = new T.Mesh(geometry, material); m.frustumCulled = false; to.add(m); return m; };

 // the ground: dark, with a circle every 250 km and the light that falls out of the ice
 const ground = add(new T.CircleGeometry(4, 128), new T.ShaderMaterial({ ...glow, premultipliedAlpha: true, uniforms: { unit: { value: 1 }, ice: { value: 1 } }, vertexShader: "varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: "varying vec2 p; uniform float unit, ice; void main() { float r = length(p), a = r / unit, w = fwidth(a), l = 1. - smoothstep(0., 1.4 * w, abs(a - floor(a + .5))); float fade = 1. - smoothstep(2.2, 3.6, r); vec3 c = vec3(.06, .24, .60) * .34 * exp(-2.4 * max(0., r / ice - .6)) * (.35 + .65 * smoothstep(0., .9, r / ice)) + vec3(.2, .3, .6) * .28 * l * step(.5, a); gl_FragColor = vec4(c * fade, 0.);" + LIGHT }));
 ground.rotation.x = -Math.PI / 2; ground.position.y = -0.01;

 // the surface; `heat` is the difference from Halfar's solution
 const skin = add(new T.BufferGeometry(), new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { warm: { value: tint("difference") } },
  vertexShader: "attribute float heat; varying vec3 n, p; varying float h, up; void main() { vec4 q = modelViewMatrix * vec4(position, 1.); p = q.xyz; n = normalMatrix * normal; h = heat; up = position.y; gl_Position = projectionMatrix * q; }",
  fragmentShader: "varying vec3 n, p; varying float h, up; uniform vec3 warm; void main() { vec3 m = normalize(n), v = -normalize(p); if (dot(m, v) < 0.) m = -m; float l = .5 + .5 * dot(m, normalize(vec3(-.45, .8, .5))), f = pow(1. - max(0., dot(m, v)), 2.6), s = pow(max(0., dot(reflect(-normalize(vec3(-.45, .8, .5)), m), v)), 26.); vec3 c = mix(vec3(.012, .07, .24), vec3(.36, .66, .93), l * l * l) + vec3(.35, .75, 1.) * (.5 * f + .16 * s) + vec3(.02, .10, .20) * (1. - up / 1.7); c = mix(c, warm * 1.15, min(1., h)); gl_FragColor = vec4(c, 1.);" + LIGHT }));

 // the two cuts, each in the plane (radius, height)
 const cuts = [0, 1].map((k) => { const g = new T.Group(); if (k) { g.rotation.y = -Math.PI / 2; g.scale.z = -1; } group.add(g); return g; });
 const band = () => { const g = new T.BufferGeometry(), index = []; g.setAttribute("position", buffer(2 * CUTS + 2)); g.setAttribute("uv", buffer(2 * CUTS + 2, 2)); for (let i = 0; i < CUTS; i++) index.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3); g.setIndex(index); return g; };
 const inside = band(), thin = band(), halo = band();
 const deep = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: "varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: "varying vec2 q; void main() { float a = q.x, z = q.y; vec3 c = mix(vec3(.006, .022, .10), vec3(.045, .20, .48), pow(z, 1.4)) + vec3(.10, .42, .80) * .55 * exp(-3.2 * a) * z + vec3(.25, .6, .9) * .35 * pow(z, 14.); gl_FragColor = vec4(c, 1.);" + LIGHT });
 const line = new T.MeshBasicMaterial({ color: tint("exact"), side: T.DoubleSide, toneMapped: false });
 const soft = new T.ShaderMaterial({ ...glow, premultipliedAlpha: true, uniforms: { color: { value: tint("exact") } }, vertexShader: "varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec2 q; uniform vec3 color; void main() { float d = 1. - abs(2. * q.y - 1.); gl_FragColor = vec4(color * .34 * d * d, 0.);" + LIGHT });
 for (const g of cuts) { add(inside, deep, g); add(halo, soft, g); add(thin, line, g); }

 // the margins on the ground: Halfar's (a circle) and the computed one
 const loop = () => { const g = new T.BufferGeometry(), index = []; g.setAttribute("position", buffer(2 * AROUND)); g.setAttribute("uv", buffer(2 * AROUND, 2)); for (let i = 0; i < AROUND; i++) { const a = 2 * i, b = 2 * ((i + 1) % AROUND); index.push(a, a + 1, b, a + 1, b + 1, b); g.attributes.uv.setXY(a, 0, 0); g.attributes.uv.setXY(a + 1, 0, 1); } g.setIndex(index); return g; };
 const rings = [[line, 0.008], [soft, 0.03], [new T.MeshBasicMaterial({ color: tint("rounded"), side: T.DoubleSide, toneMapped: false }), 0.009]].map(([m, half]) => ({ half, g: loop(), m })); for (const r of rings) add(r.g, r.m);
 const around = (r, far) => { const p = r.g.attributes.position; for (let i = 0; i < AROUND; i++) { const a = (2 * Math.PI * i) / AROUND, f = far(a); p.setXYZ(2 * i, (f - r.half) * Math.cos(a), 0.004, (f - r.half) * Math.sin(a)); p.setXYZ(2 * i + 1, (f + r.half) * Math.cos(a), 0.004, (f + r.half) * Math.sin(a)); } p.needsUpdate = true; };

 // the grains, with their tails, and the lines that were upright at the start
 const many = COLUMNS.length * LEVELS.length, dust = new T.BufferGeometry(), rope = new T.BufferGeometry(), knots = [];
 dust.setAttribute("position", buffer(many * TAIL)); dust.setAttribute("bright", buffer(many * TAIL, 1)); rope.setAttribute("position", buffer(many));
 for (let i = 0; i < many; i++) if ((i + 1) % LEVELS.length) knots.push(i, i + 1);
 rope.setIndex(knots);
 const spark = new T.ShaderMaterial({ ...glow, premultipliedAlpha: true, uniforms: { big: { value: 1 } }, vertexShader: "attribute float bright; varying float b; uniform float big; void main() { b = bright; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = big * (bright > .99 ? 6.5 : 2.2 + 1.2 * bright); }",
  fragmentShader: "varying float b; void main() { float d = 2. * length(gl_PointCoord - .5), core = b > .99 ? 1. - smoothstep(.2, .42, d) : 0.; float a = b > .99 ? core + .35 * pow(max(0., 1. - d), 2.) : .30 * b * (1. - smoothstep(.4, 1., d)); gl_FragColor = vec4(vec3(1., .93, .74) * a, 0.);" + LIGHT }), thread = new T.LineBasicMaterial({ color: "#cfe6ff", transparent: true, opacity: 0.2, depthWrite: false });
 for (const g of cuts) for (const o of [new T.LineSegments(rope, thread), new T.Points(dust, spark)]) { o.frustumCulled = false; g.add(o); }
 let grid = 0, flow = "", ways = [];

 const shape = (m) => {
  if (grid === m) return; grid = m;
  const g = new T.BufferGeometry(), n = (2 * m + 1) ** 2;
  g.setAttribute("position", buffer(n)); g.setAttribute("normal", buffer(n)); g.setAttribute("heat", buffer(n, 1)); g.setIndex(new T.BufferAttribute(new Uint32Array(24 * m * m), 1));
  skin.geometry.dispose(); skin.geometry = g;
 };
 return {
  // H: thickness on the quarter grid; n: Glen's; exact: Halfar's solution; T: year; far: the largest radius to be seen
  ice({ m, w, dx }, H, n, exact, T, far) {
   const k = WIDE * Math.min(1, 9.4e5 / far), up = k * UP, W = 2 * m + 1, R = exact.margin(T);
   shape(m);
   const { position: P, normal: N, heat: E } = skin.geometry.attributes, I = skin.geometry.index, at = (i, j) => H[Math.min(m, Math.abs(j)) * w + Math.min(m, Math.abs(i))];
   for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
    const o = (j + m) * W + i + m, h = at(i, j), sx = ((at(i + 1, j) - at(i - 1, j)) / (2 * dx)) * UP, sy = ((at(i, j + 1) - at(i, j - 1)) / (2 * dx)) * UP, q = Math.hypot(sx, sy, 1);
    P.setXYZ(o, i * dx * k, h * up, j * dx * k); N.setXYZ(o, -sx / q, 1 / q, -sy / q); E.setX(o, Math.abs(h - exact.at(Math.hypot(i, j) * dx, T)) / FULL);
   }
   let count = 0;
   for (let j = -m; j < m; j++) for (let i = -m; i < m; i++) { if ((i >= 0 && j >= 0) || !(at(i, j) > 1 || at(i + 1, j) > 1 || at(i, j + 1) > 1 || at(i + 1, j + 1) > 1)) continue; const o = (j + m) * W + i + m; for (const v of [o, o + W, o + 1, o + 1, o + W, o + W + 1]) I.array[count++] = v; }
   skin.geometry.setDrawRange(0, count); P.needsUpdate = N.needsUpdate = E.needsUpdate = I.needsUpdate = true;
   const between = (x, y) => { const a = Math.min(m - 1e-6, Math.abs(x) / dx), b = Math.min(m - 1e-6, Math.abs(y) / dx), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j; return (1 - v) * ((1 - u) * at(i, j) + u * at(i + 1, j)) + v * ((1 - u) * at(i, j + 1) + u * at(i + 1, j + 1)); };
   const edge = (a) => { let r = m * dx; const c = Math.cos(a), s = Math.sin(a), d = dx / 5; r /= Math.max(Math.abs(c), Math.abs(s)); while (r > d && between(r * c, r * s) < 10) r -= d; const lo = between(r * c, r * s), hi = between((r + d) * c, (r + d) * s); return (r + (lo > hi ? ((lo - 10) / (lo - hi)) * d : 0)) * k; };
   const last = edge(0) / k + dx;
   for (let i = 0; i <= CUTS; i++) {
    const x = (i / CUTS) * last, h = between(x, 0), F = inside.attributes;
    F.position.setXYZ(2 * i, x * k, 0, 0.001); F.position.setXYZ(2 * i + 1, x * k, h * up, 0.001); F.uv.setXY(2 * i, x / R, 0); F.uv.setXY(2 * i + 1, x / R, 1);
    const y = R * (1 - (1 - i / CUTS) ** 2.4), z = exact.at(y, T), y1 = Math.max(0, y - R * 1e-4), slope = i ? ((z - exact.at(y1, T)) / (y - y1)) * UP : 0, l = Math.hypot(1, slope);
    for (const [g, half, out] of [[thin, 0.008, 0.012], [halo, 0.05, 0.01]]) { g.attributes.position.setXYZ(2 * i, y * k + (half * slope) / l, z * up - half / l, out); g.attributes.position.setXYZ(2 * i + 1, y * k - (half * slope) / l, z * up + half / l, out); g.attributes.uv.setXY(2 * i, 0, 0); g.attributes.uv.setXY(2 * i + 1, 0, 1); }
   }
   for (const g of [inside, thin, halo]) g.attributes.position.needsUpdate = g.attributes.uv.needsUpdate = true;
   around(rings[0], () => R * k); around(rings[1], () => R * k); around(rings[2], edge);
   // the grains
   const long = Math.log(1 + 20000 / exact.t0), key = `${n} ${exact.t0}`;
   if (flow !== key) { flow = key; ways = COLUMNS.flatMap((s) => LEVELS.map((c) => way(n, s, c, long, PARTS))); }
   const put = (g, o, path, year) => { const a = Math.min(PARTS - 1e-6, (Math.log(1 + Math.max(0, year) / exact.t0) / long) * PARTS), i = Math.floor(a), u = a - i, s = (1 - u) * path[i][0] + u * path[i + 1][0], c = (1 - u) * path[i][1] + u * path[i + 1][1], M = exact.margin(Math.max(0, year)); const h = c * exact.at(s * M, Math.max(0, year)); g.attributes.position.setXYZ(o, s * M * k, h * up, 0.016); return h <= exact.at(s * M, T); }; // -> is it still inside the ice?
   ways.forEach((path, i) => { put(rope, i, path, T); for (let j = 0; j < TAIL; j++) { const inside = put(dust, i * TAIL + j, path, T - j * 160); dust.attributes.bright.setX(i * TAIL + j, !j ? 1 : inside ? (1 - j / TAIL) ** 1.6 : 0); } });
   dust.attributes.position.needsUpdate = dust.attributes.bright.needsUpdate = rope.attributes.position.needsUpdate = true;
   ground.material.uniforms.unit.value = 250000 * k; ground.material.uniforms.ice.value = R * k;
  },
  draw(eye) { t.spin.rotation.set((eye.pitch * Math.PI) / 180, (eye.yaw * Math.PI) / 180, 0); t.spin.scale.setScalar(eye.near / 100); 
   const W = canvas.clientWidth || 1, h = canvas.clientHeight || 1, tall = Math.max(1.9, (2.42 * h) / W); // half the height that is seen, in units
   spark.uniforms.big.value = Math.min(devicePixelRatio, 2) * Math.max(0.55, Math.min(1.8, h / tall / 165)) * Math.max(1, eye.near / 150);
   t.size(tall * Math.min(1, W / h)); t.draw(); },
 };
}
