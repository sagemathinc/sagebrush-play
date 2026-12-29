// The Bruhat-Tits tree of PGL_2(Q_p). One stands at a vertex and goes through doors; the engine keeps the lattice exactly, the page draws.
import * as T from "./tree.js";
import { painter } from "./draw.js";
import { EXACT } from "./exact.js";
import { fit, setFormula } from "./formula.js";

const $ = (id) => document.getElementById(id), canvas = $("world"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (x) => x * x * (3 - 2 * x);
const TARGETS = { 2: ["1/3", "-1", "5/7", "3/4"], 3: ["1/2", "-1", "2/7", "4/9"], 5: ["1/3", "-1", "2/7", "3/5"], 7: ["1/3", "-1", "2/5", "3/7"] }; // (the rational numbers offered)
let paint = null;
try { paint = painter(canvas); } catch (e) { console.error(e); }

setFormula($("f1"), "L ⊃ L′ ⊃ p L, ~ L ≠ L′ ≠ p L,");
setFormula($("f2"), "M = matrix{p^m}{b}{0}{1}, ~ L = M ℤ_p^2,");
setFormula($("f3"), "\"door \" j: ~ M matrix{p}{j}{0}{1}, ~ 0 ≤ j < p");
setFormula($("f4"), "\"door ∞: \" ~ M matrix{1}{0}{0}{p}");
setFormula($("f5"), "d = v(det M) - 2 · min v(M_{i' j})");
{
  const show = (yes) => { $("sheet").hidden = !yes; (yes ? $("close") : $("info")).focus({ preventScroll: true }); if (yes) $("sheet").scrollTop = 0; };
  $("info").addEventListener("click", () => show(true)); $("close").addEventListener("click", () => show(false));
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("sheet").hidden) show(false); });
}
if (!paint) {
  document.body.className = "none";
  const p = document.createElement("p"); p.id = "sorry";
  p.textContent = "The picture is drawn with WebGL 2, and this browser doesn't offer it. On an iPhone it needs iOS 15.4 or later, and Lockdown Mode switches it off (you can allow single websites in its settings).";
  $("marks").append(p);
}

let p = 2, mode = "reach", pick = { 2: 0, 3: 0, 5: 0, 7: 0 }, v = T.HOME, start = v, doors = [], far = 0, said = null, sb = null, failed = false, asked = "";
const VIEW = { 2: [0.35, -0.22], 3: [0, -0.6], 5: [-2.36, 0.66], 7: [-2.14, 0.16] }; // (from here no neighbour hides another one)
let world = T.around(v, p), motion = null, queue = [], orbit = [...VIEW[p]], L = null, sides = [];
const target = () => TARGETS[p][pick[p]], word = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const plain = (x) => x.replace("-", "−");

