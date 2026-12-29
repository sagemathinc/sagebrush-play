// E(Q_p) -> E(Q_p)/E_0(Q_p) at a bad p, as a homomorphism to Z/c or (Z/2)^2; exact, in whole numbers. Tate's algorithm gives the coordinates in which each type is read off.
const big = BigInt, mod = (x, m) => ((x % m) + m) % m;
const inv = (a, m) => { let [r, s, u, v] = [mod(a, m), m, 1n, 0n]; while (s) { const k = r / s; [r, s, u, v] = [s, r - k * s, v, u - k * v]; } return mod(u, m); };
const order = (x, p) => { if (x === 0n) return Infinity; let k = 0; while (x % p === 0n) { x /= p; k++; } return k; }, val = ([n, d], p) => (n === 0n ? Infinity : order(n, p) - order(d, p));
const residue = ([n, d], p) => { while (n !== 0n && n % p === 0n && d % p === 0n) { n /= p; d /= p; } return n === 0n ? 0n : mod(n * inv(d, p), p); }; // of a number of value >= 0
// x = x' + r, y = y' + s x' + t
const shift = ([a1, a2, a3, a4, a6], r, s, t) => [a1 + 2n * s, a2 - s * a1 + 3n * r - s * s, a3 + r * a1 + 2n * t, a4 - s * a3 + 2n * r * a2 - (t + r * s) * a1 + 3n * r * r - 2n * s * t, a6 + r * a4 + r * r * a2 + r * r * r - t * a3 - t * t - r * t * a1];
const zeros = (f, p) => { const out = []; for (let x = 0n; x < p; x++) if (mod(f(x), p) === 0n) out.push(x); return out; };

