// The regular honeycombs {4,3,n}, n = 3 ... 7, from inside, and three ways to measure the curvature of the space they fill.
// The page draws with rounded numbers; which cubes are the same cube, and how many there are, comes from the engine, exactly.
import * as G from "./geo.js";
import { painter } from "./draw.js";
import { EXACT } from "./exact.js";
import { fit, setFormula } from "./formula.js";

const $ = (id) => document.getElementById(id), canvas = $("world"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const short = (x, d) => { const s = Math.abs(x).toFixed(d), t = s.includes(".") ? s.replace(/\.?0+$/, "") : s; return (x < 0 && Number(t) ? "-" : "") + t; }; // (72, 51.43, -1.1263)
const four = (x) => (Number.isInteger(+x.toFixed(9)) ? x.toFixed(0) : x.toFixed(4)); // (1.4410, 0)
const degrees = (x) => short(x, 2) + "°";
let paint = null;
try { paint = painter(canvas); } catch (e) { console.error(e); }

// ---- what doesn't change
setFormula($("f1"), "R(u,v)w = K(⟨v,w⟩u - ⟨u,w⟩v)");
setFormula($("f2"), "C = 1 + 2 cos(2π/n),");
setFormula($("f9"), "K ℓ^2 = (arccos C)^2 ~ (n ≤ 4),");
setFormula($("f10"), "K ℓ^2 = -(arccosh C)^2 ~ (n ≥ 4).");
setFormula($("f3"), "w^2 - k(x^2 + y^2 + z^2) = 1, ~ k = C^2 - 1");
setFormula($("f4"), "x′ = C'x + w, ~ w′ = (C^2 - 1)x + C'w,");
setFormula($("f5"), "C^2 = C + 1 ~~ (n = 5),");
setFormula($("f6"), "C^3 = 2C^2 + C - 1 ~~ (n = 7).");
setFormula($("f7"), "tan α = 1/T_m(C),");
setFormula($("f11"), "cosh e(t) = 1/(1 - 2 cos t)");
setFormula($("f8"), "V = 6 ∫_{2π/n}^{π/2} e(t) ' d't,");
{
  const show = (yes) => { $("sheet").hidden = !yes; (yes ? $("close") : $("info")).focus({ preventScroll: true }); if (yes) $("sheet").scrollTop = 0; };
  $("info").addEventListener("click", () => show(true)); $("close").addEventListener("click", () => show(false));
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("sheet").hidden) show(false); });
}
if (!paint) {
  document.body.className = "none";
  const p = document.createElement("p"); p.id = "sorry";
  p.textContent = "The picture is drawn with WebGL 2, and this browser doesn't offer it. On an iPhone it needs iOS 15.4 or later, and Lockdown Mode switches it off (you can allow single websites in its settings).";
  document.body.append(p); performance.mark("first picture");
}
play();