// ---- the words, from what the engine said
const id = () => `${p} ${T.key(start)} ${doors.join(",")} ${target()}`;
function ask() {
  const now = id(); if (!sb || asked === now) return;
  asked = now;
  const low = start.a.length ? start.m - start.a.length : 0;
  const digits = [...start.a].reverse().reduce((s, d) => s * BigInt(p) + BigInt(d), 0n), scale = BigInt(p) ** BigInt(Math.abs(low));
  sb.compute("look(p, m, b, doors, x)", { vars: { p, m: start.m, b: low < 0 ? `${digits}/${scale}` : String(digits * scale), doors, x: target() }, onlyLatest: true }).then((a) => { if (a && asked === now && id() === now) { said = a; tell(); } }, (e) => { console.warn(e.message); if (asked === now) asked = ""; });
}
function tell() {
  const s = said, wait = failed ? "The exact arithmetic did not load." : "The exact arithmetic is still loading.", x = target(), z = "₂₃₄₅₆₇"[p - 2];
  setFormula($("tree"), `"Bruhat-Tits tree of PGL"_2(ℚ_${p})`);
  setFormula($("vertex"), `"vertex: lattice " L " in " ℚ_${p}^2 " up to scaling"`);
  setFormula($("edge"), `"each " L " has " ${p + 1} " doors: edges " L ⊃ L′ " of index " ${p}`);
  setFormula($("here"), s ? `"you are at " L = matrix{${p}^{${s.m}}}{${s.b}}{0}{1} ℤ_${p}^2` : `"you are at " L = …`);
  setFormula($("far"), s ? s.d ? `"distance from " ℤ_${p}^2 ": " d = ${s.d} ", one of " ${p + 1}${s.d > 1 ? ` · ${p}^{${s.d - 1}}${s.many < 1e6 ? ` = ${s.many}` : ""}` : ""} " such"` : `"distance from " ℤ_${p}^2 ": " d = 0` : `"distance from " ℤ_${p}^2 ": …"`);
  let sum = "q = …", extra = "", more = wait;
  if (mode === "reach") {
    if (s) {
      const ends = `${x.startsWith("-") ? `(${x})` : x}`;
      sum = s.length ? `q = (${x} - ${s.b})/${p}^{${s.m}} = ${s.q}` : `q = (x - b)/${p}^m = ${s.q}`;
      extra = s.length ? `x = ${ends.replace(/[()]/g, "")} = "…${s.digits}" ", in base " ${p}` : `"goal: " x = ${x} ", an end of the tree"`;
      more = s.inside ? s.length > 5 ? `The way to x is door q mod ${p}, the next digit of x. There is no last digit: x is an end of the tree.` : `q is in ℤ${z}, so x is in the ball b + ${p}ᵐℤ${z} of L. The way is door q mod ${p}, the next digit of x.` : `q is not in ℤ${z}, so x is not in the ball b + ${p}ᵐℤ${z} of L. The way is door ∞.`;
    }
  } else if (s) {
    sum = `d = v(det M) - 2 · min v(M_{i' j}) = ${s.m} - 2 · ${s.least < 0 ? `(${s.least})` : s.least} = ${s.d}`;
    more = s.d ? `M: the matrix above, v: the exponent of ${p}, v(0) = ∞. One of the ${p + 1} doors leads nearer to home, ℤ${"₂₃₄₅₆₇"[p - 2]}²; the other ${p} lead away.` : `Home, after ${word(doors.length, "door")}. The path without turning back has ${far} and is the only one: in a tree there is no way round.`;
  }
  if (s) $("far").style.color = tone(s.d); // (the colour of the vertices at this distance)
  L = lens(); $("extra").hidden = !extra; if (extra) setFormula($("extra"), extra);
  setFormula($("sum"), sum);
  if ($("more").textContent !== more) $("more").replaceChildren(...more.split(/(?<![\w])([qxMvLb])(?![\w])/).map((t, i) => { if (i % 2 === 0) return t; const e = document.createElement("i"); e.textContent = t; return e; }));
}

// (the colour of a distance, as in draw.js, a little lighter)
const HUE = [[0, 1, 0.66, 0.27], [2, 1, 0.36, 0.30], [4, 0.80, 0.34, 0.86], [6, 0.32, 0.42, 1], [9, 0.16, 0.80, 0.82]];
function tone(d) { let i = 0; while (i < 3 && d > HUE[i + 1][0]) i++; const [a, b] = [HUE[i], HUE[i + 1]], t = ease(clamp((d - a[0]) / (b[0] - a[0]), 0, 1)); return `rgb(${[1, 2, 3].map((k) => Math.round(255 * (0.45 + 0.55 * Math.sqrt(a[k] + (b[k] - a[k]) * t)))).join(", ")})`; }

