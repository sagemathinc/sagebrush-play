// The page: cubic.js knows the surfaces and their lines, light.js draws; here they meet.
import { engine } from "../engine.js";
import { move } from "./move.js";
import { $, calm, setFormula, rail } from "./look.js";
import { LINES, POINTS, PROOF, R, along, dot, first, inBall, piece, sheets, weight } from "./cubic.js";
import { lightRoom, MOST, DOTS, FULL } from "./light.js";

// - the state: k/20 = e says which surface, shown is the e on the screen; one or two lines are chosen
const FROM = 10, TO = -4, STAGE = $("stage"), answers = new Map();
let k = FROM, e = k / 20, shown = e, chosen = [], sb = null, held = false;
const cssPixels = () => [STAGE.clientWidth, STAGE.clientHeight];
const picture = lightRoom($("picture"));
if (!picture) $("nothing").hidden = false;

// - what the engine has proved about the surface at rest
const answer = () => (shown === k / 20 ? answers.get(k) : undefined);
function ask() {
 if (!sb || held || answers.has(k)) return;
 const at = k;
 sb.compute("cubic(k)", { vars: { k: at }, onlyLatest: true }).then((r) => { if (r) { answers.set(at, r); say(); aim(); } }, () => {});
}
const meets = (r, i) => r.meets[r.real.indexOf(r.one[i])] ?? [];
function role(i) { // of the line i: 0 steps back, 1 meets the chosen one, 2 is chosen, -1 nothing is chosen
 if (!chosen.length) return -1;
 const r = answer(), me = r ? r.one[i] : i;
 if (chosen.includes(me)) return 2;
 return r && chosen.length === 1 && meets(r, chosen[0]).includes(me) ? 1 : 0;
}
function choose(i) {
 const r = answer();
 if (i === null) chosen = [];
 else {
  const me = r ? r.one[i] : i;
  if (r && chosen.length === 1 && meets(r, chosen[0]).includes(me)) { const p = r.planes.find((x) => x.includes(me) && x.includes(chosen[0])); chosen = p ?? [chosen[0], me]; }
  else chosen = chosen.length === 1 && chosen[0] === me ? [] : [me];
 }
 say(); aim();
}

// - words and formulas
const reduced = (n, d) => { let [a, b] = [n, d]; while (b) [a, b] = [b, a % b]; return [n / a, d / a]; };
function say() {
 const [n, d] = reduced(100 + 3 * k * Math.abs(k), 400), r = answers.get(k);
 $("title").textContent = k === FROM ? "The Clebsch cubic" : k === 0 ? "Cayley’s nodal cubic" : "A smooth cubic";
 setFormula($("law"), `x_0^3+x_1^3+x_2^3+x_3^3+${d === 1 ? "" : `\\frac{${n}}{${d}}\\,`}x_4^3=0`);
 $("count").textContent = !r || !r.on ? "" : chosen.length ? (chosen.length === 1 ? `meets ${meets(r, chosen[0]).length}` : chosen.length === 3 ? "one plane" : "") : `${r.real.length} ${k < 0 ? "real " : ""}lines`;
}
setFormula($("plane"), "x_0+x_1+x_2+x_3+x_4=0");

