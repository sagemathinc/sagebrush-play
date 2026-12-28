// A walk where space isn't flat. The page moves the eye; the engine keeps the walk exactly and says where home is.
import * as G from "./geo.js";
import { painter } from "./draw.js";
import { sound } from "./sound.js";
import { EXACT } from "./exact.js";

const $ = (id) => document.getElementById(id), canvas = $("world"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
let paint = null;
try { paint = painter(canvas); } catch (e) { console.error(e); }
if (!paint) {
  document.body.className = "none";
  const p = document.createElement("p"); p.id = "sorry";
  p.textContent = "This walk is drawn with WebGL 2, and this browser doesn't offer it. On an iPhone it needs iOS 15.4 or later, and Lockdown Mode switches it off (you can allow single websites in its settings).";
  document.body.append(p); performance.mark("first picture");
} else play();

function play() {
  const FOG = { 3: 8, 4: 6.1, 5: 3.5, 6: 2.95, 7: 2.65 }, snd = sound();
  let nc = still ? 5 : 4, b = G.bend(nc), goal = nc, list = G.rooms(Math.round(nc)), flat = new Float64Array(list.all), laid = nc;
  // where we are: M takes the carried frame to the room's coordinates. The frame is only ever moved, never turned; eyes turn in it.
  let M = G.shift(0.30 * 2 * b.h, 0.02, 0.86 * 2 * b.h, b.k), yaw = 0.30, pitch = -0.10;
  // the walk: its doors, and for each room of it where that room is, seen from this one (R), and the thread left there
  let word = "", path = [{ j: 0, R: G.I(), pts: [] }], home = { v: [0, 0, 0, 1], log: 0 }, homeRoom = G.I(), plain = G.I(), walked = 0, trips = 0;
  let sb = null, asking = false, stale = true, exactFor = "", digits = 1, ghost = null, facts = {}, settled = true;
  let pull = null, tight = 0, tilt = null, leftHome = false, pulses = [], speed = 0, held = 0, now = 0, start = 0, saidSpace = 0;

  // ---- words
  let sayTimer = 0, queue = null;
  function say(text, ms = 0) {
    const p = $("say");
    clearTimeout(sayTimer);
    if (p.textContent !== text) { p.className = "gone"; setTimeout(() => { p.textContent = text; p.className = ""; }, 180); }
    if (ms) sayTimer = setTimeout(() => { p.className = "gone"; }, ms);
  }
  const count = (n) => n.toLocaleString("en-US").replace(/,/g, "\u2009");
  function aboutSpace() {
    const n = Math.round(nc), f = facts[n], g = facts[4];
    return n === 3 ? "3 rooms around every beam: space closes up. There are only 8 rooms, and your light comes back to you."
      : n === 4 ? `4 rooms around every beam: flat space.${g ? ` ${count(g)} rooms are within 4 doors.` : ""}`
      : n === 5 ? `5 rooms around every beam.${f && g ? ` ${count(f)} rooms are within 4 doors; flat space has ${count(g)}.` : " There is more space in here than in flat space."}`
      : n === 6 ? `6 rooms around every beam${f ? `, ${count(f)} within 4 doors` : ""}. The corners are infinitely far away.`
      : `7 rooms around every beam${f ? `, ${count(f)} within 4 doors` : ""}. The beams go on forever and never meet.`;
  }

  // ---- the engine
  function startEngine() {
    import("../engine.js").then(({ engine }) => engine({ setup: EXACT + "\nwalk(5, 'XYxyX', 9.0)\n", sage: false })).then(async (e) => {
      sb = e; ask();
      for (const n of [4, 5, 3, 6, 7]) { facts[n] = await sb.compute("count(n, 4)", { vars: { n } }); if (n === Math.round(nc) && saidSpace && settled && !tell && walked < 3) say(aboutSpace(), 9000); }
    }).catch((e) => { console.error(e); say("The exact arithmetic didn't load. You can still walk, but on a long walk home may drift.", 9000); });
  }
  async function ask() {
    if (!sb || asking || !settled) { stale = true; return; }
    asking = true; stale = false;
    const n = Math.round(nc), sent = word, trip = trips;
    try {
      const a = await sb.compute("walk(n, word, near)", { vars: { n, word: sent, near: n < 5 ? -1e12 : 256 * 90 } });
      if (trip === trips && settled && n === Math.round(nc) && word.startsWith(sent)) hear(a, word.slice(sent.length));
    } catch (e) { console.warn(e.message); }
    asking = false;
    if (stale) ask();
  }
  function hear(a, since) {
    const by = new Map(a.rooms.map((r) => [r[0], new Float64Array(r.slice(1))]));
    const on = (m) => { for (const l of since) G.doorLeft(m, G.axis(l), -G.sign(l), b.C); return m; };
    // (for 3 and 4 rooms all entries are small whole numbers, which the page keeps without error itself)
    if (a.n > 4) for (const p of path) if (by.has(p.j)) p.R = on(by.get(p.j)); else if (!since && Math.abs(p.R[15]) < 80) p.R[3] = p.R[15] = 1e15;
    let v = a.to, log = a.log;
    homeRoom = path[0].R;
    if (by.has(0)) { v = [homeRoom[3], homeRoom[7], homeRoom[11], homeRoom[15]]; log = 0; }
    home = { v, log }; if (!by.has(0)) step(home, since);
    if (a.n === 3 || a.n === 4 || !by.has(0)) scale(home);
    digits = a.digits; exactFor = a.word;
    // the same walk, multiplied up in the page's own 16-digit numbers and never put right
    ghost = null;
    if (by.has(0) && word.length > 8) {
      const g = G.unit([plain[3], plain[7], plain[11], plain[15]], b.k), h = [homeRoom[3], homeRoom[7], homeRoom[11], homeRoom[15]], off = g ? apartBy(g, h) / b.step : Infinity;
      if (off > 0.04) ghost = { off, room: g && off < 6 ? G.mul(G.shift(g[0], g[1], g[2], b.k), G.mul(G.shift(-h[0], -h[1], -h[2], b.k), homeRoom)) : null };
    }
    if (loop && a.word === loop.word && a.n !== loop.n && !since) sameWalk(a.n);
    else if (a.home && !since) { if (leftHome && !pull) cameHome(); seenHome = word.length; } else leftHome = leftHome || reduced().length > 0;
  }
  async function sameWalk(n) { // a walk that led home, tried in another space
    const { walk, doors } = loop; loop = null; leftHome = false;
    try {
      const yes = await sb.compute("walk(n, word, 9.0)['home']", { vars: { n, word: walk } });
      if (settled && n === Math.round(nc)) say(yes ? `The same ${doors} doors, and here they lead home too.` : `The same ${doors} doors, but with ${n} rooms around a beam they don't lead home.`, 9000);
    } catch {}
  }
  const apartBy = (p, q) => { const c = p[3] * q[3] - b.k * (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]), v = q.map((x, i) => x - c * p[i]), d = (v[0] * p[0] + v[1] * p[1] + v[2] * p[2]) / p[3]; return G.length(Math.sqrt(Math.max(0, v[0] ** 2 + v[1] ** 2 + v[2] ** 2 - b.k * d * d)), c, b.k); };
  const scale = (h) => { const t = Math.max(...h.v.map(Math.abs)); if (t > 1e3 || h.log) { h.v = h.v.map((x) => x / t); h.log += Math.log(t); } return h; };
  const step = (h, letters) => { for (const l of letters) { const i = G.axis(l), s = -G.sign(l), x = h.v[i], w = h.v[3]; h.v[i] = b.C * x + s * w; h.v[3] = s * b.k * x + b.C * w; scale(h); } return h; };
  const reduced = (w = word) => { const o = []; for (const l of w) { if (o.length && o.at(-1) !== l && o.at(-1).toLowerCase() === l.toLowerCase()) o.pop(); else o.push(l); } return o; };

  // how far home leans: its upright, carried here along the straight line, against ours
  function lean() {
    const p = G.apart(M, b.k), q = G.mul(G.mul(G.flip(p.r), G.shift(-p.x, -p.y, -p.z, b.k)), homeRoom), f = q[13] / (1 + q[15]);
    const v = [q[1] - f * q[3], q[5] - f * q[7], q[9] - f * q[11]];
    const t = G.apart(q, b.k).r; // (and round the upright: what a compass carried along would be off)
    return { v, deg: Math.acos(clamp(v[1] / Math.hypot(...v), -1, 1)) * 180 / Math.PI, twist: Math.atan2(t[2] - t[8], t[0] + t[10]) };
  }
  const off = (l) => Math.round(Math.abs(l.twist) * 180 / Math.PI);
  function settle() { const a = lean().twist; M = G.mul(M, G.turn(a, 0)); yaw -= a; if (word.length <= from) mixed = false; } // (home's bearings are ours again; the view doesn't move)
  function cameHome() {
    const lap = word.slice(seenHome < 0 ? from : seenHome), r = reduced(lap).length;
    leftHome = false;
    if (!r || !reduced().length) return; // (only there and back the same way)
    looped = true; snd.home(); ring(); loop = { word, walk: seenHome < 0 ? word : lap, n: Math.round(nc), doors: r };
    const l = lean(), d = Math.round(l.deg), n = Math.round(nc), c = off(l);
    say(`Home again by another way, ${r} doors. ` + (mixed ? "" : d >= 3 && c > 3 * d ? `It leans by about ${d}°, and a compass you carried is off by about ${c}°.` : d >= 3 ? `You never leaned, but home leans by about ${d}°.` : c >= 3 ? `It stands upright, but a compass you carried is off by about ${c}°.` : n === 4 ? "It stands just as you left it, as always in flat space." : "It stands as you left it."), 7000);
    const mine = loop;
    setTimeout(() => { if (loop === mine && loop.word === word && settled && !pull) say("Now bend space below: the same walk, in another space.", 9000); }, 7400);
  }
  // (home by the thread: the walk is over; home's room is the first room of the next one)
  function arrived() {
    const p = G.apart(homeRoom, b.k), l = lean(), d = Math.round(l.deg), c = off(l), far = walked, miss = ghost?.off ?? 0, two = mixed; loop = null;
    const back = G.mul(G.flip(p.r), G.shift(-p.x, -p.y, -p.z, b.k));
    M = G.mul(back, M); pulses.forEach((q) => { q.at = G.at(back, ...q.at); });
    word = ""; trips++; path = [{ j: 0, R: G.I(), pts: [] }]; home = { v: [0, 0, 0, 1], log: 0 }; homeRoom = path[0].R; plain = G.I(); walked = 0; digits = 1; leftHome = false; if (l.deg > 0.4) tilt = "wait"; else { tilt = null; settle(); } stale = true; ringOf = null; ringFrom = now + 7.4;
    snd.home(); ring();
    say(miss > 0.04 ? `Home. Sixteen-digit arithmetic, door by door, would have missed it by ${miss > 6 ? "more than 6" : miss.toFixed(1)} rooms.` : two ? "Home." : d > 2 && c > 3 * d ? `Home. It leans by about ${d}°, and a compass you carried is off by about ${c}°.` : d > 2 ? `Home. You never leaned, but it leans by about ${d}°. Bent space does that to a walk.` : c > 2 ? `Home, and upright. But a compass you carried is off by about ${c}°.` : far > 1.5 ? "Home, just as you left it." : "Home.", 7000);
    const trip = trips; // (not over what the next walk's end says)
    setTimeout(() => { if (trip === trips && word.length === from && settled && !pull && !rounds++) say(`Follow the lights around the beam: ${Math.round(nc)} doors, and you're home again.`, 12000); }, 7400);
    mixed = false;
    doors(true); if (settled) ask();
  }

  // ---- bending
  function setBend(n) {
    let fresh = false;
    if (word.length > from || tilt !== null) mixed = true; else fresh = true; // (a frame carried through two spaces: how home leans says nothing any more)
    const p = G.apart(M, b.k), w = Math.sqrt(Math.max(1e-9, 1 + b.k * (p.x ** 2 + p.y ** 2 + p.z ** 2))), u = [p.x, p.y, p.z].map((x) => x / (w * b.h));
    nc = n; b = G.bend(nc);
    let q = u.map((x) => x * b.h), r = b.k * (q[0] ** 2 + q[1] ** 2 + q[2] ** 2);
    if (r > 0.9) { const f = Math.sqrt(0.9 / r); q = q.map((x) => x * f); r = 0.9; }
    const s = 1 / Math.sqrt(1 - r);
    M = G.mul(G.shift(q[0] * s, q[1] * s, q[2] * s, b.k), p.r);
    // the same doors in the other space (rounded here; the engine puts it right once the rooms fit)
    let R = G.I();
    const at = new Map(path.map((x) => [x.j, x]));
    home = { v: [0, 0, 0, 1], log: 0 }; step(home, word);
    for (let j = word.length; j >= 0; j--) { if (j < word.length) G.door(R, G.axis(word[j]), -G.sign(word[j]), b.C, R); if (at.has(j)) at.get(j).R = new Float64Array(R); }
    homeRoom = R; path[0].R = R;
    if (fresh) { // (no walk yet: we stand as home stands, in this space too)
      const t = G.apart(G.mul(inverse(M), homeRoom), b.k).r, a = Math.atan2(t[2] - t[8], t[0] + t[10]); M = G.mul(M, t); yaw -= a;
    }
    plain = G.I(); for (const l of word) G.doorLeft(plain, G.axis(l), -G.sign(l), b.C);
    if (bending === "hand" && settled && !Number.isInteger(nc)) say("In between, the corners don't fit together.");
    ghost = null; pulses = []; exactFor = null;
    const was = settled; settled = Number.isInteger(nc);
    if (settled && !was) { trips++; snd.fit(nc); if (navigator.vibrate) navigator.vibrate(12); ask(); if (bending === "open" && walked < 1) tell = true; else { tell = false; say(aboutSpace(), 10000); } saidSpace++; leftHome = false; }
    snd.bend(nc, torn());
    fan(); $("bend").setAttribute("aria-valuenow", String(Math.round(nc)));
  }
  const torn = () => Math.min(1, 2.4 * Math.abs(nc - Math.round(nc)));
  const fan = (() => {
    const c = $("fan"), g = c.getContext("2d");
    return () => {
      const r = c.getBoundingClientRect(), q = Math.min(devicePixelRatio || 1, 3), W = r.width, H = r.height;
      if (c.width !== Math.round(W * q)) { c.width = Math.round(W * q); c.height = Math.round(H * q); }
      g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, W, H);
      const y = H / 2, X = (n) => H / 2 + (W - H) * (n - 3) / 4;
      g.lineCap = "round";
      // each stop: a beam seen from its end, with the n rooms around it; in between, the same n corners don't close
      const star = (x, n, a, R, col, wide) => { g.strokeStyle = col; g.lineWidth = wide; for (let i = 0; i < n; i++) { g.beginPath(); for (const f of [i, i + 1]) { const t = -Math.PI / 2 + (f - n / 2) * a; g.moveTo(x, y); g.lineTo(x + R * Math.cos(t), y + R * Math.sin(t)); } g.stroke(); } };
      for (let n = 3; n <= 7; n++) if (Math.abs(n - nc) > 0.5) star(X(n), n, 2 * Math.PI / n, H * 0.15, "rgba(246,239,230,.62)", 1.5);
      const x = X(nc), n = Math.round(nc), R = H * 0.40, a = 2 * Math.PI / nc;
      g.fillStyle = "rgba(20,18,50,.95)"; g.beginPath(); g.arc(x, y, R + 3, 0, 7); g.fill();
      for (let i = 0; i < n; i++) { const t = -Math.PI / 2 + (i - n / 2) * a; g.fillStyle = i & 1 ? "rgba(255,190,110,.30)" : "rgba(255,190,110,.46)"; g.beginPath(); g.moveTo(x, y); g.arc(x, y, R, t, t + a); g.closePath(); g.fill(); }
      star(x, n, a, R, "#ffe0b0", 1.8); g.fillStyle = "#fff6e6"; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill();
    };
  })();
  { // the slider: drag it, or touch a stop
    const e = $("bend"); let from = null;
    const N = (x) => { const r = e.getBoundingClientRect(); return clamp(3 + 4 * (x - r.left - r.height / 2) / (r.width - r.height), 3, 7); };
    const magnet = (n) => { const q = Math.round(n), d = n - q; return Math.abs(d) < 0.13 ? q : q + Math.sign(d) * (Math.abs(d) - 0.13) / 0.74; };
    e.addEventListener("pointerdown", (ev) => { ev.preventDefault(); snd.wake(); e.setPointerCapture(ev.pointerId); from = { x: ev.clientX, off: Math.abs(N(ev.clientX) - nc) < 0.55 ? nc - N(ev.clientX) : 0, moved: false }; drop(); });
    e.addEventListener("pointermove", (ev) => { if (!from) return; if (Math.abs(ev.clientX - from.x) > 5) from.moved = true; if (from.moved) goal = magnet(clamp(N(ev.clientX) + from.off, 3, 7)); bending = "hand"; });
    const up = (ev) => { if (!from) return; snd.wake(); goal = Math.round(from.moved ? goal : N(ev.clientX)); from = null; bending = "self"; };
    e.addEventListener("pointerup", up); e.addEventListener("pointercancel", up);
    e.addEventListener("keydown", (ev) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key]; if (d) { ev.preventDefault(); ev.stopPropagation(); goal = clamp(Math.round(goal) + d, 3, 7); bending = "self"; } });
  }
  let bending = "";

  // ---- the thumb
  let thumb = null; const keys = new Set();
  const drop = () => { thumb = null; $("finger").className = ""; };
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault(); snd.wake();
    if (thumb) return;
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    thumb = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: now };
    const f = $("finger"); f.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; f.style.setProperty("--x", "0px"); f.style.setProperty("--y", "0px"); f.className = "on";
    ring(); snd.touch();
    if (tilt === "wait") tilt = 0;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerId !== thumb?.id) return;
    thumb.x = e.clientX; thumb.y = e.clientY;
    const dx = e.clientX - thumb.x0, dy = e.clientY - thumb.y0, l = Math.hypot(dx, dy), s = Math.min(1, 38 / Math.max(1, l));
    $("finger").style.setProperty("--x", `${dx * s}px`); $("finger").style.setProperty("--y", `${dy * s}px`);
  });
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(t, (e) => { if (e.pointerId === thumb?.id) { snd.wake(); drop(); } });
  for (const t of ["touchstart", "touchmove", "gesturestart", "dblclick", "contextmenu"]) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  for (const t of ["touchstart", "touchend"]) addEventListener(t, () => snd.wake()); addEventListener("click", () => snd.wake());
  function ring() { const e = [M[3], M[7], M[11], M[15]], round = b.k < -1e-5 ? 2 * Math.PI / Math.sqrt(-b.k) / b.step : 0; pulses.push({ at: e, R: 0.12, r: 0.12, round, end: round ? round * 1.7 : 5.5 }); if (pulses.length > 3) pulses.shift(); }

  { // home: hold, and the thread goes tight and draws you in
    const e = $("home"), go = (ev) => { ev.preventDefault(); snd.wake(); drop(); if (ev.pointerId !== undefined) try { e.setPointerCapture(ev.pointerId); } catch {} if (tilt === "wait") tilt = 0; pull = { t: 0, v: 0 }; e.className = "pull"; };
    const stop = () => { snd.wake(); if (!pull) return; if (pull.t < 0.35 && !pull.done) say("Keep holding: the thread draws you home.", 4000); pull = null; e.className = ""; };
    e.addEventListener("pointerdown", go); for (const t of ["pointerup", "pointercancel", "blur"]) e.addEventListener(t, stop);
    e.addEventListener("keydown", (ev) => { if ((ev.key === " " || ev.key === "Enter") && !ev.repeat) go(ev); }); e.addEventListener("keyup", stop);
  }
  $("sound").addEventListener("pointerup", () => { snd.wake(); snd.on = !snd.on; $("sound").setAttribute("aria-pressed", String(snd.on)); });
  $("sound").addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); snd.wake(); snd.on = !snd.on; $("sound").setAttribute("aria-pressed", String(snd.on)); } });
  addEventListener("keydown", (e) => { if (/^Arrow| $/.test(e.key) && document.activeElement?.tagName !== "BUTTON") { if (!keys.has(e.key)) snd.wake(); keys.add(e.key); if (tilt === "wait") tilt = 0; e.preventDefault(); } });
  addEventListener("keyup", (e) => keys.delete(e.key)); addEventListener("blur", () => { keys.clear(); drop(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { snd.sleep(); drop(); pull = null; $("home").className = ""; } else snd.back(); });

  const homeSize = () => Math.min(b.h, 0.5); // (a closed space has huge rooms; the island stays small in them)
  // from where home is looked at: so far that the island takes a third of the way to the side, out of one of the four side doors, about level
  const viewAt = () => { const u = 0.62 * homeSize(), s = u / Math.sqrt(1 - b.k * u * u) / Math.sin(0.27), q = Math.sqrt(Math.abs(b.k)); return b.k > 1e-6 ? Math.asinh(q * s) / q / b.step : b.k < -1e-6 ? Math.min(1, Math.asin(Math.min(1, q * s)) / q / b.step) : s; };
  function fromHome() { // -> the way back into home's room, and our direction there
    const p = G.apart(homeRoom, b.k), back = G.mul(G.flip(p.r), G.shift(-p.x, -p.y, -p.z, b.k)), q = G.mul(back, M), l = Math.hypot(q[3], q[7], q[11]) || 1;
    return { back, dir: [q[3] / l, q[7] / l, q[11] / l] };
  }
  function goodSide(u) {
    const side = Math.abs(u[0]) > Math.abs(u[2]) ? [Math.sign(u[0]), 0] : [0, Math.sign(u[2]) || 1], a0 = Math.atan2(side[0], side[1]), flat = Math.hypot(u[0], u[2]);
    const d = flat < 0.05 ? 0 : Math.atan2(u[0], u[2]) - a0, a = a0 + clamp(Math.atan2(Math.sin(d), Math.cos(d)), -0.3, 0.3), e = clamp(Math.asin(clamp(u[1], -1, 1)), -0.04, 0.32);
    return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
  }

  // ---- moving
  function go(dir, rooms) { // along a direction of the carried frame
    const [, s] = G.cs(rooms * b.step, b.k);
    M = G.mul(M, G.shift(dir[0] * s, dir[1] * s, dir[2] * s, b.k));
    let p = G.apart(M, b.k), w = Math.sqrt(1 + b.k * (p.x ** 2 + p.y ** 2 + p.z ** 2));
    if (b.k < 0 && M[15] < 0) w = -w;
    { // soft: the beams push you off, long before you touch them, and home's island lets you round it
      const u = [p.x, p.y, p.z].map((x) => x / (w * b.h)), add = [0, 0, 0], near = pull ? 0.62 : 0.52, give = Math.min(1, rooms * (pull ? 10 : 5));
      for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) { const x = 1 - Math.abs(u[i]), y = 1 - Math.abs(u[j]), l = Math.hypot(x, y); if (l < near) { const f = (near - l) * (l < 0.24 && !pull ? 0.6 : 0.6 * give); add[i] -= Math.sign(u[i]) * f * (x + 0.02) / (l + 0.02); add[j] -= Math.sign(u[j]) * f * (y + 0.02) / (l + 0.02); } }
      const hw = homeRoom[15], e = Math.hypot(homeRoom[3], homeRoom[7], homeRoom[11]), big = homeSize() / b.h;
      if (!pull && e < 0.01 && hw > 0) { const up = [homeRoom[1], homeRoom[5], homeRoom[9]], c = u.map((x, i) => x + 0.18 * big * up[i]), l = Math.hypot(...c), r = 0.66 * big; if (l < r && l > 1e-6) c.forEach((x, i) => { add[i] += x / l * (r - l) * 0.5; }); }
      if (pull) { const f = [0, 1, 2].map((i) => p.r[4 * i] * dir[0] + p.r[4 * i + 1] * dir[1] + p.r[4 * i + 2] * dir[2]), t = add[0] * f[0] + add[1] * f[1] + add[2] * f[2]; f.forEach((x, i) => { add[i] -= t * x; }); }
      if (add.some(Boolean)) { const q = u.map((x, i) => (x + add[i]) * b.h), f = 1 / Math.sqrt(1 - b.k * (q[0] ** 2 + q[1] ** 2 + q[2] ** 2)); p.x = q[0] * f; p.y = q[1] * f; p.z = q[2] * f; }
    }
    M = G.mul(G.shift(p.x, p.y, p.z, b.k), p.r);
    if (!pull) walked += rooms;
    doors();
  }
  function doors(quiet) { // in the next room already? then its coordinates are ours
    for (let i = 0; i < 4; i++) {
      const x = [M[3], M[7], M[11]], lim = b.h * M[15] * 1.0005, a = x.map(Math.abs).indexOf(Math.max(...x.map(Math.abs)));
      if (Math.abs(x[a]) <= lim) break;
      const s = Math.sign(x[a]), l = G.LETTERS[2 * a + (s < 0 ? 1 : 0)];
      G.doorLeft(M, a, -s, b.C); word += l;
      for (const q of path) G.doorLeft(q.R, a, -s, b.C);
      homeRoom = path[0].R;
      G.doorLeft(plain, a, -s, b.C); pulses.forEach((q) => { const y = q.at[a], z = q.at[3]; q.at[a] = b.C * y - s * z; q.at[3] = -s * b.k * y + b.C * z; });
      step(home, l); path.push({ j: word.length, R: G.I(), pts: [] }); if (path.length > 500) path.splice(1, 1);
      if (quiet) continue;
      snd.door(homeFar()); ask();
      if (digits > 16 && digits < 19 && !pull) say(`Home's exact numbers have ${digits} digits now. Ordinary arithmetic keeps about 16.`, 6000);
    }
    if (quiet) { from = word.length; seenHome = -1; }
  }
  const inverse = (m) => { const p = G.apart(m, b.k); return G.mul(G.flip(p.r), G.shift(-p.x, -p.y, -p.z, b.k)); };
  function toHome() { // -> direction in the carried frame, and the distance (in lengths)
    const p = G.apart(M, b.k), q = G.at(G.mul(G.flip(p.r), G.shift(-p.x, -p.y, -p.z, b.k)), ...home.v), r = Math.hypot(q[0], q[1], q[2]);
    const lg = home.log + Math.log(Math.max(r, 1e-300)), d = b.k > 1e-6 && lg > 12 ? (lg + Math.log(2 * Math.sqrt(b.k))) / Math.sqrt(b.k) : G.length(r * Math.exp(home.log), q[3] * Math.exp(home.log), b.k);
    return { d, dir: r > 1e-12 ? [q[0] / r, q[1] / r, q[2] / r] : [0, 0, -1] };
  }
  const homeFar = () => toHome().d / b.step;

  // ---- the thread
  const segs = new Float32Array(10 * 1024); let segCount = 0;
  function thread(view) {
    segCount = 0;
    const T = toHome(), D = T.d, k = b.k, all = [], foot = 0.13 * b.step;
    if (tight < 1) {
      let a = 0;
      for (let i = path.length - 1; i >= 0 && all.length < 1000; i--) { const p = path[i]; if (!p.pts.length) continue; const near = Math.abs(p.R[15]) < 400 && Math.hypot(p.R[3], p.R[7], p.R[11]) < 400; for (let m = p.pts.length - 1; m >= 0; m--) { a += 0.09; if (!near) { if (all.length && all.at(-1)) all.push(null); continue; } const u = p.pts[m], q = b.k * b.h * b.h * (u[0] ** 2 + u[1] ** 2 + u[2] ** 2), w = q < 0.999 ? 1 / Math.sqrt(1 - q) : 22; const e = G.at(view, ...G.at(p.R, u[0] * b.h * w, u[1] * b.h * w, u[2] * b.h * w, w)); e.push(a); all.push(e); } }
    }
    const line = (s) => { const [c, r] = G.cs(s, k), e = G.at(view, ...G.at(M, T.dir[0] * r, T.dir[1] * r, T.dir[2] * r, c)), y = foot * Math.max(0, 1 - s / (0.9 * b.step)); e[1] -= y * 0.9; return e; };
    if (tight > 0 && tight < 1) { const f = ease(tight), total = Math.max(0.2, all.length ? (all.findLast((x) => x)?.[4] ?? 1) : 1); for (const e of all) if (e) { const g = line(Math.min(D, D * e[4] / total)); for (let i = 0; i < 4; i++) e[i] += (g[i] - e[i]) * f; } }
    if (tight >= 1) for (let i = 0, m = 90, end = Math.min(D, 7 * b.step); i <= m; i++) { const e = line(0.02 + (end - 0.02) * i / m); e.push(i / 14); all.push(e); }
    for (let i = 1; i < all.length && segCount < 1024; i++) { const p = all[i - 1], q = all[i]; if (!p || !q) continue; const o = 10 * segCount++; for (let j = 0; j < 4; j++) { segs[o + j] = p[j]; segs[o + 4 + j] = q[j]; } segs[o + 8] = p[4]; segs[o + 9] = q[4]; }
  }
  function lay() { // a point of the thread, a little below the eyes
    const q = G.mul(M, G.shift(0, -0.13 * b.step, 0, b.k)), u = [q[3], q[7], q[11]].map((x) => x / (q[15] * b.h)), p = path.at(-1).pts;
    p.push(u); if (p.length > 200) p.shift();
  }
  let ringOf = null, looped = false, ringFrom = 7;
  function lights() { // they circle the upright beam beside home: n rooms, and the circle closes
    if (looped || pull || !settled || now < ringFrom || home.log > 3 || homeFar() > 2.6) { if (looped) ringOf = null; return []; }
    if (!ringOf) { const { dir: u } = fromHome(), x = Math.abs(u[0]) > Math.abs(u[2]); ringOf = [Math.sign(u[0]) || 1, Math.sign(u[2]) || 1, x]; }
    const { k, h } = b, q = 1 / Math.sqrt(1 - 2 * k * h * h), E = [h * q * ringOf[0], 0, h * q * ringOf[1], q], t = E.map((x, i) => (i === 3 ? 1 : 0) - q * x), l = Math.sqrt(2 * h * h * q * q), A = t.map((x) => x / l), R = G.length(l, q, k);
    const B = [ringOf[1] * Math.SQRT1_2, 0, -ringOf[0] * Math.SQRT1_2, 0], [c, s] = G.cs(0.53 * R, k), out = [], N = 7 * Math.round(nc), low = G.mul(homeRoom, G.shift(0, -G.cs(0.2 * b.step, k)[1], 0, k)); // (a little below the eyes, so that it is seen as a ring)
    for (let i = 0; i < N; i++) { const f = 2 * Math.PI * (i + (still ? 0 : now * 0.9)) / N, p = E.map((x, j) => c * x + s * (Math.cos(f) * A[j] + Math.sin(f) * B[j])); out.push([...G.at(low, ...p), 0.065]); }
    return out;
  }
  let laidAt = 0;

  // ---- each frame
  let scaleBy = 1, times = [], best = 0, w = 0, h = 0, last = 0, dyaw = 0, dpitch = 0, farText = "";
  function size() {
    const q = Math.min(devicePixelRatio || 1, 2) * scaleBy, W = Math.round(innerWidth * q), H = Math.round(innerHeight * q);
    if (W !== w || H !== h) { w = canvas.width = W; h = canvas.height = H; }
  }
  addEventListener("resize", () => { size(); fan(); });
  let tried = null, rest = 0, sight = 1, sightTo = 1; // (sight: how far the mist lets you see; fewer rooms to draw)
  function pace(dt) { // fewer pixels where the device can't keep up; but not where fewer don't help (a phone saving power gives 30 frames)
    rest -= dt; times.push(dt);
    const sum = times.reduce((a, x) => a + x);
    if (times.length < 30 && (times.length < 6 || sum < 0.7) && (times.length < 3 || sum < 0.6)) return;
    const m = times.sort((x, y) => x - y)[times.length >> 1]; times = [];
    if (rest > 0) return;
    if (tried) { const helped = m < tried.m * 0.92; if (!helped) { scaleBy = tried.was; rest = sightTo > 0.75 && m > 0.036 ? 1.5 : 20; if (m > 0.036) sightTo = Math.max(0.74, sightTo - 0.13); size(); } tried = null; if (!helped) return; }
    if (m > 0.0215 && scaleBy > 0.36) { tried = { m, was: scaleBy }; scaleBy = Math.max(0.36, scaleBy * (m > 0.14 ? 0.36 : m > 0.06 ? 0.5 : m > 0.034 ? 0.7 : 0.85)); best++; size(); }
    else if (m > 0.036 && sightTo > 0.75) { sightTo = Math.max(0.74, sightTo - 0.13); rest = 1; }
    else if (m < 0.0172 && scaleBy < 1 && best < 3) { scaleBy = Math.min(1, scaleBy * 1.15); size(); }
  }
  function frame(t) {
    requestAnimationFrame(frame);
    const began = performance.now(); t /= 1000; const real = last ? t - last : 0.016, dt = Math.min(0.05, real); last = t; now += dt;
    if (real < 0.5) pace(real);
    if (start) for (const n of [5, 3, 6, 7]) if (!G.prepare(n, 2.5)) break;
    // bending
    if (start && !still && !saidSpace && bending === "" && now - start > 1.1) { goal = 5; bending = "open"; }
    if (goal !== nc && bending) {
      const hand = bending === "hand", rate = hand ? 14 : 0;
      let n = hand ? nc + (goal - nc) * Math.min(1, dt * rate) : nc + clamp(goal - nc, -1, 1) * Math.min(1, dt * (still ? 12 : 2.6)) + Math.sign(goal - nc) * dt * 0.12;
      if (Math.abs(goal - n) < 0.006 || (goal - n) * (goal - nc) < 0) n = goal;
      setBend(n);
    }
    // steering
    let walk = 0, tx = 0, ty = 0;
    if (thumb) {
      const X = clamp((thumb.x - thumb.x0) / 95, -1.6, 1.6), Y = clamp((thumb.y - thumb.y0) / 95, -1.6, 1.6), c = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.12) ** 1.35;
      tx = -c(X) * 1.35; ty = -c(Y) * 1.1;
      dyaw -= (thumb.x - thumb.lx) * 0.0032; dpitch -= (thumb.y - thumb.ly) * 0.0030; thumb.lx = thumb.x; thumb.ly = thumb.y;
      walk = 1 - 0.5 * Math.min(1, Math.hypot(X, Y));
      if (Math.hypot(X, Y) > 0.5) held = Math.max(0, held - 2 * dt);
    }
    if (keys.size) { tx += (keys.has("ArrowLeft") - keys.has("ArrowRight")) * 1.3; ty += (keys.has("ArrowUp") - keys.has("ArrowDown")) * 1.0; if (keys.has(" ")) walk = Math.max(walk, 1); }
    held = walk ? held + dt : 0;
    const soft = 1 - Math.exp(-dt * 16), ay = dyaw * soft, ap = dpitch * soft; dyaw -= ay; dpitch -= ap;
    if (!pull) { yaw += tx * dt + ay; pitch = clamp(pitch + ty * dt + ap, -1.4, 1.4); }
    // home by the thread
    const T = toHome(), far = T.d / b.step;
    if (pull) {
      pull.t += dt; tight = Math.min(1, tight + dt / (still ? 0.2 : 0.75));
      const stop = viewAt();
      if (far > 0.05 && !pull.done) {
        const wy = Math.atan2(-T.dir[0], -T.dir[2]), wp = Math.asin(clamp(T.dir[1], -1, 1)), q = 1 - Math.exp(-dt * 5), d = Math.atan2(Math.sin(wy - yaw), Math.cos(wy - yaw));
        if (Math.hypot(T.dir[0], T.dir[2]) > 0.02) yaw += d * q; pitch += (wp - pitch) * q;
      }
      if (pull.t > 0.6 && !pull.done) {
        const want = Math.min(still ? 2.5 : 9, 0.35 + 1.5 * Math.max(0, far - stop)); pull.v += (want - pull.v) * Math.min(1, dt * 3);
        let there = false;
        if (far > stop + 0.02 && !pull.round) for (let left = Math.min(pull.v * dt, far - stop); left > 1e-6;) { const s = Math.min(left, 0.06); go(toHome().dir, s); left -= s; }
        else if (settled && (exactFor === word || !sb) && !asking) { // near: round to a side from which both the house and the tree are seen
          pull.round = (pull.round ?? 0) + dt;
          const { back, dir: u } = fromHome(), g = goodSide(u), a = Math.acos(clamp(u[0] * g[0] + u[1] * g[1] + u[2] * g[2], -1, 1)), f = Math.min(1, dt * Math.min(1.5, 0.15 + 2.2 * a, 0.3 + 2 * pull.round) / Math.max(a, 1e-6));
          if (a < 0.03 && Math.abs(far - stop) < 0.03) there = true; else {
            let v = u.map((x, i) => x * Math.sin((1 - f) * a) + g[i] * Math.sin(f * a)), l = Math.hypot(...v); v = l > 1e-9 ? v.map((x) => x / l) : g;
            const s = G.cs((far + (stop - far) * Math.min(1, dt * 4)) * b.step, b.k), q = G.at(G.mul(inverse(M), homeRoom), v[0] * s[1], v[1] * s[1], v[2] * s[1], s[0]), n = Math.hypot(q[0], q[1], q[2]);
            if (n > 1e-9) go([q[0] / n, q[1] / n, q[2] / n], G.length(n, q[3], b.k) / b.step);
          }
        } else if (settled && !asking) ask();
        if (there) { pull.done = true; pull.v = 0; tight = 0; arrived(); }
      }
      speed = pull.v;
    } else {
      if (tight) tight = Math.max(0, tight - dt * 2.5);
      const want = walk * (1.05 + 2.6 * ease((held - 2.5) / 6)); speed += (want - speed) * (1 - Math.exp(-dt * (want > speed ? 4.5 : 3.2)));
      if (speed > 0.004) { const c = Math.cos(pitch); go([-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c], speed * dt); if (walked - laidAt > 0.09 || walked < laidAt) { laidAt = walked; lay(); } }
      if (tell && walked > 0.9) { tell = false; say(aboutSpace(), 9000); }
      if (saidSpace === 1 && walked > 6 && far > 1.6 && !hinted) { hinted = true; say("The thread leads back. Hold the golden button to follow it.", 6000); }
    }
    // after coming home, straighten up
    if (typeof tilt === "number") {
      const l = lean(), v = l.v, n = Math.hypot(...v), s = Math.min(1, dt * 3.2);
      if (l.deg < 0.4) { tilt = null; settle(); } else {
        let ax = [v[2], 0, -v[0]], q = Math.hypot(...ax); if (q < 1e-3) { ax = [0, 0, 1]; q = 1; } ax = ax.map((x) => x / q);
        const a = l.deg * Math.PI / 180 * s, c = Math.cos(a), g = Math.sin(a), [x, , z] = ax; // (turn the frame about ax, so that its upright moves to v)
        const r = new Float64Array([c + x * x * (1 - c), -z * g, x * z * (1 - c), 0, z * g, c, -x * g, 0, x * z * (1 - c), x * g, c + z * z * (1 - c), 0, 0, 0, 0, 1]);
        M = G.mul(M, r);
      }
    }
    // light that runs out from a touch: at one speed in every direction, along straight lines
    for (const p of pulses) { const was = p.R; p.R += dt * 2.5; p.r = p.round && p.R % p.round > p.round / 2 ? p.round - p.R % p.round : p.round ? p.R % p.round : p.R; if (p.round && was < p.round && p.R >= p.round) snd.echo(); }
    pulses = pulses.filter((p) => p.R < p.end);

    // the picture
    const pos = G.apart(M, b.k), eye = G.mul(pos.r, G.turn(yaw, pitch)), view = G.mul(G.flip(eye), G.shift(-pos.x, -pos.y, -pos.z, b.k)), near = Math.round(nc);
    if (laid !== nc) { if (list !== G.rooms(near)) { list = G.rooms(near); flat = new Float64Array(list.all); } if (Number.isInteger(nc)) flat.set(list.all); else G.layOut(list, b.C, flat); laid = nc; }
    thread(view);
    const lo = Math.floor(nc), hi = Math.ceil(nc), fogEnd = (FOG[lo] + (FOG[hi] - FOG[lo]) * (nc - lo)) * (sight += (sightTo - sight) * Math.min(1, dt * 2)), T2 = toHome(), dv = G.at(G.flip(G.turn(yaw, pitch)), ...T2.dir, 0).slice(0, 3);
    const show = home.log === 0 || home.log + Math.log(Math.max(...home.v.map(Math.abs))) < 5;
    paint.paint({ b, view, turn: G.turn(yaw, pitch), count: list.count, rooms: flat, fogEnd, time: still ? 0 : now, home: home.v, homeLog: home.log, homeDir: dv, homeRoom: show ? homeRoom : null, ghost: ghost?.room ?? null, pulses, torn: torn(), lights: lights(), homeSize: homeSize(), segs, segCount, taut: ease(tight), still });
    cost += (performance.now() - began - cost) * 0.05;
    snd.wind(speed);
    const text = `${(T2.d / b.step).toFixed(1)}`; if (text !== farText) $("far").textContent = farText = text;
    if (!start) { start = now; requestAnimationFrame(() => { performance.mark("first picture"); setTimeout(startEngine, 60); }); }
  }
  let hinted = false, loop = null, rounds = 0, mixed = false, from = 0, seenHome = -1, cost = 0, tell = still;
  if (still) saidSpace = 1; // (from: the walk's first doors only say where it began)
  doors(true); size(); fan(); lay();
  requestAnimationFrame(frame);
  window.walk = { go, get ahead() { const V = G.mul(G.flip(G.turn(yaw, pitch)), inverse(M)); return lights().map((p) => G.at(V, ...p.slice(0, 4))); }, get state() { return { trips, pulling: !!pull, nc, word, walked, far: homeFar(), digits, exactFor, ghost: ghost?.off ?? null, scaleBy, sight, lean: lean().deg, path: path.length, settled, facts, tight, cost, get M() { return [...M]; } }; } };
}
