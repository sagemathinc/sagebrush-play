// The page: ice.js says what is true, solver.js computes, scene.js and graph.js draw; here they meet.
import { engine } from "../engine.js";
import { play } from "./world.js";
import { $, calm, formula, setFormula, claim, painter, touch, rail, frame } from "./look.js";
import w, { setup, study, expected, SIZES, run, advance, measure, exactOf, which, lawOf, plain, POWERS, SOFT, GRIDS, LAST, EVERY } from "./ice.js";
import { scenery } from "./scene.js";
import { dome as domeGraph, errors as errorGraph, orders as orderGraph } from "./graph.js";

const live = play(w, show), tell = (s) => { if ($("say").textContent !== s) $("say").textContent = s; }, STAGE = $("stage"), SPEED = 500, REST = 4000; // years in a second; ms at the end
let scene = null, chosen = "years", drawn = "", working = 0, clock = 0, running = false, before = 0, rest = 0, many = false;
const sign = (x, d) => { const s = Math.abs(x).toFixed(d); return Number(s) === 0 ? "0" : (x < 0 ? "−" : "+") + s; };
const thousand = (x) => String(x).replace(/\B(?=(\d{3})+$)/g, "\u202f");

// - five knobs, one rail: the chosen knob is on it
const list = (all, at, put) => ({ most: all.length - 1, at: (s) => all.indexOf(at(s)), put: (i) => put(all[i]) });
const twentieth = (i) => { const a = i + 10, g = [20, 10, 5, 4, 2, 1].find((d) => a % d === 0); return g === 20 ? String(a / g) : `${a / g}/${20 / g}`; };
const KNOBS = {
 years: { most: LAST / EVERY, at: (s) => Number(s.knobs.years) / EVERY, put: (i) => ({ knobs: { years: String(i * EVERY) } }), text: () => "time" },
 n: { ...list(POWERS, (s) => which(s.object).n, (n) => ({ object: lawOf(n, which(live.state.object).times) })), text: (s) => `n = ${which(s.object).n}` },
 soft: { ...list(SOFT, (s) => which(s.object).times, (a) => ({ object: lawOf(which(live.state.object).n, a) })), text: (s) => `A × ${plain(which(s.object).times)}` },
 grid: { ...list(GRIDS, (s) => s.knobs.grid, (grid) => ({ knobs: { grid } })), text: (s) => `Δx ${plain(s.knobs.grid)} km` },
 courant: { ...list(Array.from({ length: 31 }, (_, i) => twentieth(i)), (s) => s.knobs.courant, (courant) => ({ knobs: { courant } })), text: (s) => `Δt ${plain(s.knobs.courant)}` },
};
const seize = () => { live.hold(); if (chosen === "years") stop(); };
const update = frame(live), slide = rail($("rail"), {
 set: (x) => { live.change(KNOBS[chosen].put(Math.round(x * KNOBS[chosen].most))); if (chosen === "years") { clock = x * LAST; paint(); } }, hold: seize, release: live.release,
 step: (by) => { const k = KNOBS[chosen], i = k.at(live.state) + by; if (chosen === "years") stop(); if (i >= 0 && i <= k.most) live.change(k.put(i)); },
});
for (const k of Object.keys(KNOBS)) $(k).addEventListener("click", () => { chosen = k; show(live.state); });

// - time runs by itself until somebody takes it over
function go() { if (clock >= LAST) clock = 0; running = true; before = 0; rest = 0; live.hold(); requestAnimationFrame(tick); face(); }
function stop() { if (!running) return; running = false; live.release(); face(); }
function face() { $("playing").setAttribute("d", running ? "M8 5v14M16 5v14" : "M8 5l11 7-11 7z"); }
function tick(now) {
 if (!running) return;
 const r = run(live.state), ready = r.broken ? r.broken.time : (r.frames.length - 1) * EVERY, passed = before ? Math.min(100, now - before) : 0; before = now;
 if (clock >= LAST || (r.broken && clock >= ready)) { rest += passed; if (rest > REST) { rest = 0; clock = 0; } } else clock = Math.min(LAST, ready, clock + (passed / 1000) * SPEED);
 const years = String(Math.floor(clock / EVERY) * EVERY);
 if (years !== live.state.knobs.years) live.change({ knobs: { years } }); else paint();
 requestAnimationFrame(tick);
}
$("play").addEventListener("click", () => (running ? stop() : go()));

