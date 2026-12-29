// The pictures: one style for the three places, and the way through a door. S is what main.js makes of a state; no mathematics here.
import { N, placeOf } from "./curve.js";
import { point, level } from "./real.js";
import { direction, same, twist } from "./finite.js";

const TAU = 2 * Math.PI, FONT = "'STIX Two Text','Times New Roman',Times,serif", INK = "#c9cce2", GROUND = "#070813", { min, max, cos, sin, hypot, PI, floor, round, abs, sqrt } = Math;
// Two closed colour scales: they say where in the group a point is. Over ℝ and ℚ by z/ω₁, one scale for each component; over 𝔽ₚ by i/n.
const scales = [["#ffc65c", "#ff8a5e", "#ff5f8f", "#d568ff", "#ff8fd0", "#ffd0a0"], ["#58f0c8", "#3ec6ff", "#6d8cff", "#53e6ff"]].map((l) => l.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))));
const mix = (p, q, k) => `rgb(${p.map((v, j) => round(v + (q[j] - v) * k)).join()})`;
const shades = scales.map((l) => Array.from({ length: 200 }, (_, i) => { const u = (i / 200) * l.length, k = floor(u); return mix(l[k], l[(k + 1) % l.length], u - k); }));
export const shade = (u, c) => shades[c][floor((((u % 1) + 1) % 1) * 200) % 200];
export const colours = { P: "#ffe3a6", Q: "#a9f0ff", R: "#ffffff", twist: "#b9a2ff", gen: "#ffd98f", finite: "#c9a7ff", flat: "#ff9b6b" };
const RANKS = ["#59629a", "#2fc4c9", "#ffc65c", "#ff5f8f", "#ffffff"];
const hue = (E, P) => { const w = E.where(P); return w ? shade(w[0] / E.n + w[1] / E.m, w[1] ? 1 : 0) : colours.flat; };
const trace = (t, p) => { const u = min(1, abs(t) / (2 * sqrt(p))); return mix([52, 56, 92], t < 0 ? [96, 232, 255] : [255, 108, 160], u ** 0.75); }; // 0 dark, more points blue, fewer red

// - where everything lies. to(): from the mathematics to the screen
export function views(S, box) {
 const v = {}, b = box.ab;
 if (S.over !== "F") {
  const c = box.curve, s = min(c.w / 7.4, c.h / 6.5), E = S.E;
  const lens = { focus: s, x: c.x + c.w * 0.5 + (c.w < 600 ? max(0, c.w - 7.4 * s) * 0.32 : 0), y: c.y + c.h * (c.h < 230 ? 0.55 : 0.54) }, { dist, to } = S.eye, z = s / dist; v.curve = { s: z, x: lens.x - to[0] * z, y: lens.y + to[1] * z, lens };
  v.curve.to = ([x, y]) => [v.curve.x + x * z, v.curve.y - y * z];
  const l = box.strip, over_ = l.h > 125 ? 34 : 24; // the period lattice
  let w1 = E.w1, re = 0, h = E.h;
  if (E.w2) re = E.w2[0]; else { w1 = E.kind === "point" ? E.finite : 3; h = E.kind === "node" ? E.finite : 3; }
  const m = min(58, (l.w - 70) / (w1 + re), (l.h - 28 - over_) / h), W = (w1 + re) * m, H = h * m;
  v.lattice = { s: m, w1, h, re, x: l.x + (l.w - W) / 2, y: l.y + over_ + (l.h - 28 - over_ + H) / 2 };
  v.lattice.to = ([x, y]) => [v.lattice.x + x * m, v.lattice.y - y * m];
  const d = box.left, im = E.tau ? E.tau[1] : 2, t = max(2.05, im + 0.25), k = min((d.h - 48) / (t - 0.78), d.w * 0.62);
  v.domain = { s: k, x: d.x + d.w * 0.5, y: d.y + d.h - 46 + 0.78 * k };
  v.domain.to = ([x, y]) => [v.domain.x + x * k, v.domain.y - y * k];
  const R = max(26, min(d.w / 2 - 22, (d.h - 74) / 2, 150));
  v.ring = { x: d.x + d.w / 2, y: d.y + 34 + (d.h - 60) / 2, R, r: (c_) => R * (c_ ? 0.62 : 1) };
  v.ring.to = ([u, c_]) => { const a = -TAU / 4 - TAU * u, q = v.ring.r(c_); return [v.ring.x + q * cos(a), v.ring.y + q * sin(a)]; }; // O at the top, z against the clock
  const g = min((b.w - 58) / 7.5, (b.h - 50) / 8.4);
  v.ab = { s: g, x: b.x + 6 + g * 4.2, y: b.y + 26 + (b.h - 50) / 2 };
  v.ab.to = ([x, y]) => [v.ab.x + x * g, v.ab.y - y * g]; v.ab.from = (x, y) => [(x - v.ab.x) / g, (v.ab.y - y) / g];
  return v;
 }
 const { E } = S, { p, F } = E, o = (F.low + F.h) / 2, c = box.curve, s = min((c.w - (c.w < 600 ? 84 : 160)) / p, (c.h - 22) / p), Z = s * p;
 v.curve = { s, S: Z, o, left: c.w < 600 ? c.x + max(6, (c.w - 78 - Z) / 2) : c.x + (c.w - Z) / 2, top: c.y + (c.h - Z) / 2 };
 v.curve.x = v.curve.left + Z / 2; v.curve.y = v.curve.top + Z / 2;
 v.curve.to = ([x, y]) => [v.curve.x + (x - o) * s, v.curve.y - (y - o) * s];
 v.O = [v.curve.left + Z + (c.w < 600 ? 35 : 44), v.curve.top + 20];
 const g = box.strip, dx = min(26, (g.w - 54) / (E.n - 1 || 1)), free = g.h - 32, dy = E.m > 1 ? min(16, (free - 8) / (E.m - 1)) : 0;
 v.group = { dx, dy, x: g.x + (g.w - dx * (E.n - 1)) / 2, y: g.y + 28 + free / 2 + (dy * (E.m - 1)) / 2 };
 v.group.to = ([i, j]) => [v.group.x + i * dx, v.group.y - j * dy];
 // the plane of T; the bars stand over T = t/2, a bar is N(t)·π/(p-1) high in the plane's unit
 const d = box.left, R = sqrt(p), high = max(R * (F.count ? 1.05 : 1.25), ...(F.count ? [...F.count.values()].map((n) => (n * PI) / (p - 1)) : [])), k = min((d.w - 34) / (2 * R), (d.h - 74) / high);
 v.traces = { s: k, R, x: d.x + d.w / 2, y: d.y + d.h - 66 };
 v.traces.to = ([x, y]) => [v.traces.x + x * k, v.traces.y - y * k];
 const q = min((b.w - 22) / p, (b.h - 34) / p);
 v.ab = { s: q, x: b.x + b.w - 12 - (q * p) / 2, y: b.y + 27 + (q * p) / 2 };
 v.ab.to = ([x, y]) => [v.ab.x + x * q, v.ab.y - y * q]; v.ab.from = (x, y) => [(x - v.ab.x) / q, (v.ab.y - y) / q];
 return v;
}
export const inside = ([x, y], b, m = 0) => x >= b.x - m && x <= b.x + b.w + m && y >= b.y - m && y <= b.y + b.h + m;

