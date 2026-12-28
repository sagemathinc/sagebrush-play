// The way round. A light on a lake is the number c; the stars above are the solutions of z^n - n z + c = 0.
import * as C from "./core.js";
import { painter, rgb } from "./draw.js";
import { sounds } from "./sound.js";
import { PROOF } from "./proof.js";
import { engine } from "../engine.js";

const $ = (s) => document.querySelector(s), calm = matchMedia("(prefers-reduced-motion: reduce)");
const HUES = ["#fff0c9", "#ff6f61", "#ffc145", "#4fd6c8", "#8f8cff", "#8fe36b"].map(rgb), PETALS = [0, 3, 4, 5, 6, 8], WARM = rgb("#ffdca6"), PALE = rgb("#c9d3e6");
const LAKES = [
  { n: 2, start: [1, 0], say: "Bring each star to its own colour.", small: "Move the light.", tip: "Take the light all the way round the post, and home.",
    won: "The light is back where it was. The stars are not.", more: "What counts is the way round." },
  { n: 3, start: [1, 0, 2], say: "Which post?", tip: "Move toward a post and see which two stars lean together.",
    won: "At a post, two stars become one.", more: "Once round it, and those two have changed places." },
  { n: 3, start: [1, 2, 0], say: "Now all three.", tip: "One post, home, then the other. The order matters.",
    won: "First one post, then the other: all three move on.", more: "The other order sends them the other way." },
  { n: 3, start: [0, 2, 1], say: "No post joins these two.", tip: "Bring one of them to the middle first.",
    won: "Round one, round the other, round the first again.", more: "Make way, exchange, put back." },
  { n: 3, start: [1, 2, 0], unwound: 1, say: "All three again, and leave no turn on a post.", tip: "What you wind, unwind: but not in the order you'd expect.",
    won: "Every turn was taken back, and still the stars have moved.", more: "So no formula with a single layer of roots gives these stars. Your walk is the proof." },
  { n: 5, start: [1, 3, 4, 0, 2], say: "Five stars, four posts.", tip: "Every turn exchanges the star in the middle with one outside.",
    won: "Every order of the five can be reached.", more: "All 120 of them, by going round and coming home." },
  { n: 5, start: [0, 1, 2, 3, 4], unwound: 2, say: "Move the stars. Leave no trace.", small: () => (S.knots.length === 2 ? "Your two knots are still here." : "First, unwind every post again: that ties a knot."),
    tip: () => (!S.knots.length ? "Tie it as in the fifth lake: two posts, every turn taken back." : S.knots.length === 1 ? "Tie the second knot round another pair of posts."
      : String(S.word) === String(C.reduce(S.knots.flat())) ? "Now tap their back arrows, in the same order." : S.word.length ? "Begin again: the knots stay. Then walk both, and both backwards, in the same order." : "Walk both knots, then both backwards, in the same order."),
    won: "Two layers of roots can't do it either.", more: "Your walk is the proof. With five stars no number of layers is enough: see why under the question mark." },
  { n: 5, free: true, say: "Any lake you like." },
];

// ---- without WebGL 2 there is nothing to play with: say so
let art;
try { art = painter(); } catch (e) {
  $("#stage").innerHTML = `<p class="nogl">This page is a lake with a light on it, drawn with WebGL 2, and this browser doesn't offer it. An iPhone has it from iOS 15 on; Lockdown Mode turns it off.</p>`;
  for (const s of ["header", "footer", "#state"]) $(s).remove();
  performance.mark("first picture"); performance.mark("engine ready");
  throw e;
}
$("#stage").append(art.canvas);
const U = art.u;

