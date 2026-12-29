// Mathematics of one curve E. Whole numbers are exact (BigInt where they grow); doubles are for the picture and say "≈" when shown.
export const mod = (x, p) => ((x % p) + p) % p;
const agm = (x, y) => { for (let i = 0; i < 60 && Math.abs(x - y) > 1e-15 * x; i++) [x, y] = [(x + y) / 2, Math.sqrt(x * y)]; return (x + y) / 2; };
export const sieve = (n) => { const no = new Uint8Array(n + 1), out = []; for (let i = 2; i <= n; i++) { if (no[i]) continue; out.push(i); for (let j = i * i; j <= n; j += i) no[j] = 1; } return out; };

// - the real points: X = x + b2/12, Y = y + (a1 x + a3)/2, Y^2 = X^3 + A X + B, and X = P(z), 2Y = P'(z)
function jacobi(u, m1) { // sn, cn, dn for the parameter 1 - m1
 const as = [1], cs = [Math.sqrt(1 - m1)]; let b = Math.sqrt(m1), n = 0;
 while (cs[n] > 1e-15 * as[n] && n < 40) { const a = as[n]; as.push((a + b) / 2); cs.push((a - b) / 2); b = Math.sqrt(a * b); n++; }
 let phi = 2 ** n * as[n] * u;
 for (; n > 0; n--) phi = (phi + Math.asin(Math.max(-1, Math.min(1, (cs[n] * Math.sin(phi)) / as[n])))) / 2;
 const s = Math.sin(phi); return [s, Math.cos(phi), Math.sqrt(m1 + (1 - m1) * (1 - s * s))];
}
export function analytic(E) {
 const [a1, a2, a3] = E.a, A = -E.c4 / 48, B = -E.c6 / 864, b2 = a1 * a1 + 4 * a2, f = (x) => (x * x + A) * x + B, polish = (x) => { for (let i = 0; i < 6; i++) x -= f(x) / (3 * x * x + A); return x; };
 let at, roots, w1, w2;
 if (E.sign > 0) {
  const r = 2 * Math.sqrt(-A / 3), t = Math.acos(Math.max(-1, Math.min(1, (3 * B) / (A * r)))) / 3, [e1, e2, e3] = [0, 1, 2].map((k) => polish(r * Math.cos(t - (2 * Math.PI * k) / 3))).sort((x, y) => y - x), g = e1 - e3, q = Math.sqrt(g), m1 = (e1 - e2) / g;
  roots = [e1, e2, e3]; w1 = Math.PI / agm(q, Math.sqrt(e1 - e2)); w2 = [0, Math.PI / agm(q, Math.sqrt(e2 - e3))];
  at = (z, oval) => { const [s, c, d] = jacobi(z * q, m1); return oval ? [e3 + (e2 - e3) * s * s, (e2 - e3) * q * s * c * d] : [e3 + g / (s * s), (-g * q * c * d) / s ** 3]; };
 } else {
  const d = Math.sqrt((B * B) / 4 + A ** 3 / 27), u = Math.cbrt(-B / 2 - (B < 0 ? -d : d)), e = polish(u - A / (3 * u)), H = Math.sqrt(3 * e * e + A), q = Math.sqrt(H);
  roots = [e]; w1 = (2 * Math.PI) / agm(2 * q, Math.sqrt(2 * H + 3 * e)); w2 = [w1 / 2, Math.PI / agm(2 * q, Math.sqrt(2 * H - 3 * e))];
  at = (z) => { const [s, c, k] = jacobi(2 * q * z, 0.5 + (0.75 * e) / H); return [e + (H * (1 + c)) / (1 - c), (-2 * H * q * s * k) / (1 - c) ** 2]; };
 }
 const short = ([x, y]) => [x + b2 / 12, y + (a1 * x + a3) / 2], long = ([X, Y]) => { const x = X - b2 / 12; return [x, Y - (a1 * x + a3) / 2]; };
 function log(P) { // (z / w1 in [0, 1), 0 or 1 for the component) of a real point; null is O
  if (!P) return [0, 0];
  const [X, Y] = short(P), oval = E.sign > 0 && X < (roots[0] + roots[1]) / 2 ? 1 : 0; let lo = 1e-9, hi = 0.5; // X falls (on the oval: grows) from z = 0 to w1/2
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if ((at(m * w1, oval)[0] > X) === !oval) lo = m; else hi = m; }
  const z = (lo + hi) / 2, y = at(z * w1, oval)[1]; return [Math.abs(Y) < 1e-12 ? z : (y > 0) === (Y > 0) ? z : 1 - z, oval];
 }
 return { A, B, roots, w1, w2, at: (u, oval) => at(u * w1, oval), short, long, log };
}