// - small things
const clip = (c, b) => { c.save(); c.beginPath(); c.rect(b.x, b.y, b.w, b.h); c.clip(); };
function line(c, ...pts) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.stroke(); }
const dot = (c, [x, y], r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }, ring = (c, [x, y], r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); };
const diamond = (c, [x, y], r) => { c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); c.fill(); c.stroke(); };
function label(c, text, [x, y], color = INK, align = "center", font = "italic 18px ") {
 c.font = font + FONT; c.textAlign = align; c.textBaseline = "middle"; c.lineWidth = 5; c.strokeStyle = "#070813cc"; c.lineJoin = "round";
 c.strokeText(text, x, y); c.fillStyle = color; c.fillText(text, x, y);
}
function pearl(c, [x, y], color, r = 7) {
 const g = c.createRadialGradient(x, y, 0, x, y, r * 3.4); g.addColorStop(0, color); g.addColorStop(0.3, color + "66"); g.addColorStop(1, color + "00");
 c.fillStyle = g; dot(c, [x, y], r * 3.4);
 const p = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); p.addColorStop(0, "#fff"); p.addColorStop(0.45, color); p.addColorStop(1, "#5b4a66");
 c.fillStyle = p; dot(c, [x, y], r); c.strokeStyle = "#ffffffaa"; c.lineWidth = 0.8; c.stroke();
}
let sprite, soft, names = []; // (where names stand already)
const apart = ([x, y], far) => names.map((o) => hypot((o[0] - x) / (far > 20 ? 1.9 : 1.4), o[1] - y) + 6);
function light(c, [x, y], r, a) {
 if (!sprite) { sprite = document.createElement("canvas"); sprite.width = sprite.height = 48; const s = sprite.getContext("2d"), g = s.createRadialGradient(24, 24, 0, 24, 24, 24); for (const [k, h] of [[0, "#fff"], [0.22, "#ffffffcc"], [0.5, "#ffffff33"], [1, "#ffffff00"]]) g.addColorStop(k, h); s.fillStyle = g; s.fillRect(0, 0, 48, 48); }
 c.globalAlpha = a; c.drawImage(sprite, x - r, y - r, 2 * r, 2 * r);
}
function glow(c, w, h, paint, layer) { // what paint draws, blurred: at a quarter of the size, averaged twice over its neighbours, enlarged. The same light goes into the layer that breathes (curve.css)
 soft ??= [0, 1].map(() => document.createElement("canvas"));
 const [A, B] = soft, W = Math.ceil(w / 4), H = Math.ceil(h / 4); for (const x of soft) { x.width = W; x.height = H; }
 const a = A.getContext("2d"), b = B.getContext("2d");
 a.setTransform(0.25, 0, 0, 0.25, 0, 0); paint(a); a.setTransform(1, 0, 0, 1, 0, 0); a.globalAlpha = 1;
 for (const r of [1, 1.6]) for (const [from, to] of [[A, b], [B, a]]) {
  to.globalCompositeOperation = "copy"; to.globalAlpha = 1 / 5; to.drawImage(from, 0, 0); to.globalCompositeOperation = "lighter";
  for (const n of [-2 * r, -r, r, 2 * r]) to.drawImage(from, to === b ? n : 0, to === b ? 0 : n);
 }
 c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.9; c.imageSmoothingQuality = "high"; c.drawImage(A, 0, 0, W * 4, H * 4); c.restore();
 if (layer) { layer.width = W; layer.height = H; layer.style.width = `${W * 4}px`; layer.style.height = `${H * 4}px`; layer.getContext("2d").drawImage(A, 0, 0); }
}

