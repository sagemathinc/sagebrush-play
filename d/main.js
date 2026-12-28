// Unstir: two trays with the same beads. A finger stirs both; going back undoes every step. The upper tray keeps every digit, the lower one only a few.
// Where the beads really are is worked out by the engine (stir.js); between its answers the picture is carried on in the browser's own numbers.
import { drawing } from "./draw.js";
import { COUNT, GRID, python, move, rounded, snap, start, untell, wrap } from "./stir.js";
import { sound } from "./sound.js";
import { engine } from "../engine.js";

const $ = (id) => document.getElementById(id), calm = matchMedia("(prefers-reduced-motion: reduce)");
const STEP = 1 / 16, FULL = 420, AHEAD = 160, FAR = 1 / 50, MOST = 20, LEAD = 40;
const picture = drawing($("stage")), voice = sound(), many = (n) => n.toLocaleString("en-US");
const home = Float64Array.from(start, (v) => v / 4096);

let digits = 2;                      // (few enough that one small circle already breaks the lower flower)
let done = [];                       // every step so far, also those back
let ahead = [];                      // the steps that can still be undone
let trays = [side(home), side(rounded(digits))]; trays[1].reset = true;
let mode = "wait";                   // wait (nobody touched yet) | stir | back | home
let truth = null;                    // what the engine said about the state after all of `done`
let sb = null, busy = false, broken = false, cost = 25;
// p: after all steps, for the picture; told: what the engine said, after `upto` steps; run: which start the engine's answer belongs to
function side(p) { return { p: Float64Array.from(p), upto: 0, run: 0, reset: false, held: null, from: null, fromAt: 0 }; }

// ---- steps
function step(s) { done.push(s); truth = null; move(trays[0].p, s); move(trays[1].p, s, digits); pump(); }
function glide(t, shown) { t.from = Float64Array.from(shown); t.fromAt = performance.now(); }
function again() {                   // fresh beads in both trays
  done = []; ahead = []; truth = null;
  [home, rounded(digits)].forEach((p, k) => { const t = trays[k]; glide(t, view[k]); t.p.set(p); t.upto = 0; t.run++; t.reset = true; t.held = null; t.again = false; });
  numbers = [null, null]; replay = null; say();
}
function setDigits(n) {
  n = Math.max(1, Math.min(MOST, n)); if (n === digits) return;
  voice.touch(); voice.tick(n > digits); digits = n;
  const t = trays[1]; glide(t, view[1]); t.upto = 0; t.run++; t.reset = true; t.again = done.length > 0; truth = null; t.held = null;
  if (!done.length) t.p.set(rounded(n)); else { t.held = Float64Array.from(view[1]); replay = n < 14 ? { p: rounded(n), at: 0 } : null; } // (so many digits only the engine can do: wait for it)
  say(); pump();
}

// the same steps again with other digits, a little in every frame; the old picture stays until it is there
let replay = null;
function play() {
  const t = trays[1], end = performance.now() + 7;
  while (replay.at < done.length && performance.now() < end) for (let i = 0; i < 8 && replay.at < done.length; i++) move(replay.p, done[replay.at++], digits);
  if (replay.at < done.length) return;
  t.p.set(replay.p); glide(t, t.held); t.held = null; replay = null; changed = true;
}

