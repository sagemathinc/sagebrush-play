// The geometry, for every curvature at once. Everything hangs on one number, C.
//
// Going from a cube to the next one through a door is the matrix T: on the coordinates (that axis, w)
//     x' = C x + w,     w' = (C^2 - 1) x + C w
// and it keeps  w^2 - k (x^2 + y^2 + z^2) = 1  with  k = C^2 - 1.  So k < 0 is a sphere, k = 0 is flat space, k > 0 is hyperbolic
// space, with nothing special to do in between. n cubes close up round each edge exactly when C = 1 + 2 cos(2 pi / n):
// 0, 1, golden ratio, 2, 2.2469... for n = 3, 4, 5, 6, 7. Matrices are 16 numbers, row by row; points are columns (x, y, z, w).
export const bend = (n) => { const C = n === 3 ? 0 : n === 4 ? 1 : n === 6 ? 2 : 1 + 2 * Math.cos(2 * Math.PI / n), k = C * C - 1; return { n, C, k, h: 1 / (C + 1), step: length(1, C, k) }; };

// cosh and sinh, cos and sin, or 1 and s
export const cs = (s, k) => {
  if (Math.abs(k) < 1e-7) return [1 + k * s * s / 2, s];
  const q = Math.sqrt(Math.abs(k));
  return k > 0 ? [Math.cosh(q * s), Math.sinh(q * s) / q] : [Math.cos(q * s), Math.sin(q * s) / q];
};
// how far away the point (r, w) is
export function length(r, w, k) {
  if (Math.abs(k) < 1e-7) return r;
  const q = Math.sqrt(Math.abs(k));
  return k > 0 ? Math.asinh(q * r) / q : Math.atan2(q * r, w) / q;
}
export const I = () => new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export function mul(a, b, o = new Float64Array(16)) {
  for (let i = 0; i < 16; i += 4) for (let j = 0; j < 4; j++) o[i + j] = a[i] * b[j] + a[i + 1] * b[4 + j] + a[i + 2] * b[8 + j] + a[i + 3] * b[12 + j];
  return o;
}
export const at = (m, x, y, z, w) => [m[0] * x + m[1] * y + m[2] * z + m[3] * w, m[4] * x + m[5] * y + m[6] * z + m[7] * w, m[8] * x + m[9] * y + m[10] * z + m[11] * w, m[12] * x + m[13] * y + m[14] * z + m[15] * w];
// m T(axis, sign): two columns change;  T(axis, sign) m: two rows
export function door(m, a, s, C, o = new Float64Array(m)) {
  const k = C * C - 1;
  for (let i = 0; i < 16; i += 4) { const x = m[i + a], w = m[i + 3]; o[i + a] = C * x + s * k * w; o[i + 3] = s * x + C * w; }
  return o;
}
export function doorLeft(m, a, s, C) {
  const k = C * C - 1;
  for (let j = 0; j < 4; j++) { const x = m[4 * a + j], w = m[12 + j]; m[4 * a + j] = C * x + s * w; m[12 + j] = s * k * x + C * w; }
  return m;
}
// the move that takes the middle to the point (x, y, z), without turning
export function shift(x, y, z, k) {
  const w = Math.sqrt(Math.max(1e-12, 1 + k * (x * x + y * y + z * z))), f = k / (1 + w);
  return new Float64Array([1 + f * x * x, f * x * y, f * x * z, x, f * x * y, 1 + f * y * y, f * y * z, y, f * x * z, f * y * z, 1 + f * z * z, z, k * x, k * y, k * z, w]);
}
export const turn = (yaw, pitch) => { const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch); return new Float64Array([a, b * d, b * c, 0, 0, c, -d, 0, -b, a * d, a * c, 0, 0, 0, 0, 1]); };
export const flip = (r) => new Float64Array([r[0], r[4], r[8], 0, r[1], r[5], r[9], 0, r[2], r[6], r[10], 0, 0, 0, 0, 1]); // (of a rotation: its inverse)
// a move apart: the point it takes the middle to, and the turn that is left (made square again)
export function apart(m, k) {
  const x = m[3], y = m[7], z = m[11], r = mul(shift(-x, -y, -z, k), m);
  const n = (i, j, l) => { const q = 1 / Math.hypot(r[i], r[j], r[l]); r[i] *= q; r[j] *= q; r[l] *= q; };
  n(0, 4, 8);
  const d = r[0] * r[1] + r[4] * r[5] + r[8] * r[9];
  r[1] -= d * r[0]; r[5] -= d * r[4]; r[9] -= d * r[8]; n(1, 5, 9);
  r[2] = r[4] * r[9] - r[8] * r[5]; r[6] = r[8] * r[1] - r[0] * r[9]; r[10] = r[0] * r[5] - r[4] * r[1];
  r[3] = r[7] = r[11] = r[12] = r[13] = r[14] = 0; r[15] = 1;
  return { x, y, z, r };
}
export const unit = (p, k) => { const q = p[3] * p[3] - k * (p[0] * p[0] + p[1] * p[1] + p[2] * p[2]); return q > 1e-12 ? p.map((v) => v / Math.sqrt(q)) : null; };

