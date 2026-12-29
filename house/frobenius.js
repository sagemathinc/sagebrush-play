// The ring R = End(E over F_p), p good, and Frobenius in it: π^2 - a π + p = 0. Then E(F_p) = R / (1 - π) R as R-modules (Lenstra 1996), for every p here, since π is no integer.
// The orders that contain Z[π] are Z[(π - t) / g] with g | c, c the conductor of Z[π]; (π - t) / g is an endomorphism exactly if π is t on E[g]. That is asked of the division polynomials.
import * as M from "./math.js"; import { tint, COLOUR } from "./rooms.js"; import { signed } from "./words.js";
const mod = M.mod;
const poly = (p) => { // polynomials over F_p, the constant first
 const trim = (a) => { while (a.length && !a.at(-1)) a.pop(); return a; }, inv = (x) => { let r = 1, b = mod(x, p), e = p - 2; for (; e; e >>= 1, b = (b * b) % p) if (e & 1) r = (r * b) % p; return r; };
 const add = (a, b, s = 1) => trim(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => mod((a[i] ?? 0) + s * (b[i] ?? 0), p))), mul = (a, b) => { if (!a.length || !b.length) return []; const r = new Array(a.length + b.length - 1).fill(0); a.forEach((x, i) => b.forEach((y, j) => { r[i + j] = (r[i + j] + x * y) % p; })); return trim(r); };
 const rest = (a, m) => { a = [...a]; const q = inv(m.at(-1)); while (a.length >= m.length) { const k = (a.at(-1) * q) % p, d = a.length - m.length; m.forEach((x, i) => { a[i + d] = mod(a[i + d] - k * x, p); }); trim(a); } return a; };
 const pow = (a, e, m) => { let r = [1]; for (a = rest(a, m); e; e >>= 1, a = rest(mul(a, a), m)) if (e & 1) r = rest(mul(r, a), m); return r; }; return { add, mul, rest, pow, of: (a) => trim(a.map((x) => mod(x, p))) };
};
function scalar(E, p, g, t) { // is π = t on E[g]? (g prime to p, 0 < t < g)
 const [a1, a2, a3, a4, a6] = E.a, b2 = a1 * a1 + 4 * a2, b4 = 2 * a4 + a1 * a3, b6 = a3 * a3 + 4 * a6, b8 = a1 * a1 * a6 + 4 * a2 * a6 - a1 * a3 * a4 + a2 * a3 * a3 - a4 * a4, { add, mul, rest, pow, of } = poly(p), m = (...l) => l.reduce(mul), F = of([b6, 2 * b4, b2, 4]), F2 = mul(F, F);
 const f = [[], [1], [1], of([b8, 3 * b6, 3 * b4, b2, 3]), of([mod(b4, p) * mod(b8, p) - mod(b6, p) ** 2, mod(b2, p) * mod(b8, p) - mod(b4, p) * mod(b6, p), 10 * mod(b8, p), 10 * mod(b6, p), 5 * mod(b4, p), b2, 2])]; // ψ_n = f_n (n odd), (2y + a1 x + a3) f_n (n even)
 for (let n = 5; n <= g + 1; n++) { const k = n >> 1; if (n % 2) { const u = m(f[k + 2], f[k], f[k], f[k]), v = m(f[k - 1], f[k + 1], f[k + 1], f[k + 1]); f[n] = k % 2 ? add(u, mul(F2, v), -1) : add(mul(F2, u), v, -1); } else f[n] = mul(f[k], add(m(f[k + 2], f[k - 1], f[k - 1]), m(f[k - 2], f[k + 1], f[k + 1]), -1)); }
 const at = g === 2 ? F : f[g], sq = m(f[t], f[t], t % 2 ? [1] : F), two = m(f[t - 1], f[t + 1], t % 2 ? F : [1]); return rest(add(mul(pow([0, 1], p, at), sq), add(mul([0, 1], sq), two, -1), -1), at).length === 0; // x(πP) = x(tP) for all P in E[g], so πP = ± tP, one sign for all
}
export function ring(E, p) {
 const a = M.trace(E, p), D = a * a - 4 * p; let c = 1; for (let k = 2; k * k <= -D; k++) if (D % (k * k) === 0 && [0, 1].includes(mod(D / (k * k), 4))) c = k; let g = 1, t = 0;
 for (let k = 2; k <= c; k++) { if (c % k) continue; for (let s = 1; s < k; s++) if ((a - 2 * s) % k === 0 && (s * s - a * s + p) % (k * k) === 0 && scalar(E, p, k, s)) { g = k; t = s; } }
 return { p, a, D, c, g, t, disc: D / (g * g), N: p + 1 - a, trace: (a - 2 * t) / g, norm: (t * t - a * t + p) / (g * g) }; // ρ = (π - t) / g: its trace and norm; R = Z + Z ρ
}
// the N points of R in a cell of (1 - π) R, as [i, j] = i + j ρ, and the cell's sides; all in whole numbers
export function cell(r) {
 const { trace: T, norm: n, g, t, N } = r, mul = ([a, b], [c, d]) => [a * c - b * d * n, a * d + b * c + b * d * T], conj = ([a, b]) => [a + b * T, -b], size = ([a, b]) => a * a + a * b * T + b * b * n, u = [1 - t, -g], v = conj(u); // u = 1 - π
 let x = [1, 0], y = [0, 1]; const dot = (p, q) => mul(p, conj(q)), re2 = (p, q) => { const [a, b] = dot(p, q); return 2 * a + b * T; }; for (;;) { const k = Math.round(re2(y, x) / (2 * size(x))); y = [y[0] - k * x[0], y[1] - k * x[1]]; if (size(y) < size(x)) [x, y] = [y, x]; else break; } if (x[0] * y[1] - x[1] * y[0] < 0) y = y.map((q) => -q); // (a shortest basis of R)
 const s1 = mul(u, x), s2 = mul(u, y), points = [], corner = [[0, 0], s1, s2, [s1[0] + s2[0], s1[1] + s2[1]]], lo = [0, 1].map((k) => Math.min(...corner.map((q) => q[k]))), hi = [0, 1].map((k) => Math.max(...corner.map((q) => q[k])));
 for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) { const w = mul([i, j], v), d = x[0] * y[1] - x[1] * y[0], e = (w[0] * y[1] - w[1] * y[0]) / d, f = (x[0] * w[1] - x[1] * w[0]) / d; if (e >= 0 && e < N && f >= 0 && f < N) points.push([i, j]); } // (i, j) / u = (e x + f y) / N
 const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a)), w = mul(u, [0, 1]); return { x, y, sides: [s1, s2], points, m: [u[0], u[1], w[0], w[1]].reduce(gcd), size };
}
export const plane = (r) => { const im = Math.sqrt(-r.disc) / 2; return ([i, j]) => [i + (j * r.trace) / 2, j * im]; }; // R in C, π with imaginary part > 0