// ---- the engine: one question at a time, each with the steps it hasn't done yet
engine({ sage: false, setup: python }).then((e) => { sb = e; pump(); }, () => { broken = true; $("top").firstChild.textContent = "16 digits"; say(); });
let starts = 1;
async function pump() {
  if (!sb || busy) return;
  if (sb.starts !== starts) { starts = sb.starts; for (const t of trays) { t.upto = 0; t.run++; t.reset = true; } }
  const n = Math.max(1, Math.min(60, Math.floor((trays[1].again && trays[0].upto === done.length ? 260 : 110) / cost))), part = trays.map((t) => done.slice(t.upto, t.upto + n));
  if (truth || !(part[0].length || part[1].length || trays.some((t) => t.reset) || !numbers[0])) return;
  busy = true;
  const quiet = !part[0].length && !trays[0].reset && trays[1].again && trays[1].upto + part[1].length < done.length; // (many steps to do again for the lower tray alone: no picture in between)
  const run = trays.map((t) => t.run), code = `${trays[0].reset ? "fresh()\n" : ""}${trays[1].reset ? "fresh(D0)\n" : ""}go(e, r)\nout = ${quiet ? "None" : "tell()"}`, t0 = performance.now();
  for (const t of trays) t.reset = false;
  try {
    const a = await sb.compute(code, { vars: { e: part[0], r: part[1], D0: digits } });
    const both = part[0].length + part[1].length; if (both) cost = Math.min(60, 0.7 * cost + 0.3 * 2 * Math.max(1, performance.now() - t0 - 12) / both); // (one slow answer mustn't make all later questions small)
    const got = quiet ? null : untell(a.at);
    trays.forEach((t, k) => {
      if (t.run !== run[k]) return;
      t.upto += part[k].length; if (quiet) return;
      const p = k ? got.r : got.e; if (k) snap(p, digits); for (let i = t.upto; i < done.length; i++) move(p, done[i], k ? digits : 0);
      let off = 0; for (let i = 0; i < p.length; i++) off = Math.max(off, Math.abs(wrap(p[i] - t.p[i])));
      if (k === 0) check.off = Math.max(check.off, off);
      if (k && t.again && t.upto < done.length) return; // (the picture waits for the end of it)
      t.again = false;
      if (off > 0.002 || t.held) { if (k && !t.held) check.fixed++; glide(t, t.held ?? view[k]); }
      if (k) replay = null;
      t.held = null; t.p.set(p); numbers[k] = k ? a.short : a.long;
    });
    if (!quiet && trays.every((t, k) => t.run === run[k] && t.upto === done.length)) {
      let lost = 0; for (let i = 0; i < COUNT; i++) if (Math.hypot(wrap(got.e[2 * i] - got.r[2 * i]), wrap(got.e[2 * i + 1] - got.r[2 * i + 1])) > FAR) lost++;
      truth = { lost, home: a.home };
    }
  } catch (e) { check.errors.push(e.message); await new Promise((ok) => setTimeout(ok, 400)); for (const t of trays) { t.upto = 0; t.run++; t.reset = true; } }
  busy = false; changed = true; say(); pump();
}
const check = globalThis.unstir = { off: 0, fixed: 0, errors: [], work: [], draw: [], state: () => ({ mode, digits, steps: done.length, left: ahead.length, upto: trays.map((t) => t.upto), truth, cost, numbers }) }; // (for the test only)

// ---- words
let numbers = [null, null], settled = null;
const ripple = [-1, -1];             // when all beads are back, a wave runs through the tray (its radius; -1: none)
function say() {
  const t = truth, kept = numbers[0] === null ? null : numbers[0].replace(/^-?0(\.0*)?/, "").length || 1 /* 0 itself: one digit */, arrived = mode === "home" && t?.home, brief = arrived && t.lost < COUNT / 40 && done.length < 30; // (brief: hardly stirred, hardly broken)
  if (broken) $("long").textContent = "the exact part didn’t load"; else if (kept !== null) $("long").textContent = kept === 1 ? "1 digit" : `${many(kept)} digits`; // (until the engine's first answer it says "loading", from the page itself)
  $("digits").textContent = digits; $("word").textContent = digits === 1 ? "digit" : "digits";
  $("less").disabled = digits === 1; $("more").disabled = digits === MOST;
  $("topsay").textContent = arrived ? "all back" : "";
  $("lowsay").textContent = !done.length ? "" : !t ? (mode === "home" ? (broken ? "" : "…") : $("lowsay").textContent) : t.lost ? `${many(t.lost)} lost` : arrived ? "all close" : "";
  $("more").classList.toggle("call", !!(arrived && t.lost && !brief && digits < MOST));
  const full = ahead.length >= FULL;
  $("back").hidden = mode === "home" || !(ahead.length > (hold ? 5 : 0) || mode === "back"); $("back").classList.toggle("busy", mode === "back"); $("back").lastElementChild.textContent = mode === "back" ? "Stop" : full ? "Full. Unstir" : "Unstir";
  const h = $("hint"); h.hidden = !$("back").hidden;
  h.textContent = mode !== "home" ? "Stir a circle, then tap Unstir." : !arrived ? (broken ? "Open the page again for the exact part" : "Checking every bead" + (done.length > 120 ? ` ${Math.floor(100 * Math.min(trays[0].upto, trays[1].upto) / done.length)}%` : "")) : t.lost && brief ? `${t.lost === 1 ? "One bead" : `${t.lost} beads`} didn’t come back. Stir a bigger circle.` : t.lost ? `${digits} ${digits === 1 ? "digit wasn’t" : "digits weren’t"} enough.${digits < MOST ? " Try more." : ""}` : `${digits} ${digits === 1 ? "digit" : "digits"} kept them close. Stir longer.`;
  if (arrived && settled !== t) { if (!settled || !t.lost) voice.home(t.lost / COUNT); if (!settled) ripple[0] = 0; if (!t.lost) ripple[1] = calm.matches ? -1 : settled ? 0 : -0.35; if (calm.matches) ripple[0] = -1; settled = t; }
}

