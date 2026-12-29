// The world: one curve y² = x³ + ax + b, and where one stands: over ℝ (and ℂ), over ℚ, over 𝔽ₚ. Its rules, no drawing.
import { Q, read } from "./objects.js";
import { world } from "./world.js";
import { on, plus, neg, order, search, singular, discriminant, invariant, common, value, reduction, root, val } from "./rational.js";
import { finite, primes, same } from "./finite.js";
import { curve, place, point } from "./real.js";
import { table } from "./ranks.js";

export const N = 1000; // over ℝ the finger moves P in steps of ω₁/1000
// - the object: the cubic x³ + ax + b, a polynomial over ℚ (so that Δ = 0 is allowed, too)
export const cubic = (a, b) => read({ kind: "polynomial", over: "QQ", vars: ["x"], terms: [["1", [3]], ...(a === "0" ? [] : [[a, [1]]]), ...(b === "0" ? [] : [[b, [0]]])] });
export const ab = (o) => ["a", "b"].map((_, i) => o.terms.find(([, [e]]) => e === 1 - i)?.[0] ?? "0");
function fits(o) {
 if (o.over !== "QQ" || o.vars.length !== 1) return "This page takes a polynomial in x over ℚ.";
 if (o.terms.length > 3 || !o.terms.some(([c, [e]]) => e === 3 && c === "1") || o.terms.some(([, [e]]) => e !== 3 && e > 1)) return "This page takes x³ + ax + b.";
 const [a, b] = ab(o);
 return (Math.abs(value(a)) <= 4.4 && Math.abs(value(b)) <= 4.2 && 300 % common(a, b) === 0) || "Here a and b lie between -4.4 and 4.4, with a common denominator that divides 300.";
}
// - what belongs to a state, kept for the last ones
const keep = (f, most = 30) => { const all = new Map(); return (s) => { const [k, make] = f(s); if (!all.has(k)) { if (all.size > most) all.delete(all.keys().next().value); all.set(k, make()); } return all.get(k); }; };
export const real = keep((s) => { const [a, b] = ab(s.object), d = common(a, b); return [`${a} ${b}`, () => curve(Math.round(value(a) * d), Math.round(value(b) * d), d)]; });
export const known = (s) => { const [a, b] = ab(s.object); return singular(a, b) ? [] : search(a, b); }; // all rational points with |p|, q ≤ 1000 in x = p/q
export const door = keep((s) => { const [a, b] = ab(s.object); return [`${a} ${b} ${s.knobs.p}`, () => reduction(a, b, Number(s.knobs.p))]; });
export const here = (s) => finite(Number(s.knobs.p), s.also.own ? [0, 0, 0, ...s.also.own] : door(s).mod); // the curve over 𝔽ₚ
export const placeOf = keep((s) => { const { object, P } = s; return [JSON.stringify([ab(object), P]), () => (P === "O" ? [0, 0] : P.z ? [P.z[0] / N, P.z[1]] : place(real(s), ...P.map(value)))]; }, 300); // z = t ω₁ + (c/2) ω₂
export const xy = (s, P) => (P === "O" ? null : P.z ? point(real(s), [P.z[0] / N, P.z[1]]) : P.map(value));
export function sum(s, P, R) { // over ℝ and ℚ: exact if both are rational
 if (!P.z && !R.z) return plus(ab(s.object)[0], P, R);
 const [[t, c], [u, d]] = [P, R].map((X) => placeOf({ object: s.object, P: X }));
 return { z: [(t + u) % 1 * N, (c + d) % 2] };
}
// over 𝔽ₚ: P is the reduction of the rational P, until somebody takes another point there
export function pair(s) {
 const E = here(s), own = s.also.own, at = (bar, X, else_) => (bar ? (bar === "O" ? null : bar) : own ? else_() : X ? door(s).send(X) : else_());
 return { E, P: at(s.also.barP, s.also.P, () => E.G), Q: s.knobs.show === "sum" ? at(s.also.barQ, s.also.Q, () => E.add(E.multiples(E.G)[3 % E.n], E.H)) : null };
}
// The places of O, P, 2P, ... over 𝔽ₚ. If P goes to the singular point, nP does too, but for the multiples of some c: found with the exact nP.
export const walk = keep((s) => { const { E, P } = pair(s); return [`${E.p} ${E.model} ${P} ${same(P, E.bad) ? s.also.P : ""}`, () => {
 if (!E.bad || !same(P, E.bad)) return { list: E.multiples(P), leap: 1 };
 if (s.also.barP || s.also.own) return { list: [E.bad], leap: 0 }; // (a singular point chosen here: no rational one, no multiples)
 const a = ab(s.object)[0]; let R = s.also.P, c = 1;
 while (same(door(s).send(R), E.bad)) { if (++c > 24) return { list: [E.bad], leap: 0 }; R = plus(a, R, s.also.P); }
 const steps = E.multiples(door(s).send(R)); return { list: steps.flatMap((S) => [S, ...Array(c - 1).fill(E.bad)]), leap: c };
}]; });
// - ranks and generators: for a, b with denominators up to 4 from the table; else null
const ranks = new Map(), gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
for (const [d, text] of Object.entries(table)) { const list = text.split(" "); let i = 0; for (let A = -4 * d; A <= 3 * d; A++) for (let B = -4 * d; B <= 4 * d; B++) if (gcd(gcd(A, B), Number(d)) === 1) ranks.set(`${A},${B},${d}`, list[i++]); }
export const entry = (A, B, d) => { const g = gcd(gcd(A, B), d); return ranks.get(`${A / g},${B / g},${d / g}`); };
export const rankOf = keep((s) => { const [a, b] = ab(s.object), d = common(a, b); return [`${a} ${b}`, () => {
 const e = entry(Math.round(value(a) * d), Math.round(value(b) * d), d);
 if (!e || e === "s") return null;
 const xs = e.slice(1);
 return { rank: Number(e[0]), gens: xs ? xs.split(",").map((x) => lift(a, b, x)) : [] };
}]; });
function lift(a, b, x) { // the point with y > 0
 const X = Q.of(x), [n, d] = Q.add(Q.mul(X, Q.add(Q.mul(X, X), Q.of(a))), Q.of(b)), r = root(n * d);
 return [Q.str(X), Q.str(Q.div([r, 1n], [d, 1n]))];
}
export const torsion = (s) => { const a = ab(s.object)[0]; return known(s).filter((P) => order(a, P)); };
// - the doors
export function nearest(s, P, not = null) { // over ℚ: the known rational point nearest to P along the curve
 const list = known(s).filter((X) => X.join() !== String(not)); if (!list.length) return "O";
 const [t, c] = placeOf({ object: s.object, P }), far = (X) => { const [u, d] = placeOf({ object: s.object, P: X }), e = Math.abs(t - u); return Math.min(e, 1 - e) + (c === d ? 0 : 1); };
 return list.reduce((m, X) => (far(X) < far(m) - 1e-9 ? X : m)); // (an O comes only from an O)
}
const infinite = (s) => { const a = ab(s.object)[0], r = rankOf(s), list = known(s); return r?.gens[0] ?? list.find((P) => !order(a, P)) ?? list.reduce((m, P) => (m === "O" || order(a, P) > order(a, m) ? P : m), "O"); };
const another = (s, P) => { const r = rankOf(s), a = ab(s.object)[0], list = [...(r?.gens ?? []), ...known(s)]; return list.find((X) => X.join() !== String(P) && X.join() !== String(neg(P))) ?? (P === "O" ? "O" : plus(a, P, P)); };
export function settle(s, c) { // a change, with P and Q made to fit where one stands
 const n = { object: c.object ?? s.object, knobs: { ...s.knobs, ...c.knobs }, also: { ...s.also, ...c.also } }, { over } = n.knobs, moved = JSON.stringify(ab(n.object)) !== JSON.stringify(ab(s.object));
 if ((n.knobs.show === "roots" && over !== "R") || (n.knobs.show === "twist" && over !== "F")) n.knobs.show = "one";
 if (over !== "F") n.also.own = n.also.barP = n.also.barQ = null;
 const [a, b] = ab(n.object), flat = singular(a, b), rational = (P) => P === "O" || (Array.isArray(P) && on(a, b, P));
 if (over === "R") for (const k of ["P", "Q"]) {
  const P = n.also[k]; if (!P || (flat && P.z) || (!moved && (P.z || rational(P)))) continue;
  if (flat) { if (!rational(P)) { const [t, d] = placeOf({ object: s.object, P }); n.also[k] = { z: [Math.round(t * N) % N, d] }; } continue; } // (kept for the way back to smooth curves)
  let [t, d] = P === "O" ? [0, 0] : P.z ? [P.z[0] / N, P.z[1]] : placeOf({ object: s.object, P }); // z/ω₁ is kept
  const E = real(n), old = singular(...ab(s.object)) ? null : real(s);
  if (old && old.kind !== E.kind) { const at = xy(s, P); if (at) [t, d] = near(E, at); else d = 0; } else if (E.kind === "one") d = 0;
  n.also[k] = { z: [Math.round(t * N) % N, d] };
 } else if (flat) { n.also.P = "O"; n.also.Q = n.also.Q && "O"; }
 else {
  if (moved && over === "Q" && !c.also?.P) { n.also.P = infinite(n); n.also.Q = n.also.Q && another(n, n.also.P); }
  for (const k of ["P", "Q"]) if (n.also[k] && !rational(n.also[k])) n.also[k] = nearest(n, n.also[k], k === "Q" ? n.also.P : null);
 }
 if (n.knobs.show === "sum" && !n.also.Q) n.also.Q = flat ? "O" : over === "R" ? { z: [585, 0] } : another(n, n.also.P);
 const wrong = n.also.own && Number(n.knobs.p) < 5, other = n.knobs.p !== s.knobs.p || String(n.also.own) !== String(s.also.own);
 if (wrong) n.also.own = null;
 if (n.also.own && door(n).mod.slice(0, 3).join() === "0,0,0") { const { c: r } = finite(Number(n.knobs.p), door(n).mod).F; if (n.also.own.map(r).join() === door(n).mod.slice(3).join()) n.also.own = null; } // back at the reduction
 if (other) { n.also.barP = c.also?.barP ?? null; n.also.barQ = c.also?.barQ ?? null; }
 return n;
}
function near(E, [x, y]) { let best = [0, 0], d = Infinity; E.parts.forEach((p, c) => p.forEach((q, k) => { if (q) { const e = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (e < d) { d = e; best = [(k % N) / N, c]; } } })); return best; }

