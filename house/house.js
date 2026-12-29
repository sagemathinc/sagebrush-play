// A house as plain data (house.md beside this file says how it is written) -> what one can walk in and what can be drawn. For any house: nothing here knows what stands in it.
import { index } from "./walk.js";
export const WALL = 0.1, SLAB = 0.2, RISE = 0.2;
const FACES = { west: [0, 0, 1, 2], east: [0, 1, 1, 2], south: [1, 0, 0, 2], north: [1, 1, 0, 2], floor: [2, 0, 0, 1], ceiling: [2, 1, 0, 1] }; // axis, side, the two others
// a rectangle without some others, as rectangles
export function without([a0, a1, b0, b1], holes) {
 const cut = holes.map(([p, q, r, s]) => [Math.max(a0, p), Math.min(a1, q), Math.max(b0, r), Math.min(b1, s)]).filter(([p, q, r, s]) => q - p > 1e-9 && s - r > 1e-9), A = [...new Set([a0, a1, ...cut.flatMap((h) => [h[0], h[1]])])].sort((x, y) => x - y), out = [];
 for (let i = 0; i + 1 < A.length; i++) { const m = (A[i] + A[i + 1]) / 2, over = cut.filter((h) => h[0] < m && m < h[1]).sort((x, y) => x[2] - y[2]); let b = b0; for (const h of over) { if (h[2] > b + 1e-9) out.push([A[i], A[i + 1], b, h[2]]); b = Math.max(b, h[3]); } if (b < b1 - 1e-9) out.push([A[i], A[i + 1], b, b1]); }
 return out;
}
const solid = ([x0, x1, y0, y1, z0, z1], more) => ({ x0, x1, y0, y1, z0, z1, ...more });

export function build(doc) {
 if (doc.format !== "sagebrush-house" || doc.version !== 1) throw new Error("not a house");
 const rooms = doc.rooms.map((r) => ({ ...solid(r.box), id: r.id, title: r.title ?? "", color: r.color ?? "#b9b4e8", open: r.open ?? [], holes: {}, doors: [], faces: [], boxes: [], data: r })), room = new Map(rooms.map((r) => [r.id, r])), solids = [], get = (id) => { const r = room.get(id); if (!r) throw new Error(`no room ${id}`); return r; };
 const hole = (r, face, h) => (r.holes[face] ??= []).push(h);
 const doors = (doc.doors ?? []).map((d) => {
  const [a, b] = d.rooms.map(get), [x, y, z] = d.at, w = d.width ?? 1.2, h = d.height ?? 2.4, axis = a.x1 <= b.x0 || b.x1 <= a.x0 ? "x" : "y", [lo, hi] = a[`${axis}0`] < b[`${axis}0`] ? [a, b] : [b, a], c = axis === "x" ? y : x, from = lo[`${axis}1`], to = hi[`${axis}0`];
  const out = { id: d.id, a, b, axis, c, at: (from + to) / 2, w, h, z, title: d.title ?? null, color: d.color ?? null, sign: d.sign ?? null, data: d }; hole(lo, axis === "x" ? "east" : "north", [c - w / 2, c + w / 2, z, z + h]); hole(hi, axis === "x" ? "west" : "south", [c - w / 2, c + w / 2, z, z + h]);
  solids.push(axis === "x" ? solid([from, to, c - w / 2, c + w / 2, z - SLAB, z], { sill: true }) : solid([c - w / 2, c + w / 2, from, to, z - SLAB, z], { sill: true })); a.doors.push(out); b.doors.push(out); return out;
 });
 for (const s of doc.stairs ?? []) { // from the foot to the head; two rooms: from the lower through its ceiling into the upper
  const low = get(s.rooms[0]), high = get(s.rooms.at(-1)), [x0, y0, z0] = s.from, [x1, y1, z1] = s.to, w = (s.width ?? 1.5) / 2, n = Math.ceil((z1 - z0) / RISE - 1e-9), along = Math.abs(x1 - x0) > Math.abs(y1 - y0), rise = (z1 - z0) / n;
  const span = (a, b) => (along ? [Math.min(x0 + (x1 - x0) * a, x0 + (x1 - x0) * b), Math.max(x0 + (x1 - x0) * a, x0 + (x1 - x0) * b), y0 - w, y0 + w] : [x0 - w, x0 + w, Math.min(y0 + (y1 - y0) * a, y0 + (y1 - y0) * b), Math.max(y0 + (y1 - y0) * a, y0 + (y1 - y0) * b)]);
  const through = low !== high, count = through ? n - 1 : n; for (let i = 0; i < count; i++) low.boxes.push(solid([...span(i / n, 1), z0 + i * rise, z0 + (i + 1) * rise], { kind: "step", tread: span(i / n, (i + 1) / n) }));
  if (through) { hole(low, "ceiling", span(0, 1)); hole(high, "floor", span(0, 1)); high.wells = [...(high.wells ?? []), span(0, 1)]; }
 }
 for (const b of doc.blocks ?? []) get(b.room).boxes.push(solid(b.box, { kind: b.kind ?? "block", color: b.color ?? null }));
 for (const n of doc.nodes ?? []) if (n.footprint && n.position[2] < get(n.room).z0 + 1.8) { const w = n.footprint, [x, y, z] = n.position; solids.push(solid([x - w, x + w, y - w, y + w, z, z + (n.height ?? 2)], { room: get(n.room), thing: n.id })); } // (one doesn't walk through it)
 for (const r of rooms) {
  const l = [[r.x0, r.x1], [r.y0, r.y1], [r.z0, r.z1]];
  for (const [face, [i, side, j, k]] of Object.entries(FACES)) { if (r.open.includes(face)) continue;
   const at = l[i][side], thick = face === "floor" ? SLAB : WALL;
   for (const rect of without([...l[j], ...l[k]], r.holes[face] ?? [])) { r.faces.push({ face, at, i, side, j, k, rect }); const b = [0, 0, 0, 0, 0, 0]; b[2 * i] = side ? at : at - thick; b[2 * i + 1] = side ? at + thick : at; b[2 * j] = rect[0]; b[2 * j + 1] = rect[1]; b[2 * k] = rect[2]; b[2 * k + 1] = rect[3]; solids.push(solid(b, { roof: face === "ceiling", room: r })); }
  }
  for (const b of r.boxes) solids.push({ ...b, room: r });
 }
 const all = ["x", "y", "z"].flatMap((c) => [Math.min(...rooms.map((r) => r[`${c}0`])), Math.max(...rooms.map((r) => r[`${c}1`]))]);
 if (doc.ground) { const [x0, x1, y0, y1] = all, m = doc.ground.margin ?? 40, z = doc.ground.z ?? 0; for (const q of without([x0 - m, x1 + m, y0 - m, y1 + m], rooms.filter((r) => !r.open.includes("floor") && r.z0 <= z + 1e-9 && r.z1 > z - SLAB - 0.05).map((r) => [r.x0 - WALL, r.x1 + WALL, r.y0 - WALL, r.y1 + WALL]))) solids.push(solid([...q, all[4] - 1, z - 0.02], { ground: true })); }
 const inside = ([x, y, z]) => rooms.find((r) => x > r.x0 - WALL && x < r.x1 + WALL && y > r.y0 - WALL && y < r.y1 + WALL && z > r.z0 - 0.21 && z < r.z1 + 0.05) ?? null;
 const objects = (doc.nodes ?? []).map((n) => ({ ...n, in: get(n.room) }));
 return { doc, rooms, room, doors, objects, all, world: index({ solids }), inside, start: { p: doc.start.position, yaw: ((doc.start.facing ?? 0) * Math.PI) / 180 } };
}
