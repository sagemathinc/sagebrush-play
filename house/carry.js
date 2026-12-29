// A point P of E(Q) and what it becomes in the other rooms: its reduction at each p, its place on E(R) and E(C). No drawing.
import * as M from "./math.js"; import { local, singular } from "./tate.js";
const res = ([n, d], p) => { const q = BigInt(p), f = (x) => Number(((x % q) + q) % q); return d % q === 0n ? null : (f(n) * inverse(f(d), p)) % p; };
const inverse = (a, p) => { let [r, s, u, v] = [M.mod(a, p), p, 1, 0]; while (s) { const k = Math.floor(r / s); [r, s, u, v] = [s, r - k * s, v, u - k * v]; } return M.mod(u, p); };

// the order of P in E(Q_p)/E_0
export const turns = (L, P) => { const e = L.element(P); let k = 1; while (!L.group.every((n, i) => (k * e[i]) % n === 0)) k++; return k; };
// the subgroup of Z/m x Z/n that some elements make: its elements as "i,j"
export function span(list, m, n) { const seen = new Set(["0,0"]), todo = [[0, 0]]; while (todo.length) { const [a, b] = todo.pop(); for (const [i, j] of list) { const q = [(a + i) % m, (b + j) % n], k = q.join(); if (!seen.has(k)) { seen.add(k); todo.push(q); } } } return seen; }

// the special fibre at a bad p: the component of P by tate.js; and E_0 / E_1 = E_ns(F_p), a torus F_p^* (split), the elements of norm 1 in F_{p^2} (nonsplit), or F_p (additive), as Z/N by a chosen generator
export function fibre(E, [p, , , ap]) {
 if (p > 3e5) return null; const mul = (a, b) => (a * b) % p, [a1, a2] = E.a.map((v) => M.mod(v, p)), L = local(E, p); if (!L) return null; const S = singular(E, p).map(Number);
 const c = M.mod(3 * S[0] + a2, p), N = p - ap; // the tangents: T^2 + a1 T - c = 0
 const F2 = (u, v) => { const [a, b] = u, [e, d] = v, bd = mul(b, d); return [M.mod(mul(a, e) + mul(bd, c), p), M.mod(mul(a, d) + mul(b, e) - mul(bd, a1), p)]; }; // a + b T
 let index = null, root = null;
 if (ap === 0) { for (let t = 0; t < p; t++) if (M.mod(mul(t, t) + mul(a1, t) - c, p) === 0) root = t; index = ([X, Y]) => mul(X, inverse(M.mod(Y - mul(root, X), p), p)); }
 else { let step, one, key; if (ap === 1) { for (let t = 0; t < p; t++) if (M.mod(mul(t, t) + mul(a1, t) - c, p) === 0) { root = t; break; } step = (a, b) => mul(a, b); one = 1; key = (t) => t; } else { step = F2; one = [1, 0]; key = (t) => t[0] * p + t[1]; }
  const value = ([X, Y]) => { if (ap === 1) return mul(M.mod(Y - mul(root, X), p), inverse(M.mod(Y + mul(a1 + root, X), p), p)); const u = [Y, M.mod(-X, p)], w = [M.mod(Y + mul(a1, X), p), X], nn = F2(u, w)[0], uu = F2(u, u), i = inverse(nn, p); return [mul(uu[0], i), mul(uu[1], i)]; }; // (Y - T X) / (Y - T' X), T' = -a1 - T
  let table = null; const primesN = M.sieve(N).filter((q) => N % q === 0), pow = (g, k) => { let r = one; for (; k; k = Math.floor(k / 2), g = step(g, g)) if (k % 2) r = step(r, g); return r; }, gen = () => { if (ap === 1) { for (let g = 1; g < p; g++) if (primesN.every((q) => pow(g, N / q) !== 1)) return g; } for (let X = 0; X < p; X++) { const g = value([X, 1]); if (primesN.every((q) => key(pow(g, N / q)) !== key(one))) return g; } return one; };
  index = (Q) => { if (!table) { table = new Map(); let t = one; const g = gen(); for (let k = 0; k < N; k++, t = step(t, g)) table.set(key(t), k); } return table.get(key(value(Q))); };
 }
 // P -> { comp, j }: the component as rooms.js draws it, and j in Z/N on that of O (comp 0)
 return { p, N, n: L.n ?? 0, L, singular: S, at(P) { const comp = L.index(P); if (comp) return { comp, j: null }; const x = P && res(P[0], p); return { comp, j: !P || x === null ? 0 : index([M.mod(x - S[0], p), M.mod(res(P[1], p) - S[1], p)]) }; } };
}

// all that one needs to show P in the house; fields: p -> finite(E, p)
export function images(E, P, primes, field) {
 const G = M.law(E), out = new Map(); let mult = [null]; const nP = (k) => { while (mult.length <= k) mult.push(G.add(mult.at(-1), P)); return mult[k]; };
 for (const p of primes) {
  const b = E.bad.find((x) => x[0] === p); if (!b) { const F = field(p), at = F.place(F.reduce(P)), [i, j] = at; let k = 1; while ((k * i) % F.m || (k * j) % F.n) k++; out.set(p, { at, order: k }); continue; }
  const f = fibre(E, b); if (!f) continue; const o = turns(f.L, P);  const a = f.at(P), low = f.at(nP(o)); out.set(p, { comp: a.comp, class: o, j: a.j, N: f.N, n: f.n, back: low.j }); // o P is in E_0
 }
 return out;
}

// E(Q) in E(F_p), p good: the order of the image and its index; from generators and torsion
export function image(E, F) { const list = (E.gens ?? []).map(M.point).concat(E.torsion.map(([x, y]) => M.point([x, y]))).map((P) => F.place(F.reduce(P))), size = span(list, F.m, F.n).size; return { size, index: F.order / size }; }
