// The curve over R, C and F_p as shapes, each in a cube from -1 to 1. z is up, x to the right, y away.
import * as M from "./math.js";
const { cos, sin, PI, sqrt, log, hypot, max, min, abs, floor, round, ceil } = Math, TAU = 2 * PI;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), dim = (c, a) => [c[0], c[1], c[2], a];
export const COLOUR = Object.fromEntries(Object.entries({ hall: "#b9b4e8", R: "#58f0c8", C: "#6d9cff", Q: "#ffc65c", p: "#ff8f66", L: "#ff72c8", S: "#b08cff", white: "#f6f4ff" }).map(([k, v]) => [k, hex(v)]));
const SCALES = [["#ffc65c", "#ff8a5e", "#ff5f8f", "#d568ff", "#ff8fd0", "#ffd0a0"], ["#58f0c8", "#3ec6ff", "#6d8cff", "#53e6ff"]].map((s) => s.map(hex)); // (the colour is the place in R/Z)
export const shade = (u, c = 0) => { const s = SCALES[c], x = M.mod(u, 1) * s.length, k = floor(x) % s.length; return mix(s[k], s[(k + 1) % s.length], x - floor(x)); };
const add3 = (a, b, s = 1) => a.map((x, i) => x + s * b[i]), scale = (a, s) => a.map((x) => x * s);

// a surface over a grid: f(i, j) -> [place, normal, colour]
function sheet(a, b, f) {
 const rows = [], index = []; for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) { const [p, n, c] = f(i / a, j / b); rows.push(...p, ...n, c[0], c[1], c[2], c[3] ?? 1); }
 for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const k = i * (b + 1) + j; index.push(k, k + 1, k + b + 2, k, k + b + 2, k + b + 1); } return [rows, index];
}
const facets = (tris, col) => { const rows = [], index = []; for (const t of tris) { const u = add3(t[1], t[0], -1), v = add3(t[2], t[0], -1), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...n) || 1; for (const p of t) { index.push(index.length); rows.push(...p, ...scale(n, 1 / l), ...dim(col, col[3] ?? 1)); } } return [rows, index]; };
export function crystal(at, r, col) { const v = [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0]].map((p) => add3(at, p, r * 0.72)), up = add3(at, [0, 0, r]), down = add3(at, [0, 0, -r]), t = []; v.forEach((p, i) => { const q = v[(i + 1) % 4]; t.push([p, q, up], [q, p, down]); }); return { tris: t, edges: [...v.flatMap((p, i) => [[p, v[(i + 1) % 4]], [p, up], [p, down]])].map((pts) => ({ pts, col: dim(col, 0.55), halo: 0.03, core: 0.004 })) }; }

// - E(R), in the plane y = 0 of its room
export function realRoom(E, A) {
 const e = A.roots, X0 = e.at(-1), H = sqrt(3 * e[0] ** 2 + A.A), wide = E.sign > 0 ? max(0.75 * (e[0] - X0), 1.6 * H) : 2.4 * H, X1 = e[0] + wide, Y1 = sqrt((X1 * X1 + A.A) * X1 + A.B), pad = 0.10 * (X1 - X0), sx = 1.72 / (X1 - X0 + pad), sy = 0.84 / Y1, x0 = X0 - pad;
 const to = ([X, Y]) => [-0.86 + (X - x0) * sx, 0, Y * sy], N = 480, lines = [], loops = E.sign > 0 ? [0, 1] : [0], place = (u, o) => (o ? to(A.at(M.mod(u, 1), 1)) : M.mod(u, 1) < 1e-9 ? null : to(A.at(M.mod(u, 1), 0)));
 for (const o of loops) {
  const pts = [], cols = []; for (let k = o ? 0 : 1; k < N; k++) { const p = place(k / N, o); if (abs(p[2]) > 1.02 || p[0] > 1.02) continue; pts.push(p); cols.push(dim(shade(k / N, o), min(1, max(0, (1.02 - abs(p[2])) / 0.22)))); }
  lines.push({ pts, cols, closed: !!o, halo: 0.13, core: 0.010 });
 }
 const axisX = -0.86 - x0 * sx, grey = [0.68, 0.71, 1, 0.22], b = E.a[0] ** 2 + 4 * E.a[1];
 return { lines, axes: [{ pts: [[-0.95, 0, 0], [0.98, 0, 0]], col: grey, halo: 0.012, core: 0.002 }, ...(abs(axisX) < 0.95 ? [{ pts: [[-0.86 + (b / 12 - x0) * sx, 0, -0.95], [-0.86 + (b / 12 - x0) * sx, 0, 0.95]], col: grey, halo: 0.012, core: 0.002 }] : [])], to, place, back: ([x, , z]) => [(x + 0.86) / sx + x0, z / sy] };
}