function show(s) {
 for (const [k, v] of Object.entries(KNOBS)) { $(k).textContent = v.text(s); $(k).setAttribute("aria-pressed", String(k === chosen)); }
 const k = KNOBS[chosen]; slide(k.at(s) / k.most, chosen === "years" ? `${s.knobs.years} years` : k.text(s));
 if (Math.abs(clock - Number(s.knobs.years)) >= EVERY) clock = Number(s.knobs.years); // (undo, an address, the arrow keys)
 const { n } = which(s.object);
 setFormula($("law"), `H_t=∇\\cdot (\\Gamma\\,H^{${n + 2}}\\,${n === 1 ? "" : n === 2 ? "|∇H|\\," : `|∇H|^{${n - 1}}\\,`}∇H)`);
 $("rule").hidden = chosen !== "courant"; $("rule").textContent = s.knobs.rule === "anew" ? "bound: before each step" : "bound: once, at the start";
 if (many && !learning) learning = requestAnimationFrame(learn);
 update(); paint(); if (!working) working = requestAnimationFrame(work);
}
const SAYS = {
 years: () => "500 years pass in a second. Drag the bar to set the time.",
 n: (s) => `Glen’s exponent: at the surface the ice moves ${thousand(((which(s.object).n + 2) / (which(s.object).n + 1)).toFixed(2))} times as fast as on average over its depth.`,
 soft: () => "The softness of the ice: the same shapes, reached sooner or later.",
 grid: () => "Distance of two grid points. The jagged edge is the computed margin.",
 courant: (s) => `Δt = ${plain(s.knobs.courant)} × bound`,
};
$("rule").addEventListener("click", () => live.do("bound"));
$("swap").addEventListener("click", () => {
 many = !many; $("graphs").className = many ? "all" : ""; $("swap").textContent = many ? "back" : "orders";
 $("domes").hidden = $("errors").hidden = many; $("orders").hidden = !many; drawn = ""; paint(); if (many) learn();
});
let learning = 0;
function learn() { // the thirteen grids, a little in each frame
 learning = 0; if (!many) return;
 const until = performance.now() + 8, t = study(live.state, () => performance.now() > until), { n } = which(live.state.object);
 orderGraph($("orders"), { ...t, expected: expected(n), all: SIZES.length });
 if (t.ready) $("orders").setAttribute("aria-label", `Measured orders of convergence at year 5000: largest error ${t.orders[0].toFixed(2)}, mean error ${t.orders[1].toFixed(2)}, dome ${t.orders[2].toFixed(2)}. Expected: ${expected(n).join(", ")}.`);
 if (!t.ready) learning = requestAnimationFrame(learn);
}
function work() { // a little in each frame, so that the page stays quick
 working = 0;
 const until = performance.now() + 9;
 if (advance(run(live.state), () => performance.now() > until)) working = requestAnimationFrame(work); else drawn = "";
 if (!running) paint();
}
const paint = painter(() => {
 const s = live.state, r = run(s), exact = exactOf(s), { n } = which(s.object), i = Math.min(r.frames.length - 1, Math.floor(clock / EVERY)), a = r.frames[i], b = r.frames[i + 1], late = r.broken && clock > a.time + EVERY - 1, wait = !r.broken && clock > a.time && !b;
 const u = b ? clock / EVERY - i : 0, f = late || (r.broken && !b && clock > a.time) ? r.broken : a, T = u ? clock : f.time, H = u ? a.H.map((h, j) => h + u * (b.H[j] - h)) : f.H, key = [live.stamp, chosen, T, r.frames.length > 200].join();
 $("clock").textContent = `${thousand(Math.round(f.time))} years`; // (the numbers are those of a computed state; only the picture glides between two)
 if (key !== drawn) {
  drawn = key;
  const x = measure(r, f, exact), put = (id, a, b, d) => { $(id).textContent = a.toFixed(d); $(id + "Exact").textContent = b.toFixed(d); $(id + "Off").textContent = sign(Number(a.toFixed(d)) - Number(b.toFixed(d)), d); };
  put("dome", x.dome, exact.dome(f.time), 0); put("margin", x.margin / 1000, exact.margin(f.time) / 1000, 0); put("volume", x.volume / 1e15, exact.volume / 1e15, 3);
  tell(f === r.broken ? `Broke at year ${thousand(f.end.toFixed(0))}. Shown: year ${thousand(f.time.toFixed(0))}, just before.` : wait ? "Computing." : SAYS[chosen](s));
  const far = exact.margin(LAST);
  scene?.ice(r, H, n, exact, T, far);
  $("errors").setAttribute("aria-label", `The difference from Halfar’s solution at each grid point, against the radius. The largest is ${sign(x.worst, 0)} m at ${(x.at / 1000).toFixed(0)} km.`);
  if (!many) {
  domeGraph($("domes"), { exact, n, last: LAST, year: f.time, height: f.H[0], past: r.frames.filter((_, j) => j % 10 === 0).map((g) => [g.time, g.H[0]]) });
  errorGraph($("errors"), { points: x.points, far: far * 1.05, margin: exact.margin(f.time) });
  }
 }
 scene?.draw(s.eye);
});