// - the picture that stays while nothing changes. still: without what flies through a door
export function base(c, S, still = false, layer = null) {
 const { w, h, dpr, box, over } = S, b = box.curve, mx = b.x + b.w / 2, my = b.y + b.h / 2, sky = c.createRadialGradient(mx, my, 0, mx, my, max(b.w, b.h) * 0.95);
 c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.fillStyle = GROUND; c.fillRect(0, 0, w, h);
 sky.addColorStop(0, "#1a1f48"); sky.addColorStop(0.55, "#0f1230"); sky.addColorStop(1, "#07081300"); c.fillStyle = sky; c.fillRect(0, 0, w, h);
 names = []; if (over === "F") baseF(c, S, still, layer); else baseRQ(c, S, still, layer);
}
function lights(c, S, still, wide) { // the coloured curve, and under it the same colours by z: straight over ℝ, as circles over ℚ
 const { E, box, v, over, roots } = S, b = box.curve;
 c.lineJoin = "round";
 if (!roots) {
  clip(c, b);
  E.parts.forEach((p, k) => {
   const step = v.curve.s > 150 ? 1 : wide ? 10 : 5, seen = (q) => q && abs(v.curve.to(q)[1] - b.y - b.h / 2) < b.h / 2 + 60; c.lineWidth = wide || 3.8;
   for (let i = 0; i < p.length - 1; i += step) {
    const run = p.slice(i, i + step + 1).filter(seen); if (run.length < 2 || (run[0][1] * run.at(-1)[1] < 0 && abs(run[0][1]) > 3)) continue;
    const q = run.map(v.curve.to), Y = q[q.length >> 1][1], alpha = min(1, min(Y - b.y, b.y + b.h - Y) / 38 + 0.1); if (alpha <= 0) continue;
    c.globalAlpha = alpha; c.lineCap = alpha < 1 ? "butt" : "round"; c.strokeStyle = shade((i + step / 2) / N, k); line(c, ...q);
   }
  });
  c.restore();
 }
 c.lineCap = "round"; c.globalAlpha = 1;
 if (over === "Q") { if (E.D && !still) coils(c, S, 1, wide); return; }
 const l = box.strip, g = v.lattice, rows = E.kind === "two" || E.kind === "node" ? 2 : 1; clip(c, l);
 for (let n = -4; n <= 8; n++) for (let k = 0; k < rows; k++) {
  const y = g.y - (n + k / rows) * g.h * g.s; if ((E.kind === "point" && (n || k)) || (E.kind === "cusp" && n) || y < l.y - 9 || y > l.y + l.h + 9) continue;
  const finite = E.w2 || E.kind === "point";
  for (let m = finite ? -6 : 0; m < (finite ? 9 : 1); m++) {
   const x0 = finite ? g.x + (m * g.w1 + n * g.re) * g.s : l.x, x1 = finite ? x0 + g.w1 * g.s : l.x + l.w, far = finite && (m || n); if (x1 < l.x || x0 > l.x + l.w || (still && !far)) continue;
   const f = c.createLinearGradient(x0, 0, x1, 0); for (let i = 0; i <= 24; i++) f.addColorStop(i / 24, shade(i / 24, k));
   c.globalAlpha = far ? 0.22 : 1; c.strokeStyle = f; c.lineWidth = wide || (far ? 2 : 4); line(c, [x0, y], [x1, y]);
  }
 }
 c.restore(); c.globalAlpha = 1;
}
// The segment 0 ≤ t ≤ 1 of the lattice (u = 0) rolls up to the circle ℝ/ℤ (u = 1): of constant curvature all the way.
function coil(S, v0, v1, k, u) {
 const g = v0.lattice, from = g.to([k ? g.re / 2 : 0, k ? g.h / 2 : 0]), to = v1.ring.to([0, k]), L = (1 - u) * g.w1 * g.s + u * TAU * v1.ring.r(k), turn = u * PI, bend = u * TAU, O = [0, 1].map((i) => from[i] + (to[i] - from[i]) * u);
 return (t) => { if (bend < 1e-4) return [O[0] + L * t, O[1]]; const a = turn, e = turn - bend * t; return [O[0] + (L / bend) * (sin(a) - sin(e)), O[1] + (L / bend) * (cos(e) - cos(a))]; };
}
function coils(c, S, u, wide, v0 = S.v, v1 = S.v) {
 c.lineCap = "butt"; c.lineWidth = wide || 3.6;
 S.E.parts.forEach((_, k) => { const at = coil(S, v0, v1, k, u), M = 120; for (let i = 0; i < M; i++) { c.strokeStyle = shade((i + 0.5) / M, k); line(c, at(i / M - 0.0006), at((i + 1) / M + 0.0006)); } });
}
function baseRQ(c, S, still, layer) {
 const { E, box, v, w, h, over, roots } = S, b = box.curve, cv = v.curve, wide = b.w > 600;
 clip(c, b); c.strokeStyle = "#aeb6ff40"; c.lineWidth = 1;
 line(c, [b.x, cv.y], [b.x + b.w, cv.y]); line(c, [cv.x, b.y], [cv.x, b.y + b.h]);
 if (cv.s > 150) for (let i = -90; i <= 90; i++) { const x = cv.x + (i * cv.s) / 10, y = cv.y - (i * cv.s) / 10; line(c, [x, cv.y - 2], [x, cv.y + 2]); line(c, [cv.x - 2, y], [cv.x + 2, y]); } // tenths
 for (let i = -9; i <= 9; i++) if (i) { line(c, [cv.x + i * cv.s, cv.y - 4], [cv.x + i * cv.s, cv.y + 4]); line(c, [cv.x - 4, cv.y - i * cv.s], [cv.x + 4, cv.y - i * cv.s]); }
 c.restore();
 if (over === "R") { plane(c, S); domain(c, S); cell(c, S); }
 glow(c, w, h, (g) => { lights(g, S, still, 9); if (roots) cassini(g, S, 8); }, layer);
 lights(c, S, still); if (roots) cassini(c, S);
 clip(c, b);
 label(c, roots ? "Re x" : "x", [b.x + b.w - (roots ? 28 : 16), cv.y + 14]); label(c, roots ? "Im x" : "y", [cv.x + (roots ? 25 : 13), wide ? b.y + 16 : over === "R" ? b.y + (b.h < 230 ? 54 : 80) : b.y + 12]);
 const clear = (q) => roots || ![S.P, S.Q, S.R, E.D ? null : { at: [E.r, 0] }].some((X) => X?.at && hypot(cv.to(X.at)[0] - q[0], cv.to(X.at)[1] - q[1]) < 26); // (no number under a ball)
 for (const [t, q] of [["1", [cv.x + cv.s, cv.y + 17]], [roots ? "i" : "1", [cv.x - 13, cv.y - cv.s]]]) if (clear(q)) label(c, t, q, "#aab0d8", "center", t === "i" ? "italic 17px " : "16px ");
 c.restore();
 if (over === "R") marks(c, S, still); else { if (E.D && !still) dots(c, S, 1); grid(c, S); }
 if (E.D && !still && !roots && over === "R") { if (S.R !== undefined) chord(c, S); spots(c, S); }
 if (!E.D && !roots) { const at = cv.to([E.r, 0]); c.strokeStyle = "#fff"; c.lineWidth = 1.6; ring(c, at, 11); if (E.kind === "point") { c.fillStyle = "#fff"; dot(c, at, 4); } }
}
// - over ℝ and ℂ: the plane of (a, b), the fundamental domain, the period lattice
const cuspidal = (p) => Array.from({ length: 121 }, (_, i) => { const s = ((i - 60) / 60) * 1.42; return p.to([-3 * s * s, 2 * s ** 3]); });
function planeFrame(c, S) { const p = S.v.ab, [l, t] = p.to([-4.4, 4.25]), [r, u] = p.to([3.4, -4.25]); c.save(); c.beginPath(); c.rect(l - 2, t - 2, r - l + 4, u - t + 4); c.clip(); return [l, t, r, u]; }
function plane(c, S) {
 const p = S.v.ab, all = cuspidal(p), [l, t, r, u] = planeFrame(c, S), g = c.createLinearGradient(...p.to([-4.5, 0]), ...p.to([0, 0]));
 g.addColorStop(0, "#3e8bff55"); g.addColorStop(1, "#58f0c81c"); c.fillStyle = g; c.beginPath(); all.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.closePath(); c.fill();
 c.strokeStyle = "#aeb6ff40"; c.lineWidth = 1; line(c, [l, p.y], [r, p.y]); line(c, [p.x, t], [p.x, u]);
 for (let i = -4; i <= 4; i++) if (i) { if (i < 4) line(c, [p.x + i * p.s, p.y - 3], [p.x + i * p.s, p.y + 3]); line(c, [p.x - 3, p.y + i * p.s], [p.x + 3, p.y + i * p.s]); }
 c.strokeStyle = colours.flat; c.lineWidth = 2.2; line(c, ...all); c.fillStyle = "#ffd0b0"; for (const q of nodal) dot(c, p.to(q), 3);
 c.restore();
 label(c, "a", [r + 9, p.y + 1]); label(c, "b", [p.x + 11, t + 8]);
 label(c, "Δ = 0", p.to([1.75, -3.6]), "#ffb592", "center", "16px "); c.strokeStyle = "#ffb59266"; c.lineWidth = 1; line(c, p.to([0.55, -3.4]), p.to([-2.7, -1.75]));
 label(c, "Δ > 0", p.to([-2.7, 0]), "#a5dcff", "center", "16px "); label(c, "Δ < 0", p.to([1.7, -1.2]), INK, "center", "16px ");
}
export const nodal = [[0, 0], [-0.75, 0.25], [-0.75, -0.25], [-3, 2], [-3, -2]]; // the hundredths with 4a³ + 27b² = 0 in the picture
function domain(c, S) {
 const b = S.box.left, d = S.v.domain, at = d.to, high = b.y - 5, arc = (from, to) => c.arc(d.x, d.y, d.s, -from, -to, from < to); clip(c, b);
 c.beginPath(); c.moveTo(at([-0.5, 0])[0], high); c.lineTo(...at([-0.5, sqrt(3) / 2])); arc(TAU / 3, TAU / 6); c.lineTo(at([0.5, 0])[0], high); c.closePath();
 const g = c.createLinearGradient(0, b.y, 0, b.y + b.h); g.addColorStop(0, "#8a6bff0a"); g.addColorStop(1, "#8a6bff50"); c.fillStyle = g; c.fill(); c.strokeStyle = "#aeb6ff88"; c.lineWidth = 1.2; c.stroke();
 c.strokeStyle = "#d9b8ff"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(d.x, high); c.lineTo(...at([0, 1])); arc(TAU / 4, TAU / 6); c.lineTo(at([0.5, 0])[0], high); c.stroke(); // where j is real
 label(c, "i", [d.x - 11, at([0, 1])[1] - 9], "#e6d6ff"); label(c, "ρ", [at([0.5, 0])[0] + 13, at([0, 0.866])[1]], "#e6d6ff");
 if (S.E.tau) pearl(c, at(S.E.tau), "#e7b9ff", 6);
 c.restore();
}
function cell(c, S) {
 const { E } = S, l = S.box.strip, g = S.v.lattice, { to } = g; clip(c, l); c.lineWidth = 1; c.strokeStyle = "#aeb6ff30";
 if (E.w2) {
  for (let n = -4; n <= 8; n++) { const p = to([n * g.re - 9 * g.w1, n * g.h]); if (p[1] > l.y - 9 && p[1] < l.y + l.h + 9) line(c, p, to([n * g.re + 12 * g.w1, n * g.h])); }
  for (let m = -9; m <= 12; m++) line(c, to([m * g.w1 - 4 * g.re, -4 * g.h]), to([m * g.w1 + 8 * g.re, 8 * g.h]));
  const q = [[0, 0], [g.w1, 0], [g.w1 + g.re, g.h], [g.re, g.h]].map(to), f = c.createLinearGradient(...q[0], ...q[2]); f.addColorStop(0, "#8a6bff44"); f.addColorStop(1, "#3ec6ff33");
  c.fillStyle = f; c.beginPath(); q.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fill(); c.strokeStyle = "#e4e2ffb0"; c.lineWidth = 1.4; c.stroke();
 } else if (E.kind === "node") { c.fillStyle = "#8a6bff38"; c.fillRect(l.x, g.y - g.h * g.s, l.w, g.h * g.s); } else if (E.kind === "point") { c.fillStyle = "#8a6bff38"; c.fillRect(g.x, l.y, g.w1 * g.s, l.h); line(c, [g.x, l.y], [g.x, l.y + l.h]); line(c, [g.x + g.w1 * g.s, l.y], [g.x + g.w1 * g.s, l.y + l.h]); }
 c.restore();
}
function marks(c, S) {
 const { E } = S, l = S.box.strip, g = S.v.lattice, { to } = g, O = E.kind === "node" ? [l.w / 2 / g.s - (g.x - l.x) / g.s, 0] : [0, 0]; clip(c, l); c.fillStyle = "#fff";
 for (let n = -4; n <= 8; n++) for (let m = -9; m <= 12; m++) {
  if (!E.w2 && ((E.kind === "cusp" && (m || n)) || (E.kind === "node" && m) || (E.kind === "point" && n))) continue;
  const near = (n === 0 || n === 1) && (m === 0 || m === 1); c.globalAlpha = near || !E.w2 ? 1 : 0.4; dot(c, to([O[0] + m * g.w1 + n * g.re, n * g.h]), near ? 3.4 : 2.6);
 }
 c.globalAlpha = 1; const [ox, oy] = to(O), [ux, uy] = to([O[0] + 1, 0]);
 label(c, "0", [ox - 10, oy + 13], "#fff", "center", "17px "); if (E.w2 || E.kind === "point") label(c, "ω₁", [g.x + g.w1 * g.s + 4, g.y + 14], "#fff");
 if (E.w2 || E.kind === "node") { const [x, y] = to([O[0] + g.re, g.h]); label(c, "ω₂", [x - 18, y + 4], "#fff"); }
 c.strokeStyle = "#fff"; c.lineWidth = 1.4; line(c, [ux, uy - 5], [ux, uy + 5]); label(c, "1", [ux, uy + 14], INK, "center", "16px "); // the unit
 c.restore();
}
let curves = null;
function cassini(c, S, wide) { // the three roots in the x-plane, and |y| = 1
 const { E, v } = S; if (curves?.E !== E) curves = { E, lines: level(E) };
 clip(c, S.box.curve); c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = colours.twist; c.lineWidth = wide || 3; for (const l of curves.lines) line(c, ...l.map(v.curve.to));
 if (!wide) for (const r of E.roots) pearl(c, v.curve.to(r), colours.P, 8);
 c.restore();
}
// P, Q, P+Q over ℝ and ℚ: { at, z } (at null: O)
function spot(c, S, at, text, color, r, others = []) {
 const b = S.box.curve; if (!at) return; const q = S.v.curve.to(at);
 const free = ([x, y]) => (inside([x, y], b, -12) ? min(60, ...others.filter(Boolean).map((o) => { const e = S.v.curve.to(o); return hypot(e[0] - x, e[1] - y); }), ...apart([x, y], text.length > 1 ? 27 : 16)) : -1); // (the name stands farthest from the others)
 const where = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [q[0] + i * (text.length > 1 ? 27 : 16), q[1] + 15 * j]).reduce((m, o) => (free(o) > free(m) + 4 ? o : m)); names.push(where);
 if (inside(q, b)) { pearl(c, q, color, r); label(c, text, where, color, "center", "italic 19px "); } else { const left = q[0] < b.x, side = left || q[0] > b.x + b.w, up = q[1] < b.y + b.h / 2, x = min(b.x + b.w - 90, max(b.x + 40, q[0])); if (side) label(c, left ? `← ${text}` : `${text} →`, [left ? b.x + 34 : b.x + b.w - 100, min(b.y + b.h - 40, max(b.y + 90, q[1]))], color); else label(c, text + (up ? " ↑" : " ↓"), [x - 8, up ? b.y + 34 : b.y + b.h - 16], color); } // outside: written where it left
}
function chord(c, S) {
 const { E, P, Q, R, v } = S, cv = v.curve, [p, q, r] = [P.at, Q.at, R.at], far = 60; clip(c, S.box.curve); c.strokeStyle = "#ffffffb0"; c.lineWidth = 1.3;
 if (p || q) {
  const u = !p || !q || !r ? [0, 1] : hypot(p[0] - q[0], p[1] - q[1]) < 1e-9 ? [2 * p[1], 3 * p[0] ** 2 + E.a] : [q[0] - p[0], q[1] - p[1]], o = p || q, n = hypot(...u) || 1;
  line(c, cv.to([o[0] - (u[0] / n) * far, o[1] - (u[1] / n) * far]), cv.to([o[0] + (u[0] / n) * far, o[1] + (u[1] / n) * far]));
  if (r && p && q) { c.setLineDash([4, 5]); line(c, cv.to(r), cv.to([r[0], -r[1]])); c.setLineDash([]); c.fillStyle = "#fff"; dot(c, cv.to([r[0], -r[1]]), 3.2); }
 }
 c.restore();
}
function spots(c, S) { // on the curve and by z
 const { P, Q, R } = S, all = [["P+Q", R, colours.R, -17], ["Q", Q, colours.Q, 17], ["P", P, colours.P, -17]].filter((x) => x[1]);
 for (const [t, X, k] of all) spot(c, S, X.at, t, k, 7, all.filter((o) => o[1] !== X).map((o) => o[1].at));
 for (const [t, X, k, dy] of all) { const q = S.over === "R" ? S.v.lattice.to([X.z[0] * S.E.w1 + (X.z[1] ? S.E.w2[0] / 2 : 0), X.z[1] ? S.E.w2[1] / 2 : 0]) : S.v.ring.to(X.z); pearl(c, q, k, 6); if (S.over === "R") label(c, t, [q[0], q[1] + dy], k, "center", "italic 17px "); }
}
// - over ℚ: rational points of small height (u: how many have appeared), and all (a, b) of the grid by their rank
function dots(c, S, u, way = null) {
 const { E, box, v, points, gens } = S; c.strokeStyle = GROUND; c.lineWidth = 1.2;
 points.forEach((p, i) => {
  const s = min(1, max(0, u * 2.2 - (1.2 * i) / points.length)); if (!s) return;
  c.fillStyle = p.finite ? colours.finite : "#f4f1ff";
  for (const [k, z] of [[v.curve.to(p.at), 1], [way ? way(p.z) : v.ring.to(p.z), 0.8]]) { if (z === 1 && !inside(k, box.curve, -3)) continue; const r = s * (1 + 1.6 * (1 - s)); if (p.finite) diamond(c, k, 6 * z * r); else { dot(c, k, 3.3 * z * r); c.stroke(); } }
 });
 c.globalAlpha = u; const o = way ? way([0, 0]) : v.ring.to([0, 0]); c.fillStyle = colours.finite; diamond(c, o, 5.4); label(c, "O", [o[0], o[1] - 14], "#fff", "center", "italic 17px ");
 for (const p of gens) { const q = v.curve.to(p.at); if (inside(q, box.curve, -3)) pearl(c, q, colours.gen, 6); pearl(c, way ? way(p.z) : v.ring.to(p.z), colours.gen, 4.4); }
 c.globalAlpha = 1;
}
function grid(c, S) {
 const { E, v, d, rank } = S, p = v.ab, r = max(1.5, min(5.5, (p.s / d) * 0.36)), [l, t] = p.to([-4, 4]), [m, u] = p.to([3, -4]); c.save(); c.strokeStyle = "#aeb6ff40"; c.lineWidth = 1; line(c, [l - 6, p.y], [m + 8, p.y]); line(c, [p.x, t - 6], [p.x, u + 6]);
 for (let A = -4 * d; A <= 3 * d; A++) for (let B = -4 * d; B <= 4 * d; B++) { const k = rank(A, B, d), q = p.to([A / d, B / d]); c.beginPath(); c.arc(...q, k === "s" ? r + 0.6 : r, 0, TAU); if (k === "s") { c.strokeStyle = colours.flat; c.lineWidth = 1.3; c.stroke(); } else { c.fillStyle = RANKS[k]; c.fill(); } }
 planeFrame(c, S); c.strokeStyle = "#ff9b6baa"; c.lineWidth = 1.3; line(c, ...cuspidal(p)); c.restore(); c.restore();
}
const count = (x) => (x === "O" ? [0, 0] : x[0].replace("-", "").split("/").concat("1").slice(0, 2).map((s) => s.length));
export function rows(box, list, h) { // the rows x(nP) = numerator | denominator, and the parabolas with ĥ(P) n²/log 10 digits on each side
 const b = box.strip, K = list.length, head = b.h > 125 ? 46 : 42, step = min(17, (b.h - head - 4) / K), most = max(...list.map((x) => max(...count(x))), (h * K * K) / Math.LN10, 1), cw = min(8.4, (b.w / 2 - (b.w > 600 ? 60 : 34)) / most);
 return { K, y0: b.y + head, step, cw, x: b.x + b.w / 2 + 7, at: (y) => max(1, min(K, floor((y - b.y - head) / step) + 1)) };
}
function digits(c, S) {
 const { box, list, height: h, n, P } = S; if (!list) return; const g = rows(box, list, h), b = box.strip, size = min(g.step * 1.02, g.cw / 0.55); c.save(); c.textBaseline = "middle";
 list.forEach((X, i) => {
  const y = g.y0 + (i + 0.5) * g.step, now = i + 1 === n, [t, k] = [((i + 1) * P.z[0]) % 1, ((i + 1) * P.z[1]) % 2]; if (now) { c.fillStyle = "#ffffff1c"; c.fillRect(b.x + 6, y - g.step / 2, b.w - 12, g.step); }
  c.fillStyle = now ? "#fff" : shade(t, k); c.globalAlpha = now ? 1 : 0.86; if (X === "O") { c.font = "italic 13px " + FONT; c.textAlign = "center"; c.fillText("O", g.x, y); return; }
  c.font = size + "px 'SF Mono',Menlo,'DejaVu Sans Mono',monospace"; const [p, q = "1"] = X[0].replace("-", "").split("/"), m = c.measureText("0").width || 1, put = (s, from) => { c.save(); c.translate(from, y); c.scale(g.cw / m, 1); c.textAlign = "left"; c.fillText(s, 0, 0); c.restore(); };
  put(p, g.x - 4 - p.length * g.cw); put(q, g.x + 4); if (X[0][0] === "-") c.fillRect(g.x - 4 - p.length * g.cw - 7, y - 0.6, 5, 1.2);
  c.globalAlpha = now ? 1 : 0.5; c.fillRect(g.x - 0.6, y - g.step * 0.38, 1.2, g.step * 0.76);
 });
 c.globalAlpha = 1; c.textAlign = "right";
 list.forEach((_, i) => { const now = i + 1 === n; if ((!now && g.step < 11 && (i + 1) % 5) || (!now && abs(i + 1 - n) < 2 && g.step < 11)) return; c.font = `${now ? "600 " : ""}13px ${FONT}`; c.fillStyle = now ? "#fff" : "#aab0d8"; c.fillText(i + 1, b.x + 24, g.y0 + (i + 0.5) * g.step); });
 if (h > 0) { c.strokeStyle = colours.gen; c.lineWidth = 1.5; c.setLineDash([5, 4]); for (const s of [-1, 1]) line(c, ...Array.from({ length: 61 }, (_, i) => { const t = (i / 60) * (g.K + 0.5); return [g.x + s * (4 + ((h * t * t) / Math.LN10) * g.cw), g.y0 + (t - 0.5) * g.step]; }).filter((q) => q[1] >= g.y0)); c.setLineDash([]); }
 c.restore();
}
// - over 𝔽ₚ
const size = (v) => max(1.7, min(8, v.curve.s * 0.36));
function points(c, S, still, wide) {
 const { E, v, box, own, twisted } = S, cv = v.curve, r = size(v) * (wide ? 1.9 : 1), { p } = E, list = twisted ? twist(E).other : E.all; clip(c, box.curve);
 if (!wide) for (const P of list) for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) if (i || j) { // the square repeated: the torus
  const q = cv.to([P[0] + i * p, P[1] + j * p]); if (hypot(q[0] - v.O[0], q[1] - v.O[1]) < 22 || !inside(q, box.curve, 9)) continue;
  c.globalAlpha = 0.22; c.fillStyle = twisted ? colours.twist : hue(E, P); dot(c, q, r * 0.9);
 }
 if (twisted) { c.globalAlpha = wide ? 0.15 : 0.45; for (const P of E.all) { c.fillStyle = "#8f96c4"; dot(c, cv.to(P), r * 0.62); } c.globalAlpha = 1; for (const P of list) { c.fillStyle = colours.twist; dot(c, cv.to(P), r); } }
 else for (const P of E.all) { const mine = own.has(String(P)), all = S.R !== undefined || same(P, E.bad); if (wide && !mine) continue; c.globalAlpha = (mine || all ? 1 : 0.5) * (still && S.hit?.has(String(P)) ? 0 : 1); c.fillStyle = hue(E, P); dot(c, cv.to(P), mine ? r : r * 0.8); }
 c.restore(); c.globalAlpha = 1; if (twisted) return;
 const g = v.group, rg = max(1.5, min(5, g.dx * 0.4, (g.dy || 99) * 0.42)) * (wide ? 1.9 : 1);
 E.at.forEach((row, j) => row.forEach((P, i) => { const mine = own.has(String(P)); if (wide && !mine) return; c.globalAlpha = mine || S.R !== undefined ? 1 : 0.5; c.fillStyle = hue(E, P); dot(c, g.to([i, j]), mine ? rg : rg * 0.8); }));
 c.globalAlpha = 1;
}
function baseF(c, S, still, layer) {
 const { E, v, box, w, h, twisted } = S, cv = v.curve, b = box.curve, [L, T, Z] = [cv.left, cv.top, cv.S], zero = cv.to([0, 0]); clip(c, b);
 const f = c.createLinearGradient(L, T + Z, L + Z, T); f.addColorStop(0, "#8a6bff2a"); f.addColorStop(1, "#3ec6ff20"); c.fillStyle = f; c.fillRect(L, T, Z, Z); c.lineWidth = 1; c.strokeStyle = "#aeb6ff30";
 for (const i of [-1, 0, 1, 2]) { line(c, [L + i * Z, b.y], [L + i * Z, b.y + b.h]); line(c, [b.x, T + i * Z], [b.x + b.w, T + i * Z]); }
 c.strokeStyle = "#aeb6ff40"; line(c, [L, zero[1]], [L + Z, zero[1]]); line(c, [zero[0], T], [zero[0], T + Z]); c.strokeStyle = "#e4e2ffb0"; c.lineWidth = 1.4; c.strokeRect(L, T, Z, Z); c.restore();
 if (S.R !== undefined && !still) secant(c, S);
 glow(c, w, h, (g) => points(g, S, still, true), layer); points(c, S, still, false);
 label(c, "x", [L + Z - 11, zero[1] + 13], "#aab0d8"); label(c, "y", [zero[0] + 12, T + 13], "#aab0d8");
 if (E.bad && !twisted) { c.strokeStyle = colours.flat; c.lineWidth = 1.8; ring(c, cv.to(E.bad), 11); }
 c.fillStyle = "#fff"; dot(c, v.O, 4); c.strokeStyle = "#ffffff88"; c.lineWidth = 1; ring(c, v.O, 8.5); label(c, "O", [v.O[0], v.O[1] + 23], "#fff", "center", "italic 19px "); // O isn't in the square
 if (!twisted) { const [x, y] = v.group.to([0, 0]); label(c, "O", [x - 14, y], INK, "center", "italic 16px "); }
 if (!still && !twisted) { if (S.R !== undefined) { mark(c, S, S.R, "P+Q", colours.R, [S.P, S.Q]); mark(c, S, S.Q, "Q", colours.Q, [S.P, S.R]); } mark(c, S, S.P, "P", colours.P, S.R !== undefined ? [S.Q, S.R] : []); }
 traces(c, S); if (E.p > 3) squares(c, S);
}
function mark(c, { E, v, box }, P, text, color, others) {
 const place = (X) => (X ? v.curve.to(X) : v.O), q = place(P), far = text.length > 1 ? 30 : 16, b = box.curve; pearl(c, q, color, 7);
 const free = ([x, y]) => (inside([x, y], b, -13) ? min(48, hypot((x - v.O[0]) / 1.2, y - v.O[1] - 12), ...others.map((o) => hypot((place(o)[0] - x) / (far > 20 ? 1.6 : 1), place(o)[1] - y)), ...apart([x, y], far)) : -1), at = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [q[0] + i * far, q[1] + 14.5 * j]).reduce((m, o) => (free(o) > free(m) + 3 ? o : m)); names.push(at); label(c, text, at, color, "center", "italic 19px "); const g = E.where(P); if (g) pearl(c, v.group.to(g), color, 5.5);
}
export function path(E, P, Q) { // the line over 𝔽ₚ through P and Q: one closed straight line on the torus through all its p points
 if ((!P && !Q) || same(P, E.bad) || same(Q, E.bad)) return null; const o = P || Q, l = E.slope(P, Q); return { o, u: P && Q && l !== null ? direction(E, l) : [0, 1], l };
}
function pieces(E, { o, u }, to) { // the line as segments in the square, from o once around
 const e = E.F.low - 0.5, out = [], cellOf = (x) => floor((x - e) / E.p); let k = 0;
 while (k < to - 1e-9) {
  const m = k + 1e-7, ix = cellOf(o[0] + m * u[0]), iy = cellOf(o[1] + m * u[1]); let next = to;
  if (u[0]) next = min(next, ((ix + (u[0] > 0)) * E.p + e - o[0]) / u[0]); if (u[1]) next = min(next, ((iy + (u[1] > 0)) * E.p + e - o[1]) / u[1]); if (next <= k) next = k + 1e-6;
  const at = (t) => [o[0] + t * u[0] - ix * E.p, o[1] + t * u[1] - iy * E.p]; out.push([at(k), at(next)]); k = next;
 }
 return out;
}
function secant(c, { E, v, P, Q, R }) {
 const g = path(E, P, Q); if (!g) return; const { to } = v.curve; c.lineCap = "butt"; c.strokeStyle = "#ffffff70"; c.lineWidth = 1.1; for (const s of pieces(E, g, E.p)) line(c, ...s.map(to));
 c.fillStyle = "#ffffffa0"; for (let k = 0; k < E.p; k++) dot(c, to([E.F.c(g.o[0] + k * g.u[0]), E.F.c(g.o[1] + k * g.u[1])]), 1.7);
 if (R && P && Q) { const t = E.neg(R); c.strokeStyle = colours.R; c.lineWidth = 1.4; c.setLineDash([4, 5]); line(c, to(t), to(R)); c.setLineDash([]); ring(c, to(t), size(v) + 4); }
}
function traces(c, { E, v, box, twisted }) { // how many pairs (a, b) have each trace t; the circle |T| = √p, and π on it over t/2
 const g = v.traces, { to } = g, b = box.left, { p } = E, most = floor(2 * sqrt(p)), wd = max(1.6, min(13, g.s / 2 - 1.2)); clip(c, b); c.strokeStyle = "#aeb6ff55"; c.lineWidth = 1; line(c, [b.x + 6, g.y], [b.x + b.w - 6, g.y]);
 if (E.F.count) for (let t = -most; t <= most; t++) { const [x, y] = to([t / 2, ((E.F.count.get(t) || 0) * PI) / (p - 1)]), on = !E.bad && (t === E.t || (twisted && t === -E.t)); c.globalAlpha = on ? 1 : 0.62; c.fillStyle = on && t === E.t ? colours.P : on ? colours.twist : trace(t, p); c.fillRect(x - wd / 2, y, wd, g.y - y); }
 c.globalAlpha = 1; c.strokeStyle = "#d9b8ff"; c.lineWidth = 2; c.beginPath(); c.arc(g.x, g.y, g.R * g.s, PI, TAU); c.stroke(); for (const s of [-1, 1]) line(c, [g.x + s * g.R * g.s, g.y - 4], [g.x + s * g.R * g.s, g.y + 4]);
 const now = E.bad ? null : to([E.t / 2, 0])[0], free = (x, d) => now === null || abs(x - now) > d, q = g.R * g.s; if (free(g.x, 36)) label(c, "0", [g.x, g.y + 13], INK, "center", "16px ");
 const end = (s, x) => { if (!free(x, 32)) return; label(c, s + p, [x, g.y + 13], INK, "center", "16px "); const all = c.measureText(s + p).width, n = c.measureText(String(p)).width; c.strokeStyle = INK; c.lineWidth = 1; line(c, [x + all / 2 - n, g.y + 6.2], [x + all / 2 + 1, g.y + 6.2]); }; // ±2√p, with its bar
 end("−2√", g.x - q + 9); end("2√", g.x + q - 6);
 if (now !== null) {
  label(c, (free(g.x - q + 9, 46) && free(g.x + q - 6, 46) ? "t = " : "") + String(E.t).replace("-", "−"), [max(b.x + 16, now), g.y + 13], colours.P, "center", "17px ");
  const beside = (z, t) => { const edge = abs(z[0] - g.x) > q - 20; return [z[0] + (t < 0 ? -1 : 1) * (edge ? -4 : 14), z[1] - (edge ? 18 : 13)]; }, at = (s) => to([(s * E.t) / 2, sqrt(4 * p - E.t * E.t) / 2]);
  if (twisted) { const z = at(-1); pearl(c, z, colours.twist, 5.5); label(c, "π′", beside(z, -E.t || 1), colours.twist); } const z = at(1); pearl(c, z, colours.P, 6); label(c, "π", beside(z, E.t), colours.P, "center", "italic 20px ");
 }
 c.restore();
}
const tiles = new Map();
function squares(c, { E, v, twisted, pairAt, off }) { // all p² pairs (a, b) in the colour of their trace; Δ = 0 in orange
 const { p, F } = E, g = v.ab, Z = g.s * p;
 if (!tiles.has(p)) { const k = 6, t = document.createElement("canvas"); t.width = t.height = p * k; const x = t.getContext("2d"); for (const a of F.all) for (const b of F.all) { x.fillStyle = F.flat(a, b) ? colours.flat : trace(F.t(a, b), p); x.fillRect((a + F.h) * k, (F.h - b) * k, k, k); } tiles.set(p, t); }
 c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(tiles.get(p), g.x - Z / 2, g.y - Z / 2, Z, Z); c.strokeStyle = "#e4e2ff80"; c.lineWidth = 1; c.strokeRect(g.x - Z / 2, g.y - Z / 2, Z, Z);
 label(c, "a", [g.x + Z / 2 - 9, g.y + 12], "#fff"); label(c, "b", [g.x + 10, g.y - Z / 2 + 11], "#fff");
 if (off) { const q = g.to(off); c.strokeStyle = GROUND; c.lineWidth = 4; ring(c, q, 7); c.strokeStyle = "#fff"; c.lineWidth = 2; ring(c, q, 7); } // the reduction one has left
 if (twisted && pairAt) { const q = [F.c(E.a * E.F.d ** 2), F.c(E.b * E.F.d ** 3)], [x, y] = g.to(q); pearl(c, [x, y], colours.twist, 6); label(c, "E′", [x + (x > g.x ? -19 : 19), y + (E.b - q[1] < 0 ? -6 : 8)], colours.twist, "center", "italic 17px "); }
}