// - E(C): the lattice on the floor, the torus above it. If ω2/ω1 = it, the torus of revolution has the right angles.
export function complexRoom(E, A, z0 = 0.30) {
 const [w1, [re, im]] = [A.w1, A.w2], t = im / w1, two = E.sign > 0, q = two ? t / sqrt(1 + t * t) : 0.5, R = 0.80 / (1 + q), r = R * q, k = 0.62 / max(w1 + re, im), floor_ = -0.80;
 const plane = (u, v) => [(u * w1 + v * re - (w1 + re) / 2) * k, (v * im - im / 2) * k, floor_];
 const angle = (v) => { if (!two) return TAU * v; const a = TAU * (v - round(v)); return abs(abs(a) - PI) < 1e-12 ? PI : 2 * Math.atan(sqrt((R + r) / (R - r)) * Math.tan(a / 2)); };
 const on = (u, v, d = 0) => { const f = TAU * u - PI / 2, a = angle(v), s = R + (r + d) * cos(a); return [s * cos(f), s * sin(f), z0 + (r + d) * sin(a)]; };
 const normal = (u, v) => { const f = TAU * u - PI / 2, a = angle(v); return [cos(a) * cos(f), cos(a) * sin(f), sin(a)]; };
 const col = COLOUR.C, lines = [], points = [];
 for (let m = -9; m <= 9; m++) for (let n = -9; n <= 9; n++) { const p = plane(m, n), d = hypot(p[0], p[1]); if (d > 1.3) continue; const a = max(0.06, 1 - d / 1.25); points.push({ at: p, col: dim(COLOUR.white, a), size: 0.055 });
  for (const [du, dv, c] of [[1, 0, shade], [0, 1, null]]) lines.push({ pts: [p, plane(m + du, n + dv)], col: dim(col, 0.22 * a), halo: 0.02, core: 0.003 });
  if (hypot(...plane(m + 0.5, n)) > 1.45) continue;
  for (const o of two ? [0, 1] : [0]) lines.push({ pts: Array.from({ length: 13 }, (_, i) => plane(m + i / 12, n + o / 2)), cols: Array.from({ length: 13 }, (_, i) => dim(shade(i / 12, o), m || n ? 0.30 * a : 1)), halo: m || n ? 0.04 : 0.09, core: m || n ? 0.004 : 0.008 });
 }
 for (const [a, b] of [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 1], [1, 1]]]) lines.push({ pts: [plane(...a), plane(...b)], col: dim(COLOUR.white, 0.6), halo: 0.04, core: 0.005 });
 for (const o of two ? [0, 1] : [0]) lines.push({ pts: Array.from({ length: 160 }, (_, i) => on(i / 160, o / 2, 0.004)), cols: Array.from({ length: 160 }, (_, i) => shade(i / 160, o)), closed: true, halo: 0.11, core: 0.011, real: true });
 lines.push({ pts: Array.from({ length: 80 }, (_, i) => on(0, i / 80, 0.003)), col: dim(COLOUR.white, 0.45), closed: true, halo: 0.03, core: 0.004 });
 const cell = facets([[plane(0, 0), plane(1, 0), plane(1, 1)], [plane(0, 0), plane(1, 1), plane(0, 1)]].map((x) => x), dim(col, 1.6));
 return { lines, points, glass: [sheet(144, 64, (u, v) => [on(u, v), normal(u, v), dim(col, 0.95)]), cell], on, plane };
}