// the volume of one cube, in units of l^3 (l: from centre to centre). Schlaefli's formula: with curvature 1 or -1 the volume changes by
// half the sum of (length of an edge) x (change of its angle), here 6 e dt over the 12 equal edges, and the flat cube has none.
export function volume(n) {
  const b = bend(n), T = 2 * Math.PI / n, q = Math.sqrt(Math.abs(b.k)) * b.step;
  if (n > 6 + 1e-9) return Infinity;
  if (Math.abs(b.k) < 0.12) { // (near the flat cube: the integral of dx dy dz/(1 - k r^2)^2 over the cube itself)
    let s = 0; const X = [0.1252334085114689, 0.3678314989981802, 0.5873179542866175, 0.7699026741943047, 0.9041172563704749, 0.9815606342467192], W = [0.2491470458134028, 0.2334925365383548, 0.2031674267230659, 0.1600783285433462, 0.1069393259953184, 0.0471753363865118];
    X.forEach((x, i) => X.forEach((y, j) => X.forEach((z, l) => { s += W[i] * W[j] * W[l] / (1 - b.k * b.h * b.h * (x * x + y * y + z * z)) ** 2; })));
    return 8 * s * (b.h / b.step) ** 3;
  }
  const lo = Math.min(T, Math.PI / 2), hi = Math.max(T, Math.PI / 2), half = (hi - lo) / 2, edge = (t) => { const c = 1 / (1 - 2 * Math.cos(t)); return b.k > 0 ? Math.acosh(Math.max(1, c)) : Math.acos(Math.min(1, c)); };
  let s = 0; const N = 60, H = 3.1 / N;
  for (let i = -N; i <= N; i++) { // (Takahasi and Mori's rule: the ends, where e has a root or a logarithm, do no harm)
    const u = Math.PI / 2 * Math.sinh(i * H), near = half / (Math.exp(Math.abs(u)) * Math.cosh(u)), t = i < 0 ? lo + near : hi - near;
    if (near > 0) s += edge(t) * half * H * Math.PI / 2 * Math.cosh(i * H) / Math.cosh(u) ** 2;
  }
  return 6 * s / q ** 3;
}

// The cubes to draw: all with a centre at most `reach` cubes away, nearest doors first. Each remembers from which cube it was reached,
// by which door, and after how many (deep), so that the same list can be laid out in a space that doesn't fit (while it is being bent).
// "all": the whole space. "flat": only the layer of cubes round the plane y = 0, for the triangle.
// "ball": all cubes at most 4 doors away, however far that is.
const REACH = { all: { 3: 9, 4: 7, 5: 4.35, 6: 3.75, 7: 3.45 }, flat: { 3: 9, 4: 10, 5: 5.2, 6: 4.5, 7: 4.2 }, ball: { 3: 9, 4: 9, 5: 4.1, 6: 4.1, 7: 4.1 } }, DOORS = { all: [0, 1, 2, 3, 4, 5], flat: [0, 1, 4, 5], ball: [0, 1, 2, 3, 4, 5] };
const lists = { all: {}, flat: {}, ball: {} }, making = { all: {}, flat: {}, ball: {} };
function* find(n, kind) {
  const b = bend(n), far = REACH[kind][n] * b.step, max = n === 3 ? 9 : n === 4 ? 1e9 : cs(far, b.k)[0], ms = [I()], from = [0], by = [0], deep = [0], seen = new Set();
  const key = (m) => { const f = (v) => Math.floor(v * 64 + 8192.2371); return (f(m[3]) * 16384 + f(m[7])) * 16384 + f(m[11]) + (m[15] < -0.5 ? 0.5 : 0); };
  seen.add(key(ms[0]));
  for (let i = 0; i < ms.length; i++) {
    if (i % 60 === 59) yield;
    if (kind === "ball" && deep[i] === 4) break;
    for (const d of DOORS[kind]) {
      const m = door(ms[i], d >> 1, d & 1 ? -1 : 1, b.C);
      if (m[15] > max || (n === 4 && Math.hypot(m[3], m[7], m[11]) > far)) continue;
      const q = key(m);
      if (seen.has(q)) continue;
      seen.add(q); ms.push(m); from.push(i); by.push(d); deep.push(deep[i] + 1);
    }
  }
  const all = new Float64Array(16 * ms.length);
  ms.forEach((m, i) => all.set(m, 16 * i));
  lists[kind][n] = { count: ms.length, from, by, deep, all };
}
export function rooms(n, kind = "all") { while (!prepare(n, 1e9, kind)); return lists[kind][n]; }
export function prepare(n, ms, kind = "all") { // (a little in each frame; true when it is there)
  const end = performance.now() + ms, g = making[kind][n] ??= find(n, kind);
  while (!lists[kind][n] && performance.now() < end) g.next();
  return !!lists[kind][n];
}
export function layOut(list, C, o) { // -> the same rooms, for any C
  const k = C * C - 1;
  o.set(I(), 0);
  for (let i = 1; i < list.count; i++) {
    const p = 16 * list.from[i], q = 16 * i, a = list.by[i] >> 1, s = list.by[i] & 1 ? -1 : 1;
    for (let r = 0; r < 16; r += 4) { for (let j = 0; j < 3; j++) o[q + r + j] = o[p + r + j]; const x = o[p + r + a], w = o[p + r + 3]; o[q + r + a] = C * x + s * k * w; o[q + r + 3] = s * x + C * w; }
  }
  return o;
}

