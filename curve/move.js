// One way to move, for any drawing (move.md): Sagebrush's 3D view (web/viewer3d.js), without its fly mode.
// The camera looks at the point `to` from the direction (az, el), in degrees, at the distance `dist`; z is up.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const within = (lo, hi, x) => Math.max(lo, Math.min(hi, x));
const plus = (p, q, s) => p.map((x, i) => x + s * q[i]);
const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const ease = (x) => x * x * (3 - 2 * x);

export function move(el, on) {
  const { near = 0.13, far = 17.3, reach = 30, tilt = 89 } = on;
  const copy = (v) => ({ ...v, to: [...v.to] });
  const start = copy(on.start), keys = new Set(), fingers = new Map();
  let at = copy(start), flat = false, fitted = true;
  let raf = 0, last = 0, spin = null, tween = null;
  let two = null, drag = null, thing = null, down = null, tapped = null;

  const redraw = () => { raf ||= requestAnimationFrame(tick); };
  const place = (e) => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  function camera() {
    const a = (at.az * Math.PI) / 180, e = (at.el * Math.PI) / 180, c = Math.cos(e), s = Math.sin(e);
    const d = [c * Math.cos(a), c * Math.sin(a), s]; // from `to` to the eye
    return { ...on.lens(), dist: at.dist, to: [...at.to], d, eye: plus(at.to, d, at.dist), f: d.map((x) => -x), r: [-Math.sin(a), Math.cos(a), 0], u: [-s * Math.cos(a), -s * Math.sin(a), c] };
  }
  // the ray through the pixel (x, y): eye + k dir, where k is the depth
  function ray(x, y, c = camera()) { return { eye: c.eye, dir: plus(plus(c.f, c.r, (x - c.x) / c.focus), c.u, (c.y - y) / c.focus) }; }
  // where the point X is seen: [x, y, depth]; behind the eye the depth is negative
  function spot(X, c = camera()) { const v = plus(X, c.eye, -1), k = dot(v, c.f); return [c.x + (c.focus * dot(v, c.r)) / k, c.y - (c.focus * dot(v, c.u)) / k, k]; }

  // - the movements
  function shift(to) { // no further than `reach` from the start
    const v = plus(to, start.to, -1), l = Math.hypot(...v);
    at.to = l > reach ? plus(start.to, v, reach / l) : to;
    fitted = false;
  }
  function orbit(daz, del) { at.az += daz; at.el = within(-tilt, tilt, at.el + del); }
  function pan(dx, dy) { const c = camera(), s = c.dist / c.focus; shift(plus(plus(at.to, c.r, -dx * s), c.u, dy * s)); }
  function zoom(factor, x, y) { // the point of the plane through `to` that is seen at (x, y) stays there
    const c = camera(), dist = within(near, far, at.dist / factor), s = c.dist / c.focus;
    if (dist === at.dist) return;
    const q = x === undefined ? at.to : plus(plus(at.to, c.r, (x - c.x) * s), c.u, (c.y - y) * s);
    shift(plus(q, plus(at.to, q, -1), dist / at.dist));
    at.dist = dist;
  }
  function glide(to, ms = 550, sure = false) { // sure: a touch doesn't stop it
    const from = copy(at), turns = Math.round((to.az - from.az) / 360);
    from.az += 360 * turns; spin = null; // the short way round, and exactly there at the end
    tween = { from, to: copy(to), begin: performance.now(), ms: calm.matches ? 0 : ms, sure };
    redraw();
  }
  function home(ms) { fitted = true; glide(start, ms); }
  function focus(p, ms) { // turn about p from where the eye is, a little nearer
    const v = plus(camera().eye, p, -1), l = Math.hypot(...v) || 1;
    fitted = false;
    if (flat) glide({ ...at, to: p, dist: within(near, far, 0.7 * at.dist) }, ms);
    else glide({ az: (Math.atan2(v[1], v[0]) * 180) / Math.PI, el: within(-tilt, tilt, (Math.asin(within(-1, 1, v[2] / l)) * 180) / Math.PI), dist: within(near, far, 0.7 * l), to: p }, ms);
  }

  function tick(now) {
    raf = 0;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0, k = (c) => (keys.has(c) ? 1 : 0);
    last = now;
    let busy = false;
    if (tween) {
      const x = tween.ms ? within(0, 1, (now - tween.begin) / tween.ms) : 1, s = ease(x), a = tween.from, b = tween.to;
      if (x < 1) { at = { az: a.az + (b.az - a.az) * s, el: a.el + (b.el - a.el) * s, dist: a.dist * (b.dist / a.dist) ** s, to: plus(a.to, plus(b.to, a.to, -1), s) }; busy = true; }
      else { at = copy(b); tween = null; }
    } else if (fitted && thing === null && at.dist !== start.dist) { // the start has changed: follow it
      at.dist = start.dist + (at.dist - start.dist) * Math.exp(-dt / 0.14);
      if (calm.matches || Math.abs(at.dist / start.dist - 1) < 5e-4) at.dist = start.dist; else busy = true;
    }
    const x = k("ArrowLeft") - k("ArrowRight"), y = k("ArrowUp") - k("ArrowDown");
    if (x || y) {
      if (flat) pan(x * 400 * dt, y * 400 * dt); else orbit(x * 100 * dt, y * 70 * dt);
      busy = true;
    }
    if (spin) {
      orbit(spin[0] * dt, spin[1] * dt);
      spin = spin.map((v) => v * Math.exp(-dt * 2.5));
      if (Math.hypot(...spin) < 3) spin = null; else busy = true;
    }
    if (thing !== null && drag.far) on.drag(thing, ...drag.place); // what is held stays under the finger
    on.moved();
    if (busy) redraw(); else last = 0;
  }

  // - pointers: one turns, or drags a thing of the page; two shift and zoom; the right button or shift shifts
  const pair = () => { const [p, q] = [...fingers.values()]; return { d: Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, m: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] }; };
  const drop = (undo) => { if (thing === null) return; const t = thing; thing = null; on.drop?.(t, undo); };
  const mine = on.mine ?? ((e) => !e.target.closest("button, a, input, [role=slider]"));
  const hear = (what, f, how) => el.addEventListener(what, f, how);
  hear("contextmenu", (e) => e.preventDefault());
  hear("pointerdown", (e) => {
    if (!mine(e) || fingers.size > 1) return;
    on.hold?.();
    if (on.keys !== "page") el.focus({ preventScroll: true });
    const p = place(e), now = performance.now();
    if (tween && !tween.sure) tween = null;
    spin = null;
    el.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, p);
    if (fingers.size === 2) { drop(now - drag.since < 300); two = pair(); down = null; return; }
    const shifts = e.button === 1 || e.button === 2 || e.shiftKey;
    down = { p, when: now, plain: !shifts };
    drag = { shifts, v: [0, 0], when: now, since: now, place: p, far: false };
    if (!shifts) thing = on.grab?.(...p) ?? null;
  });
  hear("pointermove", (e) => {
    const old = fingers.get(e.pointerId);
    if (!old) return;
    const p = place(e), dx = p[0] - old[0], dy = p[1] - old[1];
    fingers.set(e.pointerId, p);
    if (down && Math.hypot(p[0] - down.p[0], p[1] - down.p[1]) > 5) { down = null; drag.far = true; }
    if (tween) return; // (a sure one)
    if (fingers.size === 2) {
      const q = pair();
      pan(q.m[0] - two.m[0], q.m[1] - two.m[1]); zoom(q.d / two.d, ...q.m);
      two = q;
    } else if (thing !== null) drag.place = p; // (the page hears it in the next frame)
    else if (drag.shifts || flat) pan(dx, dy);
    else {
      orbit(-dx * 0.5, dy * 0.5);
      const now = performance.now(), ms = Math.max(1, now - drag.when);
      drag.v = [0.7 * drag.v[0] - (150 * dx) / ms, 0.7 * drag.v[1] + (150 * dy) / ms];
      drag.when = now;
    }
    redraw();
  });
  function up(e) {
    if (!fingers.delete(e.pointerId)) return;
    if (fingers.size) { two = null; drag = { ...drag, shifts: false, v: [0, 0], when: 0 }; return; }
    const now = performance.now();
    if (thing !== null && drag.far) on.drag(thing, ...drag.place);
    if (e.type === "pointerup" && thing === null && !down && !drag.shifts && !flat && !calm.matches && now - drag.when < 60 && Math.hypot(...drag.v) > 40) spin = drag.v;
    drop(false);
    const tap = e.type === "pointerup" && down?.plain && now - down.when < 350 && !tween ? { p: down.p, when: now } : null;
    if (tap && tapped && now - tapped.when < 400 && Math.hypot(tap.p[0] - tapped.p[0], tap.p[1] - tapped.p[1]) < 30) {
      const p = on.pick?.(...tap.p);
      if (p) focus(p); else home();
      tapped = null;
    } else tapped = tap;
    down = two = null;
    redraw();
  }
  for (const what of ["pointerup", "pointercancel", "lostpointercapture"]) hear(what, up);
  hear("wheel", (e) => {
    if (on.scrolls && !e.ctrlKey && document.activeElement !== el) return; // let the page scroll
    e.preventDefault();
    if (tween?.sure) return;
    tween = null; on.hold?.();
    zoom(Math.exp(-e.deltaY * 0.0015), ...place(e));
    redraw();
  }, { passive: false });
  let scale = 1; // Safari on a Mac tells a pinch on the trackpad this way
  hear("gesturestart", (e) => { e.preventDefault(); scale = 1; });
  hear("gesturechange", (e) => { e.preventDefault(); if (fingers.size || tween?.sure) return; tween = null; zoom(e.scale / scale, ...place(e)); scale = e.scale; redraw(); });

  // - keys: everywhere on the page, or while the drawing has the focus
  const press = (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || on.deaf?.()) return;
    if (/^Arrow/.test(e.key)) { keys.add(e.key); if (!tween?.sure) tween = null; }
    else if (tween?.sure) return;
    else if (e.key === "0" || e.key === "Home") home();
    else if (e.key === "+" || e.key === "=") { tween = null; zoom(1.15); }
    else if (e.key === "-") { tween = null; zoom(1 / 1.15); }
    else return;
    on.hold?.();
    e.preventDefault();
    redraw();
  };
  if (on.keys === "page") document.addEventListener("keydown", press); else { el.tabIndex = 0; hear("keydown", press); }
  document.addEventListener("keyup", (e) => { keys.delete(e.key); });
  addEventListener("blur", () => keys.clear());

  const m = {
    camera, ray, spot, home, focus, glide, redraw, start,
    get at() { return copy(at); },
    get flat() { return flat; }, set flat(x) { flat = x; spin = null; }, // seen from above, as a plane: a finger shifts
    get fitted() { return fitted; }, // neither shifted nor zoomed since the start
    fit(dist) { start.dist = within(near, far, dist); redraw(); }, // the start at another distance; the eye follows if it is there
  };
  el.sagebrush = m; // for tests, as in the 3D view
  return m;
}