// - points over Q: a point is null (O) or [X, Y, d] with x = X/d^2, y = Y/d^3 in lowest terms
const big = (v) => BigInt(v), abs = (x) => (x < 0n ? -x : x), gcd = (x, y) => { x = abs(x); y = abs(y); while (y) [x, y] = [y, x % y]; return x; };
const root = (n) => { if (n < 2n) return n; let x = 1n << BigInt((n.toString(2).length >> 1) + 1); for (;;) { const y = (x + n / x) >> 1n; if (y >= x) return x; x = y; } };
const frac = (s) => { const [n, d = "1"] = s.split("/"); return [big(n), big(d)]; }, low = ([n, d]) => { const g = gcd(n, d) || 1n; return d < 0n ? [-n / g, -d / g] : [n / g, d / g]; };
const plus = ([a, b], [c, d]) => low([a * d + c * b, b * d]), times = ([a, b], [c, d]) => low([a * c, b * d]), minus = ([a, b]) => [-a, b], over = (p, [c, d]) => times(p, [d, c]), whole = (n) => [big(n), 1n];
export const point = ([x, y]) => [frac(x), frac(y)];
export function law(E) {
 const [a1, a2, a3, a4] = E.a.map(whole), same = ([a, b], [c, d]) => a === c && b === d;
 const neg = (P) => P && [P[0], minus(plus(P[1], plus(times(a1, P[0]), a3)))];
 function add(P, Q) {
  if (!P) return Q; if (!Q) return P;
  const [x, y] = P, [u, v] = Q; let l;
  if (same(x, u)) { if (!same(y, v) || same(y, neg(P)[1])) return null; l = over(plus(plus(times(whole(3), times(x, x)), times(whole(2), times(a2, x))), plus(a4, minus(times(a1, y)))), plus(plus(y, y), plus(times(a1, x), a3))); }
  else l = over(plus(v, minus(y)), plus(u, minus(x)));
  const s = plus(plus(plus(times(l, l), times(a1, l)), minus(a2)), minus(plus(x, u))), t = plus(times(l, plus(x, minus(s))), minus(y)); // (t = -y3 - a1 x3 - a3)
  return [s, plus(t, minus(plus(times(a1, s), a3)))];
 }
 const mul = (n, P) => { if (n < 0) return mul(-n, neg(P)); let R = null; for (; n; n >>= 1, P = add(P, P)) if (n & 1) R = add(R, P); return R; };
 return { add, neg, mul };
}
export const real = (P) => P && P.map(([n, d]) => { const k = Math.max(0, String(abs(d)).length - 300, String(abs(n)).length - 300), t = 10n ** BigInt(k); return Number(n / t) / Number(d / t); });
export const naive = (P) => { if (!P) return 0; const [n, d] = P[0], m = String(abs(n) > d ? abs(n) : d), h = m.slice(0, 15); return Math.log(Number(h)) + (m.length - h.length) * Math.LN10; }; // log max(|n|, d), x = n/d

// - modulo p
export function trace(E, p) { // a_p = p + 1 - #E(F_p) of the reduced equation, by its x (p > 2: squares; p = 2: all pairs)
 const [a1, a2, a3, a4, a6] = E.a.map((v) => mod(v, p)); let n = 1;
 if (p === 2) { for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) if (mod(y * y + a1 * x * y + a3 * y - x * x * x - a2 * x * x - a4 * x - a6, 2) === 0) n++; return p + 1 - n; }
 const square = new Int8Array(p).fill(-1); for (let i = 1; i < p; i++) square[(i * i) % p] = 1; square[0] = 0;
 const b2 = mod(a1 * a1 + 4 * a2, p), b4 = mod(2 * a4 + a1 * a3, p), b6 = mod(a3 * a3 + 4 * a6, p); let s = 0;
 for (let x = 0; x < p; x++) s += square[mod(mod(mod(4 * x + b2, p) * x + 2 * b4, p) * x + b6, p)];
 return -s;
}
export function finite(E, p) { // E(F_p), p good: its points with their places (i, j) in Z/m x Z/n
 const [a1, a2, a3, a4, a6] = E.a.map((v) => mod(v, p)), inv = (x) => { let r = 1, b = mod(x, p), e = p - 2; for (; e; e >>= 1, b = (b * b) % p) if (e & 1) r = (r * b) % p; return r; };
 const key = (P) => (P ? P[0] * p + P[1] : -1), neg = (P) => P && [P[0], mod(-P[1] - a1 * P[0] - a3, p)];
 const add = (P, Q) => {
  if (!P) return Q; if (!Q) return P; const [x, y] = P, [u, v] = Q; let l;
  if (x === u) { if (mod(y + v + a1 * x + a3, p) === 0) return null; l = mod(mod(3 * x * x + 2 * a2 * x + a4 - a1 * y, p) * inv(2 * y + a1 * x + a3), p); } else l = mod(mod(v - y, p) * inv(u - x), p);
  const s = mod(l * l + a1 * l - a2 - x - u, p); return neg([s, mod(l * (s - x) + y, p)]);
 };
 const all = [null]; for (let x = 0; x < p; x++) for (let y = 0; y < p; y++) if (mod(mod(y * y + a1 * x * y + a3 * y, p) - mod(mod(x * x + a2 * x + a4, p) * x + a6, p), p) === 0) all.push([x, y]);
 const span = (P) => { const s = [null]; for (let Q = P; Q; Q = add(Q, P)) s.push(Q); return s; };
 let best = [null]; for (const P of all) { const s = span(P); if (s.length > best.length) best = s; if (s.length === all.length) break; }
 const n = best.length, m = all.length / n, place = new Map();
 if (m === 1) best.forEach((P, j) => place.set(key(P), [0, j]));
 else for (const Q of all) { // a Q of order m that meets the span of the first only in O
  const s = span(Q); if (s.length !== m) continue; const old = new Set(best.map(key)); if (s.slice(1).some((R) => old.has(key(R)))) continue;
  s.forEach((R, i) => best.forEach((P, j) => place.set(key(add(R, P)), [i, j]))); break;
 }
 const reduce = (P) => { if (!P) return null; const [[a, b], [c, d]] = P, q = big(p), res = (x) => Number(((x % q) + q) % q); return b % q === 0n ? null : [(res(a) * inv(res(b))) % p, (res(c) * inv(res(d))) % p]; };
 return { p, m, n, order: all.length, all, place: (P) => place.get(key(P)), reduce };
}

