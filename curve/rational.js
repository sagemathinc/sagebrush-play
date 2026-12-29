// y² = x³ + ax + b over ℚ, in whole numbers alone (BigInt), and its reduction modulo p. No drawing. A fraction is a text "-7/2";
// a point is ["x", "y"], or "O".
import { Q } from "./objects.js";

export const of = Q.of, str = Q.str, value = (s) => Q.float(Q.of(s));
const big = (n) => [BigInt(n), 1n], mul = (...x) => x.reduce(Q.mul), add = (...x) => x.reduce(Q.add), sub = Q.sub, div = Q.div;
export const same = (P, R) => String(P) === String(R), neg = (P) => (P === "O" ? P : [P[0], str(sub(big(0), of(P[1])))]);
export const on = (a, b, [x, y]) => str(mul(of(y), of(y))) === str(add(mul(of(x), of(x), of(x)), mul(of(a), of(x)), of(b)));

// - the group law
export function plus(a, P, R) {
 if (P === "O") return R;
 if (R === "O") return P;
 const [x, y] = P.map(of), [u, v] = R.map(of), twice = str(x) === str(u);
 if (twice && (str(y) !== str(v) || y[0] === 0n)) return "O";
 const l = twice ? div(add(mul(big(3), x, x), of(a)), mul(big(2), y)) : div(sub(v, y), sub(u, x)), w = sub(sub(mul(l, l), x), u);
 return [str(w), str(sub(mul(l, sub(x, w)), y))];
}
const orders = new Map();
export function order(a, P) { // 0: infinite (a torsion point has order at most 12, by Mazur's theorem)
 if (P === "O") return 1; const key = `${a} ${P}`; if (orders.has(key)) return orders.get(key); if (orders.size > 5000) orders.clear();
 // with a, b in Z/D the point (D²x, D³y) lies on a curve with whole coefficients: whole numbers if P is a torsion point (Nagell and Lutz)
 const [x, y] = P.map(of), b = sub(mul(y, y), mul(x, add(mul(x, x), of(a)))), D = of(a)[1] * b[1], whole = (R) => (D * D) % of(R[0])[1] === 0n; let k = 0;
 for (let n = 1, R = P; n <= 12 && (R === "O" || whole(R)); n++, R = plus(a, R, P)) if (R === "O") { k = n; break; }
 orders.set(key, k); return k;
}
const digits = (x) => { const [p, q = ""] = x.replace("-", "").split("/"); return Math.max(p.length, q.length); };
export function multiples(a, P, most = 100) { // P, 2P, 3P, ... : 12 of a torsion point, else 5 to 24, up to about this many digits
 const k = P === "O" ? 1 : order(a, P), out = [];
 for (let R = P; out.length < (k ? 12 : 24); R = plus(a, R, P)) { if (!k && out.length >= 5 && R !== "O" && digits(R[0]) > most) break; out.push(R); }
 return out;
}

// - all rational points with x = p/q, |p| and q at most H. In y² = N/(D²q⁴) with N = D q (p³D + A p q² + B q³), N must be a square
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a < 0 ? -a : a; };
export const common = (a, b) => { const p = Number(of(a)[1]), q = Number(of(b)[1]); return (p * q) / gcd(p, q); }; // the least D with Da, Db whole
export function root(n) { // the square root of n if n is a square, else null
 if (n < 0n) return null;
 let r = BigInt(Math.floor(Math.sqrt(Number(n))));
 for (;;) { const s = r ? (r + n / r) / 2n : 0n, d = s - r; r = s; if (d >= -1n && d <= 1n) break; }
 for (const s of [r - 1n, r, r + 1n]) if (s >= 0n && s * s === n) return s;
 return null;
}
const searched = new Map();
export function search(a, b, H = 1000) {
 const key = `${a} ${b} ${H}`;
 if (searched.has(key)) return searched.get(key);
 const D = common(a, b), A = value(a) * D, B = value(b) * D, out = [], [a0, b0, d0] = [A, B, D].map((x) => BigInt(Math.round(x)));
 for (let q = 1; q <= H; q++) {
  let r = q; for (const l of [2, 3, 5]) if (D % l === 0) while (r % l === 0) r /= l; // (a prime that isn't in D stands in q an even number of times)
  if (!Number.isInteger(Math.sqrt(r))) continue;
  for (let p = -H; p <= H; p++) {
   const n = (p * p * p * D + (A * p + B * q) * q * q) * D * q;
   if (n < -1e3) continue;
   const s = Math.sqrt(Math.max(0, n)); if (Math.abs(s - Math.round(s)) > 1e-5 || gcd(p, q) !== 1) continue; // (a sieve in floating point: a square always passes)
   const P = BigInt(p), R = BigInt(q), t = root((P ** 3n * d0 + (a0 * P + b0 * R) * R * R) * d0 * R);
   if (t === null) continue;
   const x = str(Q.div([P, 1n], [R, 1n])), y = Q.div([t, 1n], [d0 * R * R, 1n]);
   for (const v of t ? [str(y), str([-y[0], y[1]])] : ["0"]) out.push([x, v]);
  }
 }
 const height = ([x]) => { const [p, q] = of(x); return Math.max(Math.abs(Number(p)), Number(q)); };
 out.sort((P, R) => height(P) - height(R));
 if (searched.size > 40) searched.clear();
 searched.set(key, out);
 return out;
}