// - the light of each line and point, gliding to what it should be
const lines = { a: new Float32Array(4 * MOST), u: new Float32Array(4 * MOST), w: new Float32Array(3 * MOST), aim: new Float32Array(3 * MOST) }, dots = { p: new Float32Array(4 * DOTS), w: new Float32Array(3 * DOTS), aim: new Float32Array(3 * DOTS) };
const GOLD = [1, 0.60, 0.20], colours = new Float32Array([...GOLD, ...GOLD, ...GOLD, 0]), colourAim = new Float32Array(colours);
let settled = false, pieces = [];
const smooth = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
function aim() {
 const r = answer(), some = chosen.length > 0;
 LINES.forEach((_, i) => { const w = role(i); for (let c = 0; c < 3; c++) lines.aim[3 * i + c] = w < 0 ? (c === i % 3 ? 1 : 0) : c === w ? [0.16, 0.95, 2.3][w] : 0; });
 POINTS.forEach((v, i) => { // a point stays bright if lines that are lit meet in it
  const near = (j) => { const q = pieces[j]; if (!q) return false; const g = along(v.p, q.p, -1), s = dot(g, q.u); return dot(g, g) - s * s < 1e-12; };
  const lit = !some || Boolean(r && r.stars.some((s) => s.every(near) && s.some((j) => role(j) === 2)));
  for (let c = 0; c < 3; c++) dots.aim[3 * i + c] = c === (some ? (lit ? 1 : 0) : i % 3) ? (lit ? 1 : 0.15) : 0;
 });
 colourAim.set(some ? [0.35, 0.75, 0.85, ...GOLD, 1, 0.16, 0.10, 1] : [...GOLD, ...GOLD, ...GOLD, 0]); // (the last: how clearly they are seen through the porcelain)
 settled = false; wake(true);
}
function place() { // the lines of the surface that is on the screen
 pieces = LINES.map((l) => piece(l, shown));
 const both = 0.25 + 0.75 * smooth(0, 0.07, shown); // (at Cayley's surface they come together four by four)
 pieces.forEach((q, i) => { if (q) { lines.a.set([...q.p, q.l], 4 * i); lines.u.set([...q.u, i < 3 ? 1 : both], 4 * i); } else lines.u[4 * i + 3] = 0; });
 const share = { six: smooth(0, 0.05, shown), four: smooth(0.47, 0.5, shown), node: 1 - smooth(0, 0.025, Math.abs(shown)) };
 POINTS.forEach((v, i) => dots.p.set([...v.p, share[v.kind]], 4 * i));
}
function step(dt) { // -> does anything still change?
 let busy = false;
 const go = Math.abs(e - shown);
 if (go > 0) { shown = calm.matches || go < 4e-4 ? e : shown + (e - shown) * (1 - Math.exp(-dt / 0.09)); place(); busy = true; if (shown === e) { ask(); aim(); } }
 if (!settled) {
  const f = calm.matches ? 1 : 1 - Math.exp(-dt / 0.09); let far = 0;
  for (const [x, y] of [[lines.w, lines.aim], [dots.w, dots.aim], [colours, colourAim]]) for (let i = 0; i < x.length; i++) { const g = y[i] - x[i]; far = Math.max(far, Math.abs(g)); x[i] = far < 0.004 ? y[i] : x[i] + g * f; }
  settled = far < 0.004; busy = true;
 }
 return busy;
}

// - the lamps stand around the eye: it is the surface that turns. (Centre, size and power of each, in right, up and towards the eye)
const LAMPS = [[[-8, 5.5, -0.5], 3, 5, 1500, [1, 0.9, 0.78]], [[8, 1.5, -3], 1.6, 9, 900, [0.62, 0.82, 1]], [[0, 9, -5], 7, 2.5, 950, [0.85, 0.94, 1]], [[-3, 3, 13], 4, 4, 420, [1, 0.97, 0.92]]].map(([c, w, h, power, colour]) => {
 const unit = (v) => v.map((x) => x / Math.hypot(...v)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], n = unit(c.map((x) => -x)), x = unit(cross([0, 1, 0], n)), y = cross(n, x);
 return { c, x: x.map((v) => (v * w) / 2), y: y.map((v) => (v * h) / 2), e: colour.map((v) => (v * power) / (Math.PI * w * h)) };
});
function drawing() {
 const c = way.camera(), turn = (v) => [0, 1, 2].map((i) => c.r[i] * v[0] + c.u[i] * v[1] + c.d[i] * v[2]);
 return { t: weight(shown), camera: c, css: ratio, clear: 1 - 0.62 * colours[9], lineA: lines.a, lineU: lines.u, lineW: lines.w, dotP: dots.p, dotW: dots.w, lampC: LAMPS.flatMap((l) => turn(l.c)), lampX: LAMPS.flatMap((l) => turn(l.x)), lampY: LAMPS.flatMap((l) => turn(l.y)), lampE: LAMPS.flatMap((l) => l.e) };
}

