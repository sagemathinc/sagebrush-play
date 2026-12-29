// The house in a headset (WebXR), without the page's own HTML: metres are metres, the real floor is the floor.
// Left stick walks where one looks, at one even speed; right stick turns in steps of 30 degrees; the trigger points at a floor and lets go: there, through a moment of dark; A or X changes walking and flying.
// The head is moved by nothing but the person: only the ground under it moves. In a wall it is dark.
import { meet, support, clear, clamp, EYE } from "./walk.js";
const TURN = Math.PI / 6, dead = (v) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);
export async function offer(button, api) { // api: { G, house(), hands, scene(camera, lite), changed(on) }
 const xr = navigator.xr; if (!xr) return; let can = false; try { can = await xr.isSessionSupported("immersive-vr"); } catch { return; } if (!can) return;
 let session = null; button.hidden = false;
 button.addEventListener("click", async () => {
  if (session) { session.end(); return; }
  try { session = await xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor"] }); } catch { session = null; return; }
  session.addEventListener("end", () => { session = null; button.setAttribute("aria-pressed", "false"); api.changed(false); }); button.setAttribute("aria-pressed", "true"); api.changed(true);
  try { await enter(session, api); } catch (e) { console.error(e); session?.end(); }
 });
}
async function enter(session, api) {
 const { G, hands } = api, { gl } = G, me = hands.me; await gl.makeXRCompatible(); const layer = new XRWebGLLayer(session, gl, { antialias: true, depth: true, stencil: true }); if ("fixedFoveation" in layer) layer.fixedFoveation = 0.5;
 session.updateRenderState({ baseLayer: layer, depthNear: 0.05, depthFar: 400 }); let lift = 0; const space = await session.requestReferenceSpace("local-floor").catch(() => { lift = EYE; return session.requestReferenceSpace("local"); });
 const S = { at: [me.p[0], me.p[1], me.p[2]], yaw: me.yaw, fly: false, head: null, was: null, dark: null, aim: null, held: {}, turned: false, last: 0, slow: 12, plain: false, frames: 0 }; api.vr = S;
 const spin = (x, y) => { const c = Math.cos(S.yaw), s = Math.sin(S.yaw); return [x * c + y * s, y * c - x * s]; }, dir = (x, y, z) => [...spin(x, -z), y], there = (p) => { const [x, y] = spin(p.x, -p.z); return [S.at[0] + x, S.at[1] + y, S.at[2] + p.y + lift]; };
 const blink = (act) => { if (!S.dark) S.dark = { t: 0, act }; };
 const jump = (p) => blink(() => { const h = there(S.head); S.at[0] += p[0] - h[0]; S.at[1] += p[1] - h[1]; S.at[2] = p[2]; me.p = [...p]; me.last = [...p]; me.v = [0, 0, 0]; me.ground = true; S.was = null; });
 const down = () => { const H = api.house(), p = me.p; for (let r = 0; r < 14; r += 0.25) for (let k = 0; k < (r ? 16 : 1); k++) { const x = p[0] + r * Math.cos((k * Math.PI) / 8), y = p[1] + r * Math.sin((k * Math.PI) / 8), z = support(H.world, x, y, p[2] + 0.3); if (z > -Infinity && clear(H.world, x, y, z)) return [x, y, z]; } return H.start.p; };
 function arc(from, d) { // a throw: 9 m/s along the ray; ends on the first thing it meets
  const W = api.house().world, pts = [from]; let p = from, v = d.map((x) => 9 * x); for (let i = 0; i < 60; i++) { const q = p.map((x, k) => x + v[k] * 0.04); v = [v[0], v[1], v[2] - 9.8 * 0.04]; const step = q.map((x, k) => x - p[k]), l = Math.hypot(...step), hit = meet(W, p, step.map((x) => x / l), l); if (hit) { pts.push(hit.at); return { pts, ok: hit.up && !hit.solid.ground && clear(W, hit.at[0], hit.at[1], hit.at[2]), at: hit.at }; } pts.push(q); p = q; } return { pts, ok: false, at: p };
 }
 function frame(now, f) {
  if (session.ended) return; session.requestAnimationFrame(frame); const pose = f.getViewerPose(space); if (!pose) return; const dt = S.last ? Math.min(0.1, (now - S.last) / 1000) : 0; S.last = now; S.frames++; S.slow += ((dt * 1000 || 12) - S.slow) * 0.03; if (S.frames > 200 && S.slow > 15.5 && !S.plain) S.plain = true; // (too slow: without the mirrors)
  // the person's own step, not through a wall
  S.head = pose.transform.position; let h = there(S.head); if (S.was && !S.fly) { const dx = h[0] - S.was[0], dy = h[1] - S.was[1]; if (Math.hypot(dx, dy) > 1e-5) me.slide(dx, dy); } else { me.p = [h[0], h[1], S.fly ? h[2] - EYE : S.at[2]]; me.last = [...me.p]; }
  // sticks and buttons
  let walk = [0, 0], turn = 0, rise = 0, toggle = false; S.aim = null;
  for (const src of session.inputSources) {
   const g = src.gamepad, side = src.handedness, press = (i) => !!g?.buttons[i]?.pressed, before = S.held[side] ?? {}, now_ = { fire: press(0), a: press(4) }; if (!g) continue; const x = dead(g.axes[2] ?? g.axes[0] ?? 0), y = dead(g.axes[3] ?? g.axes[1] ?? 0); if (side === "left") walk = [x, -y]; else { turn = x; rise = -y; }
   if (now_.a && !before.a) toggle = true; const q = src.targetRaySpace && f.getPose(src.targetRaySpace, space); if (q && (now_.fire || before.fire) && !S.fly) { const m = q.transform.matrix, a = arc(there(q.transform.position), dir(-m[8], -m[9], -m[10])); if (now_.fire) S.aim = a; else if (a.ok) jump(a.at); } S.held[side] = now_;
  }
  if (toggle) { S.fly = !S.fly; if (!S.fly) { me.p[2] = h[2] - EYE; jump(down()); } }
  if (Math.abs(turn) > 0.7) { if (!S.turned) { S.turned = true; S.yaw += Math.sign(turn) * TURN; const g = there(S.head); S.at[0] += h[0] - g[0]; S.at[1] += h[1] - g[1]; } } else if (Math.abs(turn) < 0.35) S.turned = false; // (about the head)
  const m = pose.transform.matrix, look = dir(-m[8], -m[9], -m[10]), flat = Math.hypot(look[0], look[1]) || 1; me.yaw = Math.atan2(look[0], look[1]); me.pitch = Math.asin(clamp(-1, 1, look[2]));
  if (!S.dark) {
   const old = [...me.p]; if (S.fly) { const v = 5 * dt, w = [look[0] * walk[1] + (look[1] / flat) * walk[0], look[1] * walk[1] - (look[0] / flat) * walk[0], look[2] * walk[1] + rise]; for (let i = 0; i < 3; i++) S.at[i] += w[i] * v; }
   else { const l = Math.hypot(...walk), k = l > 1 ? 1 / l : 1; me.advance(dt, { ahead: walk[1] * k * 0.62, side: walk[0] * k * 0.62, snap: true, edge: true }); S.at[0] += me.p[0] - old[0]; S.at[1] += me.p[1] - old[1]; S.at[2] += (me.p[2] - S.at[2]) * (1 - Math.exp(-14 * dt)); }
  }
  h = there(S.head); S.was = h;
  let black = S.fly ? 0 : clamp(0, 1, (Math.hypot(h[0] - me.p[0], h[1] - me.p[1]) - 0.12) / 0.2); if (S.dark) { const q = S.dark; q.t += dt; if (q.act && q.t > 0.12) { S.jumps = (S.jumps ?? 0) + 1; q.act(); q.act = null; q.t = 0.12; } black = Math.max(black, q.act ? q.t / 0.12 : 1 - (q.t - 0.12) / 0.18); if (!q.act && q.t > 0.3) S.dark = null; h = there(S.head); }
  S.darkest = Math.max(S.darkest ?? 0, black);
  // the two pictures
  const more = []; if (S.aim) { const c = S.aim.ok ? [1, 0.85, 0.56, 1] : [0.6, 0.62, 0.8, 0.5], a = S.aim.at, L = [{ pts: S.aim.pts, col: c, halo: 0.05, core: 0.006 }]; if (S.aim.ok) L.push({ pts: Array.from({ length: 32 }, (_, i) => [a[0] + 0.3 * Math.cos((i * Math.PI) / 16), a[1] + 0.3 * Math.sin((i * Math.PI) / 16), a[2] + 0.02]), closed: true, col: c, halo: 0.10, core: 0.012 }); more.push({ item: G.lines(L), dim: 1 }); }
  const { things, how } = api.scene({ eye: h, d: look.map((x) => -x), r: [look[1] / flat, -look[0] / flat, 0], u: [(-look[0] * look[2]) / flat, (-look[1] * look[2]) / flat, flat] }, { plain: S.plain, fly: S.fly }); things.push(...more); let first = true; gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer); const sum = { calls: 0, tris: 0 };
  for (const view of pose.views) { const v = layer.getViewport(view), t = view.transform.matrix, P = view.projectionMatrix, dpr = 1.3; if (!v?.width) continue; G.pass({ r: dir(t[0], t[1], t[2]), u: dir(t[4], t[5], t[6]), d: dir(t[8], t[9], t[10]), eye: there(view.transform.position), lens: [P[0], P[5]], mid: [-P[8], -P[9]], A: -P[10], B: -P[14], rect: [v.x, v.y, v.width, v.height], focus: (P[5] * v.height) / 2 / dpr, dpr, first }, things, { ...how, time: now / 1000, black }); first = false; }
  sum.calls = G.count.calls; sum.tris = G.count.tris; S.count = sum; for (const t of more) t.item.free();
 }
 session.requestAnimationFrame(frame);
}