// ---- a new beginning
function begin() {
  queue = []; motion = null; sides = []; doors = []; said = null; asked = "";
  start = T.HOME;
  if (mode === "home") { // somewhere, 4 to 6 doors away (for p = 2; less for the others): each time anew
    const n = { 2: 5, 3: 4, 5: 3, 7: 3 }[p] + Math.floor(2 * Math.random()); let from = -1;
    for (let i = 0; i < n; i++) { let j; do j = Math.floor((p + 1) * Math.random()); while (j === from || i === n - 1 && j === p && start.a.length === 0 && start.m === 0); const was = start; start = T.go(start, j, p); from = j === p ? T.last(was) : p; }
    far = T.distance(start);
  }
  v = start; world = T.around(v, p);
  $("reach").textContent = mode === "reach" ? `Next: reach ${plain(TARGETS[p][(pick[p] + 1) % 4])}` : `Reach ${plain(target())}`; // (what pressing it gives)
  for (const [k, on] of [["home", mode === "home"], ["p2", p === 2], ["p3", p === 3], ["p5", p === 5], ["p7", p === 7]]) $(k).setAttribute("aria-pressed", String(on));
  const names = [...Array(p).keys(), "∞"];
  $("doors").replaceChildren(...names.map((n, j) => { const b = document.createElement("button"); b.textContent = n; b.setAttribute("aria-label", `Door ${n === "∞" ? "infinity" : n}`); b.addEventListener("click", () => walk(j)); return b; }));
  $("marks").replaceChildren(...names.map((n) => { const s = document.createElement("span"); s.textContent = n; return s; }), (() => { const s = document.createElement("span"); setFormula(s, `ℤ_${p}^2`); return s; })());
  tell(); ask(); L = lens();
}
$("reach").addEventListener("click", () => { if (mode === "reach") pick[p] = (pick[p] + 1) % 4; mode = "reach"; begin(); });
$("home").addEventListener("click", () => { mode = "home"; begin(); });
for (const n of [2, 3, 5, 7]) $(`p${n}`).addEventListener("click", () => { if (p !== n) orbit = [...VIEW[n]]; p = n; begin(); });

// ---- through a door
function walk(j) { if (queue.length < 4) queue.push(j); }
function next() {
  const j = queue.shift(), was = v;
  v = T.go(v, j, p); doors = [...doors, j]; sides = [];
  // the picture belongs to the vertex we go to; it is seen from the old one, and glides into place
  world = T.around(v, p);
  const l = T.last(was); // (down: from T(j)'s end back to its beginning; up: the same way for the door we came by)
  motion = { t: 0, C: j < p ? (t) => T.mul(T.inverse(T.part(p, j, t)), T.part(p, j, 1)) : (t) => T.inverse(T.part(p, l, 1 - t)) };
  ask(); if (!sb) tell();
}

// ---- thumb and keys
let thumb = null; const keys = new Set();
canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); if (thumb) return; try { canvas.setPointerCapture(e.pointerId); } catch {} thumb = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false }; });
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId !== thumb?.id) return;
  if (Math.hypot(e.clientX - thumb.x0, e.clientY - thumb.y0) > 8) thumb.moved = true;
  if (thumb.moved) { orbit[0] += (e.clientX - thumb.x) * 0.008; orbit[1] = clamp(orbit[1] - (e.clientY - thumb.y) * 0.008, -1.5, 1.5); }
  thumb.x = e.clientX; thumb.y = e.clientY;
});
canvas.addEventListener("pointerup", (e) => {
  if (e.pointerId !== thumb?.id) return;
  if (!thumb.moved && !motion) { let best = 34, j = -1; places.forEach((q, i) => { const d = Math.hypot(q[0] - e.clientX, q[1] - e.clientY); if (d < best) { best = d; j = i; } }); if (j >= 0) walk(j); }
  thumb = null;
});
for (const t of ["pointercancel", "lostpointercapture"]) canvas.addEventListener(t, (e) => { if (e.pointerId === thumb?.id) thumb = null; });
for (const t of ["touchstart", "touchmove", "gesturestart", "dblclick", "contextmenu"]) document.addEventListener(t, (e) => { if ($("sheet").hidden && !e.target.closest?.("button")) e.preventDefault(); }, { passive: false });
addEventListener("keydown", (e) => { if (!$("sheet").hidden) return; if (/^Arrow/.test(e.key)) { keys.add(e.key); e.preventDefault(); } else if (/^[0-6]$/.test(e.key) && Number(e.key) < p) walk(Number(e.key)); else if (e.key === "8" || e.key === "Backspace") walk(p); });
addEventListener("keyup", (e) => keys.delete(e.key)); addEventListener("blur", () => { keys.clear(); thumb = null; });