// One room's share of its twelve beams: of each beam the wedge between two doors. If n rooms fit, n wedges make a round beam.
export function beams(b, along, around, thick = 1) {
  const { k, h, step, n } = b, P = [], N = [], T = [], U = [], q = 1 / Math.sqrt(1 - 2 * k * h * h), e0 = [h * q, h * q, 0, q], fq = 1 / Math.sqrt(1 - k * h * h);
  const toward = (f) => { const c = e0[3] * f[3] - k * (e0[0] * f[0] + e0[1] * f[1]), v = f.map((x, i) => x - c * e0[i]), d = v[0] * e0[0] + v[1] * e0[1], l = Math.sqrt(v[0] * v[0] + v[1] * v[1] - k * d * d / (e0[3] * e0[3])); return v.map((x) => x / l); };
  const A = toward([h * fq, 0, 0, fq]), B0 = toward([0, h * fq, 0, fq]), th = 2 * Math.PI / n, B = B0.map((x, i) => (x - Math.cos(th) * A[i]) / Math.sin(th));
  const end = 0.9993 * (k > 0 ? Math.min(h, Math.sqrt(Math.max(1e-6, 1 / k - 2 * h * h))) : h);
  // one beam, (h, h) in the first two coordinates: the point and the normal at height z, seen from the angle f
  const skin = (z, f) => {
    const t = z / end, e = 1 / Math.sqrt(1 - k * (2 * h * h + z * z)), [c, sn] = cs(step * thick * (0.043 + 0.045 * t ** 6), k), E = [h * e, h * e, z * e, e], D = A.map((x, m) => Math.cos(f) * x + Math.sin(f) * B[m]);
    return [...E.map((x, m) => c * x + sn * D[m]), ...E.map((x, m) => k * sn * x + c * D[m]), t];
  };
  const one = [];
  for (let j = 0; j <= around; j++) { // (three beams meet in a corner: each ends on the mirror planes between them)
    const f = th * j / around, over = (z) => { const p = skin(z, f); return p[2] > Math.min(p[0], p[1]); };
    let top = end;
    if (over(end)) { let lo = 0; for (let i = 0; i < 26; i++) { const m = (lo + top) / 2; if (over(m)) top = m; else lo = m; } }
    for (let i = 0; i <= along; i++) (one[i] ??= [])[j] = skin(top * Math.sin(Math.PI / 2 * (2 * i / along - 1)), f);
  }
  for (let ax = 0; ax < 3; ax++) for (let s = 0; s < 4; s++) {
    const s1 = s & 1 ? -1 : 1, s2 = s & 2 ? -1 : 1, i1 = (ax + 1) % 3, i2 = (ax + 2) % 3, base = P.length / 4;
    for (let i = 0; i <= along; i++) for (let j = 0; j <= around; j++) {
      const q = one[i][j], p = [0, 0, 0, q[3]], v = [0, 0, 0, q[7]];
      p[i1] = s1 * q[0]; p[i2] = s2 * q[1]; p[ax] = q[2]; v[i1] = s1 * q[4]; v[i2] = s2 * q[5]; v[ax] = q[6];
      P.push(...p); N.push(...v); U.push(q[8], j / around);
    }
    for (let i = 0; i < along; i++) for (let j = 0; j < around; j++) { const a = base + i * (around + 1) + j, c = a + around + 1; T.push(a, a + 1, c, a + 1, c + 1, c); }
  }
  return { P: new Float32Array(P), N: new Float32Array(N), U: new Float32Array(U), T: new Uint16Array(T) };
}
