// Walking in a world of boxes: gravity, walls one slides along, stairs, a way through doors; flying; and a glass mode, seen from above.
// Metres and seconds, z is up; yaw 0 looks along +y (north), to the right is +. No drawing here: the page draws what camera() says.
// A world: { solids: [{ x0, x1, y0, y1, z0, z1, ramp }] }. ramp: "+x", "-x", "+y" or "-y", the direction in which it climbs from z0 to z1.
import { move } from "./move.js";
export const EYE = 1.6, RADIUS = 0.25, STEP = 0.2, TALL = 1.75, GRAVITY = 9.8, JUMP = 3.43, WALK = 3.6, RUN = 8, FLY = 6, TICK = 1 / 120;
export const clamp = (lo, hi, x) => Math.max(lo, Math.min(hi, x));

// - the solids near a place: a grid of 2 m
export function index(world) {
 const cells = new Map(), S = 2, key = (i, j) => i * 65536 + j;
 for (const b of world.solids) for (let i = Math.floor((b.x0 - 0.5) / S); i <= Math.floor((b.x1 + 0.5) / S); i++) for (let j = Math.floor((b.y0 - 0.5) / S); j <= Math.floor((b.y1 + 0.5) / S); j++) { const k = key(i, j); if (cells.has(k)) cells.get(k).push(b); else cells.set(k, [b]); }
 const none = []; world.near = (x, y) => cells.get(key(Math.floor(x / S), Math.floor(y / S))) ?? none; return world;
}
export const topAt = (b, x, y) => { if (!b.ramp) return b.z1; const a = b.ramp[1] === "x" ? (clamp(b.x0, b.x1, x) - b.x0) / (b.x1 - b.x0) : (clamp(b.y0, b.y1, y) - b.y0) / (b.y1 - b.y0); return b.z0 + (b.z1 - b.z0) * (b.ramp[0] === "+" ? a : 1 - a); };
// the highest floor under a foot at (x, y) that is not above z; -Infinity if there is none
export function support(world, x, y, z, r = 0.12) {
 let best = -Infinity; for (const b of world.near(x, y)) { if (x < b.x0 - r || x > b.x1 + r || y < b.y0 - r || y > b.y1 + r) continue; const t = topAt(b, x, y); if (t <= z && t > best) best = t; } return best;
}
const roof = (world, x, y, z) => { let best = Infinity; for (const b of world.near(x, y)) if (x > b.x0 - 0.12 && x < b.x1 + 0.12 && y > b.y0 - 0.12 && y < b.y1 + 0.12 && b.z0 >= z && b.z0 < best) best = b.z0; return best; };
// out of every wall: a circle against rectangles, for all that stands between the knees and the head
function free(world, p, r = RADIUS) {
 for (let k = 0; k < 6; k++) {
  let hit = false;
  for (const b of world.near(p[0], p[1])) {
   if (topAt(b, p[0], p[1]) <= p[2] + STEP + 1e-6 || b.z0 >= p[2] + TALL) continue;
   const cx = clamp(b.x0, b.x1, p[0]), cy = clamp(b.y0, b.y1, p[1]), dx = p[0] - cx, dy = p[1] - cy, d = Math.hypot(dx, dy); if (d >= r - 1e-9) continue; hit = true;
   if (d > 1e-9) { p[0] = cx + (dx / d) * r; p[1] = cy + (dy / d) * r; }
   else { const out = [[p[0] - b.x0, 0, b.x0 - r], [b.x1 - p[0], 0, b.x1 + r], [p[1] - b.y0, 1, b.y0 - r], [b.y1 - p[1], 1, b.y1 + r]].sort((a, c) => a[0] - c[0])[0]; p[out[1]] = out[2]; }
  }
  if (!hit) return true;
 }
 return false;
}
export const clear = (world, x, y, z, r = RADIUS + 0.03) => { for (const b of world.near(x, y)) { if (topAt(b, x, y) <= z + STEP + 1e-6 || b.z0 >= z + TALL) continue; if (Math.hypot(x - clamp(b.x0, b.x1, x), y - clamp(b.y0, b.y1, y)) < r) return false; } return true; };

