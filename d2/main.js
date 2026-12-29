// Two trays, one map: exact above, rounded below. What the numbers say comes from the engine (map.js); between its answers the picture is carried on in the browser's own numbers.
import { STARTS, begin, most, python, step, wrap } from "./map.js";
import { drawing } from "./draw.js";
import { engine } from "../engine.js";

const $ = (id) => document.getElementById(id), calm = matchMedia("(prefers-reduced-motion: reduce)");
const picture = drawing($("stage")), STEP = 10, MOST = 10;
const FIRST = [1, 10, 2, 18, 8];     // one step is made at the start, so that the lines have numbers in them
let digits = 2, count = 1, ring = 0;
let done = [FIRST], ahead = [FIRST]; // all steps so far, also those back; the ones that can still be undone
let at = [], trail = [[], []];       // the beads after all steps, in both trays; the last legs of the ringed bead
let mode = "start";                  // start | out | back | home
let told = null, sb = null, busy = false, sent = 0, fresh = true, starts = 1, broken = false, changed = true;
const minus = "\u2212";

// ---- steps
function make(s) {
  for (const k of [0, 1]) at[k] = at[k].map((p, i) => { const q = step(p, s, k ? digits : 0); if (i === ring) { trail[k].push({ from: p, via: q.via, to: q.to, way: s[0] }); if (trail[k].length > 24) trail[k].shift(); } return q.to; });
  changed = true;
}
function redo() { at = [begin(count), begin(count, digits)]; trail = [[], []]; for (const s of done) make(s); fresh = true; sent = 0; told = null; pump(); }
function add(s) { done.push(s); make(s); pump(); }

// ---- the engine: one question at a time, with the steps it doesn't know yet
engine({ sage: false, setup: python }).then((e) => { sb = e; pump(); }, () => { broken = true; say(); });
async function pump() {
  if (!sb || busy) return;
  if (sb.starts !== starts) { starts = sb.starts; fresh = true; sent = 0; }
  if (!fresh && sent === done.length && told) return;
  busy = true; const part = done.slice(sent, sent + 60), first = fresh, upto = sent + part.length, key = `${digits} ${count} ${ring}`, log = done; fresh = false; sent = upto;
  try {
    const a = await sb.compute("if N0: fresh(B0, D0, K0)\ngo(s)\nout = tell()", { vars: { N0: first, s: part, B0: count, D0: digits, K0: ring } });
    if (log === done && key === `${digits} ${count} ${ring}` && !fresh) {
      told = a; a.upto = upto;
      if (upto === done.length) { [a.e, a.r].forEach((p, k) => { p.forEach((q, i) => { check.off[k] = Math.max(check.off[k], Math.abs(wrap(q[0] - at[k][i][0])), Math.abs(wrap(q[1] - at[k][i][1]))); }); at[k] = p; }); changed = true; }
      write(); say();
    }
  } catch (e) { check.errors.push(e.message); fresh = true; sent = 0; await new Promise((ok) => setTimeout(() => ok(), 300)); }
  busy = false; pump();
}
const check = globalThis.shears = { errors: [], off: [0, 0], frames: [], work: [], state: () => ({ mode, digits, count, ring, done, left: ahead.length, told, busy, boxes }) }; // (for the test only)

