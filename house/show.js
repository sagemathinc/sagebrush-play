// Shows any house (house.js) with what stands in it, and lets one walk in it (walk.js). show(doc) -> { load(doc), hands, house }
import { build, without } from "./house.js"; import { walk, support } from "./walk.js"; import { light } from "./light.js"; import { KINDS } from "./parts.js";
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), dimmed = (c, a) => [c[0], c[1], c[2], a], mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), $ = (id) => document.getElementById(id), FONT = '"STIX Two Math","STIX Two Text","STIXGeneral","Cambria Math","DejaVu Serif","Times New Roman",serif', still = matchMedia("(prefers-reduced-motion: reduce)");
export function show(doc, on = {}) {
 const stage = $("stage"), canvas = $("picture"), G = light(canvas); let H, rooms = [], signs = null, glass = 0, dpr = Math.min(2, devicePixelRatio || 1), W = 1, Hh = 1, hands = null, seen = new Set(), slow = 0, was = 0, where = null, board = null, boarded = null, away = false, names = [];
 if (!G) { $("nothing").hidden = false; return null; }

 // - from the house to the light: walls, edges, things
 function walls(r, floor = false) {
  const rows = [], index = [], quad = (P, n) => { const k = rows.length / 6; for (const p of P) rows.push(...p, ...n); index.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const flat = (i, at, j, k, [p, q, u, v], s) => { const N = [0, 0, 0]; N[i] = s; quad([[p, u], [q, u], [q, v], [p, v]].map(([a, b]) => { const P = [0, 0, 0]; P[i] = at; P[j] = a; P[k] = b; return P; }), N); };
  for (const f of r.faces) if ((f.face === "floor") === floor) flat(f.i, f.at, f.j, f.k, f.rect, f.side ? -1 : 1); if (floor) return [rows, index];
  for (const b of r.boxes) if (b.kind !== "rail") { flat(0, b.x0, 1, 2, [b.y0, b.y1, b.z0, b.z1], -1); flat(0, b.x1, 1, 2, [b.y0, b.y1, b.z0, b.z1], 1); flat(1, b.y0, 0, 2, [b.x0, b.x1, b.z0, b.z1], -1); flat(1, b.y1, 0, 2, [b.x0, b.x1, b.z0, b.z1], 1); flat(2, b.z1, 0, 1, [b.x0, b.x1, b.y0, b.y1], 1); flat(2, b.z0, 0, 1, [b.x0, b.x1, b.y0, b.y1], -1); }
  for (const d of r.doors) if (d.a === r) { const o = d.b, x = d.axis === "x", [from, to] = r[`${d.axis}0`] < o[`${d.axis}0`] ? [r[`${d.axis}1`], o[`${d.axis}0`]] : [o[`${d.axis}1`], r[`${d.axis}0`]], a = d.c - d.w / 2, b = d.c + d.w / 2, i = x ? 1 : 0, j = x ? 0 : 1; flat(i, a, j, 2, [from, to, d.z, d.z + d.h], 1); flat(i, b, j, 2, [from, to, d.z, d.z + d.h], -1); flat(2, d.z + d.h, j, i, [from, to, a, b], -1); flat(2, d.z, j, i, [from, to, a, b], 1); }
  return [rows, index];
 }
 function edges(r) {
  const c = hex(r.color), out = [], long = (a, b, col, halo = 0.07, core = 0.007) => { const l = Math.hypot(...a.map((x, i) => x - b[i])), n = Math.max(1, Math.ceil(l / 5)); if (l > 1e-6) out.push({ pts: Array.from({ length: n + 1 }, (_, i) => a.map((x, k) => x + ((b[k] - x) * i) / n)), col, halo, core }); };
  const l = [[r.x0, r.x1], [r.y0, r.y1], [r.z0, r.z1]], names = [["west", "east"], ["south", "north"], ["floor", "ceiling"]], FREE = { west: [1, 2], east: [1, 2], south: [0, 2], north: [0, 2], floor: [0, 1], ceiling: [0, 1] };
  for (let i = 0; i < 3; i++) for (const s of [0, 1]) for (const t of [0, 1]) { // the edge along the axis i
   const j = (i + 1) % 3, k = (i + 2) % 3, f = names[j][s], g = names[k][t]; if (r.open.includes(f) && r.open.includes(g)) continue; let parts = [[l[i][0], l[i][1]]];
   for (const [face, other, side] of [[f, k, t], [g, j, s]]) for (const h of r.holes[face] ?? []) { const q = FREE[face].indexOf(i), o = 1 - q, [a, b] = [h[2 * q], h[2 * q + 1]], v = l[other][side]; if (h[2 * o] > v + 1e-6 || h[2 * o + 1] < v - 1e-6) continue; parts = parts.flatMap(([p, e]) => [[p, Math.min(e, a)], [Math.max(p, b), e]].filter(([x, y]) => y - x > 1e-6)); }
   for (const [p, e] of parts) { const A = [0, 0, 0], B = [0, 0, 0]; A[i] = p; B[i] = e; A[j] = B[j] = l[j][s]; A[k] = B[k] = l[k][t]; const dim = r.open.includes(f) || r.open.includes(g) ? 0.35 : 0.62; long(A, B, dimmed(c, dim)); }
  }
  for (const d of r.doors) { const o = d.a === r ? d.b : d.a, side = r[`${d.axis}0`] > d.at ? r[`${d.axis}0`] : r[`${d.axis}1`], col = hex(d.color ?? o.color), P = (u, z) => (d.axis === "x" ? [side, u, z] : [u, side, z]), a = d.c - d.w / 2, b = d.c + d.w / 2; out.push({ pts: [P(a, d.z), P(a, d.z + d.h), P(b, d.z + d.h), P(b, d.z)], col: dimmed(col, d.a === r ? 0.9 : 0.4), halo: 0.10, core: 0.010 }); }
  for (const b of r.boxes) {
   const col = b.color ? hex(b.color) : c, ring = (z, a) => out.push({ pts: [[b.x0, b.y0, z], [b.x1, b.y0, z], [b.x1, b.y1, z], [b.x0, b.y1, z]], closed: true, col: dimmed(col, a), halo: 0.04, core: 0.005 });
   if (b.kind === "step") { const t = b.tread, z = b.z1 + 0.002; out.push({ pts: [[t[0], t[2], z], [t[1], t[2], z], [t[1], t[3], z], [t[0], t[3], z]], closed: true, col: dimmed(col, 0.34), halo: 0.03, core: 0.004 }); }
   else if (b.kind === "rail") { const n = Math.max(1, Math.round(Math.max(b.x1 - b.x0, b.y1 - b.y0) / 1.4)); out.push({ pts: [[b.x0, b.y0, b.z1], [b.x1, b.y1, b.z1]], col: dimmed(col, 0.7), halo: 0.05, core: 0.007 }); for (let i = 0; i <= n; i++) { const x = b.x0 + ((b.x1 - b.x0) * i) / n, y = b.y0 + ((b.y1 - b.y0) * i) / n; out.push({ pts: [[x, y, b.z0], [x, y, b.z1]], col: dimmed(col, 0.3), halo: 0.02, core: 0.004 }); } }
   else { ring(b.z0, 0.45); ring(b.z1, 0.6); for (const x of [b.x0, b.x1]) for (const y of [b.y0, b.y1]) out.push({ pts: [[x, y, b.z0], [x, y, b.z1]], col: dimmed(col, 0.5), halo: 0.04, core: 0.005 }); }
  }
  return out;
 }
 // light on the floor below things, and what falls through a door onto the floor and the wall opposite
 const pool = (x, y, z, [a, b], col, out) => { const k = out.rows.length / 10; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.rows.push(x + u * a, y + v * b, z, u, v, 0, ...col); out.index.push(k, k + 1, k + 2, k, k + 2, k + 3); };
 function spill(d, col, out) {
  const a = d.a, x = d.axis === "x", s = a[`${d.axis}0`] > d.at ? 1 : -1, from = s > 0 ? a[`${d.axis}0`] : a[`${d.axis}1`], deep = s > 0 ? a[`${d.axis}1`] - from : from - a[`${d.axis}0`], len = Math.min(deep, 5.5), w = d.w / 2, W2 = w * 1.4 + len * 0.42, P = (u, v, z) => (x ? [from + s * v, u, z] : [u, from + s * v, z]), o = x ? "y" : "x", quad = (c4) => { const k = out.rows.length / 10; for (const [p, uv] of c4) out.rows.push(...p, ...uv, 1, ...col); out.index.push(k, k + 1, k + 2, k, k + 2, k + 3); }, n = 6;
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, h = (t) => w * 1.4 + (W2 - w * 1.4) * t, q = (t, e) => { const u = d.c + e * h(t), c = Math.max(a[`${o}0`], Math.min(a[`${o}1`], u)); return [P(c, len * t, d.z + 0.004), [(c - d.c) / h(t), (t * len) / 5.5]]; }; quad([q(t0, -1), q(t0, 1), q(t1, 1), q(t1, -1)]); }
  if (deep <= 5.5) { const face = x ? (s > 0 ? "east" : "west") : s > 0 ? "north" : "south", z1 = Math.min(a.z1, d.z + d.h * 1.25), t0 = 0.35; for (const [p, q, u, v] of without([Math.max(a[`${o}0`], d.c - W2), Math.min(a[`${o}1`], d.c + W2), d.z, z1], a.holes[face] ?? [])) quad([[p, u], [q, u], [q, v], [p, v]].map(([g, z]) => [P(g, deep - 0.004, z), [(g - d.c) / W2, t0 + (0.65 * (z - d.z)) / (z1 - d.z)]])); }
 }
 function load(d, stay = false) { // stay: the visitor keeps the place in the room, if there is one of that name
  const was = stay && hands ? H.inside(hands.me.p) : null, at = was && [(hands.me.p[0] - was.x0) / (was.x1 - was.x0), (hands.me.p[1] - was.y0) / (was.y1 - was.y0), hands.me.p[2] - was.z0];
  for (const r of rooms) { r.wall.free(); r.floor.free(); r.shell.free(); r.edge.free(); r.both?.free(); r.things.forEach((t) => t.item.free()); } signs?.free(); boarded = null; H = build(d); rooms = H.rooms;
  rooms.forEach((r, id) => {
   const long = r.x1 - r.x0 > r.y1 - r.y0 ? 0 : 1, size = [r.x1 - r.x0, r.y1 - r.y0], mid = [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, r.z0 + Math.min(2.2, 0.6 * (r.z1 - r.z0))], half = Math.max(0, (Math.max(...size) - Math.min(...size)) / 2), A = [...mid], B = [...mid]; A[long] -= half; B[long] += half;
   r.wall = G.walls(...walls(r)); r.floor = G.walls(...walls(r, true)); { const [a, i] = walls(r), [b, j] = walls(r, true), k = a.length / 6; r.shell = G.walls([...a, ...b], [...i, ...j.map((x) => x + k)]); } r.light = { hue: hex(r.color), la: A, lb: B, power: r.data.light ?? Math.min(3.2, 0.7 + 0.26 * Math.min(...size)) }; r.floor.tiles = r.shell.tiles = r.data.tiles ?? 1; r.edge = G.lines(edges(r)); r.both = null; r.things = []; r.pools = { rows: [], index: [] }; r.number = id + 1; r.glow = hex(r.color); });
  for (const r of rooms) r.all = { glass: { rows: [], index: [] }, lines: new Map(), points: [] }; // all of a room goes to the picture in a few pieces
  for (const o of H.objects) {
   const f = KINDS[o.kind]; if (!f) continue; const made = f(o, d.curves?.[o.curve]), r = o.in, g = o.size ?? 1, P = (p) => [o.position[0] + g * p[0], o.position[1] + g * p[1], o.position[2] + g * p[2]]; o.made = made; o.put = P;
   for (const [rows, index] of made.glass ?? []) { const all = r.all.glass, k = all.rows.length / 10; for (let i = 0; i < rows.length; i += 10) all.rows.push(...P([rows[i], rows[i + 1], rows[i + 2]]), rows[i + 3], rows[i + 4], rows[i + 5], rows[i + 6], rows[i + 7], rows[i + 8], rows[i + 9]); for (const i of index) all.index.push(i + k); }
   strokes(r, made.lines ?? [], 0, P, g); strokes(r, made.running ?? [], 0.35, P, g); for (const q of made.points ?? []) r.all.points.push({ ...q, at: P(q.at), size: g * (q.size ?? 0.06) });
   for (const q of made.pools ?? []) { const [a, b] = Array.isArray(q.r) ? q.r : [q.r, q.r]; pool(o.position[0] + g * q.at[0], o.position[1] + g * q.at[1], q.at[2] === null ? r.z0 + 0.005 : o.position[2] + g * q.at[2] + 0.005, [a * g, b * g], q.col, r.pools); }
   if (made.glow && o.kind !== "pillar" && r.id !== "gallery") { r.glow = made.glow; if (r.id !== "hall") r.light.hue = made.glow; }
  }
  for (const r of rooms) { Object.assign(r.wall, r.light); Object.assign(r.floor, r.light); Object.assign(r.shell, r.light); }
  for (const l of d.lines ?? []) strokes(H.room.get(l.room), [{ pts: fine(l.points), col: dimmed(hex(l.color), l.strength ?? 0.7), halo: Math.max(0.05, 9 * (l.width ?? 0.007)), core: l.width ?? 0.007 }], l.run ?? 0, (p) => p, 1);
  for (const q of H.doors) { spill(q, dimmed(q.b.glow, q.b.open.length ? 0.35 : 0.62), q.a.pools); const c = dimmed(q.b.glow, 0.75), P = (u, z) => (q.axis === "x" ? [q.at, u, z] : [u, q.at, z]), n = q.axis === "x" ? [1, 0, 0] : [0, 1, 0], a = q.c - q.w / 2, b = q.c + q.w / 2, all = q.a.all.glass, k = all.rows.length / 10; for (const [u, z] of [[a, q.z], [b, q.z], [b, q.z + q.h], [a, q.z + q.h]]) all.rows.push(...P(u, z), ...n, ...c); all.index.push(k, k + 1, k + 2, k, k + 2, k + 3); } // (and a veil of light in the door)
  for (const r of rooms) { const { glass: g, lines, points } = r.all, put = (item, run = 0) => { item.run = run; r.things.push({ item, dim: 1 }); }, rest = lines.get(0); if (r.pools.index.length) put(G.pools(r.pools.rows, r.pools.index)); if (g.index.length) put(G.glass(g.rows, g.index)); for (const [run, list] of lines) put(G.lines(list), run); if (points.length) put(G.points(points)); if (rest) r.both = G.lines([...edges(r), ...rest]); r.few = rest ? [{ item: r.both, dim: 1 }, ...r.things.filter((t) => t.item.kind !== "line" || t.item.run)] : [{ item: r.edge, dim: 1 }, ...r.things]; r.all = null; }
  letters(); if (hands) { hands.world = H.world; const r = at && (H.room.get(was.id) ?? H.room.get("gallery")); if (r) hands.shift([r.x0 + at[0] * (r.x1 - r.x0), r.y0 + at[1] * (r.y1 - r.y0), r.z0 + at[2] + 0.05]); else hands.stand(H.start.p, H.start.yaw, 0); where = null; } fit(); plan();
 }
 const strokes = (r, list, run, P, g) => { if (!list.length) return; const to = r.all.lines.get(run) ?? []; for (const l of list) to.push({ ...l, pts: l.pts.map(P), halo: g * (l.halo ?? 0.05), core: g * (l.core ?? 0.006) }); r.all.lines.set(run, to); };
 const fine = (pts) => pts.flatMap((p, i) => { if (!i) return [p]; const a = pts[i - 1], l = Math.hypot(...p.map((x, k) => x - a[k])), n = Math.max(1, Math.ceil(l / 4)); return Array.from({ length: n }, (_, k) => a.map((x, m) => x + ((p[m] - x) * (k + 1)) / n)); });
 const SUB = "₀₁₂₃₄₅₆₇₈₉ₚ", SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁽ʳ⁾", low = (c) => (SUB.includes(c) ? ["0123456789p"[SUB.indexOf(c)], 16] : SUP.includes(c) ? ["0123456789−(r)"[SUP.indexOf(c)], -34] : null);
 function letters() { // one cell for each name; a small letter below stands for ₀ ₁ ... ₚ
  names = [...new Set([...H.doors, ...H.objects].map((d) => d.title).concat(H.doc.names ?? []).filter(Boolean))].slice(0, 64);  const sheet = document.createElement("canvas"); sheet.width = 1024; sheet.height = 2048; const c = sheet.getContext("2d"); c.fillStyle = "#000"; c.fillRect(0, 0, 1024, 2048); c.textBaseline = "alphabetic"; const font = FONT;
  const write = (t, x, y, run) => { let u = x; for (const ch of t) { const s = low(ch); c.font = s ? `54px ${font}` : `88px ${font}`; if (run) c.fillText(s ? s[0] : ch, u, y + (s ? s[1] : 0)); u += c.measureText(s ? s[0] : ch).width + (s ? 0 : 1); } return u - x; };
  names.forEach((t, i) => { const X = (i % 4) * 256, Y = Math.floor(i / 4) * 128, w = write(t, 0, 0), g = Math.min(1, 236 / w), x = -w / 2, y = 26 ; c.save(); c.beginPath(); c.rect(X, Y, 256, 128); c.clip(); c.translate(X + 128, Y + 64); c.scale(g, g); c.globalCompositeOperation = "lighter"; c.fillStyle = "#00f"; c.shadowColor = "#00f"; c.shadowBlur = 16; write(t, x, y, true); c.shadowBlur = 0; c.fillStyle = "#ff0"; write(t, x, y, true); c.restore(); });
  G.letters(sheet); const list = [], far = (d, r) => { const m = [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, r.open.includes("ceiling") ? 1 : r.z1], i = d.axis === "x" ? 0 : 1; if (!i && !r.open.length) m[0] = d.at < m[0] ? r.x1 : r.x0; return m; }; // (in the glass house: at the wall opposite the door)
  for (const d of H.doors) if (d.title) { // a sign hangs before its door; in a narrow place over the way, a little to the door's side; so none hides another
   const into = d.b, a = d.a, x = d.axis === "x", s = a[`${d.axis}0`] > d.at ? 1 : -1, deep = a[`${d.axis}1`] - a[`${d.axis}0`], narrow = deep < 5, o = narrow ? 0.27 * deep : 0.6, size = Math.max(narrow ? 0.40 : 0.5, 0.2 * d.h), z = Math.min(d.z + d.h + 0.25 + size / 2, a.z1 - 0.3), at = x ? [d.at + s * o, d.c, z] : [d.c, d.at + s * o, z];
   list.push({ at, over: far(d, into), col: dimmed(mix(hex(d.color ?? into.color), [1, 1, 1], 0.35), 1), cell: names.indexOf(d.title), size, far: narrow ? 27 : 60 }); }
  for (const o of H.objects) if (o.title) { const p = o.position, h = Math.min(p[2] + (o.height ?? 0) + 0.42, o.in.z1 - 0.4); list.push({ at: [p[0], p[1], h], col: dimmed(mix(hex(o.color ?? o.in.color), [1, 1, 1], 0.35), 1), cell: names.indexOf(o.title), size: 0.5, far: -40 }); } // (not in the glass house)
  signs = G.signs(list);
 }

 const gap = (r, p) => Math.hypot(Math.max(r.x0 - p[0], 0, p[0] - r.x1), Math.max(r.y0 - p[1], 0, p[1] - r.y1));
 // - which rooms are seen: through the doors, with the part of the picture that is left
 function look(c, vr = null) {
  const out = new Set(), here = H.inside(c.eye), w = vr ? 2000 : stage.clientWidth, h = vr ? 2000 : stage.clientHeight; if (!here || (vr ? vr.fly : glass > 0 || hands.state.mode !== "walk")) return new Set(rooms);
  const spot = (p) => { const v = p.map((x, i) => x - c.eye[i]), k = -(v[0] * c.d[0] + v[1] * c.d[1] + v[2] * c.d[2]); return [c.x + (c.focus * (v[0] * c.r[0] + v[1] * c.r[1] + v[2] * c.r[2])) / Math.max(k, 1e-3), c.y - (c.focus * (v[0] * c.u[0] + v[1] * c.u[1] + v[2] * c.u[2])) / Math.max(k, 1e-3), k]; };
  (function go(r, view, path) { out.add(r);
   for (const q of rooms) if (q !== r && q.wells && r.boxes.some((b) => b.kind === "step") && !path.has(q) && r.z1 <= q.z0) go(q, view, new Set([...path, r])); // (up a well)
   if (r.wells) for (const q of rooms) if (q.z1 <= r.z0 && !path.has(q) && q.holes.ceiling) go(q, view, new Set([...path, r]));
   for (const d of r.doors) { const o = d.a === r ? d.b : d.a; if (path.has(o)) continue; const near = Math.abs((d.axis === "x" ? c.eye[0] : c.eye[1]) - d.at) < 0.6 && Math.abs((d.axis === "x" ? c.eye[1] : c.eye[0]) - d.c) < d.w; let box = view;
    if (!near) { const P = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([s, t]) => { const u = d.c + (s * d.w) / 2, z = d.z + t * d.h; return spot(d.axis === "x" ? [d.at, u, z] : [u, d.at, z]); }), front = P.filter((p) => p[2] > 0.05); if (!front.length) continue; box = front.length < 4 ? view : [Math.max(view[0], Math.min(...P.map((p) => p[0]))), Math.min(view[1], Math.max(...P.map((p) => p[0]))), Math.max(view[2], Math.min(...P.map((p) => p[1]))), Math.min(view[3], Math.max(...P.map((p) => p[1])))]; if (box[0] >= box[1] || box[2] >= box[3]) continue; }
    go(o, box, new Set([...path, r])); }
  })(here, [0, w, 0, h], new Set()); return out;
 }

 // - the lens and the view from above
 const over = { az: -90, el: 58, dist: 90, to: [0, 0, 0] };
 function fit() { // upright the gallery runs up the picture, else to the right
  const w = stage.clientWidth, h = stage.clientHeight, [x0, x1, y0, y1] = H.all, f = focusOf(1), e = (over.el * Math.PI) / 180, wide = w > h, [a, b] = wide ? [y1 - y0, x1 - x0] : [x1 - x0, y1 - y0]; over.az = wide ? 0 : -90; over.to = [(x0 + x1) / 2, (y0 + y1) / 2 - (wide ? 0 : 0.03 * b), 0]; over.dist = Math.max((a * f) / (0.92 * w), (b * Math.sin(e) * f) / (0.86 * h)) + 0.3 * b * Math.cos(e); }
 const focusOf = (g) => { const w = stage.clientWidth, h = stage.clientHeight, wide = w / h, up = wide < 1 ? 82 : 62; return (h / 2 / Math.tan((up * Math.PI) / 360)) * (1 - g) + g * (Math.max(w, h) / 2 / Math.tan(0.42)); };
 const lens = () => ({ x: stage.clientWidth / 2, y: stage.clientHeight / 2, focus: focusOf(glass) });
 function size() { W = stage.clientWidth; Hh = stage.clientHeight; G.size(W, Hh, dpr); if (H) fit(); plan(); }

 // - the small plan: north is up; a tap goes there
 const map = $("plan"), mc = map.getContext("2d"); let mapped = null, base = null;
 function plan() { if (!H) return; const [x0, x1, y0, y1] = H.all, w = map.clientWidth, h = map.clientHeight, q = Math.min(3, devicePixelRatio || 1); if (!w) return; map.width = w * q; map.height = h * q; const k = Math.min((w - 6) / (x1 - x0), (h - 6) / (y1 - y0)), X = (x) => w / 2 + (x - (x0 + x1) / 2) * k, Y = (y) => h / 2 - (y - (y0 + y1) / 2) * k; mapped = { k, X, Y, q, back: (u, v) => [(u - w / 2) / k + (x0 + x1) / 2, (h / 2 - v) / k + (y0 + y1) / 2] };
  base = document.createElement("canvas"); base.width = map.width; base.height = map.height; const c = base.getContext("2d"); c.scale(q, q); c.lineWidth = 0.8; for (const r of [...rooms].sort((a, b) => a.z0 - b.z0)) { if (r.z0 !== 0 && r.id !== "") { c.setLineDash([2, 2]); } else c.setLineDash([]); c.strokeStyle = r.color; c.globalAlpha = r.z0 ? 0.55 : 0.9; c.strokeRect(X(r.x0), Y(r.y1), (r.x1 - r.x0) * k, (r.y1 - r.y0) * k); if (!r.z0) { c.globalAlpha = 0.16; c.fillStyle = r.color; c.fillRect(X(r.x0), Y(r.y1), (r.x1 - r.x0) * k, (r.y1 - r.y0) * k); } } }
 function arrow(c) { if (!mapped) return; const { q, X, Y } = mapped; mc.setTransform(1, 0, 0, 1, 0, 0); mc.clearRect(0, 0, map.width, map.height); mc.drawImage(base, 0, 0); mc.setTransform(q, 0, 0, q, X(hands.me.p[0]) * q, Y(hands.me.p[1]) * q); mc.rotate(c.yaw); mc.fillStyle = "#fff"; mc.beginPath(); mc.moveTo(0, -7); mc.lineTo(4, 5); mc.lineTo(0, 2.4); mc.lineTo(-4, 5); mc.fill(); }
 map.addEventListener("click", (e) => { const b = map.getBoundingClientRect(), [x, y] = mapped.back(e.clientX - b.left, e.clientY - b.top); let best = null, far = Infinity; for (const r of rooms) { const d = Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.y0 - y, 0, y - r.y1)) + (r.z0 ? 0.01 : 0); if (d < far) { far = d; best = r; } } if (best) visit(best.id, best.id === "gallery" || best.open.includes("ceiling") ? [x, y] : null); });
 function visit(id, at = null) { // a step inside the door, looking in
  const r = H.room.get(id), d = r.doors.find((q) => q.b === r) ?? r.doors[0], [mx, my] = [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2]; let p = at ? [Math.max(r.x0 + 0.5, Math.min(r.x1 - 0.5, at[0])), Math.max(r.y0 + 0.5, Math.min(r.y1 - 0.5, at[1]))] : d ? (d.axis === "x" ? [d.at + Math.sign(mx - d.at) * 0.7, d.c] : [d.c, d.at + Math.sign(my - d.at) * 0.7]) : [mx, my], yaw = at ? hands.me.yaw : Math.atan2(mx - p[0], my - p[1]); hands.stand([...p, d && !at ? d.z : r.z0], yaw, 900); }

 // - a tap: a door is walked through, a wall behind a door too
 function tapped(hit, x, y) {
  if (on.tapped?.(hit, x, y)) return true; if (!hit || hands.state.mode !== "walk") return false; const here = H.inside(hands.me.p), there = hit.solid.room ?? H.inside(hit.at); if (hit.up && !hit.solid.sill) return false;
  const d = H.doors.map((q) => ({ q, far: Math.hypot((q.axis === "x" ? hit.at[0] : hit.at[1]) - q.at, Math.max(0, Math.abs((q.axis === "x" ? hit.at[1] : hit.at[0]) - q.c) - q.w / 2), Math.max(0, hit.at[2] - q.z - q.h - 0.7)) })).filter((q) => q.far < 0.5 && (q.q.a === here || q.q.b === here)).sort((a, b) => a.far - b.far)[0]?.q;
  const to = d ? (d.a === here ? d.b : d.a) : there && there !== here ? there : null; if (!to) return false; const e = d ?? to.doors.find((q) => q.b === to) ?? to.doors[0]; if (!e) return false; const s = (to[`${e.axis}0`] + to[`${e.axis}1`]) / 2 > e.at ? 1 : -1, p = e.axis === "x" ? [e.at + s * 1.1, e.c] : [e.c, e.at + s * 1.1], z = support(H.world, ...p, e.z + 0.3); return hands.go([...p, z]);
 }

 load(doc);
 hands = walk(stage, { world: H.world, start: H.start, over, lens, tapped, pad: on.pad, deaf: () => !!document.querySelector("dialog[open]"), hand: () => on.hand?.(), mode: (m) => { on.mode?.(m); } });
 const stick = $("stick"), knob = stick?.firstElementChild;
 // what is to be drawn for an eye: vr: { plain, fly } for a headset (there the lens is wide, and what is far stays plain)
 function scene(c, vr = null) {
  const cam = vr ? { ...c, x: 1000, y: 1000, focus: 560 } : c, things = [], own = H.inside(c.eye), near = own && c.eye[2] > own.z0 ? [own, ...(vr ? [] : own.doors.map((d) => (d.a === own ? d.b : d.a)).filter((r) => r.z0 === own.z0).sort((a, b) => gap(a, c.eye) - gap(b, c.eye)).slice(0, 2))] : []; seen = look(cam, vr);
  for (const r of seen) { const far = vr && gap(r, c.eye) > (vr.plain ? 14 : 22); if (near.includes(r)) things.push({ item: r.wall, dim: 1 }, { item: r.floor, dim: 1, mirror: r.number }); else things.push({ item: r.shell, dim: 1 }); if (!far) things.push(...(vr ? r.few : [{ item: r.edge, dim: 1 - 0.25 * glass }, ...r.things])); } things.push({ item: signs, dim: 1 }); const carried = on.more?.(c, performance.now(), vr && api.vr) ?? []; things.push(...carried.filter((t) => !t.only)); if (vr && own) { hang(own); if (board) things.push({ item: board, dim: 1 }); }
  return { things, how: { mirrors: vr?.plain ? [] : near.filter((r) => seen.has(r)).map((r) => ({ id: r.number, z: r.z0, things: [...r.few, ...carried.filter((t) => t.room === r.id)] })), live: still.matches ? 0 : 1, fog: glass ? 500 * glass + 14 : 14, thin: 0.028, glass } };
 }
 // the formulas of the room as a sign in the room: only in a headset, where the page itself is not seen
 function hang(r) {
  if (boarded === r) return; boarded = r; board?.free(); board = null; const b = r.data.board, text = b && on.text?.(r.id, H); if (!text?.length) return; const sheet = document.createElement("canvas"); sheet.width = 1024; sheet.height = 256; const c = sheet.getContext("2d"), rows = text.length, size = rows > 1 ? 74 : 92; c.fillStyle = "#000"; c.fillRect(0, 0, 1024, 256); c.textBaseline = "alphabetic";
  text.forEach((runs, i) => { const width = (paint, x) => { for (const [t, level, slant] of runs) { c.font = `${slant ? "italic " : ""}${level ? 0.66 * size : size}px ${FONT}`; if (paint) c.fillText(t, x, 0 - level * 0.36 * size); x += c.measureText(t).width; } return x; }, w = width(false, 0), k = Math.min(1, 980 / w); c.save(); c.translate(512 - (w * k) / 2, rows > 1 ? 92 + 112 * i : 155); c.scale(k, k); c.globalCompositeOperation = "lighter"; c.shadowColor = c.fillStyle = "#00f"; c.shadowBlur = 14; width(true, 0); c.shadowBlur = 0; c.fillStyle = "#ff0"; width(true, 0); c.restore(); });
  const [x, y, z] = b.at, W2 = b.width / 2, h = b.width / 8, e = { south: [1, 0], north: [-1, 0], west: [0, -1], east: [0, 1] }[b.facing]; board = G.board([[-1, -1, 0, 1], [1, -1, 1, 1], [1, 1, 1, 0], [-1, 1, 0, 0]].flatMap(([s, t, u, v]) => [x + s * W2 * e[0], y + s * W2 * e[1], z + t * h, u, v]), sheet);
 }
 // (away: in a headset the page's own picture rests)
 function draw(now) {
  requestAnimationFrame(draw); if (document.hidden || away) { was = 0; return; } const dt = was ? now - was : 16; was = now; hands.frame(now); glass = hands.state.glass; if (stage.clientWidth !== W || stage.clientHeight !== Hh) size();
  slow = 0.95 * slow + 0.05 * dt; if (slow > 26 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); slow = 16; size(); }
  const c = hands.camera(), s = hands.state.stick, { things, how } = scene(c); G.draw(c, things, { ...how, time: now / 1000, dpr, far: 700 }); arrow(c); const at = H.inside(hands.me.p); if (at && at.id !== where) { where = at.id; on.room?.(where, H); } 
  if (stick) { stick.hidden = !s?.on; if (s?.on) { stick.style.transform = `translate(${s.at[0]}px,${s.at[1]}px)`; knob.style.transform = `translate(${s.to[0] - s.at[0]}px,${s.to[1] - s.at[1]}px)`; } }
 }
 new ResizeObserver(size).observe(stage); size(); requestAnimationFrame(draw); G.lose(() => { $("nothing").hidden = false; });
 const api = { G, house: () => H, get hands() { return hands; }, scene, signs: (list) => G.signs(list.map((s) => ({ far: 30, size: 0.4, ...s, cell: names.indexOf(s.title) }))), changed(on_) { away = on_; const me = hands.me; if (on_) { if (hands.state.mode === "glass") hands.leave(); if (hands.state.mode === "fly") hands.mode("walk"); hands.shift(me.p); glass = 0; } else { boarded = null; board?.free(); board = null; hands.shift(me.p); size(); } } };
 return { load, hands, api, visit, again() { where = null; boarded = null; }, get house() { return H; }, get seen() { return [...seen].map((r) => r.id); }, get dpr() { return dpr; } };
}
