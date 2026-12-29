// The tree, for the picture. A vertex is (m, b): b a finite expansion in base p with digits at places below m, kept as
// { m, a }: a = the digits from the lowest one that isn't 0 up to the place m - 1 (empty: b = 0).
export const HOME = { m: 0, a: [] };
export const down = (v, j) => ({ m: v.m + 1, a: v.a.length || j ? [...v.a, j] : [] }); // through door j = 0 ... p - 1
export const last = (v) => v.a.at(-1) ?? 0; // (from which door of the vertex above one comes here)
export const up = (v) => ({ m: v.m - 1, a: v.a.slice(0, -1) }); // through door infinity
export const go = (v, j, p) => (j === p ? up(v) : down(v, j));
export const key = (v) => `${v.m}:${v.a.join("")}`;
export const lowest = (v) => (v.a.length ? v.m - v.a.length : Infinity); // (how often p divides b)
export const distance = (v) => v.m - 2 * Math.min(v.m, lowest(v), 0); // from (0, 0)
export function wayHome(v) { // the vertices from v to (0, 0): up until the ball holds Z_p, then down
  const out = [v]; while (v.m > 0 || v.a.length) out.push(v = up(v));
  while (v.m < 0) out.push(v = down(v, 0));
  return out;
}

// Where it is drawn: in hyperbolic 3-space, every edge of the same length, the p + 1 edges at a vertex in the most even directions.
// Points are (x, y, z, w) with w^2 - x^2 - y^2 - z^2 = 1; matrices have 16 numbers, row by row. That only makes room; it means nothing.
const ring = (y, turns) => turns.map((t) => { const r = Math.sqrt(1 - y * y), f = t * Math.PI / 180; return [r * Math.sin(f), y, r * Math.cos(f)]; });
export const SHAPE = {
  2: { edge: 1.22, twist: 90, deep: 7, dirs: [...ring(-0.5, [-90, 90]), [0, 1, 0]] },
  3: { edge: 1.55, twist: 60, deep: 5, dirs: [...ring(-1 / 3, [-75, 45, 165]), [0, 1, 0]] },
  5: { edge: 1.95, twist: 45, deep: 4, dirs: [[-1, 0, 0], [0, 0, 1], [0, -1, 0], [0, 0, -1], [1, 0, 0], [0, 1, 0]] },
  7: { edge: 2.4, twist: 60, deep: 3, dirs: [...ring(1 / 3, [-75, 45, 165]), ...ring(-1 / 3, [-15, 105, 225]), [0, -1, 0], [0, 1, 0]] },
};
export function mul(a, b, o = new Float64Array(16)) { for (let i = 0; i < 16; i += 4) for (let j = 0; j < 4; j++) o[i + j] = a[i] * b[j] + a[i + 1] * b[4 + j] + a[i + 2] * b[8 + j] + a[i + 3] * b[12 + j]; return o; }
export const inverse = (m) => new Float64Array([m[0], m[4], m[8], -m[12], m[1], m[5], m[9], -m[13], m[2], m[6], m[10], -m[14], -m[3], -m[7], -m[11], m[15]]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
function shift(d, s) { const c = Math.cosh(s), h = Math.sinh(s), f = c - 1, [x, y, z] = d; return new Float64Array([1 + f * x * x, f * x * y, f * x * z, h * x, f * x * y, 1 + f * y * y, f * y * z, h * y, f * x * z, f * y * z, 1 + f * z * z, h * z, h * x, h * y, h * z, c]); }
function spin([x, y, z], a) { const c = Math.cos(a), s = Math.sin(a), f = 1 - c; return new Float64Array([c + f * x * x, f * x * y - s * z, f * x * z + s * y, 0, f * x * y + s * z, c + f * y * y, f * y * z - s * x, 0, f * x * z - s * y, f * y * z + s * x, c + f * z * z, 0, 0, 0, 0, 1]); }
// the motion that carries a vertex to the one behind its door j, and its up (door infinity) to the way back; t: a part of it
const moves = {};
function move(p, j) {
  if (moves[`${p} ${j}`]) return moves[`${p} ${j}`];
  const d = SHAPE[p].dirs[j], y = d.map((x) => -x), t = Math.abs(d[1]) > 0.99 ? [0, 0, 1] : unit(cross([0, 1, 0], d)), w = SHAPE[p].twist * Math.PI / 180, n = cross(y, t);
  const z = t.map((x, i) => Math.cos(w) * x + Math.sin(w) * n[i]), x = cross(y, z), R = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; // (columns: where x, y, z go)
  const a = Math.acos(Math.max(-1, Math.min(1, (R[0] + R[4] + R[8] - 1) / 2))), v = [R[7] - R[5], R[2] - R[6], R[3] - R[1]];
  let axis; if (Math.hypot(...v) > 1e-6) axis = unit(v); else { const c = [R[0], R[4], R[8]], i = c.indexOf(Math.max(...c)); axis = unit([R[i], R[3 + i], R[6 + i]].map((q, l) => q + (l === i ? 1 : 0))); }
  return moves[`${p} ${j}`] = { d, axis, a };
}
export const part = (p, j, t) => { const q = move(p, j); return mul(shift(q.d, t * SHAPE[p].edge), spin(q.axis, t * q.a)); };
const step = {}, back = {};
const full = (p, j) => step[`${p} ${j}`] ??= part(p, j, 1), undo = (p, j) => back[`${p} ${j}`] ??= inverse(full(p, j));
export function around(v, p) { // all vertices up to SHAPE[p].deep edges away: [{ v, F, from, deep, door }], F: its frame seen from v
  const out = [{ v, F: new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), from: -1, deep: 0, door: -1 }];
  for (let i = 0; i < out.length; i++) {
    const c = out[i]; if (c.deep === SHAPE[p].deep) break;
    const came = c.from < 0 ? -1 : c.door === p ? last(out[c.from].v) : p; // (the door back)
    for (let j = 0; j <= p; j++) if (j !== came) out.push({ v: go(c.v, j, p), F: mul(c.F, j < p ? full(p, j) : undo(p, last(c.v))), from: i, deep: c.deep + 1, door: j });
  }
  return out;
}