// the picture on a wall of width w and height d, in its plane: R; the N points of a cell of (1 - π) R; the circle of radius √p with 0, 1, π: the sides 1, √p, √N
export function picture(r, w, d) {
 const c = cell(r), to = plane(r), long = to(c.sides[1]), turn = -Math.atan2(long[1], long[0]), cs = Math.cos(turn), sn = Math.sin(turn), spin = ([x, y]) => [x * cs - y * sn, x * sn + y * cs], at0 = (q) => spin(to(q)), pi = [r.t, r.g], corners = [[0, 0], c.sides[0], [c.sides[0][0] + c.sides[1][0], c.sides[0][1] + c.sides[1][1]], c.sides[1]], box = [...corners, [1, 0], pi].map(at0), lo = [0, 1].map((k) => Math.min(...box.map((q) => q[k]))), hi = [0, 1].map((k) => Math.max(...box.map((q) => q[k]))), u = Math.min((w - 1) / (hi[0] - lo[0]), (d - 1) / (hi[1] - lo[1]), 1.5), mid = [0, 1].map((k) => (lo[k] + hi[k]) / 2), place = (q, z = 0.03) => { const [x, y] = at0(q); return [(x - mid[0]) * u, (y - mid[1]) * u, z]; };
 const inside = ([x, y]) => Math.abs(x) < w / 2 && Math.abs(y) < d / 2, col = tint(r.a, r.p), im = Math.sqrt(-r.disc) / 2, far = Math.hypot(w, d) / u + Math.hypot(...mid), J = Math.ceil(far / im), faint = [], sub = [], mine = new Set(c.points.map(String)), near = Math.min(1, im) * u, size = Math.max(0.10, Math.min(0.24, 0.8 * near));
 for (let j = -J; j <= J; j++) for (let i = Math.floor(-far - (j * r.trace) / 2); i <= far - (j * r.trace) / 2; i++) { const p = place([i, j]); if (!inside(p) || mine.has(`${i},${j}`)) continue; const [e, f] = over([i, j], r, c); (e === 0 && f === 0 ? sub : faint).push(p); }
 const o = place([0, 0]), one = place([1, 0], 0.05), P = place(pi, 0.05), R0 = Math.sqrt(r.p) * u, ring_ = []; let run = []; for (let i = 0; i <= 180; i++) { const q = [o[0] + R0 * Math.cos((i * Math.PI) / 90), o[1] + R0 * Math.sin((i * Math.PI) / 90), 0.03]; if (inside(q)) run.push(q); else { if (run.length > 1) ring_.push(run); run = []; } } if (run.length > 1) ring_.push(run);
 return { u, place, count: c.points.length, points: [...faint.map((at) => ({ at, col: [...col, 0.35], size: 0.55 * size })), ...sub.map((at) => ({ at, col: COLOUR.white, size: 1.5 * size })), ...c.points.map((q) => ({ at: place(q, 0.05), col: q[0] || q[1] ? col : COLOUR.white, size: q[0] || q[1] ? 1.5 * size : 2 * size })), { at: P, col: COLOUR.L, size: 2 * size }],
  lines: [{ pts: corners.map((q) => place(q)), closed: true, col: [...COLOUR.white, 1], halo: 0.16, core: 0.014 }, ...ring_.map((pts) => ({ pts, col: [...COLOUR.L, 0.7], halo: 0.10, core: 0.008 })), { pts: [o, one].map((q) => [q[0], q[1], 0.05]), col: [...COLOUR.white, 1], halo: 0.16, core: 0.016 }, { pts: [o, P].map((q) => [q[0], q[1], 0.05]), col: [...COLOUR.L, 1], halo: 0.20, core: 0.020 }, { pts: [one, P], col: [...COLOUR.p, 1], halo: 0.20, core: 0.020 }], names: [["0", o], ["1", one], ["π", P]], col };
}
const over = ([i, j], { trace: T, norm: n, t, g, N }) => { const v = [1 - t - g * T, g], [a, b] = [i * v[0] - j * v[1] * n, i * v[1] + j * v[0] + j * v[1] * T]; return [mod(a, N), mod(b, N)]; }; // (i + j ρ) / (1 - π), its two coordinates times N, mod N: both 0 on (1 - π) R
export const words = (r) => [`π^2${signed(-r.a, "π")}+${r.p}=0,\\quad|1-π|^2=${r.N}`, `E(\\mathbb{F}_{${r.p}})\\cong R/(1-π)R,\\quad[R:\\mathbb{Z}[π]]=${r.g}`];