// ---- the lines with their numbers
const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const two = (v) => (v < 0 ? minus : "") + "0." + String(Math.abs(v)).padStart(2, "0").replace(/0$/, "");
const hundredth = (v) => (v === 0 ? "0" : Math.abs(v) === 100 ? (v < 0 ? minus : "") + "1" : two(v));
let decimals = 5; const short = (t) => { const i = t ? t.indexOf(".") : -1; return i < 0 || t.replace("\u2026", "").length <= i + 1 + decimals ? t : t.slice(0, i + 1 + decimals) + "\u2026"; }; // (as many as the line has room for)
function values(id, [a, d, c, sum, end], rounded) {
  const n = $(id).querySelectorAll("mn"), o = $(id).querySelectorAll("mo"), less = d.startsWith(minus);
  [a, c, sum, end] = [a, c, sum, end].map(short); put(n[0], a); put(o[0], less ? minus : "+"); put(n[1], less ? d.slice(1) : d); put(n[2], c); put(n[3], sum); if (rounded) { put(n[4], end); for (const q of [o[2], n[3]]) q.classList.toggle("skip", decimals < 5 || digits > 3); }
  const f = (t) => Number(t.replace(minus, "-").replace("\u2026", "")); put(o[2], Math.abs(f(a) + f(d) * f(c) - f(sum)) > 0.5 ? "\u2261" : "="); // (congruent mod 1, if it went over the edge)
}
function write() {
  if (!told) return;
  put($("x"), told.x.length > room ? told.x.slice(0, room) + "\u2026" : told.x); put($("places"), `${told.places} ${told.places === 1 ? "decimal" : "decimals"}`); put($("short"), told.short);
  put($("sigma"), told.sigma);
  const r = told.rows; if (!r) return;
  const [x0, y0, x1, y1] = r.finger, n = $("finger").querySelectorAll("mn"); [x0, y0, x1, y1].forEach((v, i) => put(n[[2, 3, 6, 7][i]], hundredth(v)));
  $("rules").classList.toggle("back", r.way < 0); for (const s of $("rules").querySelectorAll(".sign")) put(s, r.way < 0 ? minus : "+");
  values("ex", r.exact.slice(0, 5)); values("ey", r.exact.slice(5)); values("rx", r.round.slice(0, 5), true); values("ry", r.round.slice(5), true);
}
const missed = ([a, b]) => (innerWidth < 340 ? `x${minus}x\u0303 = ${a}, y${minus}y\u0303 = ${b}` : `${digits > 3 && innerWidth < 390 ? "" : "Not back: "}x ${minus} x\u0303 = ${a}, y ${minus} y\u0303 = ${b}`);
function say() {
  put($("digits"), String(digits)); put($("digitword"), digits === 1 ? "significant digit" : "significant digits"); $("less").disabled = digits === 1; $("more").disabled = digits === MOST;
  put($("back"), mode === "back" ? "Stop" : "Undo"); $("back").disabled = mode === "home" || !ahead.length;
  const known = told && told.upto === done.length;
  put($("say"), broken ? "The exact part didn\u2019t load. Open the page again." : mode === "start" ? "Drag in a tray, then undo." : mode === "out" ? `Step ${ahead.length}${ahead.length >= most ? ". That is the most: undo." : ""}` : mode === "back" ? `Undoing step ${Math.max(1, ahead.length)}` : !known ? "Undone"
    : count === 1 ? (told.off ? missed(told.miss) : "Undone: both are back.") : told.off ? `${told.off} of ${count} rounded beads are not back.` : "Undone: all are back.");
}

