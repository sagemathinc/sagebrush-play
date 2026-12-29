// The roots of z^n - n z + c while c goes round loops from 0 to 0: which permutations of the roots that gives, proved loop by loop.
import * as K from "./core.js";
import { backdrop, pen, rgb } from "./draw.js";
import * as F from "./formula.js";
import { PROOF } from "./proof.js";
import { about } from "./about.js";
import { engine } from "../engine.js";

const $ = (s) => document.querySelector(s), calm = matchMedia("(prefers-reduced-motion: reduce)"), M = F.M;
const GREY = rgb("#8d8797"), HUES = ["#2360c4", "#d9660f", "#16805a", "#7d49c2", "#8a6c00"], RGB = HUES.map(rgb), MAGENTA = "#c0185a", INK = "#1d1c24", SOFT = "#6b6975";
// what each plane shows: the middle and at least how far to each side (plane of c: in units of n - 1)
const VIEW = { 2: { c: [0.55, 1.28, 0.92], z: [1, 1.78, 1.22] }, 3: { c: [0, 1.56, 0.92], z: [0, 2.35, 1.4] }, 5: { c: [0, 1.5, 1.47], z: [0, 2.2, 1.86] } };
const LONGEST = 20000; // vertices of a loop that is still played

// ---- the state
const S = { n: 2 };
let sb = null, broken = "", grab = null, dirty = true;
const mul = (p, k) => [p[0] * k, p[1] * k], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), size = (p) => Math.hypot(p[0], p[1]);
const quant = (p) => p.map((x) => Math.round(x * K.GRID) / K.GRID);

function begin(n) {
  Object.assign(S, { n, home: K.homesOf(n), posts: K.postsOf(n), z: K.homesOf(n), places: K.same(n), u: [0, 0], aim: [0, 0], aims: [], show: null, path: [[0, 0]], trail: [K.homesOf(n)], done: null, live: [], loops: [], stack: [], mode: "play", run: null, queue: [], hit: null, note: "", order: 1, keyed: 0, serial: (S.serial ?? 0) + 1 });
  grab = null;
  for (const k of [2, 3, 5]) $("#n" + k).setAttribute("aria-pressed", String(k === n));
  F.setFormula($("#poly"), F.poly(n, `<mrow class="c">${F.par(F.NUMBER)}</mrow>`), F.O("="), F.N(0));
  const values = S.home.map((_, i) => `<span><b style="background:${HUES[i]}"></b><em>${M(n === 2 ? F.N(1) + F.O(i ? "+" : "−") + F.radical(2) + F.O("=") : "", F.NUMBER)}</em></span>`);
  F.html($("#roots"), values.join(""));
  $("#eq").className = "deg" + n;
  F.html($("#rad"), M(F.radical(n), F.O("="), F.NUMBER) + "<small>continued along the path</small>");
  S.boxes = { c: $("#poly .num"), z: [...document.querySelectorAll("#roots .num")], r: $("#rad .num") };
  $("#spots").replaceChildren(...S.posts.map((_, k) => { const b = document.createElement("button"); b.setAttribute("aria-label", `Loop round the branch point c = ${label(k)}`); b.addEventListener("click", (e) => { if (!e.detail) round(k + 1); }); return b; }));
  words(); layout();
  if (!first) { dirty = false; paint(); }
}
// the branch point (n-1) w_k as a text
function label(k) { const q = 4 * k / (S.n - 1), m = S.n - 1, s = m === 1 ? "" : m; return [`${m}`, `${s}i`, `−${m}`, `−${s}i`][q]; }