// - what moves by itself. over ℝ a light with dz/dt = 1; over ℚ and 𝔽ₚ the multiples of P. Also the ball in the plane of (a, b)
export function live(c, S, clock) {
 const { w, h, dpr, E, box, v, over } = S; names = []; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, w, h); if (S.pairAt) pearl(c, v.ab.to(S.pairAt), colours.gen, 7.5);
 if (over === "R") {
  if (!E.w2) return;
  E.parts.forEach((p, o) => { for (let i = 26; i >= 0; i--) { let u = clock / E.w1 - (i * 0.011) / E.w1; u -= floor(u); const k = u * N, n = floor(k), f = k - n, r = (i ? 6 : 11) * (1 - i / 30), a = i ? 0.32 * (1 - i / 27) : 1, put = (q, b) => { if (inside(q, b, -4)) light(c, q, r, a); };
   if (!S.roots && p[n] && p[n + 1]) put(v.curve.to([p[n][0] * (1 - f) + p[n + 1][0] * f, p[n][1] * (1 - f) + p[n + 1][1] * f]), box.curve); put(v.lattice.to([u * E.w1 + (o ? E.w2[0] / 2 : 0), o ? E.w2[1] / 2 : 0]), box.strip); } });
 } else if (over === "Q") {
  if (!E.D) return; if (S.R !== undefined) { chord(c, S); spots(c, S); digits(c, { ...S, n: 0 }); return; } if (S.P.at === null) { pearl(c, v.ring.to([0, 0]), colours.P, 6); return; }
  const { P, n, list } = S, R = v.ring, at = (k) => [(k * P.z[0]) % 1, (k * P.z[1]) % 2], on = (k) => (list[k - 1] === "O" ? null : point(E, at(k))); c.lineWidth = 1.1; c.strokeStyle = "#e4e2ff"; // the path O, P, 2P, ..., nP
  for (let k = 1; k <= n; k++) { c.globalAlpha = 0.2 + 0.6 * max(0, 1 - (n - k) / 6); line(c, R.to(at(k - 1)), R.to(at(k))); }
  c.globalAlpha = 1; clip(c, box.curve);
  for (let k = 1; k < n; k++) { const t = on(k); if (t) { c.globalAlpha = max(0.35, 1 - (n - k) * 0.1); c.fillStyle = shade(...at(k)); c.strokeStyle = "#fff"; c.lineWidth = 1.2; dot(c, v.curve.to(t), 4.4); c.stroke(); } }
  c.globalAlpha = 1; c.restore(); const p = P.at, q = n > 1 ? on(n) : p, o = n > 1 ? on(n - 1) : null; if (n > 1 && o) chord(c, { ...S, P, Q: { at: n === 2 ? p : o }, R: { at: q } });
  const others = [...S.gens, ...S.points].map((x) => x.at).filter((x) => hypot(x[0] - p[0], x[1] - p[1]) > 1e-6); if (n > 1) spot(c, S, p, "P", colours.P, 6, [...others, q]); spot(c, S, q, n > 1 ? `${n}P` : "P", n > 1 ? colours.R : colours.P, 7.5, others); pearl(c, R.to(at(n)), n > 1 ? colours.R : colours.P, 6); digits(c, S);
 } else if (S.R !== undefined) {
  const g = path(E, S.P, S.Q); if (g && clock !== null) for (let i = 20; i >= 0; i--) { const k = (clock * 150) / hypot(...g.u) / v.curve.s - (i * 4) / hypot(...g.u) / v.curve.s, e = E.F.low - 0.5, m = (z) => z - E.p * floor((z - e) / E.p); light(c, v.curve.to([m(g.o[0] + k * g.u[0]), m(g.o[1] + k * g.u[1])]), i ? 6 : 10, i ? 0.3 * (1 - i / 21) : 1); }
 } else if (!S.twisted) for (let i = min(6, S.step, S.list.length - 1); i >= 0; i--) { const M = S.list[(S.step - i) % S.list.length], r = i ? 11 - i : 16, a = i ? 0.6 * (1 - i / 7) : 1, g = E.where(M); light(c, M ? v.curve.to(M) : v.O, r, a); if (g) light(c, v.group.to(g), r * 0.72, a); }
 c.globalAlpha = 1;
}