// ---- the finger
let boxes = [], hold = null, last = [18, 8], tip = [0.18, 0.08], room = 120;
const limit = (v) => Math.max(-50, Math.min(50, v)), place = (e, b) => [(e.clientX - b.x) / b.side - 0.5, (e.clientY - b.y) / b.side - 0.5].map((v) => limit(100 * v) / 100);
const near = (e) => { const d = (b) => Math.hypot(e.clientX - b.x - b.side / 2, e.clientY - b.y - b.side / 2); return d(boxes[0]) < d(boxes[1]) ? 0 : 1; };
function out() { // from here on it goes out again; after an undo with fresh beads
  if (mode === "home") { done = []; ahead = []; redo(); }
  undoing = null; mode = "out";
}
$("stage").addEventListener("pointerdown", (e) => { if (hold) return; e.preventDefault(); const k = near(e); tip = place(e, boxes[k]); last = tip.map((v) => Math.round(100 * v)); hold = { id: e.pointerId, k, moved: false }; if (mode === "back") out(); try { $("stage").setPointerCapture(e.pointerId); } catch { /* it goes on without */ } changed = true; say(); });
function feed(to) {
  tip = to; const n = Math.hypot(100 * to[0] - last[0], 100 * to[1] - last[1]) / STEP; if (n < 1) return;
  if (!hold.moved) { hold.moved = true; out(); }
  const from = last; for (let i = 1; i <= Math.floor(n); i++) if (!go([0, 1].map((j) => Math.round(from[j] + (100 * to[j] - from[j]) * i / n)))) return;
}
function go(to) { if (ahead.length >= most) { last = to; say(); return false; } const s = [1, ...last, ...to]; ahead.push(s); last = to; add(s); say(); return true; }
$("stage").addEventListener("pointermove", (e) => { if (hold?.id !== e.pointerId) return; const all = e.getCoalescedEvents?.() ?? []; for (const c of all.length ? all : [e]) feed(place(c, boxes[hold.k])); changed = true; });
const up = (e) => {
  if (hold?.id !== e.pointerId) return; const { k, moved } = hold; hold = null; changed = true;
  if (moved || count === 1) return; let best = -1, how = 0.09; at[k].forEach((p, i) => { const d = Math.hypot(wrap(p[0] - tip[0]), wrap(p[1] - tip[1])); if (d < how) { how = d; best = i; } }); if (best >= 0 && best !== ring) { ring = best; redo(); }
};
$("stage").addEventListener("pointerup", up); $("stage").addEventListener("pointercancel", up);
$("stage").addEventListener("keydown", (e) => { const d = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key]; if (e.key === "Backspace") { e.preventDefault(); $("back").click(); } if (!d) return; e.preventDefault(); out(); const to = [limit(last[0] + d[0]), limit(last[1] + d[1])]; if (to[0] !== last[0] || to[1] !== last[1]) go(to); tip = to.map((v) => v / 100); });
for (const n of ["touchstart", "touchmove", "gesturestart", "dblclick", "contextmenu"]) document.addEventListener(n, (e) => { if (!e.target.closest("button, #exact")) e.preventDefault(); }, { passive: false });
for (const [id, by] of [["less", -1], ["more", 1]]) $(id).addEventListener("click", () => { digits = Math.max(1, Math.min(MOST, digits + by)); picture.grid(digits); redo(); say(); });
for (const b of document.querySelectorAll("#many button")) b.addEventListener("click", () => { count = Number(b.textContent); if (ring >= count) ring = 0; for (const o of document.querySelectorAll("#many button")) o.setAttribute("aria-pressed", String(o === b)); redo(); say(); });
$("back").addEventListener("click", () => { if (mode === "back") { undoing = null; mode = "out"; } else if (ahead.length) { mode = "back"; total = ahead.length; phase = 0; } say(); });
const exact = (v) => { $("exact").hidden = !v; $("info").setAttribute("aria-expanded", String(v)); (v ? $("close") : $("info")).focus({ preventScroll: true }); };
$("info").addEventListener("click", () => exact(true)); $("close").addEventListener("click", () => exact(false)); document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("exact").hidden) exact(false); });

// ---- undo: step by step, along the same legs
let undoing = null, phase = 0, total = 0;
const along = (p, q, t) => [wrap(p[0] + wrap(q[0] - p[0]) * t), wrap(p[1] + wrap(q[1] - p[1]) * t)];
function goBack(dt) {
  phase += dt * Math.max(3, Math.min(30, total / 5));
  while (mode === "back" && (!undoing || phase >= 1)) {
    if (undoing) phase -= 1;
    const s = ahead.pop(); if (!s) { undoing = null; mode = "home"; say(); return; }
    undoing = { from: at.map((t) => t.map((p) => p)), s: [-1, ...s.slice(1)] }; add(undoing.s); last = [s[1], s[2]]; say();
    undoing.via = undoing.from.map((t, k) => t.map((p) => step(p, undoing.s, k ? digits : 0).via)); undoing.to = at;
  }
}
let before = 0;
function frame(now) {
  requestAnimationFrame(frame); const ms = now - before, dt = Math.min(0.05, ms / 1000 || 0.016); before = now;
  if (mode === "back") goBack(dt);
  let shown = at, legs = trail;
  if (hold?.moved && ahead.length < most) { const s = [1, ...last, 100 * tip[0], 100 * tip[1]]; shown = at.map((t) => t.map((p) => step(p, s).to)); }
  if (undoing && mode === "back") { changed = true; const t = calm.matches ? 1 : Math.min(1, phase); shown = at.map((list, k) => list.map((p, i) => (t < 0.5 ? along(undoing.from[k][i], undoing.via[k][i], 2 * t) : along(undoing.via[k][i], undoing.to[k][i], 2 * t - 1)))); }
  if (changed) { changed = false; const t0 = performance.now(); picture.show({ at: shown, ring, trail: legs, ends }); check.work.push(performance.now() - t0); check.frames.push(Math.round(ms)); if (check.frames.length > 3000) check.frames.length = check.work.length = 0; }
}

