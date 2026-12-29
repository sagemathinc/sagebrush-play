// A point P of E(Q) and what it becomes in the other rooms: its reduction at each p, its place on E(R) and E(C). No drawing.
import * as M from "./math.js";
const res = ([n, d], p) => { const q = BigInt(p), f = (x) => Number(((x % q) + q) % q); return d % q === 0n ? null : (f(n) * inverse(f(d), p)) % p; };
const inverse = (a, p) => { let [r, s, u, v] = [M.mod(a, p), p, 1, 0]; while (s) { const k = Math.floor(r / s); [r, s, u, v] = [s, r - k * s, v, u - k * v]; } return M.mod(u, p); };
const val = ([n, d], p) => { const q = BigInt(p); if (n === 0n) return Infinity; let k = 0; while (n % q === 0n) { n /= q; k++; } while (d % q === 0n) { d /= q; k--; } return k; };

// the subgroup of Z/m x Z/n that some elements make: its elements as "i,j"
export function span(list, m, n) { const seen = new Set(["0,0"]), todo = [[0, 0]]; while (todo.length) { const [a, b] = todo.pop(); for (const [i, j] of list) { const q = [(a + i) % m, (b + j) % n], k = q.join(); if (!seen.has(k)) { seen.add(k); todo.push(q); } } } return seen; }

// the special fibre at a bad p: E_0 / E_1 = E_ns(F_p), a torus F_p^* (split), the elements of norm 1 in F_{p^2} (nonsplit), or F_p (additive), as Z/N by a chosen generator
export function fibre(E, [p, type, , ap]) {
 if (p > 3e5) return null; const mul = (a, b) => (a * b) % p, [a1, a2, a3, a4, a6] = E.a.map((v) => M.mod(v, p)), f = (x) => M.mod(mul(mul(x + a2, x) + a4, x) + a6, p), zero = (x, y) => M.mod(mul(y, y) + mul(mul(a1, x), y) + mul(a3, y) - f(x), p) === 0 && M.mod(mul(a1, y) - mul(3, mul(x, x)) - mul(2 * a2, x) - a4, p) === 0 && M.mod(2 * y + mul(a1, x) + a3, p) === 0;
 let S = null; for (let x = 0; x < p && !S; x++) if (p === 2) { for (const y of [0, 1]) if (zero(x, y)) S = [x, y]; } else { const y = mul(M.mod(-mul(a1, x) - a3, p), inverse(2, p)); if (zero(x, y)) S = [x, y]; } if (!S) return null;
 const c = M.mod(3 * S[0] + a2, p), N = p - ap, disc = val([E.disc?.find(([q]) => q === p) ? BigInt(p) ** BigInt(E.disc.find(([q]) => q === p)[1]) : 1n, 1n], p), n = +(/^I(\d+)$/.exec(type)?.[1] ?? 0); // the tangents: T^2 + a1 T - c = 0
 const F2 = (u, v) => { const [a, b] = u, [e, d] = v, bd = mul(b, d); return [M.mod(mul(a, e) + mul(bd, c), p), M.mod(mul(a, d) + mul(b, e) - mul(bd, a1), p)]; }; // a + b T
 let index = null, root = null;
 if (ap === 0) { for (let t = 0; t < p; t++) if (M.mod(mul(t, t) + mul(a1, t) - c, p) === 0) root = t; index = ([X, Y]) => mul(X, inverse(M.mod(Y - mul(root, X), p), p)); }
 else { let step, one, key; if (ap === 1) { for (let t = 0; t < p; t++) if (M.mod(mul(t, t) + mul(a1, t) - c, p) === 0) { root = t; break; } step = (a, b) => mul(a, b); one = 1; key = (t) => t; } else { step = F2; one = [1, 0]; key = (t) => t[0] * p + t[1]; }
  const value = ([X, Y]) => { if (ap === 1) return mul(M.mod(Y - mul(root, X), p), inverse(M.mod(Y + mul(a1 + root, X), p), p)); const u = [Y, M.mod(-X, p)], w = [M.mod(Y + mul(a1, X), p), X], nn = F2(u, w)[0], uu = F2(u, u), i = inverse(nn, p); return [mul(uu[0], i), mul(uu[1], i)]; }; // (Y - T X) / (Y - T' X), T' = -a1 - T
  let table = null; const primesN = M.sieve(N).filter((q) => N % q === 0), pow = (g, k) => { let r = one; for (; k; k = Math.floor(k / 2), g = step(g, g)) if (k % 2) r = step(r, g); return r; }, gen = () => { if (ap === 1) { for (let g = 1; g < p; g++) if (primesN.every((q) => pow(g, N / q) !== 1)) return g; } for (let X = 0; X < p; X++) { const g = value([X, 1]); if (primesN.every((q) => key(pow(g, N / q)) !== key(one))) return g; } return one; };
  index = (Q) => { if (!table) { table = new Map(); let t = one; const g = gen(); for (let k = 0; k < N; k++, t = step(t, g)) table.set(key(t), k); } return table.get(key(value(Q))); };
 }
 // P -> { comp, j }: j in Z/N on the component of O (comp 0); else only the component is known (up to the sign for all of the group)
 return { p, N, n, singular: S, disc, at(P) { if (!P) return { comp: 0, j: 0 }; const x = res(P[0], p), y = res(P[1], p); if (x === null) return { comp: 0, j: 0 }; if (x !== S[0] || y !== S[1]) return { comp: 0, j: index([M.mod(x - S[0], p), M.mod(y - S[1], p)]) }; if (!n) return { comp: null, j: null }; const G = two(E, P); return { comp: Math.min(val(G, p), n / 2), j: null }; } };
}
const two = (E, [[a, b], [c, d]]) => { const [a1, , a3] = E.a.map(BigInt); return [2n * c * b + a1 * a * d + a3 * b * d, b * d]; }; // 2y + a1 x + a3

// all that one needs to show P in the house; fields: p -> finite(E, p)
export function images(E, P, primes, field) {
 const G = M.law(E), out = new Map(); let mult = [null]; const nP = (k) => { while (mult.length <= k) mult.push(G.add(mult.at(-1), P)); return mult[k]; };
 for (const p of primes) {
  const b = E.bad.find((x) => x[0] === p); if (!b) { const F = field(p), at = F.place(F.reduce(P)), [i, j] = at; let k = 1; while ((k * i) % F.m || (k * j) % F.n) k++; out.set(p, { at, order: k }); continue; }
  const f = fibre(E, b); if (!f) continue; let o = 1; while (o < 13 && f.at(nP(o)).comp !== 0) o++; const a = f.at(P), low = f.at(nP(o)); out.set(p, { comp: a.comp, class: o, j: a.j, N: f.N, n: f.n, back: low.j }); // o P is in E_0
 }
 return out;
}

// E(Q) in E(F_p), p good: the order of the image and its index; from generators and torsion
export function image(E, F) { const list = (E.gens ?? []).map(M.point).concat(E.torsion.map(([x, y]) => M.point([x, y]))).map((P) => F.place(F.reduce(P))), size = span(list, F.m, F.n).size; return { size, index: F.order / size }; }