// - moving
let ratio = 1, space = { x: 0, y: 0, focus: 1 };
const HALF = 18 / 85, HOME = { az: (0.8 * 180) / Math.PI, el: (0.22 * 180) / Math.PI, dist: 3.3 / HALF, to: [0, 0, 0] };
function measure() {
 const [w, h] = cssPixels(), wide = w > 1.2 * h; if (!w || !h) return;
 const a = wide ? 12 : $("plane").getBoundingClientRect().bottom + 6, b = wide ? h - 12 : $("count").getBoundingClientRect().top - 6;
 const half = Math.min(w, b - a) / 2;
 space = { x: !wide ? w / 2 : h > 480 ? Math.min(w - half, Math.max(w / 2, half + 330)) : 0.48 * w, y: (a + b) / 2, focus: (1.05 * half) / HALF };
 ratio = Math.min(devicePixelRatio || 1, 3, Math.sqrt(2.4e6 / (w * h)));
 picture?.resize(Math.round(w * ratio), Math.round(h * ratio)); wake(true);
}
const way = move(STAGE, { start: HOME, lens: () => space, moved: () => wake(true), near: 0.13, far: 17.3, reach: 4, pick: (x, y) => { const q = way.ray(x, y), l = Math.hypot(...q.dir); return first(q.eye, q.dir.map((v) => v / l), weight(shown)); } });

// - a tap chooses the nearest line on the screen; lines that lie behind the surface count less
function under(x, y) {
 const { eye, dir } = way.ray(x, y), v = dir.map((c) => c / Math.hypot(...dir)), c = way.camera(); let best = null, least = 26;
 pieces.forEach((q, i) => {
  if (!q) return;
  const g = along(eye, q.p, -1), b = dot(v, q.u), s = Math.max(0, Math.min(q.l, (dot(q.u, g) - b * dot(v, g)) / Math.max(1e-9, 1 - b * b))), p = along(q.p, q.u, s), z = way.spot(p, c);
  if (z[2] <= 0) return;
  const far = Math.hypot(z[0] - x, z[1] - y) + 14 * sheets(p, eye, weight(shown));
  if (far < least) { least = far; best = i; }
 });
 return best;
}
let down = null;
STAGE.addEventListener("pointerdown", (ev) => { down = down || ev.button ? null : { x: ev.clientX, y: ev.clientY, id: ev.pointerId, when: performance.now() }; }, true);
STAGE.addEventListener("pointerup", (ev) => {
 const d = down; down = null;
 if (!d || d.id !== ev.pointerId || performance.now() - d.when > 350 || Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 5) return;
 const b = STAGE.getBoundingClientRect(), i = under(d.x - b.left, d.y - b.top);
 if (i !== null || chosen.length) choose(i);
}, true);
STAGE.addEventListener("pointercancel", () => { down = null; }, true);
STAGE.addEventListener("keydown", (ev) => { // l and L: the next line, and the one before
 if (ev.key === "Escape") choose(null);
 if (!/^l$/i.test(ev.key) || ev.ctrlKey || ev.metaKey) return;
 const all = answer()?.real ?? LINES.map((_, i) => i).filter((i) => pieces[i]), by = ev.key === "l" ? 1 : -1, at = all.indexOf(chosen[0]); chosen = []; choose(all[(at < 0 ? (by > 0 ? 0 : all.length - 1) : at + by + all.length) % all.length]);
});

// - one rail: from Clebsch's surface to Cayley's and a little beyond. Let go, it goes to the nearest k
const slide = rail($("rail"), {
 set: (x) => { e = (FROM - x * (FROM - TO)) / 20; const n = Math.round(20 * e); if (n !== k) { k = n; chosen = []; say(); aim(); } turn(); },
 hold: () => { held = true; }, release: () => { held = false; to(k); }, step: (by) => to(Math.max(TO, Math.min(FROM, k - by))),
});
function turn() { slide((FROM - 20 * e) / (FROM - TO), `${$("title").textContent}, ${$("count").textContent}`); wake(true); }
function to(n) { if (n !== k) chosen = []; k = n; e = n / 20; say(); aim(); turn(); ask(); }