// - L(E, s): the integral of f along the imaginary axis, by the trapezoidal rule (it converges faster than any power here)
const TAU = 2 * Math.PI, LAN = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
export const cmul = ([a, b], [c, d]) => [a * c - b * d, a * d + b * c], cdiv = ([a, b], [c, d]) => { const n = c * c + d * d; return [(a * c + b * d) / n, (b * c - a * d) / n]; }, cexp = ([a, b]) => { const e = Math.exp(a); return [e * Math.cos(b), e * Math.sin(b)]; };
const clog = ([a, b]) => [Math.log(Math.hypot(a, b)), Math.atan2(b, a)];
const gamma = ([a, b]) => { const z = [a - 1, b]; let x = [0.99999999999980993, 0]; LAN.forEach((c, i) => { const d = cdiv([c, 0], [z[0] + i + 1, z[1]]); x = [x[0] + d[0], x[1] + d[1]]; }); const t = [z[0] + 7.5, z[1]], e = cmul([z[0] + 0.5, z[1]], clog(t)); return cmul(cmul([Math.sqrt(TAU), 0], cexp([e[0] - t[0], e[1] - t[1]])), x); };
const made = new WeakMap(); export function lfunction(E) { if (!made.has(E)) made.set(E, series(E)); return made.get(E); }
function series(E) {
 const N = E.N.reduce((n, [p, e]) => n * p ** e, 1); if (N > 5e7) return null; const q = TAU / Math.sqrt(N), D = N < 4e6 ? 42 : 26, M = Math.ceil(D / q), primes = sieve(Math.max(M, 100)), bad = new Map(E.bad.map(([p, , , a]) => [p, a])), ap = new Map(primes.map((p) => [p, bad.has(p) ? bad.get(p) : trace(E, p)])), an = new Float64Array(M + 1).fill(1);
 for (const [p, a] of ap) for (let k = 1, pk = p, x = 1, y = a; pk <= M; k++, pk *= p) { for (let n = pk; n <= M; n += pk) if ((n / pk) % p) an[n] *= y; [x, y] = [y, a * y - (bad.has(p) ? 0 : p) * x]; }
 const h = 0.1, nodes = []; for (let k = 0; ; k++) { const y = Math.exp(k * h); if (q * y > D) break; let s = 0; for (let n = 1; n <= M && q * n * y < D; n++) s += an[n] * Math.exp(-q * n * y); nodes.push([k * h, s]); }
 const whole = ([s, t]) => { let a = 0, b = 0; for (const [u, f] of nodes) { const c = Math.cos(t * u), d = Math.sin(t * u), e = Math.exp(s * u), g = E.w * Math.exp((2 - s) * u), k = u ? f * h : (f * h) / 2; a += k * (e + g) * c; b += k * (e - g) * d; } return [a, b]; }; // Lambda(s), Lambda(s) = w Lambda(2 - s)
 const factor = (s) => cmul(gamma(s), cexp([-s[0] * Math.log(q), -s[1] * Math.log(q)])); // N^(s/2) (2 pi)^(-s) Gamma(s)
 const at = (s) => cdiv(whole(s), factor(s)), z = (t) => { const v = whole([1, t]); return (E.w > 0 ? v[0] : v[1]) / Math.hypot(...factor([1, t])); };
 const euler = (s, X) => { let l = [0, 0]; for (const [p, a] of ap) { if (p > X) break; const u = cexp([-s[0] * Math.log(p), -s[1] * Math.log(p)]), v = cmul(u, u), e = bad.has(p) ? 0 : p, g = clog([1 - a * u[0] + e * v[0], -a * u[1] + e * v[1]]); l = [l[0] - g[0], l[1] - g[1]]; } return cexp(l); };
 function zeros(T) { const out = [], step = 0.01; for (let t = 0.05; t < T; t += step) if (z(t) * z(t + step) < 0) { let lo = t, hi = t + step; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (z(lo) * z(m) <= 0) hi = m; else lo = m; } out.push((lo + hi) / 2); } return out; }
 return { N, ap, an, at, z, euler, zeros, last: primes.filter((p) => p < 100).at(-1) };
}