// the room: who steps on the stone of p has its lattice on the floor
export function lattice({ G, S, curve }) {
 let p = 5, made = null, r = null; const free = () => { made?.forEach((x) => x.item.free()); made = null; r = null; }, stones = () => S.house.objects.filter((o) => o.kind === "stone"), room = () => S.house.room.get("F");
 const pick = (q) => { if (q === p) return; free(); p = q; S.again(); };
 function build() { const F = room(), W = F.x1 - F.x0 - 0.6, D = F.z1 - F.z0 - 0.8, mid = [(F.x0 + F.x1) / 2, F.y1 - 0.03, (F.z0 + F.z1) / 2]; r = ring(curve(), p); const f = picture(r, W, D), put = ([x, y, z]) => [mid[0] + x, mid[1] - z, mid[2] + y], a = S.house.objects.find((o) => o.kind === "frobenius-angles"), x = r.a / (2 * Math.sqrt(p)), R = a.radius, c = a.position, tip = [c[0] + R * x, c[1] + R * Math.sqrt(1 - x * x), c[2] + 0.03], st = stones().find((o) => o.p === p).position;
  made = [{ item: G.lines([...f.lines.map((l) => ({ ...l, pts: l.pts.map(put) })), { pts: [[c[0], c[1], c[2] + 0.03], tip], col: COLOUR.L, halo: 0.10, core: 0.010 }, { pts: Array.from({ length: 32 }, (_, i) => [st[0] + 0.45 * Math.cos((i * Math.PI) / 16), st[1] + 0.45 * Math.sin((i * Math.PI) / 16), st[2] + 0.02]), closed: true, col: COLOUR.L, halo: 0.12, core: 0.014 }]) }, { item: G.points([...f.points.map((q) => ({ ...q, at: put(q.at) })), { at: tip, col: COLOUR.L, size: 0.24 }]) }, { item: S.api.signs(f.names.map(([title, at]) => ({ title, at: put([at[0], at[1] - 0.38, 0.12]), col: [...COLOUR.white, 1], size: 0.42, far: -40 }))) }].map((t) => ({ ...t, dim: 1, room: "F" })); made.picture = f; }
 return { more(seen) { if (!room() || !stones().length) return []; const me = S.hands.me.p, F = room(); if (S.house.inside(me) === F) { const s = stones().find((o) => Math.hypot(o.position[0] - me[0], o.position[1] - me[1]) < 0.5); if (s) pick(s.p); } if (!seen.includes("F")) return []; if (!stones().some((o) => o.p === p)) p = stones()[0].p; if (!made) build(); return made; },
  words: (id) => (id === "F" ? words(ring(curve(), p)) : null), pick, drop: free, get p() { return p; }, get ring() { return r; }, get made() { return made; } };
}