// - the room of a prime: E over F_p, and with it E(Q_p)
export const tint = (ap, p) => { const x = ap / (2 * sqrt(p)); return x < 0 ? mix([0.72, 0.50, 1], [0.24, 0.66, 1], min(1, -1.25 * x)) : mix([0.72, 0.50, 1], [1, 0.58, 0.26], min(1, 1.25 * x)); }; // (the colour is a_p / 2 sqrt p)
export function good(E, F, ap) {
 const { p, m, n } = F, s = m === 1 ? max(1, round(sqrt(n / 2.4))) : 0, R = 0.60, r = 0.37, on = (a, b, d = 0) => { const f = TAU * a - PI / 2, t = TAU * b + PI / 2, q = R + (r + d) * cos(t); return [q * cos(f), q * sin(f), (r + d) * sin(t)]; };
 const spot = ([i, j]) => [j / n, i / m + (j * s) / n], col = tint(ap, p);
 const normal = (a, b) => { const f = TAU * a - PI / 2, t = TAU * b + PI / 2; return [cos(t) * cos(f), cos(t) * sin(f), sin(t)]; };
 return { on, normal, spot, col, glass: [sheet(112, 48, (a, b) => [on(a, b), normal(a, b), dim(col, 0.8)])], places: Array.from({ length: m * n }, (_, k) => spot([floor(k / n), k % n])) };
}
// bad, type I_n: n spheres, each meeting the next; the tangents at the meeting points over F_p if split, else exchanged by Frobenius
export function bad(b, fine = 1) {
 if (!/^I\d+$/.test(b[1])) return additive(b, fine);
 const [p, type, c, a] = b;
 const n = +type.slice(1), R = 0.60, r = min(0.30, 1.5 * R / n + 0.06), wall = (f) => r * abs(sin(n * (f + PI / 2) / 2 + PI / 2)), split = a === 1, rational = (k) => split || k === 0 || 2 * k === n, col = COLOUR.p, off = [0.42, 0.40, 0.62];
 const on = (f, t, d = 0) => { const q = R + (wall(f) + d) * cos(t); return [q * cos(f), q * sin(f), (wall(f) + d) * sin(t)]; }, comp = (f) => M.mod(round(((f + PI / 2) / TAU) * n), n), glass = [], lines = [];
 for (let k = 0; k < n; k++) glass.push(sheet(ceil(fine * (n > 4 ? 40 : 96)), ceil(fine * 40), (u, v) => { const f = -PI / 2 + ((k - 0.5 + u) / n) * TAU, t = TAU * v, e = 1e-3, P = on(f, t), Q = on(min(f, -PI / 2 + ((k + 0.5) / n) * TAU - e) + e / 2, t), S = on(min(f, -PI / 2 + ((k + 0.5) / n) * TAU - e) - e / 2, t), T = add3(Q, S, -1), W = [-cos(f) * sin(t), -sin(f) * sin(t), cos(t)], N = [T[1] * W[2] - T[2] * W[1], T[2] * W[0] - T[0] * W[2], T[0] * W[1] - T[1] * W[0]], l = hypot(...N) || 1; return [P, scale(N, 1 / l), rational(k) ? dim(k ? mix(col, COLOUR.Q, 0.35) : col, 1.15) : dim(off, 0.5)]; }));
 const N = p - a, rings = []; // smooth points over F_p on each component that Frobenius keeps
 for (let k = 0; k < n; k++) if (rational(k)) rings.push(Array.from({ length: min(N, 200) }, (_, j) => { const f = -PI / 2 + (k / n) * TAU, t = TAU * j / min(N, 200); return { at: on(f, t, 0.004), n: [cos(t) * cos(f), cos(t) * sin(f), sin(t)] }; }));
 const nodes = n === 1 ? [on(PI / 2, 0)] : Array.from({ length: n }, (_, k) => on(-PI / 2 + ((k + 0.5) / n) * TAU, 0));
 const place = (k, t, d = 0) => on(-PI / 2 + (k / n) * TAU, t, d), beside = Array.from({ length: n }, (_, k) => { const f = -PI / 2 + (k / n) * TAU; return [(R + 0.06) * cos(f), (R + 0.06) * sin(f), -r - 0.13]; }); // (where a component's name stands)
 return { n, N, split, many: N * rings.length > 60, glass, lines, rings, nodes, on, col, comp, place, beside, times: null };
}
// additive: the components as spheres, each as large as its multiplicity; they meet where the spheres touch. II has a cusp, IV three tangents at one point.
export const TREE = (type) => { // [x, z, multiplicity], and which meet; first the component of O, then the others of multiplicity 1
 const star = /^I(\d+)\*$/.exec(type);
 if (star) { const n = +star[1], ends = [[-1, 0.62], [-1, -0.62], [1, 0.62], [1, -0.62]], mid = Array.from({ length: n + 1 }, (_, i) => [n ? -0.5 + i / n : 0, 0, 2]); return { at: [...ends.map(([x, z]) => [n ? x : 0.62 * x, z, 1]), ...mid], meet: [[0, 4], [1, 4], [2, 4 + n], [3, 4 + n], ...Array.from({ length: n }, (_, i) => [4 + i, 5 + i])], line: n }; }
 if (type === "IV*") return { at: [0, 1, 2].map((k) => [sin(TAU * k / 3), cos(TAU * k / 3), 1]).concat([0, 1, 2].map((k) => [0.55 * sin(TAU * k / 3), 0.55 * cos(TAU * k / 3), 2]), [[0, 0, 3]]), meet: [[0, 3], [1, 4], [2, 5], [3, 6], [4, 6], [5, 6]] };
 if (type === "III*") return { at: [[-1, 0, 1], [1, 0, 1], [-0.70, 0, 2], [-0.38, 0, 3], [0, 0, 4], [0.38, 0, 3], [0.70, 0, 2], [0, 0.42, 2]], meet: [[0, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 1], [4, 7]] };
 if (type === "II*") return { at: [[-1, 0, 1], [-0.80, 0, 2], [-0.55, 0, 3], [-0.25, 0, 4], [0.10, 0, 5], [0.48, 0, 6], [0.80, 0, 4], [1, 0, 2], [0.48, 0.38, 3]], meet: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [5, 8]] };
 if (type === "III") return { at: [[-0.42, 0, 1], [0.42, 0, 1]], meet: [[0, 1]] };
 return { at: [[0, 0, 1]], meet: [] }; // II
};
function additive([p, type, c], fine) {
 const N = p, m = min(N, 200), glass = [], lines = [], rings = [], ways = [], beside = [], nodes = [], col = COLOUR.p, off = [0.42, 0.40, 0.62], bright = (k) => dim(k ? mix(col, COLOUR.Q, 0.35) : col, 1.15);
 const ball = (o, [sx, , sz], colour) => sheet(ceil(24 * fine), ceil(32 * fine), (u, v) => { const t = PI * u, f = TAU * v, n = [sin(t) * cos(f), sin(t) * sin(f), cos(t)], k = [n[0] / sx, n[1] / sx, n[2] / sz], l = hypot(...k) || 1; return [[o[0] + sx * n[0], o[1] + sx * n[1], o[2] + sz * n[2]], scale(k, 1 / l), colour]; });
 const drop = (o, w, len, wide, power, colour) => { const s = [-w[1], w[0]], at = (u, t) => { const z = len * u, q = wide * u ** power * sqrt(max(0, 1 - u)) * 2.2; return [o[0] + w[0] * z + s[0] * q * cos(t), q * sin(t), o[2] + w[1] * z + s[1] * q * cos(t)]; }; return { at, glass: sheet(ceil(40 * fine), ceil(28 * fine), (u, v) => { const t = TAU * v, e = 1e-3, a = max(e, min(1 - e, u)), P = at(u, t), T = add3(at(a + e / 2, t), at(a - e / 2, t), -1), W = add3(at(a, t + e), at(a, t - e), -1), n = [T[1] * W[2] - T[2] * W[1], T[2] * W[0] - T[0] * W[2], T[0] * W[1] - T[1] * W[0]], l = hypot(...n) || 1; return [P, scale(n, 1 / l), colour]; }) }; };
 const ring = (f, k) => { ways[k] = f; rings.push(Array.from({ length: m }, (_, j) => { const [at, n] = f(TAU * j / m); return { at, n }; })); };
 if (type === "II" || type === "IV") {
  const count = type === "II" ? 1 : 3, o = [0, 0, type === "II" ? -0.62 : 0];
  for (let k = 0; k < count; k++) { const f = PI / 2 - TAU * k / 3, w = [cos(f), sin(f)], len = count === 1 ? 1.25 : 0.78, d = drop(o, w, len, count === 1 ? 0.42 : 0.26, count === 1 ? 1.5 : 1, k === 0 || c === count ? bright(k) : dim(off, 0.5)); glass.push(d.glass); if (k === 0 || c === count) ring((t) => { const P = d.at(0.62, t), C = d.at(0.62, 0), D = d.at(0.62, PI), M_ = scale(add3(C, D), 0.5), n = add3(P, M_, -1), l = hypot(...n) || 1; return [P, scale(n, 1 / l)]; }, k); beside.push(k ? [o[0] + w[0] * (len + 0.09), 0, o[2] + w[1] * (len + 0.09)] : [o[0] + 0.2, 0, o[2] + 0.72 * len]); }
  nodes.push(o);
 } else {
  const { at, meet, line } = TREE(type), q = type === "III" ? 0.42 : /\d/.test(type) && line > 4 ? min(0.13, 0.42 / line) : 0.10, k = type === "III" ? 1 : 0.76, place = at.map(([x, z]) => [x * k, 0, z * k]), size = at.map(([, , mult]) => (type === "III" ? 0.42 : line > 4 ? q : 0.062 + 0.021 * mult));
  at.forEach(([, , mult], i) => { const kept = mult === 1 && (i === 0 || c >= 4 || (c === 3 && i < 3) || (c === 2 && i === 1)); glass.push(ball(place[i], [size[i], size[i], size[i]], kept ? bright(i) : mult === 1 ? dim(off, 0.5) : dim(mix(off, COLOUR.C, 0.35), 0.75))); if (kept) ring((t) => { const n = type === "III" ? [0, cos(t), sin(t)] : [cos(t), sin(t), 0]; return [add3(place[i], n, size[i] * 1.01), n]; }, i); const [x, , z] = place[i], l = hypot(x, z) || 1, q_ = size[i] + 0.11; beside.push(mult > 1 ? place[i] : type === "III" ? [x, 0, z + size[i] + 0.12] : abs(x) < 1e-9 && z > 0 ? [q_, 0, z] : [x + (x / l) * q_, 0, z + (z / l) * q_]); });
  for (const [a, b] of meet) { const v = add3(place[b], place[a], -1), l = hypot(...v), A = add3(place[a], v, size[a] / l), B = add3(place[b], v, -size[b] / l); if (type === "III") nodes.push(A); else if (l > size[a] + size[b] + 1e-6) lines.push({ pts: [A, B], col: dim(COLOUR.white, 0.4), halo: 0.02, core: 0.003 }); else nodes.push(scale(add3(A, B), 0.5)); }
 }
 return { n: type === "II" ? 1 : type === "IV" ? 3 : TREE(type).at.length, N, split: false, many: N * rings.length > 60, glass, lines, rings, nodes, col, place: (k, t, d = 0) => { const [P, n] = ways[k](t); return add3(P, n, d); }, beside, times: type === "II" || type === "IV" ? null : TREE(type).at.map((x) => x[2]), upright: true };
}
export function quartic(g) { // the loops of y^2 = g(x), g with leading coefficient < 0 (g[0] the constant)
 const f = (x) => (((g[4] * x + g[3]) * x + g[2]) * x + g[1]) * x + g[0], roots = []; const B = 1 + max(...g.slice(0, 4).map(abs)) / abs(g[4]), S = 200000, h = 2 * B / S; let u = f(-B);
 for (let i = 1; i <= S; i++) { const x = -B + i * h, v = f(x); if (u < 0 !== v < 0) { let lo = x - h, hi = x; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (f(m) < 0 === f(lo) < 0) lo = m; else hi = m; } roots.push((lo + hi) / 2); } u = v; }
 const out = []; for (let i = 0; i + 1 < roots.length; i += 2) { const [a, b] = [roots[i], roots[i + 1]], n = 120; out.push(Array.from({ length: 2 * n }, (_, k) => { const t = (PI * k) / n, x = (a + b) / 2 - ((b - a) / 2) * cos(t); return [x, Math.sign(sin(t)) * sqrt(max(0, f(x)))]; })); } return out;
}