// ---- the picture
let w = 0, h = 0, scaleBy = 1, last = 0, now = 0, begun = false, places = [], times = [], rest = 0;
function lens() { // the free part of the screen: its middle, and how far off the ball fits it
  const a = $("what").getBoundingClientRect(), z = $("panel").getBoundingClientRect(), H = innerHeight, W = innerWidth, tall = H > W;
  const low = tall ? a.bottom - 36 : 14, high = tall ? z.top + 36 : z.top + 34, f = 2.4, zoom = [f * H / W, f], half = Math.min((high - low) / H, W / H * 0.98);
  const s = Math.sin(Math.atan(half * 0.97 / f)); // (a ball of radius 1 is seen from 1/s under the angle with the sine s)
  return { zoom, lift: 1 - (low + high) / H, off: 1 / s };
}
function size() {
  const q = Math.min(devicePixelRatio || 1, 2) * scaleBy, W = Math.round(innerWidth * q), H = Math.round(innerHeight * q);
  if (W !== w || H !== h) { w = canvas.width = W; h = canvas.height = H; }
  L = lens();
}
addEventListener("resize", () => { for (const k of ["tree", "vertex", "edge", "here", "far", "sum", "extra"]) fit($(k)); size(); });
function pace(dt) { // fewer pixels where the device can't keep up
  times.push(dt); rest -= dt; if (times.length < 24) return;
  const m = times.sort((x, y) => x - y)[12]; times = [];
  if (rest <= 0 && m > 0.0225 && scaleBy > 0.5) { scaleBy = Math.max(0.5, scaleBy * 0.8); rest = 1; size(); }
}
function frame(t) {
  requestAnimationFrame(frame);
  t /= 1000; const real = last ? t - last : 0.016, dt = Math.min(0.05, real); last = t; now += dt; if (real < 0.5) pace(real);
  if (motion) { motion.t += dt / (still ? 0.05 : 0.62); if (motion.t >= 1) motion = null; }
  if (!motion && queue.length) next();
  const turn = (a, z) => keys.has(a) - keys.has(z); orbit[0] += turn("ArrowRight", "ArrowLeft") * dt * 1.6; orbit[1] = clamp(orbit[1] - turn("ArrowDown", "ArrowUp") * dt * 1.4, -1.5, 1.5);
  const sway = still || thumb ? 0 : 0.10 * Math.sin(now * 0.5), a = -(orbit[0] + sway), c = -orbit[1], ca = Math.cos(a), sa = Math.sin(a), cc = Math.cos(c), sc = Math.sin(c);
  const R = [ca, 0, -sa, sa * sc, cc, ca * sc, sa * cc, -sc, ca * cc], C = motion ? motion.C(ease(clamp(motion.t, 0, 1))) : null; // (first about the upright, then up or down)
  if (!paint) { if (!begun) first(); return; }
  if (!L) size();
  // the vertices, seen from where we are
  const gold = new Set(mode === "reach" ? T.wayHome(v).map(T.key) : []), at = [];
  let n = 0, m = 0;
  for (const o of world) {
    const F = o.F, q = C ? [0, 4, 8, 12].map((i) => C[i] * F[3] + C[i + 1] * F[7] + C[i + 2] * F[11] + C[i + 3] * F[15]) : [F[3], F[7], F[11], F[15]], d = T.distance(o.v), on = gold.has(T.key(o.v)), i = at.length, home = d === 0;
    at.push([q, d, on]);
    const e = 8 * m++; paint.nodes.set(q, e); paint.nodes.set([d, (home ? 0.30 : i ? 0.17 : 0.24), home || !i ? 2 : 1, 0], e + 4);
    if (o.from >= 0) { const [r, f, was] = at[o.from], k = 12 * n++, bright = on && was ? 2 : 0.8; paint.tubes.set(r, k); paint.tubes.set(q, k + 4); paint.tubes.set([f, d, bright === 2 ? 0.075 : 0.05, bright], k + 8); }
  }
  paint.paint({ T: R, zoom: L.zoom, lift: L.lift, off: L.off, tubeCount: n, nodeCount: m });
  // the names of the doors, beside the neighbours
  const spans = $("marks").children, see = (q) => { const s = 1 + q[3], [x, y, z] = [0, 3, 6].map((i) => (R[i] * q[0] + R[i + 1] * q[1] + R[i + 2] * q[2]) / s), W = L.off - z; return [innerWidth * (0.5 + 0.5 * L.zoom[0] * x / W), innerHeight * (0.5 - 0.5 * (L.zoom[1] * y / W + L.lift)), z]; };
  places = Array(p + 1).fill([-1e4, -1e4]); let homeAt = null;
  world.forEach((o, i) => { if (o.deep === 1) places[o.door] = see(at[i][0]); if (at[i][1] === 0 && i) homeAt = mode === "reach" || o.deep < 4 ? see(at[i][0]) : null; });
  const near = motion ? [] : world.flatMap((o, i) => { if (o.deep > 3) return []; const q = see(at[i][0]); if (o.deep === 0) return [q]; const f = see(at[o.from][0]); return [q, [(q[0] + f[0]) / 2, (q[1] + f[1]) / 2], [(3 * q[0] + f[0]) / 4, (3 * q[1] + f[1]) / 4]]; });
  const taken = [], middle = see([0, 0, 0, 1]), rim = innerHeight * 0.5 * L.zoom[1] / Math.sqrt(L.off * L.off - 1);
  for (let j = 0; j <= p + 1; j++) {
    const s = spans[j], q = j <= p ? places[j] : homeAt; if (!s) continue;
    if (motion || !q) { s.style.opacity = "0"; continue; }
    const place = (k) => { const r = 25 + 5 * Math.floor(k / 12); return [q[0] + r * Math.cos(k * Math.PI / 6), q[1] + r * Math.sin(k * Math.PI / 6)]; };
    const room = (k) => { const [x, y] = place(k); return Math.min(j > p ? rim - 24 - Math.hypot(x - middle[0], y - middle[1]) : 22, taken.reduce((l, c) => Math.min(l, Math.max((Math.abs(c[0] - x) - c[2]) / 2, Math.abs(c[1] - y) - 26)), near.reduce((l, c) => Math.min(l, Math.hypot(c[0] - x, c[1] - y)), j > p ? 30 : 22))) - 3 * Math.floor(k / 12); };
    // (beside the vertex where most is free; it stays on its side until another one is clearly better)
    let k = sides[j] ?? -1, best = k < 0 ? -1e4 : room(k) + 5; for (let i = 0; i < (j > p ? 48 : 12); i++) { const l = room(i); if (l > best) { best = l; k = i; } } sides[j] = k; const [x, y] = place(k); taken.push([x, y, j < p ? 28 : 42]);
    s.style.opacity = j <= p && q[2] < -0.2 ? "0.6" : "1"; s.style.transform = `translate(${x - s.offsetWidth / 2}px, ${y - 14}px)`;
  }
  if (!begun) first();
}
function first() {
  begun = true;
  requestAnimationFrame(() => { performance.mark("first picture"); setTimeout(() => import("../engine.js").then(({ engine }) => engine({ setup: EXACT + "\nlook(2, 0, '0', [1], '1/3')\n", sage: false })).then((e) => { sb = e; ask(); }).catch((e) => { console.error(e); failed = true; tell(); }), 60); });
}
begin(); size();
requestAnimationFrame(frame);
window.tree = { get state() { return { p, mode, m: v.m, key: T.key(v), distance: T.distance(v), doors, x: target(), far, moving: !!motion || queue.length > 0, engine: !!sb, said, ready: !!said && asked === id() && !motion && !queue.length, scaleBy }; } };