// - through a door. A and B are the scenes before and after; -> f(c, u) draws the way at 0 ≤ u ≤ 1. What is the same thing on both sides moves; the rest fades
const sheet = [0, 1].map(() => document.createElement("canvas")), ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
export function way(A, B, { over, clock }) {
 const kind = A.over + B.over, move = A.E.D && (kind === "RQ" || kind === "QR" || (kind === "QF" && !B.free)) && !A.roots && !B.roots && !B.twisted, [a, b] = sheet.map((s, i) => { const S = i ? B : A; s.width = S.w * S.dpr; s.height = S.h * S.dpr; const c = s.getContext("2d"); base(c, S, move); if (!move) { over.width = s.width; over.height = s.height; live(over.getContext("2d"), S, clock); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(over, 0, 0); } return s; });
 const fade = (c, u) => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "copy"; c.drawImage(a, 0, 0); c.globalCompositeOperation = "source-over"; c.globalAlpha = u; c.drawImage(b, 0, 0); c.setTransform(A.dpr, 0, 0, A.dpr, 0, 0); c.globalAlpha = 1; };
 if (!move) return (c, u) => fade(c, ease(u));
 const ball = (c, u) => { if (A.pairAt && B.pairAt) { const [p, q] = [A.v.ab.to(A.pairAt), B.v.ab.to(B.pairAt)]; pearl(c, [0, 1].map((i) => p[i] + (q[i] - p[i]) * u), colours.gen, 7.5); } };
 if (kind !== "QF") { // ℝ and ℚ: the curve stays where it is; the two lines of the lattice roll up to the circles; P goes along
  const [R, Q] = kind === "RQ" ? [A, B] : [B, A];
  return (c, u) => {
   names = []; fade(c, ease(u)); const k = kind === "RQ" ? ease(u) : 1 - ease(u), at = Q.E.parts.map((_, i) => coil(Q, R.v, Q.v, i, k)), on = ([t, o]) => at[o](t);
   coils(c, Q, k, 0, R.v, Q.v); dots(c, Q, k, on); ball(c, k);
   for (const [x, colour] of [["Q", colours.Q], ["P", colours.P]]) { const [r, q] = [R[x], Q[x]]; if (!r || !q) continue; let e = q.z[0] - r.z[0]; e -= round(e); const t = r.z[0] + e * k, z = [((t % 1) + 1) % 1, r.z[1]], y = r.z[1] === q.z[1] ? point(Q.E, z) : k < 0.5 ? r.at : q.at; spot(c, Q, y, x, colour, 7); pearl(c, on(r.z[1] === q.z[1] ? z : k < 0.5 ? r.z : q.z), colour, 6); }
  };
 }
 // ℚ to 𝔽ₚ: each known rational point flies to its reduction, in the plane and in the group; several may arrive at one
 const E = B.E, fly = A.points.map((p) => ({ from: A.v.curve.to(p.at), by: A.v.ring.to(p.z), to: p.red ? B.v.curve.to(p.red) : B.v.O, group: E.where(p.red), colour: hue(E, p.red), seen: inside(A.v.curve.to(p.at), A.box.curve) }));
 for (const [x, colour] of [["Q", colours.Q], ["R", colours.R], ["P", colours.P]]) if (A[x] && B[x] !== undefined) fly.push({ from: A[x].at ? A.v.curve.to(A[x].at) : B.v.O, by: A.v.ring.to(A[x].z), to: B[x] ? B.v.curve.to(B[x]) : B.v.O, group: E.where(B[x]), colour, name: x === "R" ? "P+Q" : x, seen: true });
 return (c, u) => {
  fade(c, ease(u * 1.5 - 0.35)); ball(c, ease(u));
  fly.forEach((f, i) => {
   const late = f.name ? 0.1 : (0.3 * i) / fly.length, k = ease((u - late) / 0.68), [p, q] = [f.from, f.to], bend = 0.16 * (i % 2 ? 1 : -1) * sin(PI * k), r = f.name ? 7 : 3.3 + (size(B.v) - 3.3) * k, go = (s, t) => [s[0] + (t[0] - s[0]) * k - (t[1] - s[1]) * bend, s[1] + (t[1] - s[1]) * k + (t[0] - s[0]) * bend], g = f.group && B.v.group.to(f.group), z = go(p, q);
   c.globalAlpha = f.seen ? 1 : k; if (f.name) { pearl(c, z, f.colour, r); label(c, f.name, [z[0] - (f.name.length > 1 ? 28 : 16), z[1] - 14], f.colour, "center", "italic 19px "); } else { c.fillStyle = k < 0.02 ? "#f4f1ff" : f.colour; dot(c, z, r); if (k > 0 && k < 1) { c.globalAlpha *= 0.35; for (const e of [0.04, 0.08]) { const y = go(p, q).map((m, j) => m - (q[j] - p[j]) * e); dot(c, y, r * (1 - 5 * e)); } } }
   c.globalAlpha = g ? 1 : 1 - k; const y = go(f.by, g || f.by); if (f.name) pearl(c, y, f.colour, 5.5); else { c.fillStyle = f.colour; dot(c, y, 2.8); }
  });
  c.globalAlpha = 1;
 };
}