// the node or cusp of the reduction, as whole numbers in [0, p); null if the reduction is smooth
export function singular(E, p) {
 const q = big(p), a = E.a.map((v) => mod(big(v), q)), [a1, a2, a3, a4, a6] = a, P = [];
 if (p === 2 || p === 3) { for (let x = 0n; x < q; x++) for (let y = 0n; y < q; y++) P.push([x, y]); } else { // c4 = 0: the triple root -b2/12; else the double root (18 b6 - b2 b4) / c4
  const b2 = a1 * a1 + 4n * a2, b4 = 2n * a4 + a1 * a3, b6 = a3 * a3 + 4n * a6, c4 = mod(b2 * b2 - 24n * b4, q), x = c4 ? mod((18n * b6 - b2 * b4) * inv(c4, q), q) : mod(-b2 * inv(12n, q), q); P.push([x, mod(-(a1 * x + a3) * inv(2n, q), q)]); }
 return P.find(([x, y]) => [y * y + a1 * x * y + a3 * y - ((x + a2) * x + a4) * x - a6, a1 * y - 3n * x * x - 2n * a2 * x - a4, 2n * y + a1 * x + a3].every((v) => mod(v, q) === 0n)) ?? null;
}
// -> { type, c, group: the orders, element(P) -> its place in the group, index(P) -> the component as rooms.js draws it (0: that of O) }
export function local(E, p) {
 const q = big(p), S = singular(E, p); if (!S) return null; const a0 = E.a.map(big), [b2, b4, b6] = [a0[0] * a0[0] + 4n * a0[1], 2n * a0[3] + a0[0] * a0[2], a0[2] * a0[2] + 4n * a0[4]], c4 = b2 * b2 - 24n * b4, b8 = a0[0] * a0[0] * a0[4] + 4n * a0[1] * a0[4] - a0[0] * a0[2] * a0[3] + a0[1] * a0[2] * a0[2] - a0[3] * a0[3], D = -b2 * b2 * b8 - 8n * b4 * b4 * b4 - 27n * b6 * b6 + 9n * b2 * b4 * b6;
 let [R, s, T] = [S[0], 0n, S[1]], a = shift(a0, R, 0n, T); // where the new origin lies
 const move = (r, u, t) => { a = shift(a, r, u, t); T += s * r + t; R += r; s += u; }, on = ([x, y]) => { const X = [x[0] - R * x[1], x[1]]; return [X, [y[0] * x[1] - T * y[1] * x[1] - s * X[0] * y[1], y[1] * x[1]]]; };
 const smooth = (P) => { if (!P || order(P[0][1], q) > 0) return true; const [X, Y] = on(P); return residue(X, q) !== 0n || residue(Y, q) !== 0n; }, times = (k) => (x) => residue([x[0], x[1] * k], q);
 const done = (type, c, group, els, far) => ({ p, type, c, group, els, index: (P) => (smooth(P) ? 0 : far(...on(P))), element(P) { return els[this.index(P)]; } });
 if (mod(c4, q) !== 0n) { // I_n: lift the node to where both partial derivatives vanish; there y^2 + a1 xy - a2 x^2 = x^3 + a6, and v(a6) = n
  const n = order(D, q), M = q ** big(2 * n + 6); for (let i = 0; i < 2 * n + 8 && (mod(a[2], M) || mod(a[3], M)); i++) { const [a1, a2, a3, a4] = a, d = inv(a1 * a1 + 4n * a2, M), r = mod((2n * -a4 - a1 * a3) * d, M), t = mod((a1 * a4 - 2n * a2 * a3) * d, M); move(r, 0n, t); }
  const tangents = zeros((t) => t * t + a[0] * t - a[1], q), split = tangents.length > 0, c = split ? n : n % 2 ? 1 : 2, els = Array.from({ length: n }, (_, k) => (split ? [k] : k ? (2 * k === n ? [1] : null) : [0]));
  return { ...done(`I${n}`, c, c > 1 ? [c] : [], els, (X, Y) => { const v = val(X, q); return 2 * v >= n ? n / 2 : residue([Y[0] * X[1], Y[1] * X[0]], q) === tangents[0] ? v : n - v; }), n, split, node: [Number(S[0]), Number(S[1])] }; } // (the tangent with the smaller slope says where 1 is)
 const cyc = (n) => Array.from({ length: n }, (_, k) => [k]), at = (list, k) => { const i = list.indexOf(k); if (i < 0) throw new Error(`no component of ${p}`); return i; }, q2 = q * q;
 if (order(a[4], q) < 2) return done("II", 1, [], [[0]], () => 0);
 const B8 = () => a[0] * a[0] * a[4] + 4n * a[1] * a[4] - a[0] * a[2] * a[3] + a[1] * a[2] * a[2] - a[3] * a[3]; if (order(B8(), q) < 3) return done("III", 2, [2], cyc(2), () => 1);
 if (order(a[2] * a[2] + 4n * a[4], q) < 3) { move(0n, p === 2 ? mod(a[1], 2n) : mod(-a[0] * inv(2n, q), q), 0n); const z = zeros((t) => t * t + (a[2] / q) * t - a[4] / q2, q); return done("IV", z.length ? 3 : 1, z.length ? [3] : [], z.length ? cyc(3) : [[0], null, null], (X, Y) => 1 + at(z, times(q)(Y))); }
 if (p === 2) { search: for (const u of [0n, 1n]) for (const t of [0n, 2n]) { const b = shift(a, 0n, u, t); if (b[0] % 2n === 0n && b[1] % 2n === 0n && b[2] % 4n === 0n && b[3] % 4n === 0n && b[4] % 8n === 0n) { move(0n, u, t); break search; } } }
 else { move(0n, mod(-a[0] * inv(2n, q), q), 0n); move(0n, 0n, mod(-a[2] * inv(2n, q2), q2)); }
 const three = () => (t) => t * t * t + (a[1] / q) * t * t + (a[3] / q2) * t + a[4] / (q2 * q), [u, v, w] = [a[1] / q, a[3] / q2, a[4] / (q2 * q)], disc = mod(u * u * v * v - 4n * v * v * v - 4n * u * u * u * w - 27n * w * w + 18n * u * v * w, q), f = three(), z = zeros(f, q);
 if (disc) return done("I0*", 1 + z.length, z.length === 3 ? [2, 2] : z.length ? [2] : [], z.length === 3 ? [[0, 0], [1, 0], [0, 1], [1, 1]] : z.length ? [[0], [1], null, null] : [[0], null, null, null], (X) => 1 + at(z, times(q)(X)));
 const twice = z.find((t) => mod(3n * t * t + 2n * u * t + v, q) === 0n), triple = mod(u + 3n * twice, q) === 0n && mod(v - 3n * twice * twice, q) === 0n; move(q * twice, 0n, 0n);
 if (!triple) { // I_n*
  let m = 1, mx = q2, my = q2; for (;; m++) {
   const c = a[2] / my, e = a[4] / (mx * my), g = a[3] / (q * mx), h = a[1] / q, odd = m % 2 === 1, d = odd ? c * c + 4n * e : g * g - 4n * h * e, roots = zeros(odd ? (t) => t * t + c * t - e : (t) => h * t * t + g * t + e, q);
   if (mod(d, q)) { const full = roots.length > 0, one = mod(-h, q), unit = odd ? times(my) : times(mx); return done(`I${m}*`, full ? 4 : 2, full ? (odd ? [4] : [2, 2]) : [2], full ? (odd ? [[0], [2], [1], [3]] : [[0, 0], [1, 0], [0, 1], [1, 1]]) : [[0], [1], null, null], (X, Y) => (times(q)(X) === one && one ? 1 : 2 + at(roots, unit(odd ? Y : X)))); }
   if (odd) { move(0n, 0n, my * roots[0]); my *= q; } else { move(mx * roots[0], 0n, 0n); mx *= q; } if (m > 400) throw new Error("no end"); } }
 const c = a[2] / q2, e = a[4] / (q2 * q2); if (mod(c * c + 4n * e, q)) { const y = zeros((t) => t * t + c * t - e, q); return done("IV*", y.length ? 3 : 1, y.length ? [3] : [], y.length ? cyc(3) : [[0], null, null], (X, Y) => 1 + at(y, times(q2)(Y))); }
 move(0n, 0n, q2 * zeros((t) => t * t + c * t - e, q)[0]); if (order(a[3], q) < 4) return done("III*", 2, [2], cyc(2), () => 1);
 return order(a[4], q) < 6 ? done("II*", 1, [], [[0]], () => 0) : null; // (null: the equation isn't minimal at p)
}
export const same = (group, u, v, w) => group.every((n, i) => (u[i] + v[i] - w[i]) % n === 0);