const no = (why) => { throw new Error(why); }, start = cubic("-7/2", "1");
const pointOf = (what) => ({ says: `${what}: a rational point ["x", "y"], "O", or over ℝ also {"z": [k, c]}, the place kω₁/1000 + cω₂/2`, start: (o) => (what === "P" ? infinite({ object: o }) : null), read: (x, s) => {
 if (x === "O" || (x === null && what === "Q")) return x;
 if (Array.isArray(x)) return x.length === 2 && on(...ab(s.object), x) ? x.map((v) => Q.str(Q.of(v))) : no(`${what} isn't on the curve.`);
 const [k, c] = x?.z ?? no(`${what} isn't a point.`);
 return s.knobs.over === "R" && Number.isInteger(k) && k >= 0 && k < N && (c === 0 || c === 1) ? { z: [k, c] } : no(`${what} must be rational here.`);
} });
const barOf = (what) => ({ says: `the point ${what} taken over 𝔽ₚ, if it isn't the reduction of the rational one`, start: null, read: (x, s) => (x === null || (s.knobs.over === "F" && (x === "O" || here(s).all.some((R) => same(R, x)))) ? x : no("That point isn't on the curve over 𝔽ₚ.")) });
const count = (f) => (s) => { const v = f(here(s), s); return v === null ? null : String(v); };
export default world({
 id: "curve", edition: 1, title: "One elliptic curve over ℝ, ℚ and 𝔽ₚ",
 takes: { kinds: ["polynomial"], fits }, start, carries: [cubic("-5/2", "1"), cubic("-1", "1/4"), cubic("-1", "0"), cubic("0", "1"), cubic("-3", "2"), cubic("0", "0"), cubic("-247/100", "113/100")],
 knobs: {
  over: { says: "where one stands: over ℝ (and ℂ), over ℚ, over 𝔽ₚ", of: ["R", "Q", "F"], start: "R" },
  p: { says: "the prime of the door from ℚ to 𝔽ₚ", of: primes.map(String), start: "31" },
  show: { says: "P and its multiples; P + Q; over ℝ the roots in the complex x-plane; over 𝔽ₚ the quadratic twist", of: ["one", "sum", "roots", "twist"], start: "one" },
  d: { says: "over ℚ: the denominator of the grid of (a, b)", from: "1", to: "4", step: "1", start: "2" },
 },
 also: {
  own: { says: "[a, b], whole numbers chosen in the plane over 𝔽ₚ: then the curve there isn't the reduction any more", start: null, read: (x, s) => (x === null ? null : s.knobs.over === "F" && Number(s.knobs.p) > 3 && x.length === 2 && x.every((n) => Number.isInteger(n) && Math.abs(n) <= 48) ? [...x] : no("That pair (a, b) isn't one for this page.")) },
  P: pointOf("P"), Q: pointOf("Q"), barP: barOf("P"), barQ: barOf("Q"),
 },
 numbers: {
  disc: { says: "the discriminant Δ = -16(4a³ + 27b²)", mark: "exact", of: (s) => discriminant(...ab(s.object)) },
  j: { says: "the j-invariant (none if Δ = 0)", mark: "exact", of: (s) => (singular(...ab(s.object)) ? null : invariant(...ab(s.object))) },
  smooth: { says: "the number of smooth points over 𝔽ₚ, with O", mark: "exact", of: count((E) => E.N) },
  trace: { says: "p + 1 minus the number of all points over 𝔽ₚ", mark: "exact", of: count((E) => E.t) },
  exponent: { says: "the largest order of a smooth point over 𝔽ₚ", mark: "exact", of: count((E) => E.n) },
  w1: { says: "the real period of dx/(2y)", mark: "rounded" }, w2: { says: "the imaginary part of the period ω₂", mark: "rounded" }, // (from the engine)
 },
 gives: {
  cubic: { kind: "polynomial", says: "x³ + ax + b", of: (s) => s.object },
  curve: { kind: "elliptic-curve", says: "the curve over ℚ (none if Δ = 0)", of: (s) => { const [a4, a6] = ab(s.object); return singular(a4, a6) ? null : { kind: "elliptic-curve", over: "QQ", a4, a6 }; } },
  reduced: { kind: "elliptic-curve", says: "the curve over 𝔽ₚ (none if it is singular)", of: (s) => { const E = here(s), k = ["a1", "a2", "a3", "a4", "a6"]; return E.bad ? null : { kind: "elliptic-curve", over: `GF(${E.p})`, ...Object.fromEntries(E.model.map((n, i) => [k[i], String(E.F.m(n))])) }; } },
  points: { kind: "points", says: "the known rational points", of: (s) => ({ kind: "points", dim: 2, points: known(s) }) },
 },
 things: { curve: "the large picture", P: "the point P", doors: "the three places to stand" },
 acts: {
  stand: { says: "go through a door", args: { over: { says: "where to", of: ["R", "Q", "F"], start: "Q" } }, run: (s, { over }) => settle(s, { knobs: { over } }) },
  prime: { says: "take another prime", args: { p: { says: "the prime", of: primes.map(String), start: "31" } }, run: (s, { p }) => settle(s, { knobs: { p } }) },
  show: { says: "show something else", args: { what: { says: "what", of: ["one", "sum", "roots", "twist"], start: "sum" } }, run: (s, { what }) => settle(s, { knobs: { show: what } }) },
 },
 claims: [
  { kind: "statement", says: "Mordell: the rational points of an elliptic curve form a finitely generated group. Its free part has the rank r.", formula: "E(\\mathbb{Q})≅\\mathbb{Z}^{r}⊕E(\\mathbb{Q})_{\\text{tors}}", known: [{ by: "literature", reference: "J. H. Silverman, The Arithmetic of Elliptic Curves, chapter VIII" }] },
  { kind: "statement", says: "Reduction modulo p respects addition, for a model that is minimal at p and for the points that don’t go to a singular point.", formula: "\\text{red}(P+Q)=\\text{red}(P)+\\text{red}(Q)", known: [{ by: "literature", reference: "J. H. Silverman, The Arithmetic of Elliptic Curves, chapter VII, section 2" }] },
  { kind: "statement", says: "Hasse: the number of points over 𝔽ₚ differs from p + 1 by at most twice the square root of p.", formula: "\\left|p+1-\\#E(\\mathbb{F}_p)\\right|\\le 2\\sqrt{p}", known: [{ by: "literature", reference: "J. H. Silverman, The Arithmetic of Elliptic Curves, chapter V, section 1" }] },
  { kind: "statement", says: "The rank of an elliptic curve over ℚ is the order of vanishing of its L-function at s = 1 (Birch and Swinnerton-Dyer).", formula: "r=\\text{ord}_{s=1}\\,L(E,s)", known: [{ by: "literature", reference: "OpenAI, The Rank Conjecture of Birch and Swinnerton-Dyer for Elliptic Curves over Q, December 2026 (in Lean, checked again by A. Sutherland; not in a journal yet)" }] },
 ],
 checks: {
  "the known points are on the curve": (s) => known(s).every((P) => on(...ab(s.object), P)) || "one isn't",
  "their reductions are on the reduced curve": (s) => { const R = door(s), E = finite(R.p, R.mod); return known(s).every((P) => { const X = R.send(P); return X === null || E.all.some((Y) => same(X, Y)); }) || "one isn't"; },
  "reduction respects addition": (s) => { const R = door(s), E = finite(R.p, R.mod), a = ab(s.object)[0], l = known(s).slice(0, 8); return l.every((P) => l.every((T) => { const [x, y, z] = [P, T, plus(a, P, T)].map(R.send); return same(x, E.bad) || same(y, E.bad) || (E.bad && (x === E.bad || y === E.bad)) || same(E.add(x, y), z); })) || "not here"; },
  "Hasse's bound": (s) => { const E = here(s); return !!E.bad || E.t ** 2 <= 4 * E.p || `t = ${E.t}`; },
  "a bad prime divides the discriminant": (s) => { const [a, b] = ab(s.object); return s.also.own !== null || !here(s).bad || singular(a, b) || val(discriminant(a, b), Number(s.knobs.p)) !== 0 || "it doesn't"; },
 },
});
