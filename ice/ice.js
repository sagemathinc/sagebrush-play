// The world of the ice: its law, its knobs and what is known of it (no drawing). Runs in node too.
import { equal } from "./objects.js";
import { world } from "./world.js";
import { halfar, start, step, volume, FIRST } from "./solver.js";

export const LAST = 20000, EVERY = 100, POWERS = [1, 2, 3, 4], SOFT = ["1/5", "1/2", "1", "2", "5"], GRIDS = ["100", "50", "25", "25/2"];
export const plain = (q) => { const [a, b = 1] = q.split("/"); return a / b; };
// the equation as an object, with exact numbers (metres, years)
const SLOPE = { 1: "", 2: "*sqrt(h_x^2+h_y^2)", 3: "*(h_x^2+h_y^2)", 4: "*(h_x^2+h_y^2)^(3/2)" };
function law(n, times) {
 const [a, b = "1"] = times.split("/"), e = 5 * (3 - n) - 16 - n, up = 2n * BigInt(a) * 89271n ** BigInt(n), down = BigInt(b) * BigInt(n + 2) * 10n ** BigInt(-e);
 const flow = `G*h^${n + 2}${SLOPE[n]}`, zero = [["value", "0"], ["value", "0"]], q = `(sqrt(x^2+y^2)/R)^(${n + 1}/${n})`;
 return { kind: "pde", box: { x: ["-2000000", "2000000"], y: ["-2000000", "2000000"] }, until: String(LAST), constants: { G: `${up}/${down}`, H: String(FIRST.height), R: String(FIRST.radius) },
  unknowns: { h: { eq: ["h_t", `dx(${flow}*h_x)+dy(${flow}*h_y)`], start: [`H*((1-${q}+abs(1-${q}))/2)^(${n}/${2 * n + 1})`], edge: { x: zero, y: zero } } } };
}
const LAWS = POWERS.flatMap((n) => SOFT.map((times) => ({ n, times, object: law(n, times) }))), found = new WeakMap();
export function which(o) { if (!found.has(o)) found.set(o, LAWS.find((l) => equal(l.object, o) === true) ?? null); return found.get(o); }
export const lawOf = (n, times) => LAWS.find((l) => l.n === n && l.times === times).object;
export const exactOf = (s) => { const { n, times } = which(s.object); return halfar(n, plain(times)); };

// - a run: the thickness every 100 years, computed piece by piece
const runs = new Map();
export function run(s) {
 const { n, times } = which(s.object), { grid, courant, rule } = s.knobs, key = [n, times, grid, courant, rule].join();
 if (!runs.has(key)) {
  const dx = 1000 * plain(grid), ice = start({ n, times: plain(times), dx, courant: plain(courant), fixed: rule === "fixed", reach: halfar(n, plain(times)).margin(LAST) * 1.12 });
  if (runs.size > 5) runs.delete(runs.keys().next().value);
  runs.set(key, { ice, dx, m: ice.m, w: ice.w, first: volume(ice), frames: [{ H: ice.H.slice(), time: 0, steps: 0, clipped: 0 }], broken: null });
 }
 return runs.get(key);
}
const frameOf = (r) => ({ H: r.ice.H.slice(), time: r.ice.time, steps: r.ice.steps, clipped: r.ice.clipped });
export function advance(r, until) { // until() says when to pause; -> is there more to do?
 while (!r.broken && r.frames.length <= LAST / EVERY) {
  const goal = r.frames.length * EVERY;
  if (r.ice.courant > 1 && r.ice.steps % 3 === 0 && r.ice.steps && r.ice.high < 1.2 * FIRST.height) r.before = frameOf(r); // (should it break, the last state that still looks like ice)
  step(r.ice, goal);
  if (!(r.ice.high < 1.5 * FIRST.height)) { r.broken = { ...(r.before ?? r.frames.at(-1)), end: r.ice.time, last: r.ice.steps }; return false; }
  if (r.ice.time === goal) r.frames.push(frameOf(r));
  if (until()) return true;
 }
 return false;
}
// The orders of convergence: the same ice on thirteen grids up to one year, each step at 4/5 of its bound. until() says when to pause.
export const SHOWN = 5000, SIZES = Array.from({ length: 13 }, (_, i) => 100000 * 2 ** (-i / 4));
const studies = new Map();
export function study(s, until) {
 const { n, times } = which(s.object), key = [n, times].join(), exact = halfar(n, plain(times)), R = exact.margin(SHOWN);
 if (!studies.has(key)) studies.set(key, { points: [], ice: null, ready: false, orders: null });
 const t = studies.get(key);
 while (!t.ready) {
  const dx = SIZES[t.points.length];
  t.ice ??= start({ n, times: plain(times), dx, courant: 0.8, reach: R * 1.1 });
  step(t.ice, SHOWN);
  if (t.ice.time === SHOWN) {
   const { H, m, w } = t.ice, x = measure({ m, w, dx }, { H, time: SHOWN }, exact);
   let sum = 0; for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) sum += (i ? 2 : 1) * (j ? 2 : 1) * Math.abs(H[j * w + i] - exact.at(Math.hypot(i, j) * dx, SHOWN));
   t.points.push([dx, Math.abs(x.worst), (sum * dx * dx) / (Math.PI * R * R), Math.abs(x.dome - exact.dome(SHOWN))]); t.ice = null;
   if (t.points.length === SIZES.length) { t.ready = true; t.orders = [1, 2, 3].map((k) => slope(t.points.map((p) => [Math.log(p[0]), Math.log(p[k])]))); }
  }
  if (until()) break;
 }
 return t;
}
const slope = (p) => { const [a, b] = [0, 1].map((k) => p.reduce((s, x) => s + x[k], 0) / p.length); return p.reduce((s, x) => s + (x[0] - a) * (x[1] - b), 0) / p.reduce((s, x) => s + (x[0] - a) ** 2, 0); }; // least squares
export const expected = (n) => [`${n}/${2 * n + 1}`, `${3 * n + 1}/${2 * n + 1}`, (n + 1) / n < (3 * n + 1) / (2 * n + 1) ? `${n + 1}/${n}` : `${3 * n + 1}/${2 * n + 1}`]; // largest, mean, dome (the kink there, or the volume that the margin gets wrong)
export function measure(r, f, exact) { // what a frame says, and how far it is from Halfar's solution
 const { H } = f, { m, w, dx } = r, all = { H, m, w, dx }, THIN = 10;
 const points = [];
 let margin = 0, worst = 0, at = 0;
 for (let i = m; i > 0; i--) if (H[i - 1] >= THIN && H[i] < THIN) { margin = (i - 1 + (H[i - 1] - THIN) / (H[i - 1] - H[i])) * dx; break; }
 for (let j = 0; j <= m; j++) for (let i = j; i <= m; i++) { const x = Math.hypot(i, j) * dx, d = H[j * w + i] - exact.at(x, f.time); if (H[j * w + i] > 0.5 || Math.abs(d) > 0.5) points.push([x, Math.abs(d)]); if (Math.abs(d) > Math.abs(worst)) { worst = d; at = x; } }
 return { dome: H[0], margin, volume: volume(all), worst, at, points };
}