// ---- where things are
const L = {};
function layout() {
  const W = innerWidth, H = innerHeight, s = getComputedStyle($("#safe")), top = Math.max(6, parseFloat(s.paddingTop)), bottom = parseFloat(s.paddingBottom), left = parseFloat(s.paddingLeft), right = parseFloat(s.paddingRight);
  const wide = W > H * 1.05, say = $("#say").style, state = $("#state").style;
  Object.assign(L, { W, H, wide, tilt: 0.82, persp: 0.15 });
  if (!wide) {
    const mist = L.mist = Math.round(top + 104 + (H - top - 104 - bottom) * 0.44), sky0 = top + (H < 620 ? 112 : 104);
    L.skyS = Math.min(W / 4.75, (mist - sky0) / 3.55); L.sky = [W / 2, (sky0 + mist) / 2 + 2];
    L.lakeS = Math.min(W / 3.8, (H - bottom - 46 - mist - 34) / 2.72); L.lake = [W / 2, mist + 38 + 1.1 * L.lakeS];
    L.neck = [W / 2, mist + 2, Math.min(W - 48, 560)];
    Object.assign(say, { left: "22px", right: "22px", top: top + (H < 620 ? 42 : 50) + "px", width: "auto" });
    Object.assign(state, { left: "0", right: "0", top: mist + 16 + "px", width: "auto" });
  } else {
    const half = (W - left - right) / 2;
    L.mist = left + half; L.skyS = Math.min(half / 4.6, (H - 188) / 3.1); L.neck = [left + half / 2, H - Math.max(16, bottom), half - 130]; L.sky = [left + half / 2, L.neck[1] - 38 - 1.5 * L.skyS];
    L.lakeS = Math.min(half / 3.9, (H - 100) / 2.85); L.lake = [left + half * 1.47, 78 + 1.12 * L.lakeS];
    Object.assign(say, { left: left + 60 + "px", width: half - 70 + "px", right: "auto", top: top + 42 + "px" });
    Object.assign(state, { left: left + half + "px", width: half + "px", right: "auto", top: top + 42 + "px" });
  }
  L.big = Math.min(1, L.skyS / 76);
  art.resize(W, H);
  U.skyC.value.set(...L.sky); U.skyS.value = L.skyS; U.lakeC.value.set(...L.lake); U.lakeS.value = L.lakeS; U.tilt.value = L.tilt; U.persp.value = L.persp;
  U.mistN.value.set(wide ? 1 : 0, wide ? 0 : 1); U.mistAt.value = L.mist; U.mistW.value = wide ? 46 : 34;
}
const onSky = ([x, y]) => [L.sky[0] + (x - (S.n === 2 ? 1 : 0)) * L.skyS, L.sky[1] - y * L.skyS];
const onLake = ([x, y], up = 0) => { const w = 1 / (1 + L.persp * y); return [L.lake[0] + x * L.lakeS * w, L.lake[1] - y * L.tilt * L.lakeS * w - up * w]; };
const scaleAt = (y) => 1 / (1 + L.persp * y);
const fromLake = (sx, sy) => { const d = (L.lake[1] - sy) / L.lakeS, y = d / (L.tilt - L.persp * d); return [(sx - L.lake[0]) / L.lakeS * (1 + L.persp * y), y]; };

// ---- the state of play
let grab = null;
const S = { lake: -1, n: 2, z: [], home: [], colour: [], want: [], word: [], light: [0, 0], aim: [0, 0], path: [[0, 0]], thread: [], beads: [], waves: [], knots: [], queue: [], proved: [], solved: new Set(), mode: "play", bloom: 0, stir: 0, hop: 1, places: [], trace: 0, idle: 0, touched: false, freeN: 5, steps: 0 };
let sb = null, engineSays = "";
const lake = () => LAKES[S.lake], mul = (p, k) => [p[0] * k, p[1] * k], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const say = (a = "", b = "") => { const p = $("#say"); clearTimeout(say.t); p.classList.remove("on"); say.t = setTimeout(() => { p.textContent = a; if (b) { const s = document.createElement("small"); s.textContent = b; p.append(s); } if (a) p.classList.add("on"); }, p.textContent ? 380 : 0); };
const text = (t) => (typeof t === "function" ? t() : t ?? "");
const SUP = "⁰¹²³⁴⁵⁶";
function showState(text = "") { $("#state").innerHTML = `<i>z</i>${SUP[S.n]} − ${S.n}<i>z</i> + <i>c</i> = 0`; if (text) { const b = document.createElement("b"); b.textContent = "  ·  " + text; $("#state").append(b); } }