// ---- where everything is
let ends = [];
function lay() {
  const w = innerWidth, h = innerHeight, s = getComputedStyle($("safe")), pad = (n) => parseFloat(s["padding" + n]) || 0, wide = w > h * 1.1; const big = wide && w > 1000 && h > 640; document.body.classList.toggle("large", big); document.body.classList.toggle("narrow", w < 340); decimals = w < 340 ? 3 : 5;
  const L = Math.max(14, pad("Left")), R = Math.max(14, pad("Right")), T = Math.max(8, pad("Top")), B = Math.max(10, pad("Bottom") - 6), rim = 8, gap = 14; let side, col, left, high, area;
  const box = (id, x, y, width, height) => { const e = $(id).style; e.left = x + "px"; e.top = y + "px"; e.width = width + "px"; e.height = height ? height + "px" : "auto"; };
  if (wide) {
    side = Math.floor(Math.min((h - T - B - gap - 4 * rim) / 2, w * 0.3)); col = Math.min(240, Math.max(132, w * 0.16)); const text = Math.min(w > 1000 ? 560 : 480, w - L - R - side - 2 * rim - col - 36);
    left = Math.max(L, (w - side - 2 * rim - col - 36 - text) / 2) + rim; high = (h - 2 * side - gap - 4 * rim) / 2 + rim; area = left + side + rim + 12 + col + 24;
    box("panel", area, 0, text); const tall = $("panel").offsetHeight + 62; box("panel", area, Math.max(T, (h - tall) / 2), text); box("bar", area, Math.min(h - B - 50, Math.max(T, (h - tall) / 2) + tall - 48), text, 48);
  } else {
    const all = Math.min(w - L - R, 560); left = (w - all) / 2; box("panel", left, 0, all); const tall = $("panel").offsetHeight;
    col = 126; side = Math.floor(Math.min(all - col - 12 - 2 * rim, (h - T - B - 48 - 10 - tall - 12 - gap - 4 * rim) / 2)); const spare = h - T - B - 48 - 10 - tall - 12 - gap - 4 * rim - 2 * side; high = T + rim + Math.min(10, spare / 4);
    col = all - side - 2 * rim - 12; left += rim; const under = high + 2 * side + gap + 3 * rim + 12; box("panel", (w - all) / 2, under + Math.max(0, Math.min(16, (h - B - 58 - under - tall) / 2)), all); box("bar", (w - all) / 2, h - B - 48, all, 48);
  }
  document.body.classList.toggle("tight", side < 150);
  boxes = [{ x: left, y: high, side }, { x: left, y: high + side + 2 * rim + gap, side }];
  const cx = left + side + rim + 12; box("up", cx, boxes[0].y - rim, col, side + 2 * rim); box("low", cx, boxes[1].y - rim, col, side + 2 * rim);
  room = Math.max(24, Math.floor((side + 2 * rim - 54) / (big ? 23.2 : 20.5)) * Math.floor(col / (big ? 10.9 : 9.05)) - 7);
  ends = [["up", "x"], ["low", "short"]].map(([id]) => { const q = $(id).querySelector("math").getBoundingClientRect(); return { x: q.left - 3, y: q.top + q.height / 2 }; });
  picture.lay(w, h, boxes); changed = true; write();
}
at = [begin(count), begin(count, digits)]; make(FIRST);
addEventListener("resize", lay); addEventListener("orientationchange", () => setTimeout(() => lay(), 200)); document.fonts?.ready.then(lay); lay(); say();
requestAnimationFrame((t) => { frame(t); requestAnimationFrame(() => performance.mark("first picture")); });