function play() {
  const FOG = { 3: 8, 4: 6.1, 5: 3.5, 6: 2.95, 7: 2.65 }, GOLD = [1.5, 0.92, 0.36], WARM = [1.6, 0.42, 0.20];
  let nc = 4, b = G.bend(nc), goal = nc, bending = "", mode = "square", facts = {}, sb = null, failed = false;
  // Walk: where we are round the edge, in doors (0: the middle of the first cube). Count, Triangle: from where we look (orbit), and how far off.
  let doors = 0, stop = 4, speed = 0, dYaw = 0, dPitch = 0, within = 2, legs = 1, orbit = [0.62, -0.78], far = 3;
  const whole = () => Number.isInteger(nc), near = () => Math.round(nc);

  // ---- the definition, with its numbers
  const letter = () => (nc < 4 ? "S" : nc > 4 ? "H" : "E");
  function define() {
    const n = short(nc, 2), a = 360 / nc, V = G.volume(nc), K = -Math.sign(b.k) * Math.abs(b.k) * b.step ** 2;
    setFormula($("space"), whole() ? `"${letter()}"^3 " tiled by cubes, " ⦃4,3,${n}⦄` : `"${letter()}"^3 ", no tiling: " n = ${n}`);
    setFormula($("round"), `"angle between two faces: " 2π/n = ${degrees(a)}`);
    setFormula($("curv"), nc < 4 ? `K ℓ^2 = (arccos C)^2 = ${four(K)}` : nc > 4 ? `K ℓ^2 = -(arccosh C)^2 = ${four(K)}` : "K ℓ^2 = (arccos C)^2 = 0");
    setFormula($("cee"), `C = 1 + 2 cos(2π/n) = ${four(b.C)}`);
    setFormula($("cube"), `"volume of a cube: " V = ${V < Infinity ? nc === 4 ? "ℓ^3" : `${four(V)} ' ℓ^3` : "∞"}`);
  }

  // ---- the measurement
  const cubes = (k) => (k === 1 ? "1 door" : `${k} doors`), count = (x) => x.toLocaleString("en-US").replace(/,/g, "\u2009");
  function ask(key, code, vars) { // -> what the engine said, or undefined as long as it hasn't
    if (facts[key] === undefined && sb) { facts[key] = null; sb.compute(code, { vars }).then((x) => { facts[key] = x; tell(); }, (e) => { console.warn(e.message); delete facts[key]; }); }
    return facts[key] ?? undefined;
  }
  function tell() {
    const n = near(), wait = failed ? "The exact arithmetic did not load." : "The exact arithmetic is still loading.";
    let label = "", sum = "", extra = "", more = "";
    if (!whole()) { sum = 'n " is not a whole number"'; more = "Only a picture: these cubes don't close up round an edge."; }
    else if (mode === "square") {
      const back = ask(`square ${n}`, "square(n)", { n }), j = Math.floor(doors + 0.5), done = doors === stop, turn = `${j} · 360°/${n}`;
      if (!j) { sum = '"4 doors round one edge"'; more = "Do they lead back to the first cube, with the tree? A door is a face of a cube. Hold to walk."; }
      else if (!done) { label = "Turned round the edge so far:"; sum = `${turn} = ${degrees(j * 360 / n)}`; more = `${cubes(j)} so far.`; }
      else if (j === 4) {
        label = "Turned so far − full turn:"; sum = `${turn} - 360° = ${degrees(4 * 360 / n - 360)}`;
        more = !back ? wait : back.includes(4) ? "Back in the first cube: the square closes. Now change n below." : back[0] < 4 ? `The first cube came after ${cubes(back[0])}; this is ${cubes(4 - back[0])} past it.` : `Not the first cube: that is ${cubes(back[0] - 4)} further on. Hold to go there.`;
      } else { label = "Turned round the edge so far:"; sum = `${turn} = ${degrees(j * 360 / n)}`; more = !back ? wait : back.includes(j) ? `Back in the first cube after ${cubes(j)}${j > n ? ", for the second time" : ""}.` : ""; }
    } else if (mode === "ball") {
      const c = ask(`count ${n} ${within}`, "count(n, d)", { n, d: within }), flat = (2 * within + 1) * (2 * within * within + 2 * within + 3) / 3;
      sum = `"${c === undefined ? "…" : count(c)} cubes within " d = ${within} " door${within > 1 ? "s" : ""}"`;
      more = c === undefined ? wait : `${n === 4 ? "" : `In flat space: ${count(flat)}. `}${n === 3 ? "S³ is 8 cubes, in stereographic projection" : n === 4 ? "Seen from outside" : "H³ in the Poincaré ball"}. Colour: doors from the middle.`;
    } else {
      const m = n === 3 ? 1 : legs, t = ask(`triangle ${n} ${m}`, "triangle(n, m)", { n, m });
      if (t) {
        const s = 90 + 2 * t.angle, area = n === 4 ? m * m / 2 : (s - 180) * Math.PI / 180 / (-b.k * b.step ** 2);
        sum = `"angle sum " S = 90° + 2α = ${degrees(s)}`; extra = `S - π = ${four((s - 180) * Math.PI / 180)} = K · "area"`; more = `Area ${four(area)} ℓ², S − π in radians. The legs are ${cubes(m)} long.`;
      } else { sum = '"angle sum " S = 90° + 2α = …'; more = wait; }
    }
    $("label").hidden = !label; if (label && $("label").textContent !== label) $("label").textContent = label;
    $("cube").hidden = mode !== "ball";
    setFormula($("sum"), sum);
    $("extra").hidden = !extra; if (extra) setFormula($("extra"), extra);
    if ($("more").textContent !== more) $("more").replaceChildren(...more.split(/(?<![\w])([nK])(?![\w])/).map((t, i) => { if (i % 2 === 0) return t; const e = document.createElement("i"); e.textContent = t; return e; }));
  }
  function plan() { // the edge seen from its end: the cubes round it, the first one in gold, and the way so far
    const c = $("plan"), g = c.getContext("2d"), q = Math.min(devicePixelRatio || 1, 3), S = 88, R = 40, a = 2 * Math.PI / nc, at = (f, r) => [S / 2 + r * Math.sin(f), S / 2 + r * Math.cos(f)];
    if (c.width !== S * q) c.width = c.height = S * q;
    g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, S, S); g.lineCap = "round";
    const n = near();
    for (let i = n - 1; i >= 0; i--) {
      g.beginPath(); g.moveTo(S / 2, S / 2); for (let j = 0; j <= 12; j++) g.lineTo(...at((i - 0.5 + j / 12) * a, R)); g.closePath();
      g.fillStyle = i ? "rgba(160,150,220,.20)" : "rgba(255,200,110,.62)"; g.fill(); g.strokeStyle = "rgba(255,224,176,.85)"; g.lineWidth = 1.4; g.stroke();
    }
    g.strokeStyle = "#ff7a4a"; g.lineWidth = 3.5; g.beginPath(); for (let j = 0; j <= 60; j++) { const f = doors * a * j / 60; g.lineTo(...at(f, 23 + 1.0 * f)); } g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(...at(doors * a, 23 + doors * a), 5, 0, 7); g.fill();
    g.fillStyle = "#fff6e6"; g.beginPath(); g.arc(S / 2, S / 2, 3, 0, 7); g.fill();
  }
  function choose(to) {
    if (to === mode) { if (mode === "square") doors = 0, stop = 4, speed = 0; update(); return; }
    const go = () => { mode = to; doors = 0; stop = 4; speed = 0; dYaw = dPitch = 0; far = 0; orbit = to === "ball" ? [0.55, -0.42] : [0.62, -0.78]; controls(); update(); canvas.className = ""; };
    canvas.className = "cut"; setTimeout(() => go(), still ? 0 : 160);
  }
  function controls() {
    for (const id of ["square", "ball", "triangle"]) $(id).setAttribute("aria-pressed", String(id === mode));
    $("plan").hidden = mode !== "square"; $("less").hidden = $("plus").hidden = mode === "square";
    const least = 1, most = mode === "ball" ? 4 : near() === 3 ? 1 : 3, now = mode === "ball" ? within : Math.min(legs, most);
    $("less").className = now <= least ? "end" : ""; $("plus").className = now >= most ? "end" : "";
    $("less").setAttribute("aria-label", mode === "ball" ? "Count one door less far" : "Legs one door shorter"); $("plus").setAttribute("aria-label", mode === "ball" ? "Count one door farther" : "Legs one door longer");
  }
  function update() { controls(); define(); tell(); L = lens(); plan(); fan(); }
  for (const id of ["square", "ball", "triangle"]) $(id).addEventListener("click", () => choose(id));
  for (const [id, by] of [["less", -1], ["plus", 1]]) $(id).addEventListener("click", () => { if (mode === "ball") within = clamp(within + by, 1, 4); else legs = near() === 3 ? 1 : clamp(legs + by, 1, 3); tell(); controls(); });

  // ---- n
  function setBend(n) {
    nc = n; b = G.bend(nc); doors = 0; stop = 4; speed = 0;
    $("bend").setAttribute("aria-valuenow", String(near()));
    update();
  }
  const torn = () => Math.min(1, 2.4 * Math.abs(nc - near()));
  function fan() {
    const c = $("fan"), g = c.getContext("2d"), r = c.getBoundingClientRect(), q = Math.min(devicePixelRatio || 1, 3), W = r.width, H = r.height;
    if (c.width !== Math.round(W * q) || c.height !== Math.round(H * q)) { c.width = Math.round(W * q); c.height = Math.round(H * q); }
    g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = "round"; g.textAlign = "center";
    const y = H * 0.30, side = 38, X = (n) => side + (W - 2 * side) * (n - 3) / 4;
    const star = (x, n, a, R, col, wide) => { g.strokeStyle = col; g.lineWidth = wide; for (let i = 0; i < n; i++) { g.beginPath(); for (const f of [i, i + 1]) { const t = -Math.PI / 2 + (f - n / 2) * a; g.moveTo(x, y); g.lineTo(x + R * Math.cos(t), y + R * Math.sin(t)); } g.stroke(); } };
    // each stop: an edge seen from its end, with the n cubes round it; in between, the angles don't add up to a full turn
    for (let n = 3; n <= 7; n++) {
      if (Math.abs(n - nc) > 0.5) star(X(n), n, 2 * Math.PI / n, H * 0.16, "rgba(246,239,230,.62)", 1.5);
      g.font = `${n === near() ? "italic 700" : "italic 500"} 18px Georgia, serif`; g.fillStyle = n === near() ? "#ffd48a" : "#ddd4d8"; g.fillText(n === 3 ? "n = 3" : String(n), X(n), H - 23);
    }
    g.font = "500 15px system-ui, sans-serif"; g.fillStyle = "#ddd4d8"; g.fillText("n cubes round each edge", W / 2, H - 6);
    const x = X(nc), n = near(), R = H * 0.25, a = 2 * Math.PI / nc;
    for (let i = 0; i < n; i++) { const t = -Math.PI / 2 + (i - n / 2) * a; g.fillStyle = i & 1 ? "rgba(255,190,110,.30)" : "rgba(255,190,110,.46)"; g.beginPath(); g.moveTo(x, y); g.arc(x, y, R, t, t + a); g.closePath(); g.fill(); }
    star(x, n, a, R, "#ffe0b0", 1.8); g.fillStyle = "#fff6e6"; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill();
  }
  { // drag it, or touch a stop
    const e = $("bend"); let from = null;
    const N = (x) => { const r = e.getBoundingClientRect(); return clamp(3 + 4 * (x - r.left - 38) / (r.width - 76), 3, 7); };
    const magnet = (n) => { const q = Math.round(n), d = n - q; return Math.abs(d) < 0.13 ? q : q + Math.sign(d) * (Math.abs(d) - 0.13) / 0.74; };
    e.addEventListener("pointerdown", (ev) => { ev.preventDefault(); try { e.setPointerCapture(ev.pointerId); } catch {} from = { x: ev.clientX, off: Math.abs(N(ev.clientX) - nc) < 0.55 ? nc - N(ev.clientX) : 0, moved: false }; drop(); });
    e.addEventListener("pointermove", (ev) => { if (!from) return; if (Math.abs(ev.clientX - from.x) > 5) from.moved = true; if (from.moved) goal = magnet(clamp(N(ev.clientX) + from.off, 3, 7)); bending = "hand"; });
    const up = (ev) => { if (!from) return; goal = Math.round(from.moved ? goal : N(ev.clientX)); from = null; bending = "self"; };
    e.addEventListener("pointerup", up); e.addEventListener("pointercancel", up);
    e.addEventListener("keydown", (ev) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key]; if (d) { ev.preventDefault(); ev.stopPropagation(); goal = clamp(Math.round(goal) + d, 3, 7); bending = "self"; } });
  }

  // ---- the thumb
  let thumb = null; const keys = new Set();
  const drop = () => { thumb = null; };
  const begin = () => { if (mode === "square" && whole() && doors === stop) { if (doors % near() === 0) { doors = 0; stop = 4; } else while (stop <= doors || stop % near()) stop++; } };
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault(); if (thumb) return;
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    thumb = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY }; begin();
  });
  canvas.addEventListener("pointermove", (e) => { if (e.pointerId === thumb?.id) { thumb.x = e.clientX; thumb.y = e.clientY; } });
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(t, (e) => { if (e.pointerId === thumb?.id) drop(); });
  for (const t of ["touchstart", "touchmove", "gesturestart", "dblclick", "contextmenu"]) document.addEventListener(t, (e) => { if ($("sheet").hidden && !e.target.closest?.("button")) e.preventDefault(); }, { passive: false });
  addEventListener("keydown", (e) => { if (/^Arrow| $/.test(e.key) && $("sheet").hidden && document.activeElement?.tagName !== "BUTTON") { if (!keys.has(e.key) && e.key === " ") begin(); keys.add(e.key); e.preventDefault(); } });
  addEventListener("keyup", (e) => keys.delete(e.key)); addEventListener("blur", () => { keys.clear(); drop(); });

  // ---- where the eye is
  const inverse = (m) => { if (b.k < -0.02) { const k = b.k; return new Float64Array([m[0], m[4], m[8], -m[12] / k, m[1], m[5], m[9], -m[13] / k, m[2], m[6], m[10], -m[14] / k, -k * m[3], -k * m[7], -k * m[11], m[15]]); } const p = G.apart(m, b.k); return G.mul(G.flip(p.r), G.shift(-p.x, -p.y, -p.z, b.k)); };
  function edge() { // the edge we walk round: a frame at its middle, z pointing at the first cube's centre; R: how far that is
    const q = 1 / Math.sqrt(1 - 2 * b.k * b.h * b.h);
    return { F: G.mul(G.shift(b.h * q, 0, -b.h * q, b.k), G.turn(-Math.PI / 4, 0)), R: G.length(Math.SQRT2 * b.h * q, q, b.k) };
  }
  const along = (s) => { const [, r] = G.cs(s, b.k); return G.shift(0, 0, r, b.k); }, lifted = (s) => G.shift(0, G.cs(s, b.k)[1], 0, b.k);
  const segs = new Float32Array(10 * 1024); let segCount = 0;
  function line(pts) { for (let i = 1; i < pts.length && segCount < 1024; i++) { const o = 10 * segCount++; for (let j = 0; j < 4; j++) { segs[o + j] = pts[i - 1][j]; segs[o + 4 + j] = pts[i][j]; } segs[o + 8] = i - 1; segs[o + 9] = i; } }
  const on = (v, p) => G.at(v, p[0], p[1], p[2], p[3]);

  function lens() { // the free part of the screen, between the definition and the panel: its middle and half its height, in the picture's units
    const a = $("what").getBoundingClientRect(), z = $("panel").getBoundingClientRect(), H = innerHeight, tall = innerHeight > innerWidth;
    const low = tall ? a.bottom - 34 : 40, high = tall ? z.top + 34 : z.top + 30, big = Math.max(innerWidth, H), per = Math.min(0.56 * big / Math.min(innerWidth, H), 0.98) / big;
    return { lift: 1 - (low + high) / H, half: (high - low) / H, zoom: [1 / (per * innerWidth), 1 / (per * H)] };
  }

  const views = {
    square(L) {
      const { F, R } = edge(), a = 2 * Math.PI / nc, j = Math.floor(doors + 0.5), f = (doors - j) * a;
      const E = G.mul(G.mul(F, G.turn(f, 0)), G.mul(along(1.2 * R), lifted(0.07 * b.step))), T = G.turn(dYaw, clamp(-0.13 + dPitch, -1.4, 1.4));
      const first = G.mul(G.mul(F, G.turn(-j * a, 0)), inverse(F)), eye = G.mul(E, T), view = inverse(eye);
      const tree = G.mul(G.mul(F, G.turn(-(j + 0.27) * a, 0)), G.mul(along(0.50 * R), G.mul(lifted(-0.10 * b.step), G.turn(2.6, 0)))), lights = [], N = 9 * near();
      if (whole()) for (let i = 0; i < N; i++) { const t = i / 9, was = t <= doors, p = G.at(G.mul(G.mul(F, G.turn((t - j) * a, 0)), G.mul(along(0.80 * R), lifted(-0.17 * b.step))), 0, 0, 0, 1); lights.push([...p, was ? 0.085 : 0.05, was ? 1.6 : 4.2]); }
      return { cam: view, T, list: "all", home: on(first, [0, 0, 0, 1]), tree, size: Math.min(b.h, 0.5) * 0.46, lights, fog: 1, wide: 0.04, ink: WARM };
    },
    ball(L) { // from outside, in the conformal picture (see draw.js); off: how far from its middle, ball: the radius of what is drawn
      const l = G.rooms(near(), "ball"), T = G.turn(...orbit), rim = nc > 4.02 ? 2 / Math.sqrt(b.k) : 0; let r = 0;
      for (let i = 0; i < l.count && l.deep[i] <= within; i++) r = Math.max(r, Math.hypot(l.all[16 * i + 3], l.all[16 * i + 7], l.all[16 * i + 11]));
      const [c, x] = G.cs(G.length(r, Math.sqrt(1 + Math.max(0, b.k) * r * r), b.k) + 0.75 * b.step, b.k), ball = nc < 4 ? (nc < 3.5 ? 4.1 : 3 * b.step) : nc >= 4.9 ? rim : Math.min(rim || 1e9, 2 * x / (1 + c));
      const want = ball / Math.sin(Math.atan(0.92 * Math.min(1 / L.zoom[0], L.half / L.zoom[1])));
      far = far ? far + (want - far) * 0.14 : want;
      return { cam: T, T, list: "ball", home: [0, 0, 0, 1], tree: null, lights: [], wide: 0.04, ink: WARM, thick: 0.8, off: far, rim, ball };
    },
    triangle(L) {
      const m = near() === 3 ? 1 : legs, [c, r] = G.cs(m * b.step * (nc < 4 && near() === 4 ? 1 / m : 1), b.k), P = [[0, 0, 0, 1], [r, 0, 0, c], [0, 0, r, c]], mid = G.unit([r, 0, r, 1 + 2 * c], b.k), T = G.turn(...orbit), F = G.mul(G.shift(mid[0], 0, mid[2], b.k), T);
      let zoom = L.zoom; const eye = (d) => inverse(G.mul(F, along(d * b.step))), most = nc < 4 ? 0.98 : 9;
      const fits = (d) => { const v = eye(d); return P.every((p) => { const q = on(v, p); return -q[2] > 0.02 && Math.abs(q[0] * zoom[0] / q[2]) < 0.76 && Math.abs(q[1] * zoom[1] / q[2]) < L.half * 0.72; }); };
      let d = 0.8, out = 1; while (d < most && !fits(d)) d += 0.05;
      far = far ? far + (Math.min(d, most) - far) * 0.14 : Math.min(d, most);
      while (nc < 4 && out < 5 && !fits(far)) { out += 0.1; zoom = L.zoom.map((x) => x / out); } // (in S³ going away doesn't help: a wider lens)
      const view = eye(far), dot = (p, q) => p[3] * q[3] - b.k * (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]), marks = [];
      const to = (p, q) => { const g = dot(p, q), v = q.map((x, i) => x - g * p[i]), z = (v[0] * p[0] + v[1] * p[1] + v[2] * p[2]) / p[3], l = Math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2 - b.k * z * z); return v.map((x) => x / l); }; // (the unit vector at p along the geodesic to q)
      for (let i = 0; i < 3; i++) {
        const p = P[i], q = P[(i + 1) % 3], s = P[(i + 2) % 3], u = to(p, q), v = to(p, s), cosA = clamp(u[0] * v[0] + u[1] * v[1] + u[2] * v[2] - (Math.abs(b.k) > 1e-7 ? u[3] * v[3] / b.k : 0), -1, 1), A = Math.acos(cosA);
        const side = (x) => { const e = v.map((y, l) => (y - cosA * u[l]) / Math.sin(A)); return (rho) => { const [cc, ss] = G.cs(rho * b.step, b.k); return on(view, p.map((y, l) => cc * y + ss * (Math.cos(x) * u[l] + Math.sin(x) * e[l]))); }; };
        line([p, q].map((x) => on(view, x)));
        line(Array.from({ length: 17 }, (_, l) => side(A * l / 16)(i ? 0.36 : 0.24)));
        marks.push(on(view, p));
      }
      return { cam: view, T, list: "flat", home: P[0], tree: null, lights: P.map((p) => [...p, 0.16, 0]), fog: 1, see: far + 3.2, out, motes: false, wide: 0.05 * Math.max(1, far / 2.4) / b.step * Math.min(1, b.step), ink: GOLD, front: true, fill: new Float32Array(P.flatMap((p) => on(view, p))), marks, fade: far, thick: 0.45 };
    },
  };

  // ---- each frame
  let scaleBy = 1, times = [], tries = 0, w = 0, h = 0, last = 0, now = 0, start = 0, laid = "", flat = null, list = null, L = null, told = -1, tried = null, rest = 0, sight = 1, sightTo = 1;
  function size() {
    const q = Math.min(devicePixelRatio || 1, 2) * scaleBy, W = Math.round(innerWidth * q), H = Math.round(innerHeight * q);
    if (W !== w || H !== h) { w = canvas.width = W; h = canvas.height = H; }
    L = lens();
  }
  addEventListener("resize", () => { for (const id of ["space", "round", "curv", "cee", "cube", "sum", "extra"]) fit($(id)); size(); fan(); });
  function pace(dt) { // fewer pixels where the device can't keep up; but not where fewer don't help (a phone saving power gives 30 frames)
    rest -= dt; times.push(dt);
    const sum = times.reduce((a, x) => a + x);
    if (times.length < 30 && (times.length < 6 || sum < 0.7) && (times.length < 3 || sum < 0.6)) return;
    const m = times.sort((x, y) => x - y)[times.length >> 1]; times = [];
    if (rest > 0) return;
    if (tried) { const helped = m < tried.m * 0.92; if (!helped) { scaleBy = tried.was; rest = sightTo > 0.75 && m > 0.036 ? 1.5 : 20; if (m > 0.036) sightTo = Math.max(0.74, sightTo - 0.13); size(); } tried = null; if (!helped) return; }
    if (m > 0.0215 && scaleBy > 0.36) { tried = { m, was: scaleBy }; scaleBy = Math.max(0.36, scaleBy * (m > 0.14 ? 0.36 : m > 0.06 ? 0.5 : m > 0.034 ? 0.7 : 0.85)); tries++; size(); }
    else if (m > 0.036 && sightTo > 0.75) { sightTo = Math.max(0.74, sightTo - 0.13); rest = 1; }
    else if (m < 0.0172 && scaleBy < 1 && tries < 3) { scaleBy = Math.min(1, scaleBy * 1.15); size(); }
  }
  function frame(t) {
    requestAnimationFrame(frame);
    t /= 1000; const real = last ? t - last : 0.016, dt = Math.min(0.05, real); last = t; now += dt;
    if (real < 0.5) pace(real);
    if (start) prepare: for (const kind of ["all", "ball", "flat"]) for (const n of [5, 4, 3, 6, 7]) if (!G.prepare(n, 2.5, kind)) break prepare;
    if (goal !== nc && bending) {
      const hand = bending === "hand"; let n = hand ? (Math.abs(goal - nc) < 0.02 ? goal : nc + (goal - nc) * Math.min(1, dt * 14)) : nc + clamp(goal - nc, -1, 1) * Math.min(1, dt * (still ? 12 : 2.6)) + Math.sign(goal - nc) * Math.max(0.01, dt * 0.12);
      if (Math.abs(goal - n) < 0.006 || (goal - n) * (goal - nc) < 0) n = goal;
      n = Math.round(n * 100) / 100 || n; if (n !== nc) setBend(n); // (what is shown is what is drawn: two decimals)
    }
    // the thumb: in Walk hold to go, slide to look about; in Count and Triangle slide to turn it
    const key = (a, z) => keys.has(a) - keys.has(z); let dx = key("ArrowRight", "ArrowLeft") * dt * 380, dy = key("ArrowDown", "ArrowUp") * dt * 300, walk = keys.has(" ") ? 1 : 0;
    if (thumb) { dx += thumb.x - thumb.lx; dy += thumb.y - thumb.ly; thumb.lx = thumb.x; thumb.ly = thumb.y; walk = 1; }
    if (mode !== "square") { if (mode === "ball" && !still && !thumb) orbit[0] += dt * 0.12; orbit[0] -= dx * 0.007; orbit[1] = clamp(orbit[1] - dy * 0.006, -1.5, mode === "ball" ? 1.5 : -0.18); }
    else {
      dYaw = clamp(dYaw + dx * 0.0035, -1.2, 1.2); dPitch = clamp(dPitch + dy * 0.0035, -0.9, 0.9);
      const go = walk && whole() && doors < stop, want = go ? Math.min(1.05, 0.25 + 2.2 * (stop - doors)) : 0;
      speed += (want - speed) * (1 - Math.exp(-dt * 7));
      if (speed > 0.003 && doors < stop) { doors = Math.min(stop, doors + speed * dt); if (stop - doors < 0.004) doors = stop; plan(); const j = doors === stop ? 100 : Math.floor(doors + 0.5); if (j !== told) { told = j; tell(); } }
      const rest = doors === stop && stop === 4 && nc > 4 ? -0.24 : 0; // (at the end of the square: a little towards the first cube, if it lies ahead)
      if (!thumb && !keys.size || go) { const f = 1 - Math.exp(-dt * 2.2); dYaw += (rest - dYaw) * f; dPitch -= dPitch * f; }
    }
    // the picture
    segCount = 0; if (!L) size();
    const V = views[mode](L), n = near(), id = `${V.list} ${nc}`;
    if (laid !== id) { list = G.rooms(n, V.list); if (!flat || flat.length < list.all.length) flat = new Float64Array(list.all.length); if (whole()) flat.set(list.all); else G.layOut(list, b.C, flat); laid = id; }
    const lo = Math.floor(nc), hi = Math.ceil(nc); sight += (sightTo - sight) * Math.min(1, dt * 2);
    paint?.paint({ b, cam: V.cam, turn: V.T, count: list.count, rooms: flat, fogEnd: V.see ?? (FOG[lo] + (FOG[hi] - FOG[lo]) * (nc - lo)) * sight, time: still ? 0 : now, home: V.home, homeDir: [0, 0, 0], homeRoom: V.tree, homeSize: V.size, torn: torn(), lights: V.lights, segs, segCount, wide: V.wide, ink: V.ink, front: V.front, fill: V.fill, lift: L.lift, deep: list.deep, within, off: V.off ?? 0, rim: V.rim, ball: V.ball, thick: V.thick ?? 1, fade: V.fade ?? 0, out: V.out ?? 1, still });
    for (let i = 0; i < 3; i++) {
      const s = $("a" + i), m = V.marks?.[i], q = m;
      if (!m || !whole() || q[2] >= 0) { s.style.visibility = "hidden"; continue; }
      const angle = i ? facts[`triangle ${n} ${n === 3 ? 1 : legs}`]?.angle : 90;
      setFormula(s, i ? `α = ${angle === undefined ? "…" : degrees(angle)}` : "90°");
      const x = innerWidth * (0.5 - 0.5 * L.zoom[0] / V.out * q[0] / q[2]), y = innerHeight * (0.5 - 0.5 * (L.lift - L.zoom[1] / V.out * q[1] / q[2])), r = s.offsetWidth / 2;
      s.style.transform = `translate(${clamp(x, r + 8, innerWidth - r - 8) - r}px, ${y + (i ? 14 : -40)}px)`; s.style.visibility = "visible";
    }
    if (!start) { start = now; requestAnimationFrame(() => { performance.mark("first picture"); setTimeout(() => startEngine(), 60); }); }
  }
  function startEngine() {
    import("../engine.js").then(({ engine }) => engine({ setup: EXACT + "\ncount(5, 3)\n", sage: false })).then((e) => { sb = e; tell(); for (const n of [4, 5, 3, 6, 7]) ask(`square ${n}`, "square(n)", { n }); }).catch((e) => { console.error(e); failed = true; tell(); });
  }
  update(); size();
  requestAnimationFrame(frame);
  window.honeycomb = { get state() { return { nc, mode, doors, stop, within, legs, facts, scaleBy, far, engine: !!sb }; } };
}