function begin(k, keepScramble = false) {
  const other = k !== S.lake;
  S.lake = k; S.last = null; S.least = 0; grab = null; S.free = [0, 0]; S.held = false;
  const l = lake(), n = S.n = l.free ? S.freeN : l.n;
  if (l.free && !(keepScramble && S.colour.length === n)) do { S.colour = shuffle(n); } while (S.colour.every((c, i) => c === i)); else if (!l.free) S.colour = [...l.start];
  Object.assign(S, { home: C.homesOf(n), posts: C.postsOf(n), z: C.homesOf(n), word: [], light: [0, 0], aim: [0, 0], path: [[0, 0]], live: [], thread: [[0, 0]], beads: [], knots: other ? [] : S.knots, queue: [], proved: [], mode: "play", hop: 0, places: [...Array(n).keys()], idle: 0, tipped: false, warned: false, steps: 0, pull: null, bloom: Math.max(S.bloom, 0.35), serial: (S.serial ?? 0) + 1 });
  U.n.value = n; U.mid.value = n === 2 ? 1 : 0;
  S.posts.forEach((p, i) => { U.post.value[i].set(...p); U.postHue.value[i].set(...HUES[i + 1]); });
  say(l.say, text(l.small)); showState(); tray(); dots();
  if (location.hash !== "#" + (k + 1) && (k || location.hash)) history.replaceState(null, "", "#" + (k + 1));
  if (l.free) fewest();
  if (snd.running) S.home.forEach((h, i) => snd.pluck(h[0], h[1], 0.07, 0.12 * i));
}
const shuffle = (n) => { const a = [...Array(n).keys()]; for (let i = n - 1; i; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
async function fewest() {
  const me = S.serial;
  if (!sb) return;
  try { const k = await sb.compute("fewest(n, p)", { vars: { n: S.n, p: S.colour } }); if (me !== S.serial) return; S.least = k; if (lake().free && S.mode === "play") say(lake().say, `It takes ${k} turn${k === 1 ? "" : "s"} at least.`); } catch {}
}

function dots() {
  $("#dots").replaceChildren(...LAKES.map((_, i) => { const d = document.createElement("i"); d.className = (i === S.lake ? "here " : "") + (S.solved.has(i) ? "done" : ""); return d; }));
  $("#prev").disabled = S.lake === 0; $("#next").disabled = S.lake === LAKES.length - 1;
}
const button = (cls, label, html, f) => { const b = document.createElement("button"); b.className = cls; b.setAttribute("aria-label", label); b.innerHTML = html; b.addEventListener("click", () => { wakeSound(); f(); }); return b; };
const ARROW = { on: `<svg viewBox="0 0 18 10"><path d="M2 5h13M11 1l4 4-4 4"/></svg>`, back: `<svg viewBox="0 0 18 10"><path d="M16 5H3M7 1L3 5l4 4"/></svg>` };
const css = (c) => `rgb(${c.map((x) => Math.round(255 * x)).join()})`;
function tray() {
  const t = $("#tray"), l = lake();
  if (S.mode === "won") return t.replaceChildren(button("go", "Go on", `<svg viewBox="0 0 24 24"><path d="M5 12h13M13 7l5 5-5 5"/></svg>`, () => begin(l.free ? S.lake : S.lake + 1)));
  if (l.free) {
    const set = (d) => () => { S.freeN += d; begin(S.lake); }, many = document.createElement("span"), a = button("", "One star fewer", `<svg viewBox="0 0 24 24"><path d="M7 12h10"/></svg>`, set(-1)), b = button("", "One star more", `<svg viewBox="0 0 24 24"><path d="M7 12h10M12 7v10"/></svg>`, set(1));
    many.className = "many"; many.textContent = `${S.freeN} stars`; a.disabled = S.freeN <= 2; b.disabled = S.freeN >= 6;
    return t.replaceChildren(a, many, b);
  }
  t.replaceChildren(...S.knots.flatMap((w) => {
    const marks = `<span>${w.slice(0, w.length > 4 ? 3 : 4).map((l) => `<i style="color:${css(HUES[Math.abs(l)])};${l > 0 ? "background:currentColor" : ""}"></i>`).join("")}${w.length > 4 ? "<b></b>" : ""}</span>`, back = [...w].reverse().map((x) => -x);
    return [button("knot", "Walk this knot", marks + ARROW.on, () => play(w)), button("knot", "Walk this knot backwards", marks + ARROW.back, () => play(back))];
  }));
}
// the light walks a knot by itself
function play(word) { if (S.mode !== "play") return; if (S.light[0] || S.light[1]) { say("First bring the light home."); return; } S.queue.push(...word.flatMap((l) => C.petal(S.n, l, 30).slice(1))); S.idle = 0; }

// ---- the walk
const quant = (p) => p.map((x) => Math.round(x * C.GRID) / C.GRID);
// near home the light is drawn in, and within HOME it is exactly there
const drawn = (p) => { const r = Math.hypot(...p), t = Math.max(0, Math.min(1, (r - C.HOME) / (1.3 * C.HOME))); return mul(p, t * t * (3 - 2 * t)); };
function step(to) {
  const from = S.path.at(-1);
  if (to[0] === from[0] && to[1] === from[1]) return;
  if (C.toPost(S.n, from, to) < C.BURN) return snap();
  const z = C.follow(S.n, S.z, mul(from, S.n - 1), mul(to, S.n - 1));
  if (!z) return snap();
  S.z = z; S.path.push(to); S.thread.push([...to]); S.light = to;
  const cut = C.crossings(S.n, from, to); if (cut.length) S.live = C.reduce([...S.live, ...cut]);
  if (to[0] === 0 && to[1] === 0) arrive();
}
// through a post: two stars are one there, and which is which is lost. The thread snaps; the stars go back to the last homecoming.
function snap() {
  const at = S.path.at(-1), post = S.posts.reduce((a, b) => (dist(a, at) < dist(b, at) ? a : b));
  S.mode = "snap"; S.snap = { t: 0, post, z0: S.z, path: S.path }; S.held = false; grab = null; S.queue = []; S.aim = [0, 0];
  S.waves.push({ lake: post, t: 0, hue: WARM, size: 90 }); drop(post, 2.2); snd.fall(); navigator.vibrate?.(30);
  if (!S.burnt) { S.burnt = true; say("Through a post two stars become one.", "Which was which is lost. So go round."); const me = S.serial; setTimeout(() => { if (me === S.serial && S.mode === "play" && !S.tipped) say(lake().say, text(lake().small)); }, 5200); }
}
function arrive() {
  const n = S.n, letters = S.live, path = S.path, before = S.word, places = S.z.map((p) => S.home.findIndex((h) => dist(h, p) < 1e-3));
  S.path = [[0, 0]]; S.live = []; S.tight = { pts: S.thread, t: 0 }; S.thread = [[0, 0]];
  S.places = places;
  S.z = S.home.map((_, i) => [...S.home[S.places[i]]]);
  S.word = C.reduce([...before, ...letters]);
  if (letters.length) { S.steps++; S.idle = 0; drop([0, 0], 1); S.places.forEach((p, i) => snd.pluck(...S.home[p], p === S.colour[i] ? 0.13 : 0.05, 0.05 * i, p === S.colour[i] ? 2 : 1)); judge(); }
  prove(path, before, S.places, S.word, !letters.length, S.touched);
}
async function prove(path, before, places, word, same0, tell) {
  const me = S.serial, i = S.proved.push(false) - 1, state = tell ? showState : () => {}, job = { n: S.n, p: path.flatMap((q) => q.map((x) => Math.round(x * C.GRID))), w: before };
  if (!sb) { (prove.late ??= []).push(() => me === S.serial && run()); return state(engineSays ? "not proved: no engine" : "the engine is coming, and will prove it"); }
  await run();
  async function run() {
    try {
      const r = await sb.compute("walk(n, p, w)", { vars: job, limit: 60000 });
      if (me !== S.serial) return;
      // (to: where this walk took what was in each place; places: after the whole thread)
      const same = r && String(r.word) === String(word) && String(r.places) === String(places) && String(C.placesAfter(S.n, C.lettersOf(S.n, path))) === String(r.to);
      S.proved[i] = !!same;
      state(same ? same0 ? `proved: nothing changed, ${r.steps} exact step${r.steps === 1 ? "" : "s"}` : `proved, in ${r.steps} exact steps` : "not proved: too close to a post");
      if (tell) S.last = r;
      if (S.mode === "won" && lake().unwound && S.proved.every(Boolean)) S.sayWon?.();
    } catch (e) { if (me === S.serial) state("the engine stopped"); }
  }
}
const NOTHING = ["Unwound, and every star is back where it was.", "Not every unwound walk moves them."];
function judge() {
  const l = lake(), w = S.word, still = S.places.every((p, i) => p === i), home = S.colour.every((c, i) => S.places[i] === c), turned = C.turns(S.n, w).some(Boolean), loose = C.loose(S.n, w).some(Boolean);
  if (l.unwound === 2) {
    if (w.length && !loose && !still) return win();
    // a walk that unwinds every post is a knot: keep it, if it says something new, and begin the next one from there
    const base = S.base ?? [], fresh = C.reduce([...base.slice().reverse().map((x) => -x), ...w]);
    if (!turned && w.length >= 4) {
      // (worth keeping only if it moves stars, and the second only if it matters which of the two comes first: then the four walks move stars, too)
      const p = C.placesAfter(S.n, fresh), first = S.knots[0], idle = p.every((x, i) => x === i), alike = first && String(C.placesAfter(S.n, [...first, ...fresh])) === String(C.placesAfter(S.n, [...fresh, ...first]));
      if (S.knots.length < 2 && fresh.length && idle) say(...NOTHING);
      else if (S.knots.length < 2 && fresh.length && alike) say("Which of the two knots comes first would make no difference.", "Take another pair of posts for the second.");
      else if (S.knots.length < 2 && fresh.length) { S.knots.push(fresh); tray(); snd.pluck(0, 1.5, 0.2, 0.2); S.tipped = false; S.idle = 0; say(S.knots.length === 1 ? "A knot, but with sparks. Tie another." : "Two knots. Put out the sparks.", "A spark goes out only if its turn is taken back while every post is wound as it was then."); }
      S.base = w;
    }
    if (!w.length) S.base = [];
    return;
  }
  if (l.unwound && w.length && !turned && still) return say(...NOTHING);
  if (l.unwound && !home && w.length && !turned) return say("Unwound, and they moved. But the other way.", "The order matters.");
  if (!home) return;
  if (l.unwound && (turned || !w.length)) { if (!S.warned) { S.warned = true; say("They are home. But the posts are still wound.", "Every turn must be taken back, too."); } return; }
  win();
}
function win() {
  S.mode = "won"; S.held = false; grab = null; S.queue = []; S.solved.add(S.lake); S.bloom = 1.6; S.base = [];
  drop([0, 0], 3); S.home.forEach((h, i) => { S.waves.push({ sky: h, t: -0.09 * i, hue: HUES[i], size: 70 }); snd.pluck(h[0], h[1], 0.2, 0.09 * i, 1); snd.pluck(h[0], h[1], 0.09, 0.5 + 0.09 * i, 2); });
  const l = lake(); navigator.vibrate?.(15);
  // (what follows from the walk is said once the walk is proved)
  S.sayWon = null;
  setTimeout(() => { if (S.mode !== "won" || l !== lake()) return; if (l.unwound && !S.proved.every(Boolean)) { S.sayWon = () => { S.sayWon = null; say(l.won, l.more); }; say("Every turn was taken back, and still the stars have moved.", "The engine hasn't proved this walk yet."); } else say(l.free ? "Home." : l.won, l.free ? `${S.word.length} turn${S.word.length === 1 ? "" : "s"} on the thread` + (S.least ? S.word.length === S.least ? ": it can't be done with fewer." : `. It can be done with ${S.least}.` : ".") : l.more); tray(); dots(); }, 900);
}

// ---- the finger: it moves the light by as much as it moves itself, wherever it lies
// (a device that gives no sound still plays)
let snd = sounds();
const wakeSound = () => { try { if (!snd.running) snd.start(); } catch { snd = new Proxy({ running: true }, { get: (o, k) => (k === "running" ? true : () => {}) }); } };
art.canvas.addEventListener("pointerdown", (e) => {
  wakeSound(); S.touched = true; S.pull = null;
  if (S.mode !== "play" || S.queue.length || grab) return;
  try { art.canvas.setPointerCapture(e.pointerId); } catch {}
  const [lx, ly] = onLake(S.light);
  grab = { id: e.pointerId, dx: lx - e.clientX, dy: ly - e.clientY }; S.held = true; S.idle = 0; drop(S.light, 0.7);
});
addEventListener("pointermove", (e) => {
  if (!grab || e.pointerId !== grab.id || S.mode !== "play") return;
  let x = e.clientX + grab.dx, y = e.clientY + grab.dy;
  const [l, t] = [L.wide ? L.mist + 24 : 14, L.wide ? 40 : L.mist + 26], cx = Math.max(l, Math.min(L.W - 14, x)), cy = Math.max(t, Math.min(L.H - 24, y));
  grab.dx += cx - x; grab.dy += cy - y; S.aim = fromLake(cx, cy); S.idle = 0;
});
const letGo = (e) => { if (grab && e.pointerId === grab.id) { grab = null; S.held = false; } wakeSound(); };
addEventListener("pointerup", letGo); addEventListener("pointercancel", letGo);
for (const t of ["touchmove", "gesturestart", "dblclick"]) document.addEventListener(t, (e) => { if (!e.target.closest?.("dialog")) e.preventDefault(); }, { passive: false });
document.addEventListener("touchend", wakeSound); document.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("visibilitychange", () => (document.hidden ? snd.rest() : S.touched && snd.wake()));
addEventListener("keydown", (e) => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (k && S.mode === "play" && !$("#about").open) { S.touched = true; S.pull = null; S.keyed = 0.9; S.idle = 0; S.aim = [S.aim[0] + k[0] * 0.12, S.aim[1] + k[1] * 0.12]; e.preventDefault(); } });
$("#again").onclick = () => { wakeSound(); S.base = []; begin(S.lake, true); };
$("#prev").onclick = () => { wakeSound(); S.base = []; begin(S.lake - 1); }; $("#next").onclick = () => { wakeSound(); S.base = []; begin(S.lake + 1); };
$("#mute").onclick = () => { wakeSound(); $("#mute").setAttribute("aria-pressed", snd.toggle()); };
$("#info").onclick = () => { about(); $("#about").showModal(); }; $("#close").onclick = () => $("#about").close();
$("#about").addEventListener("click", (e) => { if (e.target.id === "about") $("#about").close(); });

const drop = (at, w) => { drop.i = ((drop.i ?? -1) + 1) % 6; U.drop.value[drop.i].set(at[0], at[1], U.time.value, w); };

// ---- the thread is elastic: it pulls straight, and the posts hold it
function relax(pts, fixed) {
  const R = 0.2, out = [pts[0]];
  for (let i = 1; i < pts.length; i++) { const a = out.at(-1), b = pts[i], d = dist(a, b), last = i === pts.length - 1; if (d < 0.05 && !last) continue; const k = Math.ceil(d / 0.11); for (let j = 1; j <= k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
  for (let r = 0; r < 5; r++) for (let i = 1; i < out.length - 1; i++) {
    const p = out[i], q = [p[0] + 0.5 * ((out[i - 1][0] + out[i + 1][0]) / 2 - p[0]), p[1] + 0.5 * ((out[i - 1][1] + out[i + 1][1]) / 2 - p[1])];
    for (const o of S.posts) { const d = dist(q, o); if (d < R) { const was = dist(p, o), k = Math.max(d, Math.min(R, was + 0.02)) / (d || 1); q[0] = o[0] + (q[0] - o[0]) * k; q[1] = o[1] + (q[1] - o[1]) * k; } }
    out[i] = q;
  }
  return String(C.lettersOf(S.n, out)) === fixed ? out : pts;
}

// ---- every frame
let last = 0, frames = [], first = true;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  // a slow device gets a coarser sky
  if (frames.push(dt) === 50) { tune(frames.sort((a, b) => a - b)[25]); frames = []; }
  const t = U.time.value += dt * (calm.matches ? 0.35 : 1);
  art.fade.value = Math.min(1, art.fade.value + dt / 0.7); S.bloom *= Math.exp(-dt * 0.9); S.hop = Math.min(1, S.hop + dt / (calm.matches ? 0.3 : 1.1)); S.idle += dt;
  move(dt, t);
  paint(dt, t);
  if (first) { first = false; requestAnimationFrame(() => performance.mark("first picture")); }
}
// (coarser only while that helps: a phone that saves power shows 30 frames a second whatever is drawn)
function tune(mid) {
  if (document.hidden || tune.done) return;
  if (tune.was && mid > tune.was * 0.93) { art.finer(); tune.done = true; return; }
  tune.was = 0;
  if (mid > 0.0215 && art.coarser()) tune.was = mid;
}
function move(dt, t) {
  const was = S.light;
  if (S.mode === "snap") {
    const s = S.snap; s.t += dt;
    const k = Math.min(1, s.t / 0.8), e = k * k * (3 - 2 * k), i = Math.floor((s.path.length - 1) * (1 - e));
    S.light = s.path[i]; S.thread = s.path.slice(0, i + 1).map((p) => [...p]);
    if (!s.zs) { s.zs = []; let z = S.places.map((p) => [...S.home[p]]); s.path.forEach((p, j) => { if (j) z = C.follow(S.n, z, mul(s.path[j - 1], S.n - 1), mul(p, S.n - 1)) ?? z; s.zs.push(z); }); }
    S.z = s.zs[i];
    if (k === 1) { S.mode = "play"; S.path = [[0, 0]]; S.live = []; S.thread = [[0, 0]]; S.light = [0, 0]; S.z = S.places.map((p) => [...S.home[p]]); }
  } else if (S.mode === "play") {
    if (S.queue.length) {
      for (let k = 0; k < Math.max(1, Math.round(dt * 55)) && S.queue.length && S.mode === "play"; k++) step(quant(S.queue.shift()));
      S.aim = S.light;
    } else {
      // before the first touch, the light shows what it can do
      if (!S.touched && S.lake === 0 && !calm.matches && t > 1.6) { const a = (t - 1.6) * 0.8; S.pull = [0.29 * (1 - Math.cos(a)), 0.16 * Math.sin(a) * (1 - Math.cos(a))]; S.aim = S.pull; }
      const k = 1 - Math.exp(-dt * 26);
      S.free ??= [0, 0];
      S.free = [S.free[0] + (S.aim[0] - S.free[0]) * k, S.free[1] + (S.aim[1] - S.free[1]) * k];
      S.keyed = Math.max(0, (S.keyed ?? 0) - dt);
      if (!S.held && !S.keyed && dist(S.free, [0, 0]) < 2.1 * C.HOME && S.touched) S.aim = [0, 0];
      step(quant(drawn(S.free)));
    }
  } else S.light = [0, 0];
  if (S.mode !== "play" || S.queue.length) S.free = [...S.light];
  const v = dist(was, S.light) / dt;
  S.stir += (Math.min(1, v / 2.2) - S.stir) * (1 - Math.exp(-dt * 9));
  if (v > 0.35 && (S.wake = (S.wake ?? 0) + dt) > 0.13) { S.wake = 0; drop(S.light, Math.min(1, v * 0.3)); }
  if (S.thread.length > 2 && S.mode === "play") S.thread = relax(S.thread, String(C.lettersOf(S.n, S.thread)));
  if (S.idle > (S.lake ? 22 : 9) && !S.tipped && S.mode === "play" && S.touched && lake().tip) { S.tipped = true; say(lake().say, text(lake().tip)); }
  if (S.touched) snd.sing(S.z.map((p) => (S.n === 2 ? [(p[0] - 1) * 1.1, p[1]] : p)), S.stir);
}
const hopAt = (i) => { // at the beginning the stars leap from their own rings to where they begin
  const z = S.z[i];
  if (S.hop >= 1) return [...onSky(z), 1];
  const a = onSky(S.home[S.colour[i]]), b = onSky(z), k = Math.max(0, Math.min(1, S.hop * 1.6 - 0.45)), e = k * k * (3 - 2 * k);
  return calm.matches ? [...b, S.hop] : [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e - Math.sin(Math.PI * e) * (a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]) ? 1 : -1) * dist(a, b) * 0.28, Math.min(1, S.hop * 5)];
};
function paint(dt, t) {
  const n = S.n, l = lake(), atHome = !S.light[0] && !S.light[1], white = l.unwound === 2;
  art.begin();
  for (let i = 0; i < 6; i++) { const z = S.z[i] ?? [9, 9]; U.root.value[i].set(z[0], z[1]); U.hue.value[i].set(...HUES[S.colour[i] ?? 0]); }
  U.light.value.set(...S.light); U.lightOn.value = Math.min(1, t / 1.6); U.bloom.value = S.bloom;

  // rings: where each star belongs
  S.home.forEach((h, i) => {
    const [x, y] = onSky(h), who = S.colour.findIndex((c) => c === i), full = !white && who >= 0 && S.hop >= 1 && dist(S.z[who], h) < 0.02;
    art.sprite(2, x, y, 50 * L.big, white ? PALE : HUES[i], 0.55 + 0.45 * full, white ? 0 : PETALS[i], full ? 1 : 0, S.turn = t * 0.06);
  });
  // posts, each in the colour of the outer ring in its direction, with the turns the thread has made round it
  const word = S.mode === "snap" ? S.word : C.reduce([...S.word, ...S.live]);
  const turned = C.turns(n, word), loose = l.unwound === 2 ? C.loose(n, word) : null;
  S.coil ??= [];
  S.posts.map((p, i) => [p, i]).sort((a, b) => b[0][1] - a[0][1]).forEach(([p, i]) => {
    const [x, y] = onLake(p), k = scaleAt(p[1]), high = 40 * k * L.lakeS / 106, c = HUES[i + 1], near = Math.exp(-dist(S.light, p) * 3);
    art.line([[x, y + 5], [x, y - high * 0.5], [x, y - high]], 5 * k, c, (a) => 0.45 + 0.55 * a);
    art.sprite(0, x, y - high, 26 * k, c, 0.75 + 0.6 * near);
    art.line([[x, y + 7], [x, y + high * 0.7]], 7 * k, c, (a) => 0.22 * (1 - a));
    S.coil[i] = (S.coil[i] ?? 0) + (turned[i] - (S.coil[i] ?? 0)) * (1 - Math.exp(-dt * 7));
    const w = S.coil[i], m = Math.min(6, Math.abs(w));
    if (m > 0.03) { const r = 11 * k, pts = []; for (let a = 0, e = Math.ceil(m * 22); a <= e; a++) { const f = a / e * m * C.TAU, s = Math.sign(w); pts.push([x + r * Math.sin(f) * s, y - 2 + r * 0.36 * Math.cos(f) - high * 0.8 * f / C.TAU / Math.max(3, m)]); } art.line(pts, 4.2 * k, WARM, 0.95); }
    if (loose) for (let j = 0; j < loose[i]; j++) { const f = t * 0.9 + C.TAU * j / loose[i] + i; art.sprite(0, x + 24 * k * Math.cos(f), y - high * 0.35 + 10 * k * Math.sin(f), 9 * k, WARM, 1.5); }
  });
  // the thread
  const draw = (pts, alpha) => { if (pts.length > 1) { art.line(pts.map((p) => onLake(p)), 6, WARM, alpha); } };
  draw(S.thread, 0.85);
  if (S.tight) { S.tight.t += dt; if (S.tight.pts.length > 2) S.tight.pts = relax(S.tight.pts, String(C.lettersOf(n, S.tight.pts))); draw(S.tight.pts, 0.9 * Math.max(0, 1 - S.tight.t / 0.9)); if (S.tight.t > 0.9) S.tight = null; }
  // home, and a way shown while nobody has found it
  const ring = Array.from({ length: 41 }, (_, i) => onLake([0.17 * Math.cos(i / 40 * C.TAU), 0.17 * Math.sin(i / 40 * C.TAU)]));
  art.line(ring, 3.4, WARM, atHome ? 0.35 : 0.5 + 0.3 * Math.sin(t * 4));
  if (S.lake === 0 && S.mode === "play" && !S.word.length && (S.touched ? S.idle > 5 : t > 4)) { const way = C.petal(n, 1, 40), g = (t * 0.32) % 1; for (let i = 2; i < 39; i++) { const [x, y] = onLake(way[i]), d = ((i / 40 - g) % 1 + 1) % 1; art.sprite(0, x, y, 5 + 7 * Math.exp(-(1 - d) * 9), WARM, 0.35 + 1.3 * Math.exp(-(1 - d) * 9)); } }
  // the light
  const [x, y] = onLake(S.light, 7 + (calm.matches ? 0 : 2 * Math.sin(t * 1.7))), arrival = Math.min(1, t / 1.5), falling = calm.matches ? 0 : (1 - arrival) ** 2 * 260;
  art.sprite(0, x, y - falling, 62 + 5 * Math.sin(t * 2.3), WARM, 0.55 * arrival); art.sprite(0, x, y - falling, 20, [1, 0.97, 0.9], 1.6 * arrival);
  if (falling < 1 && !S.landed) { S.landed = true; drop([0, 0], 2.4); }
  // the stars, and threads of light between two that come close
  const seen = S.z.map((_, i) => hopAt(i));
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) { const d = dist(S.z[i], S.z[j]); if (d < 0.95 && S.hop >= 1) art.line([seen[i], seen[j]], 7, [1, 0.95, 0.85], 0.9 * (1 - d / 0.95) ** 1.5); }
  seen.forEach(([x, y, a], i) => art.sprite(1, x, y, (46 + 2.5 * Math.sin(t * 1.9 + i * 1.3) + 12 * S.bloom) * L.big, HUES[S.colour[i]], a, PETALS[S.colour[i]], 0, S.turn));
  // the necklace: what the thread has done, in order; a turn taken back takes its bead away
  beads(word, atHome || S.mode === "snap" ? word.length : (() => { let k = 0; while (k < S.word.length && S.word[k] === word[k]) k++; return k; })(), dt);
  S.waves = S.waves.filter((w) => (w.t += dt) < 1);
  for (const w of S.waves) if (w.t > 0) { const [x, y] = w.sky ? onSky(w.sky) : onLake(w.lake), e = 1 - (1 - w.t) ** 3; art.sprite(4, x, y, w.size * 1.4, w.hue, (1 - w.t) ** 1.5, 0.15 + 0.6 * e); }
  art.end();
}
function beads(word, firm, dt) {
  const live = S.beads.filter((b) => !b.gone);
  let k = 0; while (k < live.length && k < word.length && live[k].l === word[k]) k++;
  live.slice(k).forEach((b) => { b.gone = 1; });
  word.slice(k).forEach((l) => { const p = S.posts[Math.abs(l) - 1], [x, y] = onLake(p); S.beads.push({ l, x, y: y - 30, a: 0 }); });
  const now = S.beads.filter((b) => !b.gone), gap = Math.min(21, L.neck[2] / Math.max(1, now.length)), size = Math.min(15, 6 + gap * 0.45);
  now.forEach((b, i) => { b.tx = L.neck[0] + (i - (now.length - 1) / 2) * gap; b.ty = L.neck[1]; b.to = i < firm ? 1 : 0.42; });
  if (now.length > 1) art.line(now.map((b) => [b.x, b.y]), 2.2, WARM, 0.4);
  const e = 1 - Math.exp(-dt * 8);
  S.beads = S.beads.filter((b) => { if (b.gone) { b.gone -= dt * 2.6; b.y -= dt * 22; art.sprite(3, b.x, b.y, size * (2 - b.gone), HUES[Math.abs(b.l)], Math.max(0, b.gone) * b.a, 0, b.l > 0 ? 0.8 : 0); return b.gone > 0; }
    b.x += (b.tx - b.x) * e; b.y += (b.ty - b.y) * e; b.a += (b.to - b.a) * e; art.sprite(3, b.x, b.y, size, HUES[Math.abs(b.l)], b.a, 0, b.l > 0 ? 0.85 : 0); return true; });
}

