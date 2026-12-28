// The mathematics that must answer within a frame, in floating point. The engine checks each walk again, exactly (proof.js).
//
// The stars are the n solutions z of  z^n - n z + c = 0.  The light on the lake is c; u = c/(n-1) is what the lake shows.
// Two stars meet only where also n z^(n-1) = n: there z = w with w^(n-1) = 1, and c = (n-1) w, so u = w: the posts.
// At c = 0 the stars are 0 (place 0) and n^(1/(n-1)) w_k (place k): each post lies in the direction of its outer place.
export const TAU = 2 * Math.PI, GRID = 4096, BURN = 0.085, HOME = 0.13;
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
function newton(n, cx, cy, z) {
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
// squared distance to the nearest other star, if a disc of a quarter of it round each z holds exactly one solution for c = a and c = b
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
// follows the stars z while c goes straight from a to b; null if two of them come too close to tell apart
export function follow(n, z, a, b, depth = 0) {
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], w = newton(n, m[0], m[1], z), d = apart(n, w, a, b);
  if (d && w.every((p, i) => (p[0] - z[i][0]) ** 2 + (p[1] - z[i][1]) ** 2 < d[i] / 9)) return newton(n, b[0], b[1], w);
  if (depth > 16) return null;
  const half = follow(n, z, a, m, depth + 1);
  return half && follow(n, half, m, b, depth + 1);
}

// ---- the thread: which posts it goes round. A cut runs outward from each post; crossing it anticlockwise is +k, clockwise -k.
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
// a turn round post k exchanges what is in place 0 and in place k
export function placesAfter(n, word, places = [...Array(n).keys()]) {
  return word.reduce((p, l) => p.map((x) => (x === 0 ? Math.abs(l) : x === Math.abs(l) ? 0 : x)), places);
}
export function turns(n, word) { const t = Array(n - 1).fill(0); for (const l of word) t[Math.abs(l) - 1] += Math.sign(l); return t; }
// a turn is taken back in the second layer only if every post is wound then as it was when the turn was made; what is left, by post
export function loose(n, word) {
  const at = Array(n - 1).fill(0), left = new Map();
  for (const l of word) {
    const k = Math.abs(l) - 1;
    if (l < 0) at[k]--;
    const key = k + ":" + at, m = (left.get(key) ?? 0) + Math.sign(l);
    if (m) left.set(key, m); else left.delete(key);
    if (l > 0) at[k]++;
  }
  const by = Array(n - 1).fill(0);
  for (const [key, m] of left) by[+key.split(":")[0]] += Math.abs(m);
  return by;
}
export const toPost = (n, a, b) => Math.min(...postsOf(n).map(([x, y]) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0;
  return Math.hypot(a[0] + t * dx - x, a[1] + t * dy - y);
}));
// a round walk from home about post k (a circle through home)
export function petal(n, letter, steps = 48, r = 0.72) {
  const [px, py] = postsOf(n)[Math.abs(letter) - 1], s = Math.sign(letter);
  return Array.from({ length: steps + 1 }, (_, i) => {
    if (i === 0 || i === steps) return [0, 0];
    const f = TAU * i / steps, x = r * (1 - Math.cos(f)), y = -s * r * Math.sin(f);
    return [x * px - y * py, x * py + y * px];
  });
}