// - one person. p: the feet; v: the speed; tick(wish) is one fixed step, advance(dt, wish) as many as fit
export function person(world, p, yaw = 0) {
 const me = { world, p: [...p], v: [0, 0, 0], yaw, pitch: 0, ground: true, left: 0, last: [...p], tick, advance, slide, jump: false };
 function tick({ ahead = 0, side = 0, up = 0, run = false, fly = false, snap = false, edge = false }) { // ahead, side: -1 to 1; snap: full speed at once; edge: not over a drop
  const n = Math.max(1, Math.hypot(ahead, side)), s = Math.sin(me.yaw), c = Math.cos(me.yaw), { p, v } = me; me.last = [...p];
  if (fly) {
   const e = run ? 2.6 * FLY : FLY, cp = Math.cos(me.pitch), wish = [(ahead * s * cp + side * c) * e / n, (ahead * c * cp - side * s) * e / n, (ahead * Math.sin(me.pitch) / n + up) * e], k = snap ? 1 : 1 - Math.exp(-8 * TICK);
   for (let i = 0; i < 3; i++) { v[i] += (wish[i] - v[i]) * k; p[i] += v[i] * TICK; } me.ground = false; return;
  }
  const speed = run ? RUN : WALK, wx = ((ahead * s + side * c) * speed) / n, wy = ((ahead * c - side * s) * speed) / n, k = snap ? 1 : 1 - Math.exp(-(ahead || side ? 13 : 21) * TICK);
  v[0] += (wx - v[0]) * k; v[1] += (wy - v[1]) * k; if (!ahead && !side && Math.hypot(v[0], v[1]) < 0.004) v[0] = v[1] = 0;
  p[0] += v[0] * TICK; p[1] += v[1] * TICK;
  if (!free(me.world, p)) { p[0] = me.last[0]; p[1] = me.last[1]; } // (no room there)
  if (edge && me.ground && support(me.world, p[0], p[1], p[2] + STEP + 1e-6) < p[2] - 0.45) { p[0] = me.last[0]; p[1] = me.last[1]; }
  const real = [(p[0] - me.last[0]) / TICK, (p[1] - me.last[1]) / TICK]; if (Math.hypot(...real) < Math.hypot(v[0], v[1])) { v[0] = real[0]; v[1] = real[1]; } // (the wall takes the speed)
  if (me.jump && me.ground) { v[2] = JUMP; me.ground = false; } me.jump = false;
  const s1 = support(me.world, p[0], p[1], p[2] + STEP + 1e-6);
  if (me.ground && s1 >= p[2] - STEP - 0.02) { p[2] = s1; v[2] = 0; return; } // on the floor, up and down stairs
  me.ground = false; let z = p[2] + v[2] * TICK - (GRAVITY * TICK * TICK) / 2; v[2] = Math.max(-40, v[2] - GRAVITY * TICK);
  const under = roof(me.world, p[0], p[1], p[2] + 1); if (z + TALL > under) { z = Math.min(z, under - TALL); v[2] = Math.min(v[2], 0); }
  if (v[2] <= 0 && z <= s1) { z = s1; v[2] = 0; me.ground = true; } p[2] = z;
 }
 function slide(dx, dy) { const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.05)); for (let i = 0; i < n; i++) { const q = [me.p[0] + dx / n, me.p[1] + dy / n, me.p[2]]; if (free(me.world, q)) { me.p[0] = q[0]; me.p[1] = q[1]; } } me.last = [...me.p]; } // a step of one's own, not through a wall
 function advance(dt, wish) { me.left += Math.min(dt, 0.25); while (me.left >= TICK - 1e-12) { tick(wish); me.left -= TICK; } }
 return me;
}