// ---- where things are
const L = {}, back = backdrop($("#back")), art = pen($("#front"));
function layout() {
  const ratio = L.ratio = Math.min(3, devicePixelRatio || 1);
  for (const c of [$("#back"), $("#front")]) { const w = Math.round(innerWidth * ratio), h = Math.round(innerHeight * ratio); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
  for (const k of ["c", "z"]) {
    const r = $(`#${k}p`).getBoundingClientRect(), [mid, hx, hy] = VIEW[S.n][k], unit = Math.min(r.width / 2 / hx, r.height / 2 / hy);
    L[k] = { box: [r.left, r.top, r.width, r.height], unit, mid: [r.left + r.width / 2 - mid * unit, r.top + r.height / 2 + (k === "c" || S.n === 2 ? 4 : 0)] };
  }
  [...$("#spots").children].forEach((b, k) => { const [x, y] = on("c", S.posts[k]); b.style.left = x - L.c.box[0] - 1 + "px"; b.style.top = y - L.c.box[1] - 1 + "px"; });
  dirty = true;
}
const on = (k, [x, y]) => [L[k].mid[0] + x * L[k].unit, L[k].mid[1] - y * L[k].unit];

// ---- c moves, and the roots follow
// near 0 the point is drawn in, and within HOME it is exactly 0
const drawn = (p) => { const r = size(p), t = Math.max(0, Math.min(1, (r - K.HOME) / (1.3 * K.HOME))); return mul(p, t * t * (3 - 2 * t)); };
const scaled = (n, z, a, b) => K.follow(n, z, mul(a, n - 1), mul(b, n - 1));
function step(to) {
  const from = S.path.at(-1);
  if (to[0] === from[0] && to[1] === from[1]) return true;
  const z = K.toPost(S.n, from, to) < K.BURN ? null : scaled(S.n, S.z, from, to);
  if (!z) { hit(from); return false; }
  S.live = K.reduce([...S.live, ...K.crossings(S.n, from, to)]);
  S.z = z; S.u = to; S.path.push(to); S.trail.push(z); dirty = true;
  return true;
}
// at a branch point two roots are one, and which is which is lost: c stays there while the finger does, then goes back the way it came
function hit(from) {
  const k = S.posts.reduce((a, p, i) => (dist(p, from) < dist(S.posts[a], from) ? i : a), 0), w = S.posts[k], n = S.n;
  const near = S.z.map((p, i) => [dist(p, w), i]).sort((a, b) => a[0] - b[0]).slice(0, 2).map((x) => x[1]);
  const at = K.newton(n, (n - 1) * w[0], (n - 1) * w[1], S.z).map((p, i) => (near.includes(i) ? [...w] : p));
  S.mode = "hit"; S.hit = { k, w }; S.show = { u: w, z: at };
  S.note = `At ${M(F.C, F.O("="), number(k))} two roots are one: ${M(F.Z, F.O("="), unity(k))} is a double root. Which is which is lost there, so go round it.`;
  words();
}
const number = (k) => { const m = S.n - 1, q = 4 * k / m, a = m === 1 && q % 2 ? "" : F.N(m), i = q % 2 ? F.I("i") : ""; return q > 1 ? F.row(F.O("−"), a, i) : a + i; };
const unity = (k) => { const q = 4 * k / (S.n - 1); return [F.N(1), F.I("i"), F.N(-1), F.row(F.O("−"), F.I("i"))][q]; };
function retrace() { S.show = null; S.mode = "back"; S.run = { t: 0, T: calm.matches ? 0.01 : 0.7, path: S.path, trail: S.trail }; grab = null; dirty = true; }

function goHome() { // c is at 0 again: a loop is closed
  S.places = S.z.map((p) => S.home.reduce((a, h, j) => (dist(h, p) < dist(S.home[a], p) ? j : a), 0));
  S.z = S.places.map((p) => [...S.home[p]]);
  const out = { path: S.path, trail: S.trail, live: S.live };
  S.path = [[0, 0]]; S.trail = [S.z]; S.live = []; S.u = [0, 0]; S.show = null;
  return out;
}
const between = (a, b) => { const p = []; a.forEach((x, i) => { p[x] = b[i]; }); return p; };
function arrive() {
  const before = S.places, far = Math.max(...S.path.map(size)), l = goHome();
  if (l.live.length) return add({ ...l, perm: between(before, S.places), level: 0 });
  if (far < 0.45) return;
  S.done = l; S.note = `${M(F.C)} went round no branch point, so every root came back.`; words();
}
function add(l) {
  S.loops.push(l); l.k = S.loops.length; S.done = l; S.note = "";
  if (l.of) S.stack.splice(-2, 2);
  S.stack.push(l);
  words(); prove(l);
}

// ---- loops that c goes by itself
function play(job) { S.queue.push(job); if (S.mode === "play" && !S.run) next(); }
function next() {
  const make = S.queue.shift();
  if (!make) return;
  if (S.path.length > 1) { S.queue.unshift(make); return retrace(); }
  const job = make(), many = job.many ?? 1;
  S.mode = "run"; S.note = ""; S.aim = [0, 0]; grab = null;
  // (a commutator begins with every root in its own place, so that one sees what comes back)
  if (job.of) { S.places = K.same(S.n); S.z = K.homesOf(S.n); S.trail = [S.z]; S.done = null; }
  S.before = S.places;
  S.run = { ...job, t: 0, T: calm.matches ? 0.01 : many === 1 ? 1.7 : many <= 4 ? 1.35 * many : Math.min(15, 5.4 + 0.5 * (many - 4)), at: 0 };
  words(); dirty = true;
}
const once = (k) => () => ({ path: K.petal(S.n, k).map(quant), level: 0 });
const busy = () => S.mode !== "play" || S.queue.length > 0;
function round(k) { if (!busy()) play(once(k)); }
// Which loops the button makes first: none if the last two have the same depth (then it takes their commutator), one if there is a single
// new loop, else two. They are chosen so that the permutations don't commute, if that can be.
const commute = (p, q) => String(K.times(p, q)) === String(K.times(q, p)), comm = (p, q) => K.times(K.times(p, q), K.times(K.inverse(p), K.inverse(q)));
function missing() {
  const [a, b] = [S.stack.at(-2), S.stack.at(-1)], n = S.n, all = K.same(n).slice(1), turn = (k) => K.placesAfter(n, [k]);
  if (b && a && a.level === b.level) return [];
  if (b && b.level === 0) return [all.find((k) => !commute(turn(k), b.perm)) ?? 1];
  const pairs = all.flatMap((j) => all.filter((k) => k > j).map((k) => [j, k]));
  if (b) pairs.reverse(); // (first the branch points that weren't used yet)
  return pairs.find(([j, k]) => { const c = comm(turn(j), turn(k)); return !b || !commute(b.perm, c) && !(a && b.level === 1 && a.level === 2 && commute(a.perm, comm(b.perm, c))); }) ?? pairs[0] ?? [1, 1];
}
function commutator() {
  if (busy()) return;
  for (const k of missing()) play(once(k));
  play(() => {
    const [a, b] = S.stack.slice(-2), turned = (p) => [...p].reverse(), parts = [a.path, b.path, turned(a.path), turned(b.path)];
    const path = parts.flatMap((p, i) => (i ? p.slice(1) : p)), cuts = []; let s = 0;
    for (const p of parts) cuts.push(s += p.length - 1);
    if (path.length > LONGEST) { S.note = "This loop would be too long to play. Start again with shorter ones."; return { path: [[0, 0]], none: true }; }
    return { path, cuts, of: [a, b], level: Math.min(a.level, b.level) + 1, many: 2 * ((a.many ?? 1) + (b.many ?? 1)) };
  });
}
function running(dt) {
  const r = S.run; r.t += dt; dirty = true;
  if (S.mode === "back") {
    const x = Math.min(1, r.t / r.T), e = 1 - x * x * (3 - 2 * x), i = Math.floor((r.path.length - 1) * e);
    S.u = r.path[i]; S.z = r.trail[i]; S.path = r.path.slice(0, i + 1); S.trail = r.trail.slice(0, i + 1);
    if (x < 1) return;
    S.path = [[0, 0]]; S.live = []; S.u = [0, 0]; S.aim = [0, 0]; S.z = S.places.map((p) => [...S.home[p]]); S.trail = [S.z];
  } else {
    const end = r.path.length - 1, f = Math.min(1, r.t / r.T) * end, i = Math.floor(f);
    while (r.at < i) { r.at++; step(r.path[r.at]); }
    if (i < end) { const a = r.path[i], b = r.path[i + 1], u = [a[0] + (b[0] - a[0]) * (f - i), a[1] + (b[1] - a[1]) * (f - i)]; S.show = { u, z: scaled(S.n, S.z, a, u) ?? S.z }; }
    const part = r.cuts ? r.cuts.findIndex((c) => i < c) : -1;
    if (part !== r.part && i < end) { r.part = part; head(); }
    if (i < end) return;
    const l = goHome();
    if (!r.none) { S.run = null; S.mode = "play"; add({ ...l, path: r.path, perm: between(S.before, S.places), level: r.level, of: r.of, many: r.many }); }
  }
  S.run = null; S.mode = "play"; S.aim = [0, 0]; words(); next();
}

// ---- the engine: each loop is proved, then the group of all loops so far is listed
// (one after the other, so that each group is that of all loops proved until then)
let line = Promise.resolve();
const prove = (l) => { const me = S.serial; return line = line.then(() => settle(l, me)); };
async function settle(l, me) {
  if (!sb || me !== S.serial || l.ok !== undefined) return;
  try {
    const r = await sb.compute("walk(n, p)", { vars: { n: S.n, p: l.path.flatMap((q) => q.map((x) => Math.round(x * K.GRID))) }, limit: 60000 });
    if (me !== S.serial) return;
    const ok = !!r && String(r.to) === String(l.perm);
    // (both answers are taken over together, so that the group shown always belongs to the loops shown)
    const k = ok ? await sb.compute("group(n, g)", { vars: { n: S.n, g: [...S.loops.filter((x) => x.ok), l].map((x) => x.perm) } }) : S.order;
    if (me !== S.serial) return;
    l.steps = r && +F.num(r.steps); S.order = +F.num(k); l.ok = ok;
  } catch { l.ok = false; }
  if (me === S.serial) words();
}

// ---- in words
const say = (el, text) => { if (el.said !== text) { el.said = text; F.html(el, text); } };
const TIMES = ["", "once", "twice", "three times", "four times", "five times"];
function head() {
  const r = S.run, l = S.loops.at(-1), k = S.loops.length + 1;
  if (S.mode === "run" && r) return say($("#head"), M(F.loop(k), r.of ? F.O("=") + F.commutator(r.of[0].k, r.of[1].k, r.part) : ""));
  if (!l || S.note) return say($("#head"), S.note ? "" : "Move " + M(F.C) + " round a loop.");
  const state = broken ? "not proved" : l.ok ? "proved" : l.ok === false ? "not proved" : sb ? "proving" : "engine loading";
  say($("#head"), M(F.loop(l.k), F.O("="), l.of ? F.commutator(l.of[0].k, l.of[1].k) + F.O("=") : "", F.cycleText(l.perm)) + `<small>${state}</small>`);
}
function explain(l) {
  const n = S.n, one = K.isOne(l.perm), rad = M(F.radical(n));
  if (l.of) {
    if (one) return n === 3 && l.level > 1 ? `Everything came back. Commutators in ${M(F.Sym(3))} lie in ${M(F.Alt(3))}, which is abelian, so commutators of commutators always do this. Radicals nested 2 deep are enough.`
      : `Everything came back: the permutations of ${M(F.loop(l.of[0].k))} and ${M(F.loop(l.of[1].k))} commute. Take loops round other branch points.`;
    const moved = l.perm.filter((x, i) => x !== i).length, stay = `${moved === n ? "The" : F.num(moved)} roots did not${l.ok ? ": so no such formula gives a root." : "."}`;
    if (l.level === 1) return `${rad} came back to its value, as every formula without nested radicals does. ${stay}`;
    return `Formulas with radicals nested at most ${F.num(l.level)} deep come back. ${stay}${l.ok ? ` The same at every depth: ${M(F.O("["), F.Alt(5), F.O(","), F.Alt(5), F.O("]"), F.O("="), F.Alt(5))}.` : ""}`;
  }
  if (n === 2) {
    const k = Math.abs(K.turns(2, l.live)[0]), how = TIMES[k] ?? `${F.num(k)} times`;
    return one ? `${M(F.C)} went ${how} round <b>×</b>. ${rad} has its old sign, so both roots came back.`
      : `${M(F.C)} went ${how} round <b>×</b>. ${rad} changed its sign, so the roots changed places.${K.isOne(S.places) ? ` Now both are back. Next: ${M(F.I("n"), F.O("="), F.N(3))}.` : " Go round again."}`;
  }
  if (one) return `${M(F.C)} went round branch points, but every root came back.`;
  const c = F.cycles(l.perm), swap = c.length === 1 && c[0].length === 2, at = l.live.length === 1 ? ` round the branch point ${M(number(Math.abs(l.live[0]) - 1))}` : "";
  return swap ? `${M(F.C)} went${at || " along this loop"}: the roots at ${M(F.zk(c[0][0] + 1))} and ${M(F.zk(c[0][1] + 1))} changed places.` : `Where the roots went: ${F.ways(l.perm)}.`;
}
function words() {
  const n = S.n, l = S.loops.at(-1), all = [1, 1, 2, 6, 24, 120][n];
  head();
  say($("#say"), S.mode === "run" ? (S.run?.of ? `Each root starts in its own ring again. ${M(F.C)} goes along ${M(F.loop(S.run.of[0].k))}, then ${M(F.loop(S.run.of[1].k))}, then both backwards.` : "") : S.note || (l ? explain(l) : `Drag ${M(F.C)} round ${n === 2 ? "the" : "a"} branch point <b>×</b> and back to ${M(F.N(0))}, or tap <b>×</b>. The rings ${n === 2 ? M(F.zk(1)) + ", " + M(F.zk(2)) : M(F.zk(1), F.O(","), F.O("…"), F.O(","), F.zk(n))} are the roots at ${M(F.C, F.O("="), F.N(0))}.`));
  // what the loops generate
  const gens = [], seen = new Set();
  for (const x of S.loops) if (x.ok && !x.of && !K.isOne(x.perm) && !seen.has(String(x.perm))) { seen.add(String(x.perm)); gens.push(x.perm); }
  const shown = gens.length > 4 ? [...gens.slice(0, 4).map(F.cycleText), F.O("…")] : gens.map(F.cycleText), which = S.order === all ? F.O("=") + F.Sym(n) : S.order === 60 ? F.O("=") + F.Alt(5) : "";
  const found = M(F.O("⟨"), shown.join(F.O(",")), F.O("⟩"), which);
  say($("#group"), broken ? broken : !gens.length ? (S.loops.length && !sb ? "The engine is loading; then it lists the group." : `Found so far: only the identity, 1 of ${F.num(all)}.`)
    : S.order === all ? `All ${F.num(all)}: ${found}, the monodromy group and Galois group over ${M(`<mi mathvariant="normal">ℂ</mi>`, F.par(F.C))}.` : `Found so far: ${found}, ${F.num(S.order)} of ${F.num(all)}.`);
  $("#row").hidden = n === 2;
  const k = S.loops.length, m = missing().length, [a, b] = [...S.stack.map((x) => x.k), ...[k + 1, k + 2].slice(0, m)].slice(-2);
  if (S.mode === "run" || S.queue.length) return;
  say($("#comm"), M(F.commutator(a, b)));
  const deep = n > 2 && S.stack.at(-1)?.level > 0 && !(n === 3 && S.stack.at(-1).level > 1) ? S.stack.at(-1).level + 1 : 0;
const way = `${M(F.loop(a))}, ${M(F.loop(b))}, then both backwards:`;
  say($("#why"), deep ? `Radicals nested ${F.num(deep)} deep? ${m ? "First one more commutator:" : `<br>${way}`}` : `Is there a formula in radicals?<br>${way}`);
}

// ---- the finger: c moves by as much as the finger does, wherever it lies on the two planes
for (const el of [$("#cp"), $("#zp")]) {
  el.addEventListener("pointerdown", (e) => {
    if (grab || (e.button ?? 0) > 0) return;
    try { el.setPointerCapture(e.pointerId); } catch {}
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, u: S.u, far: false, spot: [...$("#spots").children].indexOf(e.target.closest("button")) + 1 };
  });
  // (every point the finger gave counts, also those between two frames: on a slow device c goes the same way round)
  el.addEventListener("pointermove", (e) => { const all = e.getCoalescedEvents?.() ?? []; for (const q of all.length ? all : [e]) moved(q); });
  const moved = (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
    if (!grab.far && Math.hypot(dx, dy) < 6) return;
    if (!grab.far) { grab.far = true; grab.u = S.u; grab.x = e.clientX; grab.y = e.clientY; return; }
    if (S.mode === "hit" && dist([grab.u[0] + dx / L.c.unit, grab.u[1] - dy / L.c.unit], S.hit.w) > 3 * K.BURN) return retrace();
    if (S.mode !== "play" || S.queue.length) return;
    // (c stays in its plane: a finger that goes further doesn't have to come back as far)
    const [x0, y0, w, h] = L.c.box, p = on("c", grab.u), x = p[0] + dx, y = p[1] + dy, cx = Math.max(x0 + 12, Math.min(x0 + w - 12, x)), cy = Math.max(y0 + 12, Math.min(y0 + h - 12, y));
    grab.x += x - cx; grab.y += y - cy;
    S.aim = [(cx - L.c.mid[0]) / L.c.unit, (L.c.mid[1] - cy) / L.c.unit]; S.aims.push(S.aim); dirty = true;
  };
  const letGo = (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    const g = grab; grab = null; dirty = true;
    if (S.mode === "hit") return retrace();
    if (e.type === "pointerup" && !g.far && g.spot) return round(g.spot);
    if (S.mode === "play" && size(S.aim) < 2.2 * K.HOME) S.aim = [0, 0];
    else if (S.mode === "play" && g.far && S.path.length > 1) { S.note = `Bring ${M(F.C)} back to ${M(F.N(0))}: that closes the loop.`; words(); }
  };
  el.addEventListener("pointerup", letGo); el.addEventListener("pointercancel", letGo);
}
for (const t of ["touchmove", "gesturestart", "dblclick"]) document.addEventListener(t, (e) => { if (!e.target.closest?.("dialog, #panel")) e.preventDefault(); }, { passive: false });
document.addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("keydown", (e) => {
  const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (!k || $("#about").open) return;
  e.preventDefault();
  if (S.mode === "hit") return retrace();
  if (busy() || grab) return;
  const [mid, hx, hy] = VIEW[S.n].c, to = [S.aim[0] + k[0] * 0.12, S.aim[1] + k[1] * 0.12];
  S.aim = [Math.max(mid - hx, Math.min(mid + hx, to[0])), Math.max(-hy, Math.min(hy, to[1]))]; S.keyed = 0.9; dirty = true;
});
for (const k of [2, 3, 5]) $("#n" + k).onclick = () => begin(k);
$("#again").onclick = () => begin(S.n);
$("#comm").onclick = commutator; $("#comm").setAttribute("aria-label", "Go along the commutator of the last two loops");
$("#info").onclick = () => { about($("#text"), S.n, sb, broken, S.loops.at(-1)); $("#about").showModal(); $("#text").focus({ preventScroll: true }); $("#text").scrollTop = 0; };
$("#close").onclick = () => $("#about").close();
$("#about").addEventListener("click", (e) => { if (e.target.id === "about") $("#about").close(); });