// - valuations, and a minimal model by the invariants c4, c6
export const singular = (a, b) => add(mul(big(4), of(a), of(a), of(a)), mul(big(27), of(b), of(b)))[0] === 0n;
export const discriminant = (a, b) => str(mul(big(-16), add(mul(big(4), of(a), of(a), of(a)), mul(big(27), of(b), of(b)))));
export const invariant = (a, b) => str(div(mul(big(6912), of(a), of(a), of(a)), add(mul(big(4), of(a), of(a), of(a)), mul(big(27), of(b), of(b)))));
export function val(x, p) { let [n, d] = of(x), k = 0; const P = BigInt(p); if (!n) return Infinity; while (n % P === 0n) { n /= P; k++; } while (d % P === 0n) { d /= P; k--; } return k; }
const whole = (x) => (x[1] === 1n ? x[0] : null);
export function minimal(a, b) { // { model: a1 a2 a3 a4 a6, w: x = w² (x' + r) }
 let u = 1n; while (of(a)[0] * u ** 4n % of(a)[1] || of(b)[0] * u ** 6n % of(b)[1]) u++;
 const A = whole(mul(of(a), big(u ** 4n))), B = whole(mul(of(b), big(u ** 6n))), c4 = -48n * A, c6 = -864n * B;
 const powers = (n, k) => { const out = []; for (let w = 1n; w ** k <= (n < 0n ? -n : n) || (n === 0n && w < 400n); w++) if (n % w ** k === 0n) out.push(w); return out; };
 const all = (A ? powers(c4, 4n) : powers(c6, 6n)).filter((w) => c4 % w ** 4n === 0n && c6 % w ** 6n === 0n).reverse();
 for (const w of all) { // the largest w for which there is a model in whole numbers
  const e = c4 / w ** 4n, f = c6 / w ** 6n;
  let b2 = ((-f % 12n) + 12n) % 12n; if (b2 > 6n) b2 -= 12n;
  const b4 = div(big(b2 * b2 - e), big(24)), b6 = b4 && div(add(big(-(b2 ** 3n) - f), mul(big(36n * b2), b4)), big(216));
  if (whole(b4) === null || whole(b6) === null) continue;
  const odd = (n) => ((n % 2n) + 2n) % 2n, a1 = odd(b2), a3 = odd(b6[0]), m = [big(a1), div(big(b2 - a1), big(4)), big(a3), div(big(b4[0] - a1 * a3), big(2)), div(big(b6[0] - a3), big(4))];
  if (m.every((x) => whole(x) !== null)) return { model: m.map(str), w: str(div(big(w), big(u))), r: str(div(big(b2), big(12))) };
 }
 throw new Error("no minimal model");
}
export function delta([a1, a2, a3, a4, a6]) { // the discriminant of a long equation
 [a1, a2, a3, a4, a6] = [a1, a2, a3, a4, a6].map(of);
 const b2 = add(mul(a1, a1), mul(big(4), a2)), b4 = add(mul(big(2), a4), mul(a1, a3)), b6 = add(mul(a3, a3), mul(big(4), a6)), b8 = add(mul(a1, a1, a6), mul(big(4), a2, a6), mul(big(-1), a1, a3, a4), mul(a2, a3, a3), mul(big(-1), a4, a4));
 return str(add(mul(big(-1), b2, b2, b8), mul(big(-8), b4, b4, b4), mul(big(-27), b6, b6), mul(big(9), b2, b4, b6)));
}

// - the door: an equation with p in no denominator and, if the curve is smooth over ℚ, minimal at p; and where its points go.
// how: "same" the equation itself; "scaled" x = x'/p^2k, y = y'/p^3k; "minimal" (p = 2, 3) another equation
export function reduction(a, b, p) {
 const P = BigInt(p), mod = (x) => { const [n, d] = of(x); const r = Number((((n % P) * inverse(((d % P) + P) % P, P)) % P + P) % P); return r > p >> 1 ? r - p : r; }; // (from -(p-1)/2 to (p-1)/2)
 const k = Math.max(...[[a, 4], [b, 6]].map(([x, m]) => (val(x, p) === Infinity ? -99 : Math.ceil(-val(x, p) / m)))), flat = singular(a, b);
 let model, to, how = k === 0 || k === -99 ? "same" : "scaled";
 const least = !flat && p < 5 ? minimal(a, b) : null;
 if (least && (how === "scaled" || val(discriminant(a, b), p) !== val(delta(least.model), p))) {
  how = "minimal"; model = least.model;
  const w = of(least.w), r = of(least.r), [a1, , a3] = model.map(of);
  to = ([x, y]) => { const u = sub(div(of(x), mul(w, w)), r); return [str(u), str(sub(div(of(y), mul(w, w, w)), div(add(mul(a1, u), a3), big(2))))]; };
 } else {
  const e = how === "same" ? 0 : flat ? Math.max(0, k) : k, f = (n) => (n >= 0 ? big(P ** BigInt(n)) : [1n, P ** BigInt(-n)]);
  if (!e) how = "same";
  model = ["0", "0", "0", str(mul(of(a), f(4 * e))), str(mul(of(b), f(6 * e)))];
  to = ([x, y]) => [str(mul(of(x), f(2 * e))), str(mul(of(y), f(3 * e)))];
 }
 return { p, how, k: how === "scaled" ? k : 0, model, mod: model.map(mod), to: (R) => (R === "O" ? "O" : to(R)), send: (R) => { if (R === "O") return null; const [x, y] = to(R); return val(x, p) < 0 ? null : [mod(x), mod(y)]; } }; // null is O
}
function inverse(n, p) { let [r, s, u, v] = [p, n, 0n, 1n]; while (s) { const q = r / s; [r, s, u, v] = [s, r - q * s, v, u - q * v]; } return ((u % p) + p) % p; }