// - a way from one place to another, through doors and over stairs: squares of 25 cm, the shortest first, then the corners cut
export function route(world, from, to, most = 90000) {
 const S = 0.25, cell = (x) => Math.round(x / S), seen = new Map(), heap = [], id = (i, j, z) => `${i},${j},${Math.round(z / 0.6)}`, goal = [cell(to[0]), cell(to[1])], far = (i, j) => Math.hypot(i - goal[0], j - goal[1]);
 const push = (e) => { heap.push(e); let i = heap.length - 1; while (i) { const q = (i - 1) >> 1; if (heap[q].f <= heap[i].f) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } };
 const pop = () => { const first = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { const l = 2 * i + 1; let m = i; if (l < heap.length && heap[l].f < heap[m].f) m = l; if (l + 1 < heap.length && heap[l + 1].f < heap[m].f) m = l + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return first; };
 const foot = (x, y, z) => { const s = support(world, x, y, z + STEP + 1e-6, 0); if (s < z - STEP - 0.03 || !clear(world, x, y, s)) return null; for (const [a, b] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) if (support(world, x + a, y + b, s + 0.3, 0) < s - 0.3) return null; return s; }, next = (z, i, j) => foot(i * S, j * S, z); // (not along an edge)
 const start = { i: cell(from[0]), j: cell(from[1]), z: from[2], g: 0, back: null }; start.f = far(start.i, start.j); push(start); seen.set(id(start.i, start.j, start.z), 0);
 let end = null, n = 0;
 while (heap.length && n++ < most) {
  const c = pop(); if (c.g > (seen.get(id(c.i, c.j, c.z)) ?? Infinity) + 1e-9) continue; if (far(c.i, c.j) < 1.5 && Math.abs(c.z - to[2]) < 0.5) { end = c; break; }
  for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { if (!di && !dj) continue; const z = next(c.z, c.i + di, c.j + dj); if (z === null || (di && dj && (next(c.z, c.i + di, c.j) === null || next(c.z, c.i, c.j + dj) === null))) continue; const g = c.g + Math.hypot(di, dj), k = id(c.i + di, c.j + dj, z); if (g < (seen.get(k) ?? Infinity) - 1e-9) { seen.set(k, g); push({ i: c.i + di, j: c.j + dj, z, g, f: g + far(c.i + di, c.j + dj), back: c }); } }
 }
 if (!end) return null; const pts = []; for (let c = end; c; c = c.back) pts.push([c.i * S, c.j * S, c.z]); pts.reverse(); if (clear(world, to[0], to[1], to[2])) pts.push([...to]);
 const straight = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.ceil(l / 0.1); let z = a[2]; for (let k = 1; k <= m; k++) { const x = a[0] + ((b[0] - a[0]) * k) / m, y = a[1] + ((b[1] - a[1]) * k) / m, s = foot(x, y, z); if (s === null) return false; z = s; } return Math.abs(z - b[2]) < 0.3; };
 const out = [pts[0]]; for (let i = 0; i < pts.length - 1; ) { let j = Math.min(pts.length - 1, i + 60); while (j > i + 1 && !straight(pts[i], pts[j])) j--; out.push(pts[j]); i = j; } return out.slice(1);
}
// what a ray meets first: { at, up: it is a floor }
export function meet(world, eye, dir, far = 200) {
 let best = far, up = false, hit = null;
 for (const b of world.solids) {
  let lo = 0, hi = best, axis = -1; const min = [b.x0, b.y0, b.z0], max = [b.x1, b.y1, b.z1];
  for (let i = 0; i < 3 && lo <= hi; i++) { if (Math.abs(dir[i]) < 1e-12) { if (eye[i] < min[i] || eye[i] > max[i]) lo = Infinity; continue; } const a = (min[i] - eye[i]) / dir[i], c = (max[i] - eye[i]) / dir[i], n = Math.min(a, c); if (n > lo) { lo = n; axis = i; } hi = Math.min(hi, Math.max(a, c)); }
  if (lo > hi || axis < 0 || lo >= best) continue; best = lo; up = axis === 2 && dir[2] < 0; hit = b;
 }
 return hit && { at: eye.map((x, i) => x + best * dir[i]), up, far: best, solid: hit };
}