// ---- every frame in which something changes
let last = 0, first = true;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  if (S.run) running(dt);
  else if (S.mode === "play") {
    S.keyed = Math.max(0, S.keyed - dt);
    if (!grab && !S.keyed && size(S.aim) < 2.1 * K.HOME) S.aim = [0, 0];
    for (const aim of [...S.aims.splice(0), S.aim]) {
      const to = quant(drawn(aim));
      if (to[0] === S.u[0] && to[1] === S.u[1]) continue;
      if (S.note && !S.path[1]) { S.note = ""; words(); }
      if (!step(to)) break;
      if (!to[0] && !to[1]) arrive();
    }
  }
  if (!dirty) return;
  dirty = false; paint();
  if (first) { first = false; requestAnimationFrame(() => performance.mark("first picture")); }
}
function paint() {
  const n = S.n, { u, z } = S.show ?? S, c = mul(u, n - 1), g = art;
  F.setNumber(S.boxes.c, c); S.boxes.z.forEach((b, i) => F.setNumber(b, z[i])); F.setNumber(S.boxes.r, K.radical(n, z));
  back?.paint([
    { ...L.c, zeros: S.posts, hues: S.posts.map(() => GREY), tints: S.posts.map(() => 0.5), lines: 0 },
    { ...L.z, zeros: z, hues: RGB.slice(0, n), tints: z.map(() => 1), lines: 1 }], L.ratio);
  g.begin(L.ratio);
  const now = S.path.length > 1 || !S.done ? S : S.done, fresh = now === S, few = (a) => (a.length > 1600 ? a.slice(-1600) : a);
  g.inside(L.c.box, () => {
    const at = (p) => on("c", p), m = n - 1;
    axes("c", m);
    g.line(few(now.path).concat(fresh && S.show ? [u] : []).map(at), 3, fresh ? MAGENTA : pale(MAGENTA)); if (!fresh) signs(now, at);
    if (!S.loops.length && S.path.length === 1 && n === 2) g.line(K.petal(2, 1).map(at), 2, MAGENTA, 0.5, [2, 7]);
    S.posts.forEach((p, k) => { const [x, y] = at(p); g.cross([x, y], 7, "#fffefb", 6.5); g.cross([x, y], 7, INK, 2.8); if (!label(k).includes("i")) g.write(label(k), x, y + 23, { size: 17, bold: true }); });
    S.posts.forEach((p, k) => { if (!label(k).includes("i")) return; const [x, y] = at(p); g.write(label(k).slice(0, -1), x + 17, y, { size: 17, bold: true, align: "left", tail: "i" }); });
    const [x, y] = at(u); g.disc([x, y], 9.5, MAGENTA, "#fffefb", 2.5); g.write("c", x - 17, y - 14, { size: 20, color: MAGENTA, italic: true, bold: true });
  });
  g.inside(L.z.box, () => {
    const at = (p) => on("z", p);
    axes("z", 1);
    const trail = few(now.trail).concat(fresh && S.show ? [z] : []);
    if (trail.length > 1) for (let i = 0; i < n; i++) g.line(trail.map((q) => at(q[i])), 3, fresh ? HUES[i] : pale(HUES[i]));
    S.home.forEach((h, i) => { const [x, y] = at(h); g.disc([x, y], 14.5, null, INK, 1.4); const edge = x + 38 > L.z.box[0] + L.z.box[2]; g.write("z", x + (edge ? 6 : 26), y - (edge ? 26 : Math.abs(h[1]) > 0.1 ? 2 : 18), { size: 18, italic: true, sub: String(i + 1) }); });
    z.forEach((p, i) => g.disc(at(p), 9.5, HUES[i], "#fffefb", 2.5));
  });
}
// a loop that is done is drawn in a paler colour, not transparent: colours that lie on each other don't mix
const pale = (h) => `rgb(${rgb(h).map((x) => Math.round(255 * (x * 0.5 + 0.49))).join()})`;
// on the loop that was made last: which way it goes and its number; on a commutator of single loops the same for both
function signs(l, at) {
  if (!l.k || l.of && l.level > 1) return;
  for (const p of l.of ? l.of : [l]) {
    const pts = p.path.map(at), long = [0], mid = [0, 1].map((j) => pts.reduce((s, q) => s + q[j], 0) / pts.length);
    for (let i = 1; i < pts.length; i++) long.push(long[i - 1] + dist(pts[i], pts[i - 1]));
    const place = (f) => { const s = f * long.at(-1), i = Math.max(1, long.findIndex((x) => x >= s)), t = (s - long[i - 1]) / (long[i] - long[i - 1] || 1); return [0, 1].map((j) => pts[i - 1][j] + t * (pts[i][j] - pts[i - 1][j])); };
    const a = place(0.2), b = place(0.23), d = dist(a, b) || 1, u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], q = place(0.36), r = dist(q, mid) || 1;
    art.line([[b[0] - 9 * u[0] - 6 * u[1], b[1] - 9 * u[1] + 6 * u[0]], b, [b[0] - 9 * u[0] + 6 * u[1], b[1] - 9 * u[1] - 6 * u[0]]], 3, MAGENTA);
    art.write("γ", q[0] + 15 * (q[0] - mid[0]) / r, q[1] + 13 * (q[1] - mid[1]) / r, { size: 19, color: MAGENTA, italic: true, sub: String(p.k) });
  }
}
function axes(k, m) {
  const [x, y, w, h] = L[k].box, o = on(k, [0, 0]), one = on(k, [1 / m, 0]), i = on(k, [0, 1 / m]);
  art.line([[x, o[1]], [x + w, o[1]]], 1, INK, 0.38); art.line([[o[0], y], [o[0], y + h]], 1, INK, 0.38);
  art.line([[one[0], one[1] - 4], [one[0], one[1] + 4]], 1.4, INK, 0.7); art.line([[i[0] - 4, i[1]], [i[0] + 4, i[1]]], 1.4, INK, 0.7);
  if (L[k].unit / m < 40) return art.write("0", o[0] - 18, o[1] + 18, { color: SOFT }); // (too close to c: the branch points give the scale)
  art.write("0", o[0] - 18, o[1] + 18, { color: SOFT }); if (!(k === "c" && m === 1)) art.write("1", one[0], one[1] + 15, { color: SOFT });
  art.write("i", i[0] - 11, i[1], { color: SOFT, italic: true });
}

new ResizeObserver(() => { layout(); if (!first) { dirty = false; paint(); } }).observe($("#cp")); addEventListener("resize", layout);
begin(2);
requestAnimationFrame(frame);
window.GAME = { S, L, K, on, begin, round, commutator, engine: () => sb }; // (for looking at the page from outside)

requestAnimationFrame(() => requestAnimationFrame(() => engine({ sage: false, setup: PROOF }).then(async (e) => { sb = e; words(); for (const l of S.loops) await prove(l); }, () => { broken = "The engine didn't start here: roots are followed in floating point, nothing is proved."; words(); })));
