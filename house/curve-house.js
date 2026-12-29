// The house of one elliptic curve over Q, as plain data. What stands in it is named by kind and parameters (parts.js makes them).
// The rooms of the primes: the same depth and height, the width is K c_p #E_ns(F_p) / p; so the volume is that of E(Q_p) for the Néron differential. The floor of E(R): K DEEP Ω.
import { COLOUR } from "./rooms.js";
export const DEEP = 7, HIGH = 3.6, UP = 4;
const hex = (c) => "#" + c.map((x) => Math.round(255 * x).toString(16).padStart(2, "0")).join("");
export const factor = (E, ap, p) => { const b = E.bad.find((x) => x[0] === p); return b ? [b[2] * (p - b[3]), p] : [p + 1 - ap(p), p]; }; // [numerator, p]
export const digits = (p) => "𝔽" + String(p).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[d]);

export function curveHouse(E, primes, ap) {
 const col = Object.fromEntries(Object.entries(COLOUR).map(([k, v]) => [k, hex(v)])), pale = "#8585cc", omega = +E.omega, last97 = 97;
 const list = primes.map((p) => { const [n, d] = factor(E, ap, p); return { p, f: n / d, bad: E.bad.find((b) => b[0] === p), late: p > last97 }; }), least = Math.min(...list.map((x) => x.f));
 let K = Math.max(5, 2.5 / least); if (K * DEEP * omega < 9) K = 9 / (DEEP * omega);
 const wide = Math.max(4, K * omega), deep = (K * DEEP * omega) / wide, rooms = [], doors = [], stairs = [], blocks = [], nodes = [], lines = [];
 const room = (id, box, color, more) => { rooms.push({ id, box, color, ...more }); return box; }, door = (a, b, at, more = {}) => doors.push({ id: `${a}-${b}`, rooms: [a, b], at, ...more });
 room("hall", [-7, 7, 0, 14, 0, 7.6], col.hall); room("R", [-7.2 - wide, -7.2, 14 - deep, 14, 0, 6], col.R, { title: "ℝ" }); room("C", [7.2, 19.2, 2, 14, 0, 6], col.C, { title: "ℂ" });
 room("L", [-7, 7, 14.2, 25.2, UP, UP + HIGH], col.L, { title: "L" }); room("S", [-7, 3, 1, 11.5, -UP, -0.2], col.S, { title: "Ш", light: 0.5 }); room("Q", [-16, 16, -32.2, -0.2, 0, 9], col.Q, { title: "ℚ", tiles: 0, light: 0.22, open: ["west", "east", "south", "north", "ceiling"] });
 room("F", [-7, 7, 25.4, 45.4, UP, UP + 9], pale, { title: "πₚ", light: 1.6 }); // Frobenius: behind L, whose factors come from it
 // the gallery: two and two, the left door before the right one; so the doors stand in the order of the primes
 const G = 1.6, places = []; let y = 14.8;
 const pair = ([a, b]) => { const w = K * a.f, v = b ? K * b.f : 0, long = Math.max(w, v, Math.min(w / 2, 1.4) + Math.min(v / 2 || 1.4, 1.4) + 1.4);
  for (const [x, left] of b ? [[a, true], [b, false]] : [[a, true]]) { const m = K * x.f, y0 = left ? y : y + long - m, c = left ? y0 + Math.min(m / 2, long * 0.3) : y0 + m - Math.min(m / 2, long * 0.3), id = `p${x.p}`; room(id, left ? [-G - 0.2 - DEEP, -G - 0.2, y0, y0 + m, 0, HIGH] : [G + 0.2, G + 0.2 + DEEP, y0, y0 + m, 0, HIGH], x.bad ? col.p : pale, { title: digits(x.p) }); places.push({ ...x, id, left, c, box: rooms.at(-1).box, width: Math.min(1.2, m - 0.6) }); }
  y += long + 0.2; };
 const early = list.filter((x) => !x.late), late = list.filter((x) => x.late); for (let i = 0; i < early.length; i += 2) pair(early.slice(i, i + 2)); if (late.length) { y += 4; for (let i = 0; i < late.length; i += 2) pair(late.slice(i, i + 2)); }
 const end_ = y + 3; room("gallery", [-G, G, 14.2, end_, 0, HIGH], col.hall, { open: ["north"] });
 door("hall", "gallery", [0, 14.1, 0], { width: 2.4, height: 3, title: "𝔽ₚ", color: col.p }); door("hall", "Q", [0, -0.1, 0], { width: 3.6, height: 3.2, title: "ℚ", color: col.Q }); door("hall", "R", [-7.1, Math.max(12, 14 - deep / 2), 0], { title: "ℝ", color: col.R }); door("hall", "C", [7.1, 12, 0], { title: "ℂ", color: col.C }); door("hall", "L", [0, 14.1, UP], { width: 2.4, height: 2.6, title: "L", color: col.L }); door("L", "F", [4.8, 25.3, UP], { width: 1.4, height: 2.2, title: "πₚ", color: "#aab4ff" });
 for (const x of places) door("gallery", x.id, [x.left ? -G - 0.1 : G + 0.1, x.c, 0], { width: x.width, title: digits(x.p), color: x.bad ? col.p : "#c9cce2" });
 // stairs: up along the east wall to a balcony, down along the west wall
 const head = 9.8; stairs.push({ rooms: ["hall"], from: [6.15, 3, 0], to: [6.15, head, UP], width: 1.7, title: "L", color: col.L }, { rooms: ["S", "hall"], from: [-6.15, 3, -UP], to: [-6.15, head, 0], width: 1.7, title: "Ш", color: col.S });
 const block = (r, box, kind, more) => blocks.push({ room: r, box, kind, ...more });
 block("hall", [-7, 7, head, 14, UP - 0.2, UP], "floor"); block("hall", [-7, 5.3, head, head + 0.06, UP, UP + 1], "rail"); block("hall", [-5.3, -5.24, 3, head, 0, 1], "rail"); block("hall", [-7, -5.24, 2.94, 3, 0, 1], "rail"); block("gallery", [-G, G, end_ - 0.06, end_, 0, 1], "rail");
 // where the formulas of a room hang (for a headset)
 const hang = (id, at, facing, width) => { rooms.find((r) => r.id === id).board = { at, facing, width }; };
 hang("hall", [0, 9.7, 6.3], "south", 4.6); hang("R", [-9.3, 13.95, 2.9], "south", 2.8); hang("C", [19.1, 8, 4.9], "west", 5); hang("Q", [-3.6, -4.2, 2.3], "north", 2.8); hang("L", [0, 25.1, UP + 3], "south", 4.4); hang("S", [2.95, 6.2, -1.2], "west", 3.4);
 for (const x of places) hang(x.id, [x.left ? x.box[0] + 0.04 : x.box[1] - 0.04, (x.box[2] + x.box[3]) / 2, 2.95], x.left ? "east" : "west", Math.min(3.4, x.box[3] - x.box[2] - 0.3));
 // what stands in the rooms
 const mid = (b, z) => [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, z], put = (id, kind, r, position, more) => nodes.push({ id, kind, room: r, position, curve: "E", ...more }), way = (id, r, color, points, more) => lines.push({ id, room: r, color, points, ...more }), box = (id) => rooms.find((r) => r.id === id).box;
 for (const x of places) { const w = Math.min(x.box[3] - x.box[2], DEEP); if (x.bad) put(`E${x.p}`, "special-fibre", x.id, mid(x.box, 1.5), { size: Math.min((w / 2 - 0.12) / 0.92, 2.2), p: x.p, type: x.bad[1], tamagawa: x.bad[2], trace: x.bad[3] }); else { const size = Math.min((w / 2 - 0.05) / 0.97, 2.9); put(`E${x.p}`, "curve-mod-p", x.id, mid(x.box, Math.max(1.15, 0.37 * size + 0.12)), { size, p: x.p }); } }
 // the hall: a pillar for each factor, as long as its logarithm, each beginning at the height where the last one ends; the last one ends as high as that of L
 const T = E.tors.reduce((a, b) => a * b, 1), c = E.bad.reduce((a, b) => a * b[2], 1), log = (v) => (v === null || v === undefined ? null : Math.log(+v)), whole = E.L && E.reg && E.sha, F = [["omega", "Ω", log(E.omega), "R"], ["reg", "Reg", log(E.reg), "Q"], ["sha", "#Ш", log(E.sha), "S"], ["tamagawa", "∏cₚ", log(c), "p"], ["torsion", "T⁻²", -2 * log(T), "Q"]], end = log(E.L); let z = 0; const lv = [0, ...F.map((f) => (whole ? (z += f[2]) : 0))], ends = [0, end ?? 0, ...(whole ? lv : F.map((f) => f[2] ?? 0))], hi = Math.max(...ends), lo = Math.min(...ends), k = Math.min(1.7, 5.4 / (hi - lo)), base = 0.4 - lo * k;
 const spot = [[-2.7, 5.6], [-2.7, 8.2], [2.7, 8.2], [2.7, 5.6], [2.7, 3]], at0 = [-2.7, 3], pillar = (id, title, [x, y], a, b, color) => put(id, "pillar", "hall", [x, y, base + k * Math.min(a, b)], { height: k * Math.abs(b - a), width: 0.36, footprint: 0.2, title, color, foot: 0 });
 if (end !== null) pillar("leading", ["L(1)", "L′(1)", "L″(1)/2", "L‴(1)/6"][E.r] ?? "L⁽ʳ⁾(1)/r!", at0, 0, end, col.L); F.forEach(([id, t, v, r], i) => { if (v !== null) pillar(id, t, spot[i], lv[i], whole ? lv[i + 1] : v, col[r]); });
 if (whole) { const h = (v) => base + k * v; [at0, ...spot].forEach(([x, y], i, a) => { const [u, v] = a[(i + 1) % 6], l = i ? lv[i] : 0; way(`level${i}`, "hall", i === 5 ? col.L : col.white, [[x, y, h(l)], [u, v, h(l)]], { strength: i === 5 ? 0.8 : 0.35 }); }); }
 const f = 0.015, up = [[6.15, 3, 0.2 + f], [6.15, head - 0.34, UP + f]], floorline = (id, color, points) => way(`to-${id}`, "hall", color, points, { run: 0.12, strength: 0.8 });
 floorline("R", col.R, [[-2.7, 5.6, f], [-4.5, 5.6, f], [-4.5, Math.max(12, 14 - deep / 2), f], [-7.2, Math.max(12, 14 - deep / 2), f]]); floorline("Q", col.Q, [[-2.7, 8.2, f], [-1.3, 8.2, f], [-1.3, -0.2, f]]); floorline("Q2", col.Q, [[2.7, 3, f], [1.3, 3, f], [1.3, -0.2, f]]); floorline("p", col.p, [[2.7, 5.6, f], [0.6, 5.6, f], [0.6, 14.2, f]]);
 floorline("L", col.L, [[-2.7, 3, f], [-2.7, 2.1, f], [6.15, 2.1, f], ...up, [6.15, 12, UP + f], [0.5, 12, UP + f], [0.5, 14.2, UP + f]]); floorline("S", col.S, [[2.7, 8.2, f], [2.7, 10.8, f], [-6.15, 10.8, f], [-6.15, head, f], [-6.15, head - 0.34, f - 0.2 + 0.2], [-6.15, 3, -UP + 0.2 + f]]);
 // R, C, Q, L, Ш
 const br = box("R"), bc = box("C"), bl = box("L"), bs = box("S"), bq = box("Q"); put("real", "real-curve", "R", [(br[0] + br[1]) / 2, br[2] + (br[3] - br[2] > 5 ? 0.27 : 0.42) * (br[3] - br[2]), (br[4] + br[5]) / 2], { width: Math.min(wide - 0.6, 18), height: br[5] - 0.5, depth: 0.7 });
 put("torus", "complex-torus", "C", [bc[0] + 6.1, 8, 3.215], { size: 4, lift: -0.22 }); put("group", "mordell-weil", "Q", [0, bq[3] - 16, 0], { reach: 13.5, tall: 7.5 }); if (E.w) put("series", "l-waves", "L", [0, bl[2] + 2.6, UP], { width: 12.6, depth: 7, height: 2.7, t: 10 });
 put("sha", "sha", "S", mid(bs, -UP), {});
 // Frobenius: a stone in the floor for each good p; who stands on it has the ring of that p on the north wall (frobenius.js); on the floor the circle of all π / √p
 const good = early.filter((x) => !x.bad), half_ = Math.ceil(good.length / 2); good.forEach((x, i) => put(`pi${x.p}`, "stone", "F", [i < half_ ? -6.2 : 6.2, 27 + 1.4 * (i % half_), UP], { p: x.p, title: digits(x.p), color: "#c9cce2" })); put("angles", "frobenius-angles", "F", [0, 35.4, UP + 0.02], { radius: 4, primes: good.map((x) => x.p) }); hang("F", [6.96, 40, UP + 2.4], "west", 3.8);
 // the gallery's ceiling: the product of the rooms so far, and c log(x)^r; c is fitted
 if (E.r !== null) { let v = 1; const run = early.map((x) => (v *= x.f)), at = early.map((x) => places.find((q) => q.p === x.p).c), rest = early.map((x, i) => [x.p, run[i]]).filter(([p]) => p > 10), fit = Math.exp(rest.reduce((s, [p, q]) => s + Math.log(q) - E.r * Math.log(Math.log(p)), 0) / rest.length), g = early.map((x) => fit * Math.log(x.p) ** E.r), m = Math.max(...run, ...g), X = (q) => -1.35 + (2.7 * q) / m; put("zero", "lights", "gallery", [0, 0, HIGH - 0.05], { color: col.p, size: 0.13, points: run.map((q, i) => [X(q), at[i], 0]) }); way("product", "gallery", col.p, run.map((q, i) => [X(q), at[i], HIGH - 0.05]), { strength: 1, width: 0.012, values: run }); way("logarithm", "gallery", col.white, g.map((q, i) => [X(q), at[i], HIGH - 0.05]), { strength: 0.4, width: 0.005, constant: fit, power: E.r }); }
 put("beyond", "lights", "gallery", [0, end_, 0], { color: pale, size: 0.5, points: Array.from({ length: 40 }, (_, i) => [(i % 2 ? 1 : -1) * 2.4, 2 + 3.2 * i * (1 + i * 0.02), 1.6]) });
 const curve = Object.fromEntries(["a", "c4", "c6", "sign", "N", "bad", "w", "r", "tors", "torsion", "gens", "H", "sha", "quartics"].map((q) => [q, E[q]]));
 return { format: "sagebrush-house", version: 1, title: E.label ?? "", units: "metre", start: { position: [0, 1.2, 0], facing: 0 }, ground: { margin: 40, z: 0 }, scale: { K, depth: DEEP, height: HIGH, log: k }, curves: { E: curve }, rooms, doors, stairs, blocks, nodes, lines, names: ["0", "1", "π"] };
}