// Halfar's numbers a second time, by the engine (Python), with its own Gamma function
export const setup = `
from math import gamma, pi
def halfar(n, soft, T):
    A = soft * 1e-16 * 1e5**(3 - n)
    G = 2 * A * (910 * 9.81)**n / (n + 2)
    b, p, q = 1 / (5*n + 3), (n + 1) / n, n / (2*n + 1)
    t0 = b / G * ((2*n + 1) / (n + 1))**n * 750e3**(n + 1) / 3600**(2*n + 1)
    return [3600 * (1 + T/t0)**(-2*b), 750e3 * (1 + T/t0)**b, 2*pi * 3600 * 750e3**2 / p * gamma(2/p) * gamma(q + 1) / gamma(2/p + q + 1)]
`;

export default world({
 id: "ice", edition: 1, title: "Ice that flows",
 takes: { kinds: ["pde"], fits: (o) => Boolean(which(o)) || "This page takes only its own equation: ice on a flat bed, n from 1 to 4, five softnesses." },
 start: lawOf(3, "1"), carries: LAWS.map((l) => l.object),
 knobs: {
  years: { says: "years since the start", from: "0", to: String(LAST), step: String(EVERY), start: "0" },
  grid: { says: "the distance of two grid points in km", of: GRIDS, start: "25" },
  courant: { says: "the time step, as a multiple of its stability bound", from: "1/2", to: "2", step: "1/20", start: "4/5" },
  rule: { says: "whether the bound is measured anew before each step, or only once at the start", of: ["anew", "fixed"], start: "anew" },
 },
 eye: { yaw: [0, 359, 304], pitch: [4, 85, 27], near: [60, 400, 100] },
 numbers: {
  exactDome: { says: "Halfar's height of the dome in m", mark: "rounded", of: (s) => ({ rounded: exactOf(s).dome(Number(s.knobs.years)).toFixed(0) }) },
  exactMargin: { says: "Halfar's radius of the ice in km", mark: "rounded", of: (s) => ({ rounded: (exactOf(s).margin(Number(s.knobs.years)) / 1000).toFixed(1) }) },
 },
 things: { dome: "the highest point", margin: "the edge, where the slope of the exact solution is infinite" },
 acts: { bound: { says: "measure the bound of the time step anew before each step, or only once", run: (s) => ({ knobs: { rule: s.knobs.rule === "anew" ? "fixed" : "anew" } }) } },
 claims: [{ kind: "statement", says: "For n = 3 this ice sheet spreads without losing volume: its height falls like the power −1/9 of the time t, its radius grows like the power 1/18.", formula: "H(0,t)=H_0\\,(t/t_0)^{-1/9}", known: [{ by: "literature", reference: "P. Halfar, On the dynamics of the ice sheets 2, J. Geophys. Res. 88 (1983), 6043–6051" }] }],
 checks: {
  "Halfar's ice keeps its volume": (s) => { const e = exactOf(s), T = Number(s.knobs.years), v = (t) => e.dome(t) * e.margin(t) ** 2; return Math.abs(v(T) / v(0) - 1) < 1e-12 || "dome times radius squared changes"; },
 },
});