// ---- the finger
let boxes = [], hold = null, last = [0, 0], tip = [0, 0], pace = 0;
const press = (e) => { const d = (b) => Math.hypot(e.clientX - b.x - b.side / 2, e.clientY - b.y - b.side / 2); return d(boxes[0]) < d(boxes[1]) ? boxes[0] : boxes[1]; };
const place = (e, b) => [(e.clientX - b.x) / b.side - 0.5, (e.clientY - b.y) / b.side - 0.5], grid = (v) => Math.round(v * GRID);
$("stage").addEventListener("pointerdown", (e) => {
  if (hold) return; e.preventDefault(); voice.touch();
  if (mode === "home") again(); else if (mode === "back" && undoing) { undoing = null; trays.forEach((t, k) => glide(t, view[k])); }
  if (mode === "wait") trays.forEach((t, k) => glide(t, view[k]));
  mode = "stir"; settled = null; hold = { id: e.pointerId, box: press(e) }; tip = place(e, hold.box); last = tip.map(grid);
  try { $("stage").setPointerCapture(e.pointerId); } catch {}
  say();
});
function feed(to) {
  pace += Math.hypot(to[0] - tip[0], to[1] - tip[1]); tip = to;
  const dx = to[0] - last[0] / GRID, dy = to[1] - last[1] / GRID, n = Math.floor(Math.hypot(dx, dy) / STEP), from = last;
  for (let i = 1; i <= n; i++) if (!put([from[0] + dx * GRID * i / n, from[1] + dy * GRID * i / n])) return;
}
function put(to) {
  to = to.map(Math.round);
  if (to[0] === last[0] && to[1] === last[1]) return true;
  if (ahead.length >= FULL || done.length - trays[0].upto >= AHEAD) { last = to; return false; }
  const s = [1, last[0], last[1], to[0], to[1]]; ahead.push(s); step(s); last = to;
  if (ahead.length === 6 || ahead.length === FULL) say();
  return true;
}
$("stage").addEventListener("pointermove", (e) => { if (hold?.id !== e.pointerId) return; const all = e.getCoalescedEvents?.() ?? []; for (const c of all.length ? all : [e]) feed(place(c, hold.box)); });
const up = (e) => { if (hold?.id !== e.pointerId) return; put(tip.map((v) => v * GRID)); hold = null; voice.touch(); say(); };
$("stage").addEventListener("pointerup", up); $("stage").addEventListener("pointercancel", up);
for (const n of ["touchstart", "touchmove", "gesturestart", "dblclick", "contextmenu"]) document.addEventListener(n, (e) => { if (!e.target.closest?.("button")) e.preventDefault(); }, { passive: false });
for (const [id, by] of [["less", -1], ["more", 1]]) {
  let timer; const b = $(id), stop = () => clearTimeout(timer);
  b.addEventListener("click", (e) => { if (e.detail === 0 || !b.long) setDigits(digits + by); b.long = false; });
  b.addEventListener("pointerdown", () => { b.long = false; const more = () => { b.long = true; setDigits(digits + by); timer = setTimeout(more, 260); }; timer = setTimeout(more, 500); });
  for (const n of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(n, stop);
}
$("sound").addEventListener("click", () => { const v = $("sound").getAttribute("aria-pressed") !== "true"; $("sound").setAttribute("aria-pressed", v); voice.touch(); voice.set(v); });
$("back").addEventListener("click", () => {
  voice.touch();
  if (mode === "back") { mode = "stir"; if (undoing) { undoing = null; trays.forEach((t, k) => glide(t, view[k])); } } else if (ahead.length) { mode = "back"; settled = null; total = ahead.length; phase = 0; undoing = null; }
  say();
});

// ---- going back: step by step, the finger's path backwards
let undoing = null, phase = 0, total = 0;
function goBack(dt) {
  if (!hold && mode === "back") {
    const gone = total - ahead.length, soft = Math.min(1, 0.25 + gone / 8, 0.2 + (ahead.length + 1) / 10);
    // never far ahead of the engine: the browser's own numbers would soon show the exact tray wrongly
    const lead = sb ? done.length - Math.min(trays[0].upto, trays[1].again ? done.length : trays[1].upto) : 0;
    phase += dt * soft * Math.max(20, Math.min(46, total / 4.5)) * Math.max(0, Math.min(1, (LEAD - lead) / 20));
    while (!undoing || phase >= 1) {
      if (undoing) phase -= 1;
      const s = ahead.pop();
      if (!s) { undoing = null; mode = "home"; say(); return; }
      undoing = s; step([-1, s[1], s[2], s[3], s[4]]);
    }
  }
}

// ---- before the first touch: an unseen finger stirs a little, and goes back
const HINT = Array.from({ length: 19 }, (_, i) => { const a = -2.5 + i * 2 * Math.PI / 18; return [grid(0.01 + 0.2 * Math.cos(a)), grid(0.02 + 0.2 * Math.sin(a))]; });
const hinted = [Float64Array.from(home), Float64Array.from(home)];
const between = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// ---- the picture
const view = [Float64Array.from(home), Float64Array.from(home)], lost = [new Float32Array(COUNT), new Float32Array(COUNT)], f = { x: 0, y: 0, press: 0 };
// a phone that can't keep up gets a coarser picture, as long as that helps (it doesn't if the phone itself allows only 30 frames)
let frames = 0, spent = 0, was = 0, settledSize = false;
function tempo(dt) {
  if (settledSize) return; frames++; spent += dt; if (frames < 60) return;
  const now = spent / frames; frames = spent = 0;
  if (was && now > 0.88 * was) { picture.fine(1.25); settledSize = true; } else if (now > 0.023 && picture.fine(0.8)) was = now; else if (was) settledSize = true;
}
let before = 0, changed = true, speed = 0, sour = 0, born = 0;
function frame(now) {
  requestAnimationFrame(frame); const t0 = performance.now();
  const dt = Math.min(0.05, (now - before) / 1000 || 0.016); before = now; born ||= now;
  if (mode === "back") goBack(dt);
  if (replay) play();
  let want = 0, part = null;
  if (mode === "wait" && !calm.matches && now - born > 700) {
    const t = ((now - born - 700) / 5600) % 1, s = 0.5 - 0.5 * Math.cos(2 * Math.PI * Math.min(1, t / 0.9)), at = s * (HINT.length - 1), n = Math.min(HINT.length - 2, Math.floor(at));
    hinted.forEach((p, k) => { p.set(k ? rounded(digits) : home); for (let i = 0; i < n; i++) move(p, [1, ...HINT[i], ...HINT[i + 1]], k ? digits : 0); });
    part = [1, ...HINT[n], ...between(HINT[n], HINT[n + 1], at - n)]; want = t < 0.9 ? 0.9 : 0;
  } else if (hold) { part = ahead.length < FULL ? [1, last[0], last[1], tip[0] * GRID, tip[1] * GRID] : null; want = 1; } else if (undoing) { part = [1, undoing[1], undoing[2], ...between([undoing[3], undoing[4]], [undoing[1], undoing[2]], Math.min(1, phase))]; want = 0.8; pace += dt * 0.7; }
  if (part) { f.x = part[3] / GRID; f.y = part[4] / GRID; }
  f.press += (want - f.press) * Math.min(1, dt * 12); if (f.press < 0.004) f.press = 0;
  let moving = !!part || f.press > 0 || changed; changed = false;
  for (const k of [0, 1]) if (ripple[k] > -1) { ripple[k] += dt * 0.75; if (ripple[k] > 0.85) ripple[k] = -1; moving = true; }
  if (moving) tempo(dt);
  trays.forEach((t, k) => {
    const v = view[k]; v.set(mode === "wait" && part ? hinted[k] : t.held ?? t.p); if (part && !t.held) move(v, part);
    if (t.from) {
      const s = Math.min(1, (now - t.fromAt) / 420), w = (1 - s) ** 3; moving = true;
      if (s < 1) for (let i = 0; i < v.length; i++) v[i] = wrap(v[i] + wrap(t.from[i] - v[i]) * w); else t.from = null;
    }
  });
  let sum = 0; const L = lost[1], a = view[0], b = view[1], soft = Math.min(1, dt * 9);
  if (moving || sour > 0) for (let i = 0; i < COUNT; i++) {
    const x = wrap(a[2 * i] - b[2 * i]), y = wrap(a[2 * i + 1] - b[2 * i + 1]), d = Math.sqrt(x * x + y * y), to = d < 0.012 ? 0 : d > 0.028 ? 1 : (d - 0.012) / 0.016;
    if (Math.abs(to - L[i]) > 0.004) { L[i] += (to - L[i]) * soft; moving = true; } else L[i] = to;
    if (d > FAR) sum++;
  } else sum = sour * COUNT;
  sour = sum / COUNT;
  speed += (Math.min(1, pace / dt / 1.6) - speed) * Math.min(1, dt * 8); pace = 0;
  voice.follow(mode === "wait" ? 0 : speed, sour, f.y * 2, mode === "back");
  if (moving) { const t1 = performance.now(); picture.show(view, lost, f, numbers, ripple); check.work.push(t1 - t0); check.draw.push(performance.now() - t1); if (check.work.length > 4000) check.work.length = check.draw.length = 0; }
}

function lay() {
  const w = innerWidth, h = innerHeight, s = getComputedStyle($("safe")), [st, sr, sb_, sl] = ["Top", "Right", "Bottom", "Left"].map((n) => parseFloat(s["padding" + n]) || 0);
  const wide = w > h * 1.05, one = wide ? 44 : 34, two = 44, foot = 62, rim = 9, low = Math.max(sb_ - 8, 6), high = Math.max(st, 4), L = Math.max(sl, 12), R = Math.max(sr, 12), all = w - L - R;
  let bar;
  if (wide) { // sideways: the trays beside each other, the button at the right
    const col = 132, side = Math.floor(Math.min((all - col - 16 - 4 * rim) / 2, h - high - low - two - 2 * rim)), x = L + Math.max(0, (all - col - 16 - 4 * rim - 2 * side) / 2) + rim, y = high + (h - high - low - two - 2 * rim - side) / 2 + two + rim;
    boxes = [{ x, y, side }, { x: x + side + 2 * rim + 8, y, side }];
    bar = [x + 2 * side + 3 * rim + 16, col, y - rim, side + 2 * rim];
  } else {
    const rest = h - high - low - foot - one - two - 4 * rim, side = Math.floor(Math.min(all - 2 * rim, rest / 2)), x = (w - side) / 2, y = high + Math.max(0, rest / 2 - side) + one + rim, wide = Math.min(all, 420);
    boxes = [{ x, y, side }, { x, y: y + side + 2 * rim + two, side }];
    bar = [(w + L - R - wide) / 2, wide, Math.min(boxes[1].y + side + rim + 4, h - low - foot), foot];
  }
  document.body.classList.toggle("wide", wide);
  [["top", 0], ["low", 1]].forEach(([id, k]) => { const b = boxes[k], width = wide ? b.side : Math.max(b.side, Math.min(all - 8, 330)), height = k ? two : one; Object.assign($(id).style, { left: b.x + (b.side - width) / 2 + "px", width: width + "px", top: b.y - rim - height + "px", height: height + "px" }); });
  ["left", "width", "top", "height"].forEach((n, i) => { $("bar").style[n] = bar[i] + "px"; });
  picture.lay(w, h, boxes); changed = true;
}
addEventListener("resize", lay); addEventListener("orientationchange", () => setTimeout(lay, 200)); lay();
document.addEventListener("visibilitychange", () => { if (document.hidden) voice.sleep(); else changed = true; });
$("stage").addEventListener("webglcontextrestored", () => { changed = true; }, true);
requestAnimationFrame((t) => { frame(t); requestAnimationFrame(() => performance.mark("first picture")); });