// - frames. While something moves: the quick picture, as large as the machine manages. At rest: pass after pass, a few rows at a time
const hand = { x: 0, y: 0, now: 0, aim: 0 }; // (the light answers where a hand is)
for (const n of ["pointerdown", "pointermove"]) STAGE.addEventListener(n, (ev) => { const b = STAGE.getBoundingClientRect(); hand.x = ev.clientX - b.left; hand.y = ev.clientY - b.top; hand.aim = calm.matches ? 0 : 0.8; wake(false); }, true);
for (const n of ["pointerup", "pointercancel", "pointerleave"]) STAGE.addEventListener(n, (ev) => { if (n !== "pointerup" || ev.pointerType !== "mouse") hand.aim = 0; }, true);
let raf = 0, last = 0, changed = 0, dirty = true, waiting = null, part = 1, drawn = 1, passes = 0, row = 0, rows = 64, good = 0, shownAt = 0;
function wake(news) { if (news) { dirty = true; changed = performance.now(); } raf ||= requestAnimationFrame(frame); }
const breath = (now) => (calm.matches ? [1, 1, 1] : [0, 2.1, 4.2].map((p, i) => 1 + 0.09 * Math.sin((now / 1000) * (1.25 + 0.17 * i) + p)));
const counts = { quick: 0, passes: 0, frames: 0 }; // (for the tests)
function show(now) { picture.show(drawn, passes, smooth(0, 14, passes), breath(now), colours.subarray(0, 9), { ...hand, css: ratio }); shownAt = now; counts.frames++; }
function frame(now) {
 raf = 0; if (!picture || document.hidden) return;
 const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016; last = now;
 if (step(dt)) { dirty = true; changed = now; }
 hand.now += (hand.aim - hand.now) * (1 - Math.exp(-dt / 0.16));
 if (waiting) {
  if (!picture.done(waiting.fence)) { raf = requestAnimationFrame(frame); return; }
  const took = now - waiting.when;
  if (waiting.quick) { if (took > 40) { part = Math.max(0.22, part * Math.max(0.6, Math.sqrt(26 / took))); good = 0; } else if (took < 22 && ++good > 6 && part < 1) { part = Math.min(1, part * 1.12); good = 0; } }
  else rows = Math.max(8, Math.min(picture.size[1], took < 22 ? rows * 1.35 : took > 40 ? rows * Math.max(0.4, 30 / took) : rows));
  waiting = null;
 }
 let more = true;
 if (dirty) { dirty = false; passes = 0; row = 0; drawn = part; picture.quick(drawing(), part); show(now); counts.quick++; waiting = { fence: picture.fence(), when: now, quick: true }; }
 else if (picture.slow && passes < FULL && now - changed > 150 && !held) {
  const high = picture.size[1], end = Math.min(high, Math.round(row + rows));
  picture.slowly(drawing(), passes + 1, row, end); row = end;
  if (row >= high) { row = 0; passes++; counts.passes = passes; if (passes < 24 || passes % 8 === 0 || passes === FULL) show(now); }
  waiting = { fence: picture.fence(), when: now, quick: false };
 } else {
  if (!calm.matches && now - shownAt > (Math.abs(hand.aim - hand.now) > 0.01 || hand.now > 0.05 ? 15 : 45)) show(now); // only the light breathes: two textures laid over each other
  more = !calm.matches || now - changed <= 150;
 }
 if (more) raf = requestAnimationFrame(frame);
}
document.addEventListener("visibilitychange", () => { waiting = null; last = 0; if (document.hidden) picture?.rest(); else wake(true); });
if (picture) picture.back = () => { waiting = null; wake(true); };
new ResizeObserver(measure).observe(STAGE);

place(); say(); aim(); lines.w.set(lines.aim); dots.w.set(dots.aim); measure(); turn();
setTimeout(() => { engine({ sage: false, setup: PROOF }).then((x) => { sb = x; ask(); }, () => {}); }, 600); // (the picture first)
STAGE.cubic = { choose, to, under, way, answers, counts, get state() { return { k, e, shown, chosen, part, passes, rows, pieces }; } }; // (for the tests)