// - the hands: mouse, fingers, keys (a gamepad: pad.js). on: { world, start: { p, yaw }, over: { az, el, dist, to }, lens(eye), moved(), tapped(hit, x, y) -> true if the page took it, mode(name), deaf(), pad(dt, hands) }
export function walk(el, on) {
 const calm = matchMedia("(prefers-reduced-motion: reduce)"), me = person(on.world, on.start.p, on.start.yaw), held = new Set(), fingers = new Map(), S = { mode: "walk", glass: 0, stick: null, way: null, turn: 0 }, turns = new Map(), given = new Map(), SPEED = 1.7453e-3, TAP = 0.1745; // S.turn: what the arrow keys still have to turn
 let last = 0, eyeZ = me.p[2] + EYE, blend = null, back = null, down = null, turning = [0, 0];
 const place = (e) => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, locked = () => document.pointerLockElement === el;
 const m = move(el, { start: on.over, lens: () => on.lens(true), near: 2, far: 400, reach: 120, moved() {}, mine: (e) => S.mode === "glass" && !e.target.closest("button"), deaf: () => S.mode !== "glass" || on.deaf?.(), keys: "page" });
 const ahead = () => [Math.sin(me.yaw) * Math.cos(me.pitch), Math.cos(me.yaw) * Math.cos(me.pitch), Math.sin(me.pitch)];
 const own = () => { const f = me.left / TICK; return { eye: [me.last[0] + (me.p[0] - me.last[0]) * f, me.last[1] + (me.p[1] - me.last[1]) * f, eyeZ], yaw: me.yaw, pitch: me.pitch }; };
 const above = () => { const c = m.camera(); return { eye: c.eye, yaw: Math.atan2(c.f[0], c.f[1]), pitch: Math.asin(clamp(-1, 1, c.f[2])) }; };
 function camera() { // eye, d (towards the eye), f, r, u, dist and the lens, as in move.js
  let v = S.mode === "glass" ? above() : own();
  if (blend) { const t = blend.ms ? clamp(0, 1, (performance.now() - blend.t) / blend.ms) : 1, k = t * t * (3 - 2 * t), a = blend.from; if (t >= 1) blend = null; else { const turn = Math.atan2(Math.sin(v.yaw - a.yaw), Math.cos(v.yaw - a.yaw)); v = { eye: a.eye.map((x, i) => x + (v.eye[i] - x) * k), yaw: a.yaw + turn * k, pitch: a.pitch + (v.pitch - a.pitch) * k }; } }
  const s = Math.sin(v.yaw), c = Math.cos(v.yaw), q = Math.sin(v.pitch), w = Math.cos(v.pitch), f = [s * w, c * w, q]; return { ...on.lens(S.mode === "glass"), ...v, f, d: f.map((x) => -x), r: [c, -s, 0], u: [-s * q, -c * q, w], dist: S.mode === "glass" ? m.at.dist : 4 };
 }
 function ray(x, y) { const c = camera(), a = (x - c.x) / c.focus, b = (c.y - y) / c.focus, v = c.f.map((t, i) => t + a * c.r[i] + b * c.u[i]), l = Math.hypot(...v); return { eye: c.eye, dir: v.map((t) => t / l) }; }
 function glide(ms) { const c = camera(); blend = { from: { eye: c.eye, yaw: c.yaw, pitch: c.pitch }, t: performance.now(), ms: calm.matches ? 0 : ms }; }
 function mode(to) {
  if (to === S.mode) return; glide(to === "glass" || S.mode === "glass" ? 900 : 200);
  if (to === "glass") { back = { p: [...me.p], yaw: me.yaw, pitch: me.pitch, mode: S.mode }; if (locked()) document.exitPointerLock(); Object.assign(m.start, { ...on.over, to: [...on.over.to] }); m.home(0); S.way = null; }
  if (to === "walk") { me.v = [0, 0, 0]; me.ground = false; if (S.mode === "fly") settle(me.p); }
  S.mode = to; letGo(); on.mode?.(to);
 }
 function settle(p) { // to the floor under p; if there is none or no room, the nearest free place
  for (let r = 0; r < 12; r += 0.25) for (let k = 0; k < (r ? 16 : 1); k++) { const x = p[0] + r * Math.cos((k * Math.PI) / 8), y = p[1] + r * Math.sin((k * Math.PI) / 8), z = support(on.world, x, y, p[2] + 0.3); if (z > -Infinity && clear(on.world, x, y, z)) { me.p = [x, y, r ? z : Math.max(z, p[2])]; me.last = [...me.p]; me.left = 0; return true; } } return false;
 }
 function stand(p, yaw = me.yaw, ms = 700) { glide(ms); const z = support(on.world, p[0], p[1], p[2] + 0.3); settle([p[0], p[1], z > -Infinity ? z : p[2]]); me.yaw = yaw; me.pitch = 0; me.v = [0, 0, 0]; eyeZ = me.p[2] + EYE; me.ground = true; if (S.mode !== "walk") { S.mode = "walk"; on.mode?.("walk"); } S.way = null; }
 const leave = () => { if (S.mode !== "glass" || !back) return; glide(900); Object.assign(me, { p: [...back.p], last: [...back.p], yaw: back.yaw, pitch: back.pitch, v: [0, 0, 0] }); eyeZ = me.p[2] + EYE; S.mode = back.mode; on.mode?.(S.mode); };
 const go = (to) => { const w = route(on.world, me.p, to); S.way = w ? { pts: w, i: 0, stuck: 0 } : null; return !!w; };
 const look = (dx, dy) => { me.yaw += dx; me.pitch = clamp(-1.45, 1.45, me.pitch - dy); };
 function tap(x, y, kind) {
  const { eye, dir } = ray(x, y); if (S.mode === "glass") { if (on.tapped?.(null, x, y)) return; const hit = below(eye, dir); if (hit) stand(hit); return; }
  const hit = meet(on.world, eye, dir); if (on.tapped?.(hit, x, y)) return; if (S.mode === "walk" && hit?.up) { go(hit.at); return; } if (kind === "mouse") lock();
 }
 const below = (eye, dir) => { // glass: the first floor on the way that one can stand on, but not a roof
  let best = null; for (const b of on.world.solids) { if (dir[2] > -1e-6 || b.roof) continue; const t = (b.z1 - eye[2]) / dir[2], x = eye[0] + t * dir[0], y = eye[1] + t * dir[1]; if (t > 0 && x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && (!best || t < best.t) && clear(on.world, x, y, b.z1, 0.1)) best = { t, at: [x, y, b.z1] }; } return best?.at; };
 const lock = () => { try { el.requestPointerLock?.()?.catch?.(() => {}); } catch { /* it stays free */ } };
 const hear = (t, f, how) => el.addEventListener(t, f, how), mine = (e) => !e.target.closest("button, a, input, [role=slider]");
 hear("pointerdown", (e) => {
  if (!mine(e) || on.deaf?.()) return; on.hand?.(); el.focus({ preventScroll: true }); const p = place(e); fingers.set(e.pointerId, { p, from: p, t: performance.now(), kind: e.pointerType, far: false });
  if (fingers.size > 1) for (const f of fingers.values()) f.far = true;
  if (S.mode === "glass") return; el.setPointerCapture(e.pointerId); const f = fingers.get(e.pointerId), b = el.getBoundingClientRect();
  if (e.pointerType === "touch" && !S.stick && p[0] < 0.42 * b.width && p[1] > 0.55 * b.height) { f.stick = true; f.far = false; S.stick = { at: p, to: p, on: false }; }
 });
 hear("pointermove", (e) => {
  if (S.mode !== "glass" && locked()) { look(e.movementX * 0.00225, e.movementY * 0.00225); return; }
  const f = fingers.get(e.pointerId); if (!f) return; const p = place(e), dx = p[0] - f.p[0], dy = p[1] - f.p[1]; f.p = p; if (Math.hypot(p[0] - f.from[0], p[1] - f.from[1]) > 6) f.far = true;
  if (S.mode === "glass") return; if (f.stick) { if (f.far) { S.way = null; const v = [p[0] - S.stick.at[0], p[1] - S.stick.at[1]], l = Math.hypot(...v), R = 56; S.stick.on = true; S.stick.to = p; if (l > R) { S.stick.at = [p[0] - (v[0] / l) * R, p[1] - (v[1] / l) * R]; } } }
  else if (f.far) { if (S.way) S.way.free = true; const now = performance.now(), v = Math.hypot(dx, dy) / Math.max(4, now - (f.when ?? now - 16)); f.when = now; f.v = 0.7 * (f.v ?? 0) + 0.3 * v; const k = (1 + clamp(0, 1.6, (f.v - 0.35) * 1.6)) / on.lens(false).focus; const s = f.kind === "mouse" ? 1 : -1; look(s * dx * k, s * dy * k); }
 });
 const up = (e) => { const f = fingers.get(e.pointerId); if (!fingers.delete(e.pointerId)) return; if (f.stick) S.stick = null; if (e.type === "pointerup" && !f.far && !e.button && performance.now() - f.t < 400) { if (S.mode !== "glass" && f.kind === "mouse" && locked()) { const b = el.getBoundingClientRect(); tap(b.width / 2, b.height / 2, "locked"); } else tap(...f.p, f.kind); } };
 for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) hear(t, up);
 hear("contextmenu", (e) => e.preventDefault()); hear("wheel", (e) => { if (S.mode !== "glass") e.preventDefault(); }, { passive: false });
 const KEYS = { w: [1, 0], arrowup: [1, 0], s: [-1, 0], arrowdown: [-1, 0], a: [0, -1], d: [0, 1] }, TURN = { arrowleft: -1, arrowright: 1 }, UP = { e: 1, pageup: 1, " ": 1, q: -1, pagedown: -1 }; // up and down: flying
 document.addEventListener("keydown", (e) => {
  if (on.deaf?.() || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (k !== "shift" && /^(BUTTON|INPUT)$/.test(document.activeElement?.tagName) && (k === "enter" || k === " ")) return;
  if (k === "x") { if (!e.repeat) S.mode === "glass" ? leave() : mode("glass"); } else if (k === "g") { if (!e.repeat) mode(S.mode === "fly" ? "walk" : "fly"); } else if (k === "escape") { if (S.mode === "glass") leave(); else S.way = null; }
  else if (S.mode === "glass") return; else if (k === " ") { if (S.mode === "fly") held.add(" "); else if (!e.repeat) me.jump = true; } else if (TURN[k]) { if (!turns.has(k)) { turns.set(k, e.timeStamp); given.set(k, 0); } if (S.way) S.way.free = true; } else if (KEYS[k] || k === "shift" || UP[k]) held.add(k); else return; on.hand?.(); e.preventDefault();
 }, true);
 document.addEventListener("keyup", (e) => { const k = e.key.toLowerCase(); held.delete(k); if (turns.has(k)) { S.turn += TURN[k] * Math.max(TAP - given.get(k), SPEED * (e.timeStamp - turns.get(k))); turns.delete(k); } }); const letGo = () => { held.clear(); turns.clear(); S.turn = 0; }; addEventListener("blur", letGo); document.addEventListener("visibilitychange", letGo);
 const has = (k) => (held.has(k) ? 1 : 0);
 function frame(now) { // once for each picture: moves the person by the time that has passed
  const dt = last ? Math.min(0.25, (now - last) / 1000) : 0; last = now; const pd = on.pad && !on.deaf?.() ? on.pad(dt, { look, jump: () => { me.jump = true; }, fly: () => mode(S.mode === "fly" ? "walk" : "fly"), glass: () => (S.mode === "glass" ? leave() : mode("glass")) }) : null, goal = S.mode === "glass" ? 1 : 0; S.glass = calm.matches ? goal : clamp(0, 1, S.glass + Math.sign(goal - S.glass) * Math.min(Math.abs(goal - S.glass), dt / 0.4)); if (S.mode === "glass") return;
  let a = 0, s = 0, run = has("shift"); for (const k of held) if (KEYS[k]) { a += KEYS[k][0]; s += KEYS[k][1]; } if (pd) { a -= pd.y; s += pd.x; run ||= pd.run; }
  { // the arrow keys turn: 100 degrees a second, a short tap 10 degrees; by the time a key was down, not by the pictures drawn; eased
   for (const [k, t] of turns) { const t1 = Math.max(t, now); S.turn += TURN[k] * SPEED * (t1 - t); turns.set(k, t1); given.set(k, given.get(k) + SPEED * (t1 - t)); }
   const d = S.turn * (1 - Math.exp(-dt / 0.06)); me.yaw += d; S.turn = Math.abs(S.turn) < 1e-4 ? 0 : S.turn - d; }
  if (S.stick?.on) { const x = (S.stick.to[0] - S.stick.at[0]) / 56, y = (S.stick.at[1] - S.stick.to[1]) / 56, r = Math.hypot(x, y), k = r > 0.12 ? Math.min(1, (r - 0.12) / 0.6) / r : 0; a += y * k; s += x * k; run ||= r > 0.96 && false; }
  if (a || s) S.way = null; let yaw = null;
  if (S.way && S.mode === "walk") { // along the way, one point after another
   const w = S.way; for (; w.i < w.pts.length && Math.hypot(w.pts[w.i][0] - me.p[0], w.pts[w.i][1] - me.p[1]) < (w.i === w.pts.length - 1 ? 0.12 : 0.15); ) w.i++;
   if (w.i >= w.pts.length) S.way = null; else { const q = w.pts[w.i], to = Math.atan2(q[0] - me.p[0], q[1] - me.p[1]), rest = Math.hypot(q[0] - me.p[0], q[1] - me.p[1]); yaw = to; a = w.i === w.pts.length - 1 ? Math.min(1, rest * 2.2 + 0.12) : 1; run = w.pts.length - w.i > 2 && rest > 6; w.stuck = Math.hypot(me.v[0], me.v[1]) < 0.15 ? w.stuck + dt : 0; if (w.stuck > 1.2) S.way = null; if (!w.free && rest > 0.5) { const d = Math.atan2(Math.sin(to - me.yaw), Math.cos(to - me.yaw)); me.yaw += d * (1 - Math.exp(-4 * dt)); me.pitch *= Math.exp(-1.5 * dt); } }
  }
  const keep = me.yaw; if (yaw !== null) me.yaw = yaw; me.advance(dt, { ahead: a, side: s, up: clamp(-1, 1, Object.keys(UP).reduce((u, k) => u + has(k) * UP[k], 0)), run: !!run, fly: S.mode === "fly" }); me.yaw = keep;
  const z = me.p[2] + EYE; eyeZ = !me.ground || Math.abs(z - eyeZ) > 0.8 ? z : eyeZ + (z - eyeZ) * (1 - Math.exp(-14 * dt)); // (stairs are a slope for the eye)
 }
 return { me, state: S, camera, ray, frame, mode, leave, stand, go, look, over: m, locked, shift(p) { settle(p); eyeZ = me.p[2] + EYE; me.v = [0, 0, 0]; if (back) back.p = [...me.p]; }, // to another place, in the same way of moving
  set world(w) { on.world = me.world = w; S.way = null; }, get eyeZ() { return eyeZ; } };
}
