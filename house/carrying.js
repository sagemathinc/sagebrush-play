// Carrying a point of E(Q): taken from its place in the garden it floats before one, and in each room it is what the room makes of it.
import * as M from "./math.js"; import { fibre, image, turns } from "./carry.js"; import { COLOUR } from "./rooms.js";
const TAU = 2 * Math.PI, { min, max, hypot, exp, abs, round, sqrt, ceil } = Math, GOLD = COLOUR.Q, dimmed = (c, a) => [c[0], c[1], c[2], a], pale = GOLD.map((x) => x + (1 - x) * 0.45), half = (x) => x - round(x);
const text = ([n, d]) => (d === 1n ? `${n}` : `${n < 0n ? "-" : ""}\\frac{${n < 0n ? -n : n}}{${d}}`), pair = (P) => (P ? `(${P.map(text).join(",")})` : "O"), long = (P) => (P ? String(P.flat().join("")).length : 1);
export const same = (P, Q) => (!P || !Q ? P === Q : String(P) === String(Q));

// what P is in a room: lines, running lines and lights in metres of the room's thing, and the formulas
export function become(E, o, P) {
 const G = M.law(E), nP = (n) => G.mul(n, P), { made } = o, R = o.size ?? 1;
 if (o.kind === "curve-mod-p") {
  const F = made.field, t = made.torus, place = (Q) => F.place(F.reduce(Q)), [i, j] = place(P), lights = [], lines = []; let k = 1; while ((k * i) % F.m || (k * j) % F.n) k++;
  const [a1, b1] = t.spot([i, j]), da = half(a1), db = half(b1), size = max(0.075, min(0.13, 0.80 / sqrt(F.order))), steps = max(3, ceil(40 * hypot(da, db)));
  if (k > 1) lines.push({ pts: Array.from({ length: k * steps }, (_, q) => t.on((q / steps) * da, (q / steps) * db, 0.012)), closed: true, col: dimmed(GOLD, max(0.22, 0.62 - k / 150)), halo: 0.028, core: 0.003 });
  for (let n = 0; n < k; n++) lights.push({ at: t.on(n * da, n * db, 0.014), col: n === 1 || k === 1 ? pale : GOLD, size: n === 1 || k === 1 ? 2.1 * size : n ? size : 1.5 * size });
  const q = F.reduce(P), im = image(E, F); return { lights, running: lines, order: k, at: [i, j], image: im, words: [`P\\to ${q ? `(${q.join(",")})` : "O"},\\quad\\text{ord}=${k}`, `[E(\\mathbb{F}_{${F.p}}):\\text{im}\\,E(\\mathbb{Q})]=${im.index}`] };
 }
 if (o.kind === "special-fibre") {
  const b = E.bad.find((x) => x[0] === o.p), f = fibre(E, b), s = made.fibre; if (!f) return null; const c = f.at(P).comp, lights = [], running = [], N = f.N, k = turns(f.L, P), back = f.at(nP(k)).j, spot = (comp, j) => s.place(comp, (TAU * j) / N, 0.012), g = f.L.group;
  for (let n = 1; n < k; n++) { const comp = f.n ? M.mod(n * c, f.n) : f.at(nP(n)).comp; running.push({ pts: Array.from({ length: 64 }, (_, q) => spot(comp, (q * N) / 64)), closed: true, col: n === 1 ? pale : GOLD, halo: n === 1 ? 0.16 : 0.09, core: n === 1 ? 0.014 : 0.008 }); } // off the component of O only the component is said
  let m = 1; while ((m * back) % N) m++; const size = max(0.05, min(0.15, 0.9 / sqrt(N))), step = half(back / N) * N; if (m > 1) running.push({ pts: Array.from({ length: 96 }, (_, q) => spot(0, (q * N) / 96)), closed: true, col: dimmed(GOLD, 0.6), halo: 0.06, core: 0.006 });
  for (let n = 0; n < min(m, 300); n++) lights.push({ at: spot(0, n * step), col: k === 1 && n === 1 ? pale : GOLD, size: k === 1 && (n === 1 || m === 1) ? 2.1 * size : n ? size : 1.5 * size });
  const e = f.L.element(P); return { lights, running, comp: c, element: e, first: k, back, words: [k === 1 ? `P\\in E_0(\\mathbb{Q}_{${o.p}}),\\quad\\text{ord}(P\\text{ mod }${o.p})=${m}` : `\\text{min}\\{n\\ge 1:nP\\in E_0(\\mathbb{Q}_{${o.p}})\\}=${k}`, g.length ? `P\\to ${e.length > 1 ? `(${e.join(",")})` : e[0]}\\in ${g.map((n) => `\\mathbb{Z}/${n}`).join("\\times ")}\\cong E(\\mathbb{Q}_{${o.p}})/E_0` : `c_{${o.p}}=1`] };
 }
 if (o.kind === "real-curve" || o.kind === "complex-torus") {
  const A = M.analytic(E), [u, v] = A.log(M.real(P)), lights = [], running = [], finite = E.torsion.some(([x, y]) => same(M.point([x, y]), P)), dv = v / 2, du = half(u); let k = 1; if (finite || !P) while (nP(k)) k++; else k = o.kind === "real-curve" ? 25 : 13;
  if (o.kind === "real-curve") { for (let n = 1; n < k || n === 1; n++) { const at = made.at?.(n * u, (n * v) % 2); if (at) lights.push({ at, col: n === 1 ? pale : dimmed(GOLD, max(0.35, 1 - n / 30)), size: n === 1 ? 0.42 : 0.2 }); } }
  else { const on = (n) => made.on(n * du, n * dv, 0.012); for (let n = 0; n < k || n === 1; n++) lights.push({ at: on(n), col: n === 1 ? pale : dimmed(n ? GOLD : COLOUR.white, max(0.35, 1 - n / 30)), size: n === 1 ? 0.12 : 0.055 }); lights.push({ at: made.plane(du < 0 ? du + 1 : du, dv), col: pale, size: 0.10 }); if (P) running.push({ pts: Array.from({ length: (k - (finite ? 0 : 1)) * 24 + 1 }, (_, q) => on(q / 24)), col: dimmed(GOLD, 0.45), halo: 0.028, core: 0.003 }); }
  return { lights, running, u, oval: v, words: [`\\int_{O}^{P}ω\\approx ${P ? u.toFixed(6) : 0}\\,ω_1${v ? "+\\frac{ω_2}{2}" : ""}\\ (\\text{mod }Λ)`, long(P) < 26 ? `P=${pair(P)}` : ""] };
 }
 return null;
}