import("../three/three.module.js").then((T) => {
 scene = scenery(T, $("picture"));
 if (!scene) { $("nothing").hidden = false; return; }
 const e = w.eye, within = (k, x) => Math.max(e[k][0], Math.min(e[k][1], Math.round(x)));
 let left = [0, 0, 1];
 const some = (i, d) => { left[i] += d; const whole = Math.trunc(left[i]); left[i] -= whole; return whole; };
 const eye = (x, y, by) => { const now = live.state.eye; live.change({ eye: { yaw: (now.yaw + x + 720) % 360, pitch: within("pitch", now.pitch + y), near: within("near", now.near * by) } }); };
 touch(STAGE, {
  hold: () => { if (!running) live.hold(); }, release: () => { if (!running) live.release(); }, turn: (dx, dy) => eye(some(0, dx * 0.4), some(1, dy * 0.4), 1),
  pinch: (f) => { left[2] *= f; if (Math.abs(left[2] - 1) > 0.02) { eye(0, 0, left[2]); left[2] = 1; } },
 });
 drawn = ""; paint();
}, () => { $("nothing").hidden = false; });
new ResizeObserver(() => { drawn = ""; paint(); }).observe(STAGE);
const TEX = { f1: "H_t=∇\\cdot (\\Gamma\\,H^{n+2}\\,|∇H|^{n-1}\\,∇H)", f1b: "\\Gamma =\\frac{2A(\\rho g)^{n}}{n+2}", f2: "H", f3: "n", f4: "A", f5: "10^{-16}\\,\\text{Pa}^{-3}\\,\\text{a}^{-1}\\text{ at }n=3", f9: "t=t_0\\approx 422\\text{ years}", f23: "\\Gamma \\approx 2.85\\cdot 10^{-5}\\,\\text{m}^{-3}\\,\\text{a}^{-1}\\text{ for }n=3",
 f6: "H=H_0\\,\\left(\\frac{t}{t_0}\\right)^{-2\\beta }\\left(1-\\left(\\frac{r}{R}\\right)^{\\frac{n+1}{n}}\\right)^{\\frac{n}{2n+1}}", f7: "R=R_0\\,\\left(\\frac{t}{t_0}\\right)^{\\beta },\\quad \\beta =\\frac{1}{5n+3}", f8: "t_0=\\frac{\\beta }{\\Gamma }\\,\\left(\\frac{2n+1}{n+1}\\right)^{n}\\,\\frac{R_0^{n+1}}{H_0^{2n+1}}",
 f10: "u(z)=\\frac{n+2}{n+1}\\,\\left(1-\\left(1-\\frac{z}{H}\\right)^{n+1}\\right)\\,U", f10b: "U=\\frac{\\beta r}{t}", f11: "z", f12: "U", f13: "\\Delta t\\le \\frac{(\\Delta x)^{2}}{2(n+1)\\,\\text{max }D}", f13b: "D=\\Gamma\\,H^{n+2}\\,|∇H|^{n-1}", f14: "nD", f15: "D", f15b: "D", f15c: "D", f15d: "D", f16: "2(n+1)", f17: "n=3", f17b: "n=3", f18: "n", f19: "n=1",
 f20: "(R-r)^{\\frac{n}{2n+1}}", f21: "\\frac{n}{2n+1}", f24: "\\frac{3n+1}{2n+1}", f22: "r^{\\frac{n+1}{n}}" };
for (const [id, tex] of Object.entries(TEX)) $(id).append(formula(tex));
$("info").addEventListener("click", () => { for (const [id, tex] of Object.entries(TEX)) if ($(id).className === "f") setFormula($(id), tex); }); // (now the lines have a width)
for (const c of w.claims) { const box = document.createElement("div"), f = document.createElement("p"); claim(box, c); f.className = "f"; setFormula(f, c.formula); box.prepend(f); $("claims").append(box); }
$("lost").textContent = "The small difference in volume is there from the start and stays. The computed ice begins with Halfar’s thickness at the grid points, and the sum over grid points isn’t quite the integral. Scaling the start would hide this: it would then be another of Halfar’s solutions, with another dome.";
// - the second computation: when the page opens, and whenever somebody opens the sheet
let sb = null;
const second = (s) => { $("second").textContent = s; };
function ask() {
 if (!sb) return;
 const { n, times } = which(live.state.object), T = Number(live.state.knobs.years), e = exactOf(live.state), mine = [e.dome(T), e.margin(T), e.volume];
 sb.compute("halfar(n, soft, T)", { vars: { n, soft: plain(times), T }, onlyLatest: true }).then((r) => {
  if (!r) return;
  const off = Math.max(...mine.map((x, i) => Math.abs(x / Number(r[i]) - 1)));
  second(off < 1e-9 ? `Halfar’s dome, margin and volume at year ${thousand(T)} from the same formulas in the page’s Python engine: the same to nine digits. That checks the arithmetic, not the formulas.` : "Halfar’s numbers here and in the page’s Python engine differ. One of them is wrong.");
 }).catch(() => second("The second computation by the page’s Python engine failed."));
}
$("info").addEventListener("click", ask);
setTimeout(() => { engine({ sage: false, setup }).then((e) => { sb = e; ask(); }, () => second("The page’s Python engine didn’t start, so Halfar’s numbers were computed only once.")); }, 1200); // (the picture first)
show(live.state); face();
if (calm.matches) live.change({ knobs: { years: "5000" } }); else go();
export { live, stop }; // (for the tests)