// ---- in words
// o: how many orders of the stars walks reach; walks that unwind every post; one layer deeper; ... (a layer of roots answers to each step down to 1)
function reach(n, o) {
  const first = `With ${n} stars, walks reach ${o[0]} orders of the stars. `, rest = o.slice(1);
  if (o.at(-1) !== 1) return first + `Those that unwind every post reach ${rest[0]}. Those that put out the sparks, too, reach the same ${rest[1]}: each of these can be had by doing with these ${rest[0]} what you do with two knots, once or several times over. So the next layer reaches them again, and the next: no number of layers is enough.`;
  if (rest.length === 1) return first + "One that unwinds every post changes nothing: one layer of roots is enough.";
  return first + `Those that unwind every post reach ${rest.map((x) => (x === 1 ? "only the first" : x)).join("; one layer deeper, ")}. So it takes ${["", "one", "two", "three"][rest.length]} layers of roots, and that is enough.`;
}
async function about() {
  const n = S.n, eq = `<i>z</i>${SUP[n]} − ${n}<i>z</i> + <i>c</i> = 0`;
  $("#text").innerHTML = `<h2>The way round</h2>
<p>The light on the lake is a complex number <i>c</i>. The ${n} stars are the solutions of <span style="white-space:nowrap">${eq}</span>. Move <i>c</i>, and they all move.</p>
<p>The posts are the only places where two stars meet. When <i>c</i> has gone round one and come home, the equation is the old one, so the same places are filled: but not by the same stars. The beads are your walk: full for a turn one way, hollow for the other; a turn taken back at once takes its bead away.</p>
<p>A formula built from <i>c</i> with + − × ÷ and one layer of roots has bad points of its own. A walk that unwinds every post can always be moved, without crossing a post, so that it unwinds those points as well; the stars end the same, and the formula comes back to its old value. So if the stars changed places, no such formula gives them. If a walk puts out the sparks of lake 7, too, and the stars still changed places, that rules out two layers in the same way; about three it says nothing. For three stars it takes two layers; they were found in Italy in the 1500s. That the general equation of degree five has no such formula Abel proved in 1824. This way of seeing it goes back to lectures Vladimir Arnold gave to school pupils in Moscow in the 1960s.</p>
<p id="engine"></p>
<p class="quiet">What moves is drawn in floating point. Each time you bring the light home, the walk since the last time is put to Sagebrush, running in this page. It cuts the walk into short pieces and shows in whole numbers that, on every piece, each star stays in a disc of its own. The line below the beads says whether that worked for the last walk.</p>
<p class="quiet">Drawn with three.js (<a href="../three/LICENSE" style="color:inherit">MIT</a>). Nothing is stored or sent.</p>`;
  const p = $("#engine");
  if (!sb) return void (p.textContent = engineSays || "The engine is still loading; until it's here, nothing on this page is proved.");
  const r = S.last;
  if (r && r.places.length === n) p.textContent = `Your last homecoming: ${r.steps} exact step${r.steps === 1 ? "" : "s"}; the thread has ${r.word.length} turn${r.word.length === 1 ? "" : "s"} on it.`;
  try { const o = await sb.compute("tower(n)", { vars: { n } }); p.textContent += " " + reach(n, o); } catch {}
}

addEventListener("resize", layout);
layout(); begin(Math.max(0, Math.min(LAKES.length - 1, (parseInt(location.hash.slice(1)) || 1) - 1)));
if (S.lake) S.touched = false;
requestAnimationFrame(frame);
window.GAME = { S, L, C, onLake, begin }; // (for looking at the page from outside)

requestAnimationFrame(() => requestAnimationFrame(() => engine({ sage: false, setup: PROOF }).then((e) => { sb = e; for (const f of (prove.late ?? []).splice(0)) f(); if (lake().free) fewest(); }, (e) => { engineSays = "The engine didn't start here, so nothing on this page is proved. (" + e.message + ")"; showState("not proved: no engine"); })));