export function carrying({ G, S, curve }) { // S: what show() gives; curve(): the curve of the house
 let P, own_ = null, held = false, h = 0, home = null, off = [0, 0, 0], going = false, was = 0, mark = null, at = [0, 0, 0]; const seen = new Map(), gold = G.points([{ at: [0, 0, 0], col: pale, size: 0.055 }, { at: [0, 0, 0], col: GOLD, size: 0.11 }]);
 const forget = () => { for (const v of seen.values()) v.items.forEach((x) => x.free()); seen.clear(); all?.forEach((x) => x.free()); all = null; mark?.free(); mark = null; };
 const what = (r) => { // the room's thing with P in it, made when first seen
  const o = S.house.objects.find((q) => q.room === r.id && ["curve-mod-p", "special-fibre", "real-curve", "complex-torus"].includes(q.kind)); if (!o) return null; if (seen.has(r.id)) return seen.get(r.id);
  const b = become(curve(), o, P), g = o.size ?? 1, items = []; if (b) { if (b.running.length) { const l = G.lines(b.running.map((x) => ({ ...x, pts: x.pts.map(o.put), halo: g * x.halo, core: g * x.core }))); l.run = calm.matches ? 0 : 0.12; items.push(l); } if (b.lights.length) items.push(G.points(b.lights.map((x) => ({ ...x, at: o.put(x.at), size: g * x.size })))); } const v = { ...b, items, g, put: o.put }; seen.set(r.id, v); return v; };
 let all = null; const whole = () => { if (all) return all; const lines = [], lights = []; for (const r of S.house.rooms) { const v = what(r); if (!v?.running) continue; for (const x of v.running) lines.push({ ...x, pts: x.pts.map(v.put), halo: v.g * x.halo, core: v.g * x.core }); for (const x of v.lights) lights.push({ ...x, at: v.put(x.at), size: v.g * x.size }); } all = []; if (lines.length) { const l = G.lines(lines); l.run = calm.matches ? 0 : 0.12; all.push(l); } if (lights.length) all.push(G.points(lights)); return all; }; // P in all rooms, in two pieces
 const light = (s, o) => { const p = o.put(s.at); if (!s.h && curve().r < 3) p[2] += 0.35; return p; }; // (where its light is)
 const spots = () => S.house.objects.find((q) => q.kind === "mordell-weil"), calm = matchMedia("(prefers-reduced-motion: reduce)");
 function take(s, o) { forget(); P = s.P; h = s.h; own_ = curve().r > 3 ? s.n : null; held = true; going = false; home = light(s, o); const foot = [home[0], home[1], S.house.room.get(o.room).z0 + 0.02]; mark = G.lines([{ pts: Array.from({ length: 48 }, (_, i) => [foot[0] + 0.55 * Math.cos((TAU * i) / 48), foot[1] + 0.55 * Math.sin((TAU * i) / 48), foot[2]]), closed: true, col: GOLD, halo: 0.10, core: 0.012 }]); off = null; S.again(); }
 function drop(at_once = false) { if (!held) return; held = false; forget(); going = !at_once; if (going) off = at.map((x, i) => x - home[i]); S.again(); }
 // the thing nearest to a ray: the point one carries, or a tree of the garden
 function touch({ eye, dir }, far = Infinity, reach = 0.035) {
  const miss = (p) => { const v = p.map((x, i) => x - eye[i]), t = v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2]; return t < 0.05 ? [Infinity, 0] : [hypot(...v.map((x, i) => x - t * dir[i])) / t, t]; };
  if (held && miss(at)[0] < 0.07) { drop(); return true; } if (S.house.inside(eye)?.id !== "Q") return false; const o = spots(); if (!o?.made?.spots) return false; let best = null;
  for (const s of o.made.spots) { const tip = light(s, o), tall = curve().r >= 3 ? 0 : tip[2]; const flat = dir[0] ** 2 + dir[1] ** 2, k = flat > 1e-9 ? ((tip[0] - eye[0]) * dir[0] + (tip[1] - eye[1]) * dir[1]) / flat : 0, z = max(tip[2] - tall, min(tip[2], eye[2] + k * dir[2])), [m, t] = miss([tip[0], tip[1], z]); if (t > 18 || t > far + 0.4 || m > max(reach, 0.28 / t)) continue; const score = max(m, 0.02) + 0.004 * t; if (!best || score < best.score) best = { score, s }; }
  if (!best) return false; if (held && same(best.s.P, P)) drop(); else take(best.s, o); return true;
 }
 // in a headset: a throw that ends at the foot of a tree takes its point; at the same tree again it goes home
 let thrown = null; function foot(p) { if (S.house.inside(p)?.id !== "Q") return; const o = spots(); let best = null; for (const s of o?.made?.spots ?? []) { const q = o.put(s.at), d = hypot(q[0] - p[0], q[1] - p[1]); if (d < 0.6 && (!best || d < best.d)) best = { d, s }; } if (best) { if (held && same(best.s.P, P)) drop(); else take(best.s, o); } }
 // for each picture: the point before one, or on its way home; and what it is in the rooms one sees
 function more(c, now, vr = null) {
  if (vr?.aim) thrown = vr.aim; else { if (vr && thrown?.ok) foot(thrown.at); thrown = null; }
  const dt = was ? min(0.1, (now - was) / 1000) : 0; was = now; if (!held && !going) return []; const f = c.f ?? c.d.map((x) => -x), to = held ? c.eye.map((x, i) => x + 0.62 * f[i] + 0.13 * c.r[i] - 0.19 * c.u[i]) : home; if (off === null) off = home.map((x, i) => x - to[i]);
  const k = calm.matches ? 0 : exp(-3.6 * dt); off = off.map((x) => x * k); at = to.map((x, i) => x + off[i]); if (going && hypot(...off) < 0.06) { going = false; return []; }
  const bob = calm.matches || !held ? 0 : 0.008 * Math.sin(now / 700), out = S.hands.state.mode === "glass" ? [] : [{ item: gold, shift: [at[0], at[1], at[2] + bob], dim: 1 }]; if (!held) return out; const own = S.house.inside(c.eye); if (own?.id === "Q") { if (mark) out.push({ item: mark, dim: 1, room: "Q" }); return out; }
  // (not from the garden: the walls of rooms one doesn't see are not drawn there, nothing would hide their lights)
  for (const item of whole()) out.push({ item, dim: 1 }); const v = own && what(own); if (v) for (const item of v.items) out.push({ item, dim: 1, room: own.id, only: true }); // (only: for the floor's mirror)
  return out;
 }
 const words = (id) => { if (!held) return null; const many = own_ && P ? own_.reduce((t, n, i) => t + (n ? `${n < 0 ? "-" : t ? "+" : ""}${Math.abs(n) === 1 ? "" : Math.abs(n)}P_${i + 1}` : ""), "") : ""; if (id === "Q") return [long(P) < 40 ? `P=${many ? `${many}=` : ""}${pair(P)}` : many ? `P=${many}` : "", h ? `ĥ(P)\\approx ${h.toFixed(6)}` : "ĥ(P)=0"].filter(Boolean); const r = S.house.room.get(id), v = r && what(r); return v?.words ?? null; };
 return { touch, take: (i) => take(spots().made.spots[i], spots()), drop, more, words, get held() { return held; }, get point() { return P; }, get place() { return at; }, in: (id) => what(S.house.room.get(id)) };
}
