// y² + a1xy + a3y = x³ + a2x² + a4x + a6 over 𝔽ₚ, p < 100: whole numbers only. Elements are written from -(p-1)/2 to (p-1)/2 (0 and 1 for p = 2); null is O.
export const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];
const fields = new Map();
export function field(p) {
 if (fields.has(p)) return fields.get(p);
 const h = p >> 1, low = -((p - 1) >> 1), m = (n) => ((n % p) + p) % p, c = (n) => { n = m(n); return n > h ? n - p : n; }, inv = new Int16Array(p);
 for (let i = 1; i < p; i++) for (let j = 1; j < p; j++) if ((i * j) % p === 1) { inv[i] = j; break; }
 const F = { p, h, low, m, c, inv: (n) => inv[m(n)], all: Array.from({ length: p }, (_, i) => i + low) };
 if (p > 3) { // every pair (a, b): its trace t = -Σ χ(x³+ax+b), and how many smooth curves have each t
  const roots = Array.from({ length: p }, () => 0); for (let y = 0; y < p; y++) roots[(y * y) % p]++;
  const chi = roots.map((r, i) => (i ? r - 1 : 0)), t = new Int8Array(p * p), flat = new Uint8Array(p * p), count = new Map();
  for (let a = 0; a < p; a++) {
   const often = new Int8Array(p); for (let x = 0; x < p; x++) often[(x * x * x + a * x) % p]++;
   for (let b = 0; b < p; b++) {
    let s = 0; for (let v = 0; v < p; v++) if (often[v]) s -= often[v] * chi[(v + b) % p];
    t[a * p + b] = s;
    if ((4 * a * a * a + 27 * b * b) % p === 0) flat[a * p + b] = 1; else count.set(s, (count.get(s) || 0) + 1);
   }
  }
  // the twisting factor: -1 if it isn't a square, else the smallest positive nonsquare
  let d = -1; if (chi[p - 1] === 1) for (d = 2; chi[d] === 1;) d++;
  Object.assign(F, { t: (a, b) => t[m(a) * p + m(b)], flat: (a, b) => !!flat[m(a) * p + m(b)], count, d });
 }
 fields.set(p, F);
 return F;
}
export const same = (P, Q) => P === Q || (!!P && !!Q && P[0] === Q[0] && P[1] === Q[1]);
const made = new Map();
export function finite(p, model) {
 const key = `${p} ${model}`;
 if (made.has(key)) return made.get(key);
 const F = field(p), { m, c } = F, [a1, a2, a3, a4, a6] = model.map(m), E = { p, F, model: [a1, a2, a3, a4, a6].map(c), short: !a1 && !a2 && !a3, a: c(a4), b: c(a6) };
 const side = (x) => m(m(m((x + a2) * x + a4) * x) + a6), squares = new Map();
 for (const y of F.all) { const s = m(y * y); squares.set(s, [...(squares.get(s) ?? []), y]); }
 E.all = []; // every (x, y) with the equation, tried
 for (const x of F.all) if (E.short) for (const y of squares.get(side(x)) ?? []) E.all.push([x, y]); else for (const y of F.all) if (m(y * (y + a1 * x + a3)) === side(x)) E.all.push([x, y]);
 // the singular point: both derivatives vanish
 E.bad = E.all.find(([x, y]) => m(a1 * y - 3 * x * x - 2 * a2 * x - a4) === 0 && m(2 * y + a1 * x + a3) === 0); // (undefined if there is none; null would be O)
 if (E.bad) { // its tangents have the slopes s with s² + a1 s = 3x + a2
  const s = F.all.filter((v) => m(v * v + a1 * v - 3 * E.bad[0] - a2) === 0).length;
  E.kind = s === 2 ? "split" : s === 0 ? "nonsplit" : "cusp";
 } else {
  const b2 = m(a1 * a1 + 4 * a2), b4 = m(2 * a4 + a1 * a3), b6 = m(a3 * a3 + 4 * a6), b8 = m(a1 * a1 * a6 + 4 * a2 * a6 - a1 * a3 * a4 + a2 * a3 * a3 - a4 * a4), e = m(b2 * b2 - 24 * b4), f = m(m(-b2 * b2) * b8 - 8 * m(b4 * b4) * b4 - 27 * m(b6 * b6) + 9 * m(b2 * b4) * b6);
  E.D = c(f); E.j = c(m(m(e * e) * e) * F.inv(f));
 }
 E.points = [null, ...E.all.filter((P) => !same(P, E.bad))]; E.N = E.points.length; E.t = p + 1 - E.all.length - 1;
 E.neg = (P) => P && [P[0], c(-P[1] - a1 * P[0] - a3)];
 E.slope = (P, Q) => (!P || !Q || same(P, E.neg(Q)) ? null : P[0] === Q[0] ? c((3 * P[0] * P[0] + 2 * a2 * P[0] + a4 - a1 * P[1]) * F.inv(2 * P[1] + a1 * P[0] + a3)) : c((Q[1] - P[1]) * F.inv(Q[0] - P[0])));
 E.add = (P, Q) => {
  if (!P) return Q; if (!Q) return P;
  const l = E.slope(P, Q); if (l === null) return null;
  const x = c(l * l + a1 * l - a2 - P[0] - Q[0]);
  return E.neg([x, c(P[1] + l * (x - P[0]))]);
 };
 E.multiples = (P) => { const r = [null]; for (let Q = P; Q; Q = E.add(Q, P)) r.push(Q); return r; }; // 0, P, 2P, ...
 // Z/m × Z/n, m | n: G of the largest order n, and H of order m with no multiple but O among those of G
 const orders = E.points.map((P) => E.multiples(P).length), n = Math.max(...orders), k = E.N / n;
 const size = (P) => Math.abs(P[0]) * 200 + Math.abs(P[1]) * 2 + (P[1] < 0), sorted = E.points.map((P, i) => [P, orders[i]]).filter((q) => q[0]).sort((q, r) => size(q[0]) - size(r[0]));
 E.n = n; E.m = k; E.word = String;
 E.G = E.N > 1 ? sorted.find((q) => q[1] === n)[0] : null;
 const walk = E.multiples(E.G), in1 = new Set(walk.map(String));
 E.H = k > 1 ? sorted.find(([P, o]) => o === k && E.multiples(P).slice(1).every((Q) => !in1.has(String(Q))))[0] : null;
 const place = new Map(); E.at = [];
 (E.H ? E.multiples(E.H) : [null]).forEach((H, j) => { E.at.push(walk.map((G, i) => { const P = E.add(G, H); place.set(String(P), [i, j]); return P; })); });
 E.where = (P) => place.get(String(P)); // (undefined for the singular point)
 if (made.size > 60) made.clear();
 made.set(key, E);
 return E;
}
export const twist = (E) => { const { d, m } = E.F, T = finite(E.p, [0, 0, 0, m(E.a * d * d), m(E.b * d * d * d)]); T.other ??= E.F.all.flatMap((x) => E.F.all.filter((y) => m(d * y * y - x * x * x - E.a * x - E.b) === 0).map((y) => [x, y])); return T; }; // d y² = x³ + ax + b

// The line through two points (the tangent if they're equal) as a closed straight line on the torus:
// its direction is the shortest vector (u, v) with v ≡ λu mod p; it passes through all p points of the line over 𝔽ₚ.
export function direction(E, l) {
 if (l === null) return [0, 1];
 let best = [1, l];
 for (let u = 1; u <= E.F.h; u++) { const v = E.F.c(l * u); if (u * u + v * v < best[0] ** 2 + best[1] ** 2) best = [u, v]; }
 return best;
}
