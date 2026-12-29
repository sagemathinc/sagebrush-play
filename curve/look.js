// The one look, in code (look.md). 
import { verdict } from "./objects.js";

export const $ = (id) => document.getElementById(id), hear = (el, what, f, how) => el.addEventListener(what, f, how);
export const calm = matchMedia("(prefers-reduced-motion: reduce)"), dark = matchMedia("(prefers-color-scheme: dark)");
export const ink = (k) => getComputedStyle(document.documentElement).getPropertyValue(`--${k}`).trim(); // ink("exact")

// - the only way to HTML: html(el)`<mn>${x}</mn>`. The text is fixed; each ${x} is a number or a symbol(). All else goes in as a text
const bad = (v) => { throw new Error(`Not for HTML: ${String(v).slice(0, 40)}`); }, SURE = Symbol();
export const num = (v) => { const s = String(v); return /^-?\d+(\.\d+)?$/.test(s) ? s : bad(s); };
export const symbol = (v, known) => (typeof v === "string" && !/[<>&"'`]/.test(v) && (known instanceof RegExp ? known.exec(v)?.[0] === v : known.includes(v)) ? { [SURE]: v } : bad(v)); // known: a list or a pattern
export const html = (el) => (fixed, ...values) => { el.innerHTML = Object.isFrozen(fixed) && fixed.raw ? String.raw({ raw: fixed }, ...values.map((v) => v?.[SURE] ?? num(v))) : bad(fixed); };

// - formulas: the LaTeX of objects.js becomes MathML, element by element
const nest = document.createElement("div");
html(nest)`<math><mrow/><mi/><mn/><mo/><mtext/><mfrac/><msqrt/><msup/><msub/><msubsup/><mtable/><mtr/><mtd/></math>`;
const MAKE = Object.fromEntries([...nest.querySelectorAll("*")].map((e) => [e.localName, e]));
const pairs = (s) => Object.fromEntries(s.split(" ").map((x) => x.split(":")));
const LETTER = pairs("alpha:α beta:β gamma:γ delta:δ epsilon:ε zeta:ζ theta:θ kappa:κ lambda:λ mu:μ nu:ν pi:π rho:ρ sigma:σ tau:τ phi:φ omega:ω Gamma:Γ Delta:Δ Lambda:Λ infty:∞ #:#");
const SIGN = pairs("cdot:· times:× pm:± le:≤ ge:≥ ne:≠ approx:≈ cong:≅ in:∈ subset:⊂ to:→ ldots:… cdots:⋯ partial:∂ sum:∑ int:∫ langle:⟨ rangle:⟩ {:{ }:} |:‖"), BOARD = pairs("Z:ℤ Q:ℚ R:ℝ C:ℂ F:𝔽 N:ℕ H:ℍ");
const GAP = { ",": "\u2009", " ": "\u2005", quad: "\u2003" }, WORDS = /^(sin|cos|tan|log|sinh|cosh|tanh|arctan|det|dim)$/, COLOURS = /^(exact|rounded|moving|difference)$/;
const put = (tag, ...parts) => { const e = MAKE[tag].cloneNode(false); e.append(...parts); return e; };
export function formula(tex) {
 const marks = tex.match(/\\[A-Za-z]+|\\.|\d+(?:\.\d+)?|\s+|./gsu) ?? [];
 let at = 0;
 const fail = () => { throw new Error(`This formula can't be set: ${tex}`); }, blank = () => { while (/^\s/.test(marks[at] ?? "")) at++; };
 const group = () => { blank(); if (marks[at] !== "{") return one([]); at++; return row("}"); };
 const raw = () => { if (marks[at++] !== "{") fail(); let s = ""; while (marks[at] !== "}") s += marks[at++] ?? fail(); at++; return s; };
 const sign = (s, stretchy) => { const e = put("mo", s); if (!stretchy && /[()[\]{}|⟨⟩‖]/.test(s)) e.setAttribute("stretchy", "false"); return e; };
 const upright = (s) => { const e = put("mi", s); e.setAttribute("mathvariant", "normal"); return e; };
 function one(before) {
  const m = marks[at++] ?? fail(), k = m[0] === "\\" ? m.slice(1) : "";
  if (/^\d/.test(m)) return put("mn", m);
  if (m === "{") return row("}");
  if (m === "-") { const e = sign("−"); if (!before.length || /^[=<>(,≤≥≈→{⟨]$/.test(before.at(-1).textContent)) e.setAttribute("form", "prefix"); return e; }
  if (/^\p{L}/u.test(m)) return put("mi", m);
  if (!k) return /^[}&^_]$/.test(m) ? fail() : sign(m);
  if (LETTER[k]) return /^[A-Zi#]/.test(k) ? upright(LETTER[k]) : put("mi", LETTER[k]);
  if (SIGN[k]) return sign(SIGN[k]);
  if (GAP[k]) return put("mtext", GAP[k]);
  if (k === "frac") return put("mfrac", group(), group());
  if (k === "sqrt") return put("msqrt", group());
  if (k === "text") return put("mtext", raw().replace(/^ | $/g, "\u00a0"));
  if (k === "mathbb") return upright(BOARD[raw()] ?? fail());
  if (COLOURS.test(k)) { const e = group(); e.setAttribute("class", k); return e; }
  if (WORDS.test(k)) return put("mrow", put("mi", k), /^(\\left|\()$/.test(marks[at] ?? "") ? "" : put("mtext", GAP[","]));
  if (k === "left") { const l = sign(marks[at++], true), r = row("\\right"); return put("mrow", l, r, sign(marks[at++], true)); }
  if (k === "begin" && raw() === "pmatrix") {
   const table = put("mtable");
   for (let end; end !== "\\end";) { const line = put("mtr"); do { line.append(put("mtd", row(/^(&|\\\\|\\end)$/))); end = marks[at - 1]; } while (end === "&"); table.append(line); }
   return raw() === "pmatrix" ? put("mrow", sign("(", true), table, sign(")", true)) : fail();
  }
  return fail();
 }
 function row(end) {
  const out = [], over = (m) => (end instanceof RegExp ? end.test(m) : m === end);
  for (blank(); at < marks.length && !over(marks[at]); blank()) {
   if (marks[at] !== "^" && marks[at] !== "_") { out.push(one(out)); continue; }
   const up = marks[at++] === "^", base = out.pop() ?? fail(), b = group(), other = marks[at] === (up ? "_" : "^") && (at++, group());
   out.push(other ? put("msubsup", base, ...(up ? [other, b] : [b, other])) : put(up ? "msup" : "msub", base, b));
  }
  if (end && at++ >= marks.length) fail();
  return put("mrow", ...out);
 }
 return put("math", row());
}
const shown = new WeakMap();
export function setFormula(el, tex) { // (set smaller if too long)
 const wide = el.clientWidth;
 if (shown.get(el) === tex + wide) return;
 shown.set(el, tex + wide);
 el.replaceChildren(formula(tex)); el.style.fontSize = "";
 if (wide && el.scrollWidth > wide) el.style.fontSize = `${Math.floor((10 * parseFloat(getComputedStyle(el).fontSize) * wide) / el.scrollWidth) / 10}px`;
}
// a number of world.js with its sign and colour
export function equals({ mark, value, difference }) {
 if (value === null) return "=\\ldots";
 const s = String(value.rounded ?? value), [, m, n, d] = /^(-?)([^/]*)\/?(.*)$/.exec(s), c = difference ? "difference" : mark === "exact" ? "exact" : "rounded";
 return `${mark === "exact" ? "=" : "\\approx "}\\${c}{${m}${d ? `\\frac{${num(n)}}{${num(d)}}` : num(n)}}`;
}
export function claim(el, statement) {
 const v = verdict(statement), says = document.createElement("p"), known = document.createElement("p");
 says.textContent = statement.says; known.textContent = v.words; known.className = `known ${v.mark}`;
 el.replaceChildren(says, known);
}

// - drawing: at most once a frame
export function painter(draw) { let on = 0; return () => { on ||= requestAnimationFrame((t) => { on = 0; draw(t); }); }; }
export function glide(ms, f, done = () => {}) { // f gets 0 to 1; -> stop()
 let on = 0, from = 0;
 const step = (t) => { from ||= t; const u = Math.min(1, (t - from) / ms); f(u * u * (3 - 2 * u)); if (u < 1) on = requestAnimationFrame(step); else done(); };
 if (calm.matches) { f(1); done(); } else on = requestAnimationFrame(step);
 return () => cancelAnimationFrame(on);
}
export function thumbnail(canvas, { lines, dots }) { // a picture() of objects.js
 const c = canvas.getContext("2d"), all = [...dots, ...lines.flat()], ends = (i) => { const v = all.map((p) => p[i]); return [Math.min(...v), Math.max(...v)]; }, [[a, b], [d, e]] = [ends(0), ends(1)];
 const w = (canvas.width = 2 * canvas.clientWidth), h = (canvas.height = 2 * canvas.clientHeight), k = 0.84 * Math.min(w / (b - a || 1), h / (e - d || 1)), to = ([x, y]) => [w / 2 + (x - (a + b) / 2) * k, h / 2 - (y - (d + e) / 2) * k];
 c.strokeStyle = c.fillStyle = ink("ink"); c.lineWidth = 3;
 for (const l of lines) { c.beginPath(); for (const p of l) c.lineTo(...to(p)); c.stroke(); }
 for (const p of dots) { c.beginPath(); c.arc(...to(p), 4, 0, 7); c.fill(); }
}

// - fingers and keys. on: hold(), release(), grab(x, y) -> a thing or null, drag(thing, x, y), turn(dx, dy), pinch(factor), tap(x, y)
export function touch(el, on) {
 const at = new Map();
 let thing = null, far = false, from = [0, 0];
 const place = (e) => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, apart = () => { const [p, q] = [...at.values()]; return Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; };
 hear(el, "pointerdown", (e) => {
  if (e.button || at.size > 1) return;
  el.setPointerCapture(e.pointerId); at.set(e.pointerId, place(e));
  if (at.size === 1) { from = place(e); far = false; thing = on.grab?.(...from) ?? null; on.hold?.(); } else far = true;
 });
 hear(el, "pointermove", (e) => {
  if (!at.has(e.pointerId)) return;
  const [x, y] = place(e), [u, v] = at.get(e.pointerId), old = at.size > 1 && apart();
  if (!far && Math.hypot(x - from[0], y - from[1]) < 6) return;
  far = true; at.set(e.pointerId, [x, y]);
  if (old) on.pinch?.(apart() / old); else if (thing === null) on.turn?.(x - u, y - v); else on.drag?.(thing, x, y);
 });
 const end = (e) => { if (!at.delete(e.pointerId) || at.size) return; if (!far && e.type === "pointerup") on.tap?.(...from); on.release?.(); };
 for (const k of ["pointerup", "pointercancel", "lostpointercapture"]) hear(el, k, end);
 hear(el, "wheel", (e) => { e.preventDefault(); on.pinch?.(Math.exp(-e.deltaY / 500)); }, { passive: false });
 hear(el, "keydown", (e) => {
  const d = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key], z = { "+": 1.1, "-": 1 / 1.1 }[e.key];
  if (!d && !z) return;
  e.preventDefault(); if (d) on.turn?.(...d); else on.pinch?.(z);
 });
}
// a rail (role=slider): set(x) gets 0 to 1, step(±1) is for the arrow keys; -> show(x, words)
export function rail(el, { set, step, hold, release }) {
 const to = (x) => set(Math.max(0, Math.min(1, (x - 23) / (el.clientWidth - 46))));
 touch(el, { hold, release, grab: (x) => (to(x), "knob"), drag: (_, x) => to(x) });
 hear(el, "keydown", (e) => { const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (by) { e.preventDefault(); step(by); } });
 return (x, words) => { el.style.setProperty("--at", x); el.setAttribute("aria-valuenow", Math.round(100 * x)); el.setAttribute("aria-valuetext", words); };
}

// - every page: the sheet behind "i", and undo (the state in the address: address.js)
export function frame(live) {
 hear($("info"), "click", () => { $("sheet").showModal(); $("sheet").scrollTop = 0; });
 hear($("close"), "click", () => $("sheet").close());
 hear($("undo"), "click", () => live.undo());
 addEventListener("keydown", (e) => { if (e.key === "z" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); live.undo(); } });
 return () => { $("undo").disabled = !live.canUndo; };
}

// - the light and the materials for three.js. T is the module; null if there is no WebGL
export function theatre(T, canvas) {
 let renderer;
 try { renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch { return null; }
 renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
 const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, 0.1, 60), spin = new T.Group(), room = new T.Scene(), sun = new T.DirectionalLight("#fff2dd", 1.5);
 for (const [x, y, z, w, h, color, strength] of [[0, 6, 2, 7, 3, "#fff0d0", 7], [-6, 1, 4, 2, 6, "#8fc7ff", 4], [6, -1, 3, 2, 5, "#ffb070", 3.4], [0, -6, 0, 8, 4, "#214a66", 2]]) { // bright panels
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(strength), side: T.DoubleSide }));
  m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
 }
 room.background = new T.Color("#3a4c5e"); scene.environment = new T.PMREMGenerator(renderer).fromScene(room, 0.03).texture;
 sun.position.set(2, 5, 6); scene.add(sun, spin); camera.position.z = 13;
 return {
  scene, camera, spin,
  bead: (color) => new T.MeshPhysicalMaterial({ color, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, emissive: color, emissiveIntensity: 0.16 }),
  metal: (color = "#f0c274") => new T.MeshStandardMaterial({ color, metalness: 0.62, roughness: 0.3 }),
  glass: (color) => new T.ShaderMaterial({ uniforms: { color: { value: new T.Color(color) } }, transparent: true, depthWrite: false,
   vertexShader: "varying vec3 n, p; void main() { vec4 q = modelViewMatrix * vec4(position, 1.); p = q.xyz; n = normalMatrix * normal; gl_Position = projectionMatrix * q; }",
   fragmentShader: "varying vec3 n, p; uniform vec3 color; void main() { float f = 1. - abs(dot(normalize(n), normalize(p))); gl_FragColor = vec4(color, .07 + .55 * f * f * f); \n#include <colorspace_fragment>\n}" }),
  size(half) { // half: what must be seen, from the middle outwards
   const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
   renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
   camera.aspect = w / h; camera.fov = (360 / Math.PI) * Math.atan(half / 13 / Math.min(1, w / h)); camera.updateProjectionMatrix();
  },
  draw: () => renderer.render(scene, camera),
 };
}
