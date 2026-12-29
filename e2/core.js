// The mathematics that must answer within a frame, in floating point. The engine proves each loop again in integers (proof.js).
//
// p(z) = z^n - n z + c. A double root needs n z^(n-1) = n: z = w with w^(n-1) = 1 and c = (n-1) w: the n - 1 branch points.
// Here u = c/(n-1), so the branch points are the roots of unity w ("posts" in the names below).
// At c = 0 the roots are 0 (index 0, on the page z1) and n^(1/(n-1)) w_k (index k, on the page z with k + 1 below).
export const TAU = 2 * Math.PI, GRID = 4096, BURN = 0.085, HOME = 0.11;
export const postsOf = (n) => Array.from({ length: n - 1 }, (_, k) => [Math.cos(TAU * k / (n - 1)), Math.sin(TAU * k / (n - 1))]);
export const homesOf = (n) => [[0, 0], ...postsOf(n).map(([x, y]) => { const r = n ** (1 / (n - 1)); return [r * x, r * y]; })];

// z^n - n z + c and its derivative n z^(n-1) - n
function value(n, cx, cy, x, y, out) {
  let a = 1, b = 0;
  for (let k = 1; k < n; k++) [a, b] = [a * x - b * y, a * y + b * x];
  out[0] = a * x - b * y - n * x + cx; out[1] = a * y + b * x - n * y + cy;
  out[2] = n * a - n; out[3] = n * b;
}
const v = [0, 0, 0, 0];
export function newton(n, cx, cy, z) {
  return z.map(([x, y]) => {
    for (let k = 0; k < 6; k++) {
      value(n, cx, cy, x, y, v);
      const d = v[2] * v[2] + v[3] * v[3] || 1e-30, dx = (v[0] * v[2] + v[1] * v[3]) / d, dy = (v[1] * v[2] - v[0] * v[3]) / d;
      x -= dx; y -= dy;
      if (dx * dx + dy * dy < 1e-26) break;
    }
    return [x, y];
  });
}
// squared distance to the nearest other root, if a disc of a quarter of it round each z holds exactly one solution for c = a and c = b
function apart(n, z, a, b) {
  const near = [];
  for (let i = 0; i < n; i++) {
    let d = Infinity, p = 1;
    for (let j = 0; j < n; j++) if (j !== i) { const e = (z[i][0] - z[j][0]) ** 2 + (z[i][1] - z[j][1]) ** 2; d = Math.min(d, e); p *= e; }
    for (const c of [a, b]) { value(n, c[0], c[1], z[i][0], z[i][1], v); if (!(16 * n * n * (v[0] ** 2 + v[1] ** 2) < d * p)) return null; }
    near.push(d);
  }
  return near;
}
// follows the roots z while c goes straight from a to b; null if two of them come too close to tell apart
export function follow(n, z, a, b, depth = 0) {
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], w = newton(n, m[0], m[1], z), d = apart(n, w, a, b);
  if (d && w.every((p, i) => (p[0] - z[i][0]) ** 2 + (p[1] - z[i][1]) ** 2 < d[i] / 9)) return newton(n, b[0], b[1], w);
  if (depth > 16) return null;
  const half = follow(n, z, a, m, depth + 1);
  return half && follow(n, half, m, b, depth + 1);
}

// ---- which branch points a path goes round. A cut runs outward from each post; crossing it anticlockwise is +k, clockwise -k.
export function crossings(n, a, b) {
  const found = [];
  postsOf(n).forEach(([px, py], k) => {
    const s = (p) => p[1] * px - p[0] * py, r = (p) => p[0] * px + p[1] * py, sa = s(a), sb = s(b);
    if ((sa >= 0) === (sb >= 0)) return;
    const t = sa / (sa - sb);
    if (r(a) + t * (r(b) - r(a)) > 1) found.push([t, sb >= 0 ? k + 1 : -k - 1]);
  });
  return found.sort((p, q) => p[0] - q[0]).map((f) => f[1]);
}
export function reduce(word) { const w = []; for (const l of word) if (w.at(-1) === -l) w.pop(); else w.push(l); return w; }
export const lettersOf = (n, pts) => reduce(pts.slice(1).flatMap((p, i) => crossings(n, pts[i], p)));
// a turn round branch point k exchanges index 0 and index k
export function placesAfter(n, word, places = [...Array(n).keys()]) {
  return word.reduce((p, l) => p.map((x) => (x === 0 ? Math.abs(l) : x === Math.abs(l) ? 0 : x)), places);
}
export function turns(n, word) { const t = Array(n - 1).fill(0); for (const l of word) t[Math.abs(l) - 1] += Math.sign(l); return t; }
export const toPost = (n, a, b) => Math.min(...postsOf(n).map(([x, y]) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0;
  return Math.hypot(a[0] + t * dx - x, a[1] + t * dy - y);
}));
// a loop from 0 round branch point k: a circle through 0
export function petal(n, letter, steps = 48, r = 0.66) {
  const [px, py] = postsOf(n)[Math.abs(letter) - 1], s = Math.sign(letter);
  return Array.from({ length: steps + 1 }, (_, i) => {
    if (i === 0 || i === steps) return [0, 0];
    const f = TAU * i / steps, x = r * (1 - Math.cos(f)), y = -s * r * Math.sin(f);
    return [x * px - y * py, x * py + y * px];
  });
}

// ---- permutations of 0..n-1 as lists p with i -> p[i]; times(p, q): first p, then q
export const same = (n) => [...Array(n).keys()];
export const times = (p, q) => p.map((x) => q[x]);
export const inverse = (p) => { const r = []; p.forEach((x, i) => { r[x] = i; }); return r; };
export const isOne = (p) => p.every((x, i) => x === i);
// The product of all z_i - z_j (j < i) is a square root of the discriminant n^n (c^(n-1) - (n-1)^(n-1)). Divided by its constant it is
// sqrt(1 - c) = (z2 - z1)/2 for n = 2, sqrt(c^2 - 4) for n = 3, sqrt(c^4 - 256) for n = 5; at c = 0 these are 1, 2i, 16i.
// So it is continued along the path just as the roots are.
const FACTOR = { 2: [1 / 2, 0], 3: [0, 1 / Math.sqrt(27)], 5: [1 / Math.sqrt(3125), 0] };
export function radical(n, z) {
  let a = 1, b = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) { const x = z[i][0] - z[j][0], y = z[i][1] - z[j][1]; [a, b] = [a * x - b * y, a * y + b * x]; }
  const [x, y] = FACTOR[n];
  return [a * x - b * y, a * y + b * x];
}
