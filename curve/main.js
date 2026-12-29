// The page: curve.js says what is true, scene.js draws, look.js sets the formulas; here they meet.
import { play } from "./world.js";
import { Q, float } from "./objects.js";
import { $, html, hear, calm, formula, setFormula, claim, frame, glide } from "./look.js";
import { move as movement } from "./move.js";
import w, { N, cubic, ab, real, known, door, here, placeOf, xy, sum, pair, walk, entry, rankOf, settle, nearest } from "./curve.js";
import { common, value, multiples, order, minimal, delta, singular, discriminant, invariant, val } from "./rational.js";
import { twist, primes, same, direction } from "./finite.js";
import { views, base, live as moving, way, inside, rows, path, colours, nodal } from "./scene.js";
import { exact } from "./exact.js";

const MAIN = $("page"), STAGE = $("stage"), canvas = $("picture"), over = $("moving"), ink = canvas.getContext("2d"), glow = over.getContext("2d"), live = play(w, show);
let box = {}, S = null, before = null, dirty = true, clock = 0, step = 1, tick = 0, n = 1, walking = !calm.matches, passing = null, last = 0, hint = "", sharp = 2.5, slow = 0, was = 0, lag = 0;
const HOME = { az: -90, el: 90, dist: 1, to: [0, 0, 0] }; let eye = null; // where one looks at the picture of the curve over ℝ and ℚ: at the point `to`, 1/dist times enlarged
const change = (c) => live.change(settle(live.state, c));

// - numbers as LaTeX
const plain = (s) => String(s).replace("-", "−"), fr = (x) => { const [, m, p, q] = /^(-?)(\d+)\/?(\d*)$/.exec(x); return m + (q ? `\\frac{${p}}{${q}}` : p); };
const flat = (x) => String(x); // "-7/2", on the line
const decimal = (x) => { const [, d] = Q.of(x); let k = 0, e = 1n; while (k < 9 && e % d) { k++; e *= 10n; } return e % d ? fr(x) : (() => { const s = float(x).toFixed(k); return s; })(); };
const written = (x) => { const [, d] = Q.of(x); let e = d; for (const l of [2n, 5n]) while (e % l === 0n) e /= l; if (e > 1n || String(d).length > 7) return fr(x); let k = 0; while (10n ** BigInt(k) % d) k++; const v = Q.of(x)[0] * (10n ** BigInt(k) / d), s = String(v < 0n ? -v : v).padStart(k + 1, "0"); return (v < 0n ? "-" : "") + (k ? `${s.slice(0, -k)}.${s.slice(-k)}` : s); }; // a finite decimal if it is one: exact either way
const brief = (x) => x.replace(/\d{15,}/g, (d) => `${d.slice(0, 6)}…${d.slice(-6)}`), term = (x, letter, set) => { if (x === "0") return ""; const m = x[0] === "-" ? "-" : "+", s = x.replace("-", ""); return m + (letter && s === "1" ? "" : set(s)) + letter; };
const equation = (a, b, set) => `y^2=x^3${term(a, "x", set)}${term(b, "", set)}`, long = ([a1, a2, a3, a4, a6], set = flat) => `y^2${term(a1, "xy", set)}${term(a3, "y", set)}=x^3${term(a2, "x^2", set)}${term(a4, "x", set)}${term(a6, "", set)}`;
const sure = (x) => (x < 1e6 ? Math.abs(x).toFixed(x >= 100 ? 2 : 3) : Math.abs(x).toPrecision(6)), near = (x) => (x < 0 ? "-" : "") + (Math.abs(x) >= 1e6 ? Math.abs(x).toFixed(0) : sure(Math.abs(x)));
const at = (P, set = flat) => (P === "O" ? "O" : `(${set(P[0])},${set(P[1])})`), Z = (k) => `\\mathbb{Z}/${k}\\mathbb{Z}`, F_ = (p) => `\\mathbb{F}_{${p}}`;
const product = (l) => (l.length ? l.map(([p, e]) => (e === 1 ? p : `${p}^{${e}}`)).join("·") : "1"), power = (t, c) => [t && `${t}\\omega_1`, c && "\\omega_2/2"].filter(Boolean).join("+") || "0";
const done = new WeakSet(), HAT = document.createElement("span"); html(HAT)`<math><mover><mi>h</mi><mo>^</mo></mover></math>`;
function tidy(math) { // what formula() can't say: no space around a stroke, the hat, and the sign between two terms at the start of a colour
 if (!math || done.has(math)) return false; done.add(math); let changed = false;
 for (const o of math.querySelectorAll("mo, mi")) { const t = o.textContent; if (t === "/" || t === "|") { o.setAttribute("lspace", "0em"); o.setAttribute("rspace", "0em"); changed = true; } else if (t === "ĥ") o.replaceWith(HAT.querySelector("mover").cloneNode(true)); }
 const first = math.querySelector("msup + .moving > mo:first-child"); if (first) { first.setAttribute("form", "infix"); first.removeAttribute("lspace"); first.removeAttribute("rspace"); }
 return changed;
}
function set(e, tex) { setFormula(e, tex); if (tidy(e.querySelector("math")) && e.style.fontSize) { e.style.fontSize = ""; const w = e.clientWidth; if (w && e.scrollWidth > w) e.style.fontSize = `${Math.floor((10 * parseFloat(getComputedStyle(e).fontSize) * w) / e.scrollWidth) / 10}px`; } }
const LINES = ["f1", "f2", "f3", "p1", "p2", "p3", "t1", "t2", "t3", "t4", "t5", "s1", "s2", "l1", "l2", "a1"], used = new Set();
const put = (id, tex, colour) => { if (!tex) { $(id).hidden = true; return; } const e = $(id); used.add(id); e.hidden = false; e.className = colour ?? ""; set(e, tex); }, once = (e, tex) => { if (e.dataset.tex !== tex) { e.dataset.tex = tex; e.replaceChildren(formula(tex)); } }, narrow = () => innerWidth < 700, small = () => innerHeight <= 690 && innerWidth < innerHeight;

// - the engine: its answers come when they are there, the picture never waits
let sb = null, lost = false; const answers = new Map(), waiting = new Set();
const key = (s) => { const [a, b] = ab(s.object), d = common(a, b); return [Math.round(value(a) * d), Math.round(value(b) * d), d]; };
function ask(kind, ...args) { // the answer, or null: then it is asked for
 const k = `${kind} ${args}`; if (answers.has(k)) return answers.get(k);
 if (sb && !waiting.has(k)) { waiting.add(k); sb[kind](...args).then((r) => { waiting.delete(k); if (r === undefined) return; if (answers.size > 300) answers.clear(); answers.set(k, r); write(); dirty = true; }, (e) => { waiting.delete(k); answers.set(k, { failed: true }); if (!/longer than/.test(e.message)) console.warn(e.message); write(); }); }
 return null;
}
let rest = 0; // (the rank is asked for only when nothing has moved for a while)
function rankNow(s) { const r = rankOf(s); if (r) return r; const k = key(s), a = answers.get(`rank ${k}`); if (a) return a; clearTimeout(rest); if (sb) rest = setTimeout(() => { if (live.state.knobs.over === "Q" && String(key(live.state)) === String(k)) ask("rank", ...k); }, 700); return null; }

// - a state made ready for the pictures
function scene(s) {
 const { over: o, show: what, d } = s.knobs, E = real(s), [a, b] = ab(s.object), out = { over: o, E, w: innerWidth, h: innerHeight, eye: o === "F" ? HOME : eye?.at ?? HOME, dpr: before?.dpr ?? 1, box, pairAt: [value(a), value(b)], roots: o === "R" && what === "roots", twisted: o === "F" && what === "twist", points: [], gens: [], d: Number(d), rank: (A, B, D) => entry(A, B, D)[0] };
 out.dpr = Math.min(devicePixelRatio || 1, sharp, Math.sqrt(5e6 / (out.w * out.h)));
 const dress = (P) => P && { P, at: xy(s, P), z: placeOf({ object: s.object, P }) };
 if (o !== "F") {
  if (E.D) { out.P = dress(s.also.P); if (what === "sum") { out.Q = dress(s.also.Q); out.R = dress(sum(s, s.also.P, s.also.Q)); } }
  if (o === "Q" && E.D) {
   out.points = known(s).map((P) => ({ ...dress(P), finite: order(a, P) })); out.gens = (rankOf(s)?.gens ?? []).map(dress);
   out.list = multiples(a, s.also.P); out.order = order(a, s.also.P); n = Math.min(n, out.list.length); out.n = n;
   const t = s.also.P === "O" || out.order ? null : ask("walk", ...key(s), ...s.also.P.map((x) => x.split("/").concat("1").slice(0, 2))); out.height = t?.h?.[1] ?? 0; out.h_ = t?.h?.[0] ?? null;
  }
 } else {
  const { E: e, P, Q: q } = pair(s), l = walk(s); Object.assign(out, { E: e, P, Q: what === "sum" ? q : undefined, list: l.list, leap: l.leap, own: new Set(l.list.map(String)), step, free: !!s.also.own });
  if (what === "sum") { out.Q = q; out.R = same(P, e.bad) || same(q, e.bad) ? (E.D && !s.also.own && !s.also.barP && !s.also.barQ ? door(s).send(sum(s, s.also.P, s.also.Q)) : null) : e.add(P, q); }
  out.pairAt = e.p > 3 && e.short ? [e.a, e.b] : null; const m = door(s).mod; out.off = s.also.own && !m[0] && !m[1] && !m[2] ? m.slice(3) : null;
 }
 out.v = views(out, box); return out;
}

// - what is written
function write() {
 const s = live.state; if (!S) return; S = scene(s);
 const { over: o, show: what } = s.knobs, [a, b] = ab(s.object), p = Number(s.knobs.p), twoPoints = what === "sum";
 for (const [id, k] of [["toR", "R"], ["toQ", "Q"], ["toF", "F"]]) $(id).setAttribute("aria-pressed", String(o === k));
 const R = door(s), bad = singular(a, b) || val(delta(R.model), p) > 0; $("toF").className = bad && !s.also.own ? "bad" : ""; $("toF").setAttribute("aria-label", `over the field with ${p} elements${bad ? ", bad reduction" : ""}`);
 once($("Fp"), F_(p)); $("less").disabled = p === 2; $("more").disabled = p === 97;
 for (const [id, on] of [["sum", twoPoints], ["roots", what === "roots"], ["twist", what === "twist"]]) $(id).setAttribute("aria-pressed", String(on));
 $("sum").hidden = o !== "F" && !S.E.D; $("roots").hidden = o !== "R"; $("twist").hidden = o !== "F" || p < 5; $("denominator").hidden = $("a2").hidden = o !== "Q"; $("play").hidden = o !== "Q" || !S.list; signs(walking && !twoPoints);
 used.clear(); ({ R: writeR, Q: writeQ, F: writeF })[o](s, a, b, p, twoPoints); for (const k of LINES) if (!used.has(k)) $(k).hidden = true; if ($("sheet").open) sheet();
 say();
}
function writeR(s, a, b, _, two) {
 const { E } = S, flatten = !E.D, d = discriminant(a, b), j = flatten ? "" : invariant(a, b), jay = j.includes("/") ? `\\approx ${near(float(j))}` : `=${j}`;
 set($("title"), equation(a, b, written).replace("x^3", "x^3\\moving{") + "}");
 put("f1", `\\Delta =-16(4a^3+27b^2)=${written(d)}`);
 if (flatten) put("f2", ""); else { put("f2", small() ? "" : `j=${narrow() ? "1728·4a^3/(4a^3+27b^2)" : "1728\\frac{4a^3}{4a^3+27b^2}"}${jay}`); }
 put("f3", flatten ? "\\Delta =0\\text{: singular, not an elliptic curve}" : `E(\\mathbb{R})\\text{: ${E.kind === "two" ? "two components" : "one component"}}${small() ? `,\\quad j${jay}` : ""}`, "white");
 if (S.roots) { put("p1", "\\text{Roots of }f(x)=x^3+ax+b"); put("p2", "\\text{and }|f(x)|=1\\text{, that is }|y|=1"); }
 else if (flatten) { const r = E.r; put("p2", E.kind === "cusp" ? "\\text{Cusp at }(0,0)" : `\\text{Node at }(${r},0)\\text{, tangents ${E.kind === "node" ? "real" : "not real"}}`); put("p3", `\\text{Smooth points over }\\mathbb{C}\\text{: }${E.kind === "cusp" ? "\\mathbb{C}" : `\\mathbb{C}^{*}≅\\mathbb{C}/ \\mathbb{Z}\\omega_${E.kind === "node" ? 2 : 1}`}`); }
 else {
  const z = ({ z: [t, c] }) => power(t ? t.toFixed(3) : "", c), of = (P) => { const q = xy(s, P); return P === "O" ? "=O" : P.z ? (q ? `\\approx (${near(q[0])},${near(q[1])})` : "=O") : `=${at(P)}`; };
  if (two) { put("p1", `z(P)≡${z(S.P)}`, "P"); put("p2", `z(Q)≡${z(S.Q)}`, "Q"); put("p3", `z(P+Q)≡${z(S.R)}`, "R"); }
  else { put("p2", `\\moving{\\text{Drag }}P${of(s.also.P)}`); put("p3", `z(P)${narrow() && innerHeight < 780 ? "" : "=\\int_{O}^{P}\\frac{dx}{2y}"}≡${z(S.P)}`, "P"); }
 }
 // the periods: twelve digits at once, all thirty when the engine has them
 const t = flatten ? null : ask("lattice", ...key(s)), digits = (x, full) => full ? (innerWidth < 700 ? full.slice(0, innerWidth < 380 ? 22 : 26) + "…" : full) : x.toPrecision(12);
 if (!flatten) { put("t1", `\\text{real period }\\omega_1${t?.w1 ? "" : "\\approx "}${t?.w1 ? "=" : ""}\\exact{${digits(E.w1, t?.w1)}}`); put("t2", `\\text{period }\\omega_2${t?.w2 ? "=" : "\\approx "}${E.kind === "one" ? "\\frac{\\omega_1}{2}+" : ""}\\exact{${digits(E.h, t?.w2)}}i`); }
 else { put("t1", `\\text{real period }\\omega_1${E.kind === "point" ? `\\approx ${E.finite.toPrecision(11)}` : "=\\infty"}`); put("t2", `\\text{imaginary period }\\omega_2${E.kind === "node" ? `\\approx ${E.finite.toPrecision(11)}i` : "=\\infty"}`); }
 put("t3", flatten ? "" : "\\text{Same colour, same }z\\text{. The light: }dz/dt=1\\text{ per second.}");
 put("s1", flatten ? "" : "\\mathbb{C}/ \\Lambda ,\\quad \\Lambda =\\mathbb{Z}\\omega_1+\\mathbb{Z}\\omega_2\\text{, the periods of }dx/(2y)"); put("s2", "");
 if (E.tau) { const g = E.D < 0 ? Number(E.B > 0) : E.A <= 0 ? (E.B < 0 ? 0 : 2) : E.B <= 0 ? 3 : 4, [re, im] = t?.tau ? t.tau.map((x) => cutTo(x)) : E.tau.map((x) => (x === 0 || x === 1 || x === 0.5 ? String(x) : x.toFixed(5)));
  put("l1", `\\tau =${["\\omega_2/ \\omega_1", "-\\omega_1/ \\omega_2", "(\\omega_2-\\omega_1)/(2\\omega_2-\\omega_1)", "(\\omega_2-\\omega_1)/ \\omega_2", "\\omega_2/(\\omega_1-\\omega_2)"][g]}`); put("l2", `\\tau ${/\.\d{5}/.test(re + im) ? "\\approx " : "="}${re === "0" ? "" : `${re}+`}${im === "1" ? "" : im}i`, "white"); }
 else { put("l1", ""); put("l2", E.kind === "cusp" ? "" : "\\tau =i\\infty"); }
 put("a1", `\\moving{\\text{Drag }}(a,b)=(${written(a)},${written(b)})`);
}
const low = (x) => x.replace(/\d/g, (d) => String.fromCharCode(0x2080 + Number(d))); // I2* with a lowered 2
const cutTo = (x) => (x.includes(".") && x.split(".")[1].length > 5 ? Number(x).toFixed(5) : x);
const smallest = (t) => `\\Delta_{\\text{min}}=${t.delta[0] < 0 ? "-" : ""}${product(t.delta[1])}`;
function writeQ(s, a, b, p, two) {
 const { E } = S, r = E.D ? rankNow(s) : null, t = E.D ? ask("facts", ...key(s)) : null, finite = known(s).filter((P) => order(a, P)).length, tors = t?.torsion;
 set($("title"), equation(a, b, fr));
 const wide = (a + b).length > 10 ? written : flat; put("a1", `\\moving{\\text{Drag }}(a,b)=(${wide(a)},${wide(b)})`); once($("dd"), s.knobs.d === "1" ? "\\mathbb{Z}" : `\\frac{1}{${s.knobs.d}}\\mathbb{Z}`); $("up").disabled = s.knobs.d === "4"; $("down").disabled = s.knobs.d === "1";
 if (!E.D) {
  put("f1", "\\Delta =0\\text{: singular}", "white"); const root = { 1: 3, "-1": -3, 0.5: 6, "-0.5": -6 }[E.r];
  put("p2", E.r ? `\\text{Node at }(${Math.abs(E.r) === 1 ? E.r : `${E.r < 0 ? "-" : ""}\\frac{1}{2}`},0)\\text{, tangents over }\\mathbb{Q}(\\sqrt{${root}})` : "\\text{Cusp at }(0,0)"); put("p3", E.r ? "\\text{Smooth rational points: norm 1 there}" : "\\text{Smooth rational points: the additive group of }\\mathbb{Q}"); return;
 }
 const known_ = r?.rank ?? (r && r.low === r.high && !r.rest.length ? r.low : null), parts = [...(known_ === 0 ? [] : [known_ === null ? "\\mathbb{Z}^{r}" : known_ === 1 ? "\\mathbb{Z}" : `\\mathbb{Z}^{${known_}}`]), ...(tors ? tors.map(Z) : [t?.failed ? "E(\\mathbb{Q})_{\\text{tors}}" : "\\ldots"])];
 put("f1", `E(\\mathbb{Q})${parts.length ? `≅${parts.join("⊕")}` : "=\\{O\\}"}`, "white");
 put("f2", !r ? `\\text{rank ${sb ? "being computed" : lost ? "not known here" : "…"}}` : r.failed ? "\\text{rank not known here: the engine needs too long}" : known_ !== null ? `\\text{rank }${known_}\\text{, proved}` : r.rest.length ? `r\\ge ${r.low}\\text{ (an upper bound isn’t proved here)}` : `\\text{rank not known: }${r.low}\\le r\\le ${r.high}\\text{, ${r.low % 2 ? "odd" : "even"}}`);
 const P = s.also.P, h = S.h_;
 if (two) { put("p1", `P=${at(P)}`, "P"); put("p2", `Q=${at(s.also.Q)}`, "Q"); put("p3", `P+Q=${brief(at(S.R.P))}`, "R"); }
 else {
  put("f3", r?.gens?.length ? `\\moving{\\text{●}}\\text{ generator${r.gens.length > 1 ? "s" : ""} }${r.gens.map((g) => at(g)).join(",\\,")}` : "");
  put("p2", `${finite ? "\\text{◆ torsion, }" : ""}\\text{${known(s).length ? "●" : "no points with"} }x=p/q\\text{: }|p|,q\\le 1000`);
  put("p3", known(s).length || P !== "O" ? `\\moving{\\text{Tap a point: }}P=${brief(at(P))}${S.order || P === "O" ? ",\\,ĥ(P)=0" : h ? `,\\,ĥ(P)\\approx ${h}` : ""}` : "O\\text{ is the only point found.}");
  if (P === "O") put("s1", "\\text{Every multiple of }O\\text{ is }O.");
  else {
   const X = S.list[n - 1], nP = n === 1 ? "P" : `${n}P`; put("s1", X === "O" ? `${nP}=O` : `x(${nP})=${brief(X[0])}`, "white"); put("s2", S.order ? `P\\text{ has order }${S.order}` : "x(nP)\\text{: numerator | denominator, }\\moving{\\text{- - }}ĥ(P)\\,n^2/\\log 10");
  }
 }
 const model = minimal(a, b).model, own = model.join() === ["0", "0", "0", a, b].join();
 put("t1", own ? "\\text{minimal model: this one}" : `\\text{minimal model }${long(model)}`);
 const big = t?.N && String(t.N[1]).length > 6; put("t2", t?.N ? `N=${t.N[0].length > 1 || t.N[0][0]?.[1] > 1 ? `${product(t.N[0])}=` : ""}${t.N[1]}${big ? "" : `,\\quad ${smallest(t)}`}` : `${t?.failed ? "\\text{conductor: the engine needs too long}" : "N=\\ldots "},\\quad \\Delta_{\\text{min}}=${brief(delta(model))}`);
 put("t3", `${big ? `${smallest(t)},\\quad ` : ""}j=${brief(invariant(a, b))}`);
 put("l1", `E(\\mathbb{R})≅\\mathbb{R}/ \\mathbb{Z}${E.kind === "two" ? `×${Z(2)}` : ""}`);
 if (P !== "O") { const [u, c] = S.P.z, o = S.order; put("l2", o ? `z(P)=${power((() => { const k = Math.round(u * o) % o; if (!k) return ""; const g = ((x, y) => { while (y) [x, y] = [y, x % y]; return x; })(k, o); return `\\frac{${k / g}}{${o / g}}`; })(), c)}` : `z(P)\\approx ${power(u.toFixed(3), c)}`); }
}
function writeF(s, a, b, p, two) {
 const { E, P, Q: q, list } = S, f = (R) => (R ? `(${R[0]},${R[1]})` : "O"), [t1, t2, t3, t4, t5] = ["t1", "t2", "t3", "t4", "t5"], group = (m, k) => (k === 1 ? "\\{O\\}" : `${m > 1 ? `\\mathbb{Z}/${m}×` : ""}\\mathbb{Z}/${k}`);
 set($("title"), `\\moving{${E.short ? equation(String(E.a), String(E.b), flat) : long(E.model.map(String))}}`.replace("\\moving{y^2=x^3", "y^2=x^3\\moving{"));
 if (S.twisted) {
  const T = twist(E), d = E.F.d; put(t1, `\\text{Twist }E′:\\,${d < 0 ? "-" : d}${equation(String(E.a), String(E.b), flat)}\\text{, the same }x`, "twist");
  if (E.bad) put(t2, `\\text{Also singular. Smooth points }≅${group(T.m, T.n)}`); else { put(t2, `\\#E′(${F_(p)})=${p}+1+t=${T.N}`); put(t3, `E′(${F_(p)})≅${group(T.m, T.n)}`); put(t4, `\\#E(${F_(p)})=${p}+1-t=${E.N}`); put("s1", `\\text{Two points for each }x\\text{, and }O\\text{ twice: }2·${p}+2=${2 * p + 2}`); }
 } else {
  if (E.bad) {
   const where = `${E.kind === "cusp" ? "cusp" : "node"} at }${f(E.bad)}${E.kind === "split" ? "\\text{, split}" : E.kind === "nonsplit" ? "\\text{, nonsplit}" : ""}`;
   put(t1, s.also.own ? `\\Delta =0\\text{: ${where}` : singular(a, b) ? `\\Delta =0\\text{ over }\\mathbb{Q}\\text{ already: ${where}` : `\\text{Bad reduction: ${where}`, "white");
   put(t2, `\\#E_{\\text{smooth}}(${F_(p)})=${{ cusp: "p", split: "p-1", nonsplit: "p+1" }[E.kind]}=${E.N}\\text{, group }${group(E.m, E.n)}`);
  } else { put(t1, `\\#E(${F_(p)})=${p}+1-t=\\moving{${E.N}},\\quad t=${E.t}`); put(t2, `E(${F_(p)})≅\\exact{${group(E.m, E.n)}},\\quad j=${E.j}\\text{${E.t % p === 0 ? ", supersingular" : ""}}`); }
  const wild = same(P, E.bad);
  if (two) {
   const l = same(P, E.bad) || same(q, E.bad) ? undefined : E.slope(P, q), third = S.R && E.neg(S.R), g = path(E, P, q); put(t4, `P=${f(P)}`, "P"); put(t5, `Q=${f(q)}`, "Q");
   put("s1", l === undefined ? "\\text{The singular point has no sum over }" + F_(p) : `${l === null ? "\\text{vertical line}" : `\\text{${same(P, q) ? "tangent" : "line"} of slope }${l}${g && g.u[0] !== 1 ? `\\text{, drawn as }${g.u[1]}/${g.u[0]}` : ""}`}${third ? `\\text{, third point }${f(third)}` : ""}`);
   put("s2", l === undefined && !S.R ? "" : `P+Q=${f(S.R)}`, "white");
  } else {
   put(t4, `\\moving{\\text{Drag }}P=${f(P)}${wild ? "\\text{, the singular point}" : `\\text{, order }${list.length}${list.length === E.N && E.N > 1 ? "\\text{, a generator}" : ""}`}`, "P"); nth();
   put("s1", E.N === 1 ? "" : E.m === 1 ? `\\text{Below: }iG,\\,0\\le i\\le ${E.n - 1},\\,G=${f(E.G)}` : `\\text{Below: }iG_1+jG_2,\\,G_1=${f(E.G)},\\,G_2=${f(E.H)}`);
  }
 }
 put("l1", E.bad ? "\\Delta =0" : `\\pi^2${term(String(-E.t), "\\pi ", flat)}+${p}=0`, E.bad ? "" : "P"); put("l2", p > 3 ? `${p * p - p}\\text{ pairs }(a,b)\\text{ by }t` : "");
 put("a1", p > 3 && E.short ? `\\moving{\\text{Drag }}(a,b)=(${E.a},${E.b})` : `\\text{plane of }(a,b)\\text{: }p\\ge 5`);
}
function nth() { // the place of the light, over 𝔽ₚ
 const { list, E, P } = S, k = step % list.length, M = list[k]; if (S.leap === 0) { put("t5", ""); return; }
 put("t5", `${k === 1 ? "" : k || list.length}P=${M ? `(${M[0]},${M[1]})` : "O"}${same(M, E.bad) ? "\\text{, singular}" : ""}`, "white");
}
// one sentence: what one can do here, or what has just happened
const HELP = { R: "Drag P, or a and b. The buttons below lead to the same curve over ℚ and 𝔽ₚ.", Q: "Tap a rational point, choose a prime, and go on to 𝔽ₚ.", F: "The light goes P, 2P, 3P, … Take another prime, or drag P.", sum: "Drag P and Q. Then go through a door: the sum stays the sum.", roots: "Drag a and b: the three roots move.", twist: "The other half: for these x the cubic isn’t a square." };
function say() { const k = live.state.knobs, t = hint || (k.show === "one" ? HELP[k.over] : HELP[k.show]); if ($("say").textContent !== t) $("say").textContent = t; }
function sentence(s, t) { // from s to t
 const [x, y] = [s.knobs.over, t.knobs.over], [a, b] = ab(t.object), p = Number(t.knobs.p), P = t.also.P, moved = JSON.stringify(s.also.P) !== JSON.stringify(P);
 if (y === "F" && (x !== "F" || (s.knobs.p !== t.knobs.p && !t.also.own))) {
  const R = door(t), E = pair(t).E, red = R.send(P), f = red ? `(${red.map(plain)})` : "O", from = P === "O" ? "O" : `(${P.map((v) => plain(v.length > 9 ? `${v.slice(0, 7)}…` : v))})`, frac = [a, b].filter((v) => v.includes("/"));
  if (R.how === "scaled") return `${p} divides a denominator. With x\u00a0=\u00a0x′/${p ** (2 * R.k)}, y\u00a0=\u00a0y′/${p ** (3 * R.k)} it is gone, and modulo ${p} this is left.`;
  if (R.how === "minimal") return `Modulo ${p} this form isn’t good enough: here is the minimal model, reduced. P ↦ ${f}.`;
  if (P !== "O" && red === null) return `${p} divides the denominators of P, so P goes to O.`;
  if (E.bad) return `Modulo ${p} the curve gets a ${E.kind === "cusp" ? "cusp" : "node"}. P\u00a0=\u00a0${from}\u00a0↦\u00a0${f}${same(red, E.bad) ? ", the singular point" : ""}.`;
  return `Modulo ${p}: ${frac.length ? `${plain(frac[0])} ≡ ${plain(E.F.c(frac[0] === a ? E.a : E.b))}, ` : ""}P\u00a0=\u00a0${from}\u00a0↦\u00a0${f}. The rational points fall onto these.`;
 }
 if (x === "F" && y === "Q") return "No map leads back: infinitely many rational curves reduce to one. This is the curve, and P, that you left.";
 if (x === "F" && y === "R") return "No map leads back from 𝔽ₚ. This is the curve, and P, that you left.";
 if (x === "R" && y === "Q") return `${[a, b].some((v) => written(v).includes(".")) ? `What a finger sets is rational: ${[a, b].filter((v) => v.includes("/")).map((v) => `${plain(written(v))}\u00a0=\u00a0${plain(v)}`)[0]}. ` : "The same curve. "}${moved ? (P === "O" ? "No rational point is found, so P goes to O." : "P goes to the nearest rational point found.") : "P is rational and stays."}`;
 if (x === "Q" && y === "R") return "The same curve, the same P, among all real points.";
 return "";
}

// - what changes
function show(s) {
 if (!S) return; const old = before.state, door_ = old.knobs.over !== s.knobs.over; clearTimeout(rest);
 const a = S; if (s.also.P !== old.also.P || s.object !== old.object || s.knobs.p !== old.knobs.p || s.also.barP !== old.also.barP) { step = 1; tick = 0; } if (JSON.stringify(s.also.P) !== JSON.stringify(old.also.P)) n = 1;
 const next = sentence(old, s); if (next || door_ || s.knobs.show !== old.knobs.show || s.object !== old.object) hint = next;
 if (s.also.own && !old.also.own) hint = "Now this isn’t the reduction of the rational curve any more (the ring is). The way back leads to that one.";
 before = { state: s, dpr: a.dpr }; MAIN.classList.remove("atR", "atQ", "atF"); MAIN.classList.add(`at${s.knobs.over}`); if (door_) { measure(); clock = 0; if (s.knobs.over === "F") eye.home(0); }
 S = a; write(); undo(); place(); dirty = true;
 if (door_) {
  passing?.(); passing = null; $("light").hidden = false; MAIN.classList.remove("come"); void MAIN.offsetWidth; MAIN.classList.add("come");
  if (!calm.matches) { const from = { ...a, points: a.points.map((q) => ({ ...q, red: s.knobs.over === "F" && !s.also.own ? door(s).send(q.P) : null })) }; if (S.over === "F" && !S.free) S.hit = new Set(from.points.map((q) => String(q.red)));
   $("light").hidden = true; const draw = way(from, S, { over, clock }); glow.setTransform(1, 0, 0, 1, 0, 0); glow.clearRect(0, 0, over.width, over.height); size();
   const stop = glide(from.over === "F" ? 600 : S.over === "F" ? 1500 : 1100, (u) => draw(ink, u), () => { passing = null; dirty = true; $("light").hidden = false; }); passing = stop; }
 }
}
const undo = frame(live);
function go(to) { const { over: from } = live.state.knobs; hint = ""; if (from !== to) live.do("stand", { over: to }); }
for (const [id, k] of [["toR", "R"], ["toQ", "Q"], ["toF", "F"]]) hear($(id), "click", () => go(k));
for (const [id, d] of [["less", -1], ["more", 1]]) hear($(id), "click", () => { const p = primes[primes.indexOf(Number(live.state.knobs.p)) + d]; if (p) change({ knobs: { p: String(p) } }); });
for (const k of ["sum", "roots", "twist"]) hear($(k), "click", () => change({ knobs: { show: live.state.knobs.show === k ? "one" : k } }));
for (const [id, d] of [["up", 1], ["down", -1]]) hear($(id), "click", () => change({ knobs: { d: String(Number(live.state.knobs.d) + d) } }));
function signs(on) { $("sign").setAttribute("d", on ? "M8 6v12M16 6v12" : "M8 5l11 7-11 7z"); $("play").setAttribute("aria-pressed", String(on)); }
const stroll = (on) => { walking = on; tick = 0; signs(on); };
hear($("play"), "click", () => { if (live.state.knobs.show === "sum") { change({ knobs: { show: "one" } }); stroll(true); write(); } else stroll(!walking); }); hear($("play"), "keydown", (e) => { const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (k && S.list) { e.preventDefault(); stroll(false); nTo(n + k); } });
const nTo = (k) => { n = Math.max(1, Math.min(S.list.length, k)); write(); };

// - fingers
const pick = (list, x, y, far = Infinity) => list.reduce((m, [thing, q]) => { const d = q ? Math.hypot(q[0] - x, q[1] - y) : Infinity; return d < m.d ? { thing, d, q } : m; }, { thing: null, d: far });
function targets(where) { // the points one can choose: [point, place on the screen]
 const s = live.state, { v, E } = S;
 if (S.over === "F") return where === "strip" ? E.at.flatMap((row, j) => row.map((P, i) => [P ?? "O", v.group.to([i, j])])) : [["O", v.O], ...E.all.map((P) => [P, v.curve.to(P)])];
 if (S.over === "Q") return where === "left" ? [["O", v.ring.to([0, 0])], ...S.points.concat(S.gens).map((p) => [p.P, v.ring.to(p.z)])] : S.points.concat(S.gens).filter((p) => inside(v.curve.to(p.at), box.curve)).map((p) => [p.P, v.curve.to(p.at)]);
 return E.parts.flatMap((p, c) => p.map((q, k) => [{ z: [k % N, c] }, q && v.curve.to(q)])).filter(([, q]) => q && inside(q, box.curve));
}
const spotOf = (X, where) => { if (S.over === "F") { const w_ = where === "strip" ? S.E.where(X) : null; return where === "strip" ? w_ && S.v.group.to(w_) : X ? S.v.curve.to(X) : S.v.O; } if (where === "strip") { const { E } = S; return S.v.lattice.to([X.z[0] * E.w1 + (X.z[1] ? E.w2[0] / 2 : 0), X.z[1] ? E.w2[1] / 2 : 0]); } return where === "left" ? S.v.ring.to(X.z) : X.at && S.v.curve.to(X.at); };
function hold(x, y) {
 if (passing) return { what: "none" }; const o = S.over, d = !!live.state.knobs && S.E.D !== 0;
 if (inside([x, y], box.ab)) { if (!S.pairAt) return { what: "none" }; const q = S.v.ab.to(S.pairAt), on = Math.hypot(q[0] - x, q[1] - y) < (o === "R" ? 34 : 20); return { what: "ab", dx: on ? q[0] - x : 0, dy: on ? q[1] - y : 0 }; }
 const where = ["strip", "curve", "left"].find((k) => inside([x, y], box[k])); if (!where || (o !== "F" && !S.E.D) || S.roots || S.twisted) return { what: "none" };
 if (o === "Q" && where === "strip") return S.R === undefined && S.list && live.state.also.P !== "O" ? { what: "rows" } : { what: "none" }; if ((where === "left") !== (o === "Q") && where === "left") return { what: "none" };
 const far = (X) => { const q = X === undefined ? null : spotOf(X, where); return q ? Math.hypot(q[0] - x, q[1] - y) : 1e6; }, who = S.Q !== undefined && far(S.Q) < far(S.P) ? "Q" : "P", q = spotOf(S[who], where), on = far(S[who]) < (o === "R" ? 34 : 18);
 return { what: "point", where, who, dx: on ? q[0] - x : 0, dy: on ? q[1] - y : 0 };
}
function move(h, x, y, tap) {
 const s = live.state, o = S.over; x += h.dx ?? 0; y += h.dy ?? 0;
 if (h.what === "rows") { stroll(false); nTo(rows(box, S.list, S.height).at(y)); } else if (h.what === "ab") {
  let [a, b] = S.v.ab.from(x, y); const clamp = (v, l, m) => Math.max(l, Math.min(m, v)), pairOf = (A, B, d) => ({ object: w.takes && cubicOf(A, B, d) });
  if (o === "F") { const { h: m, low } = S.E.F; change({ also: { own: [clamp(Math.round(a), low, m), clamp(Math.round(b), low, m)] } }); } else if (o === "Q") { const d = Number(s.knobs.d); change(pairOf(clamp(Math.round(a * d), -4 * d, 3 * d), clamp(Math.round(b * d), -4 * d, 4 * d), d)); }
  else { const close = nodal.find(([u, v]) => Math.hypot(u - a, v - b) < 0.075); if (close) [a, b] = close; else { if (Math.abs(a) < 0.045) a = 0; if (Math.abs(b) < 0.045) b = 0; } change(pairOf(clamp(Math.round(a * 100), -440, 330), clamp(Math.round(b * 100), -420, 420), 100)); }
 } else if (h.what === "point") {
  let X; if (o === "R" && h.where === "strip") { const g = S.v.lattice, two = S.E.kind === "two" ? 2 : 1, r = Math.round(((g.y - y) / (g.h * g.s)) * two), k = Math.round((((x - g.x) / g.s - (two === 1 ? r * g.re : 0)) / S.E.w1) * N); X = { z: [((k % N) + N) % N, two === 2 ? Math.abs(r) % 2 : 0] }; }
  else X = pick(targets(h.where), x, y, tap && o === "Q" ? 34 : Infinity).thing;
  if (X === null) return; if (X.z) { const other = h.who === "P" ? s.also.Q : s.also.P; if (S.R !== undefined && other?.z && X.z[1] === other.z[1] && Math.abs(X.z[0] - other.z[0]) <= 8) X = other; else if (X.z[0] === 0 && !X.z[1]) X = "O"; }
  change({ also: { [o === "F" ? `bar${h.who}` : h.who]: X } });
 }
}
const cubicOf = (A, B, d) => cubic(Q.str(Q.div([BigInt(A), 1n], [BigInt(d), 1n])), Q.str(Q.div([BigInt(B), 1n], [BigInt(d), 1n])));
const onCurve = (x, y) => live.state.knobs.over !== "F" && !passing && inside([x, y], box.curve);
hear(STAGE, "wheel", (e) => { if (!onCurve(e.clientX, e.clientY)) { e.preventDefault(); e.stopImmediatePropagation(); } }, { passive: false });
eye = movement(STAGE, {
 start: HOME, near: 0.08, far: 1.6, reach: 12, lens: () => (S.over === "F" ? { focus: 1, x: 0, y: 0 } : S.v.curve.lens),
 moved: () => { if (S && S.over !== "F" && !passing && String(S.eye.to) + S.eye.dist !== String(eye.at.to) + eye.at.dist) { S.eye = eye.at; S.v = views(S, box); dirty = true; place(); } },
 mine: (e) => e.isPrimary || live.state.knobs.over !== "F", // (nothing to enlarge there)
 grab: (x, y) => { const h = hold(x, y); if (h.what === "none") return null; live.hold(); return { ...h, at: [x, y], from: live.state, far: false }; },
 drag: (h, x, y) => { h.far = true; move(h, x, y, false); },
 drop: (h, back) => { if (!h.far && !back) move(h, ...h.at, true); live.release(); if (back && live.state !== h.from) live.undo(); undo(); }, // (back: a second finger came, it was to be a pinch)
 pick: (x, y) => { if (!onCurve(x, y)) return null; const { thing, q } = pick(targets("curve"), x, y, 40); if (!thing) return null; const v = S.v.curve; return [(q[0] - v.x) / v.s, (v.y - q[1]) / v.s, 0]; },
});
eye.flat = true;
// a ball answers when a hand comes near: its light grows (curve.css)
const nearTo = (e) => { const q = e && S ? { ab: S.pairAt && S.v.ab.to(S.pairAt), P: S.over === "F" || S.P ? spotOf(S.P) : null, Q: S.Q === undefined ? null : spotOf(S.Q) } : {}, near = Object.keys(q).filter((k) => q[k]).sort((k, l) => far(k) - far(l))[0]; function far(k) { return Math.hypot(q[k][0] - e.clientX, q[k][1] - e.clientY); } for (const k of ["ab", "P", "Q"]) $(`k${k}`).classList.toggle("near", k === near && far(k) < 60); };
for (const k of ["pointermove", "pointerdown"]) hear(STAGE, k, nearTo); for (const k of ["pointerleave", "pointercancel"]) hear(STAGE, k, () => nearTo(null)); hear(STAGE, "pointerup", (e) => { if (e.pointerType !== "mouse") nearTo(null); });
// the same with the arrow keys
const ARROW = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
hear($("kab"), "keydown", (e) => { const d = ARROW[e.key]; if (!d || !S.pairAt) return; e.preventDefault(); const D = S.over === "Q" ? Number(live.state.knobs.d) : 100, [a, b] = S.pairAt; if (S.over === "F") { const { h, low } = S.E.F, k = [a + d[0], b + d[1]]; if (k.every((v) => v >= low && v <= h)) change({ also: { own: k } }); return; } const A = Math.round(a * D) + d[0], B = Math.round(b * D) + d[1], [l, m, u] = S.over === "Q" ? [-4, 3, 4] : [-4.4, 3.3, 4.2]; if (A >= l * D - 1e-6 && A <= m * D + 1e-6 && Math.abs(B) <= u * D + 1e-6) change({ object: cubicOf(A, B, D) }); });
for (const who of ["P", "Q"]) hear($(`k${who}`), "keydown", (e) => {
 const d = ARROW[e.key]; if (!d || !S[who === "Q" && S.Q === undefined ? "none" : who] && S.over !== "F") return; e.preventDefault(); const s = live.state;
 if (S.over === "F") { const at_ = S.E.where(S[who]) ?? [0, 0], X = S.E.at[(at_[1] + d[1] + S.E.m) % S.E.m][(at_[0] + d[0] + S.E.n) % S.E.n]; change({ also: { [`bar${who}`]: X ?? "O" } }); return; }
 if (S.over === "Q") { const l = known(s), i = l.findIndex((P) => String(P) === String(s.also[who])); if (l.length) change({ also: { [who]: l[(i + (d[0] || d[1]) + l.length) % l.length] } }); return; }
 let [t, c] = S[who].z; if (d[1]) c = S.E.kind === "two" ? 1 - c : 0; const k = (Math.round(t * N) + d[0] * (e.shiftKey ? 40 : 4) + N) % N; change({ also: { [who]: k || c ? { z: [k, c] } : "O" } });
});
function place() { const q = { ab: S.pairAt && S.v.ab.to(S.pairAt), P: S.over === "F" ? spotOf(S.P) : S.P && spotOf(S.P), Q: S.Q === undefined ? null : spotOf(S.Q) }; for (const k of ["ab", "P", "Q"]) { const e = $(`k${k}`), z = q[k]; e.hidden = !z && !(k === "P" && S.P) && !(k === "Q" && S.Q); if (z) { const y = Math.max(20, Math.min(S.h - 20, z[1])), x = Math.max(20, Math.min(S.w - 20, z[0])); e.style.transform = `translate(${x}px,${y}px)`; } } }

// - the sheet behind "i"
for (const e of document.querySelectorAll("#sheet .m")) e.replaceChildren(formula(e.textContent.trim()));
for (const c of w.claims) { const d = document.createElement("div"), f = document.createElement("p"); claim(d, c); f.className = "f"; set(f, c.formula); d.prepend(f); $("claims").append(d); }
hear($("info"), "click", () => sheet());
function sheet() {
 const s = live.state, [a, b] = ab(s.object), p = Number(s.knobs.p), ok = !singular(a, b), k = key(s), t = ok ? ask("lattice", ...k) : null, u = ok ? ask("facts", ...k) : null, eps = ok ? ask("sign", ...k) : null, r = ok ? ask("reduce", ...k, p) : null, R = door(s), E = S.over === "F" ? S.E : here({ ...s, also: { ...s.also, own: null } }), put_ = (id, ...all) => { $(id).hidden = !all[0]; if (all[0]) { $(id).replaceChildren(...all.flatMap((tex) => [formula(tex), " "])); for (const f of $(id).querySelectorAll("math")) tidy(f); } }, wait = sb ? "The engine is computing." : lost ? "The engine could not load." : "The engine is loading.";
 put_("x1", `a=${a},`, `b=${b},`, `\\Delta =${discriminant(a, b)}`); put_("x2", ok ? `j=${brief(invariant(a, b))}` : "\\Delta =0\\text{: not an elliptic curve}");
 put_("x3", t?.w1 && `\\omega_1=${t.w1}`); put_("x4", ...(!t?.w1 ? [] : float(discriminant(a, b)) < 0 ? ["\\omega_2=\\frac{\\omega_1}{2}+", `${t.w2}\\,i`] : [`\\omega_2=${t.w2}\\,i`])); put_("x5", t?.w1 && "\\tau =γ(\\omega_2/ \\omega_1)", t?.w1 && `=${t.tau[0] === "0" ? "" : `${t.tau[0]}+`}${t.tau[1]}\\,i`); put_("x11", t?.w1 && `γ=\\begin{pmatrix}${t.g[0]} & ${t.g[1]} \\\\ ${t.g[2]} & ${t.g[3]}\\end{pmatrix}`);
 $("x6").textContent = !ok ? "" : u?.N ? `Conductor ${u.N[1]}. Torsion: ${u.torsion.length ? u.torsion.map((m) => `ℤ/${m}ℤ`).join(" × ") : "trivial"}. Bad primes with Kodaira symbol and Tamagawa number: ${u.bad.map(([q, m, c]) => `${q}: ${low(m)}, ${c}`).join("; ")}.${eps && !eps.failed ? ` Sign of the functional equation: ${eps < 0 ? "−1" : "+1"}, so the rank is ${eps < 0 ? "odd" : "even"}.` : ""}` : u?.failed ? "The engine needs too long for the conductor of this curve." : wait;
 $("x7").textContent = S.over === "F" && s.also.own ? "The curve over 𝔽ₚ shown now was chosen there; the lines below are about the reduction of the rational one." : "";
 put_("x8", `\\text{equation used at }${p}\\text{: }`, long(R.model, fr));
 const S0 = here({ ...s, also: { ...s.also, own: null } }), mine = S0.bad ? { cusp: 0, split: 1, nonsplit: -1 }[S0.kind] : S0.t, fits = r?.kod && r.ap === mine && (r.f > 0) === !!S0.bad && (r.f > 1) === (S0.kind === "cusp");
 $("x9").textContent = !ok ? "The cubic is singular over ℚ, so there is no elliptic curve to reduce." : r?.kod ? `Engine: ${r.f ? `bad reduction, Kodaira symbol ${low(r.kod)}, Tamagawa number ${r.tam}, conductor exponent ${r.f}` : "good reduction"}, trace ${plain(r.ap)}. ${fits ? "The page’s own reduction and count say the same." : "The page finds something else: one of the two is wrong."}` : r?.failed ? "The engine needs too long here." : wait;
 if (r?.kod && !fits) console.error(`engine and page differ at ${p}: ${JSON.stringify(r)}`);
 const l = S.over === "F" && !E.bad && p > 3 && E.short ? ask("look", p, E.a, E.b, E.F.d) : null, T = l && !l.failed ? twist(E) : null;
 if (T) { const good = l.N === E.N && l.t === E.t && l.j === E.j && l.D === E.D && l.ss === (E.t === 0) && l.twist === T.N && l.two === E.N * T.N && l.inv.join() === (E.m > 1 ? [E.m, E.n] : E.n > 1 ? [E.n] : []).join() && l.tinv.join() === (T.m > 1 ? [T.m, T.n] : T.n > 1 ? [T.n] : []).join() && l.gens.every((G) => E.where(G)); $("x10").textContent = `Engine, over 𝔽ₚ with p = ${p}: ${l.N} points, t = ${plain(l.t)}, group ${l.inv.map((m) => `ℤ/${m}`).join(" × ") || "trivial"}, j = ${plain(l.j)}, Δ = ${plain(l.D)}, the twist has ${l.twist} points, over the field with p² elements there are ${l.two}. ${good ? "The page counts by itself and finds the same." : "The page finds something else: one of the two is wrong."}`; if (!good) console.error(`engine and page differ over F_${p}: ${JSON.stringify(l)}`); } else $("x10").textContent = "";
}

for (const [id, tex] of [["sum", "P+Q"], ["roots", "x\\in \\mathbb{C}"], ["twist", "E′"], ["toR", "\\mathbb{R}"], ["toQ", "\\mathbb{Q}"]]) $(id).append(formula(tex));
for (const m of document.querySelectorAll("math")) tidy(m);
// - every frame
function measure() { for (const k of ["curve", "strip", "left", "ab"]) { const r = $(k === "ab" ? "ab" : k).getBoundingClientRect(); box[k] = { x: r.left, y: r.top, w: r.width, h: r.height }; } box = { ...box }; }
function size() { for (const c of [canvas, over]) { const [x, y] = [Math.round(S.w * S.dpr), Math.round(S.h * S.dpr)]; if (c.width !== x || c.height !== y) { c.width = x; c.height = y; } } }
function fit() { measure(); S = scene(live.state); write(); size(); place(); dirty = true; }
function run(t) {
 const dt = Math.min(0.25, (t - last) / 1000); last = t; requestAnimationFrame(run);
 const gap = t - was; if (!passing && gap < 400) { lag = gap > 34 ? lag + 1 : Math.max(0, lag - 1); if (lag > 24) MAIN.classList.add("steady"); } // (a device that is too slow for it: the light stands still)
 const moved = dirty; slow = moved && t - was > 24 && t - was < 400 ? slow + 1 : moved ? Math.max(0, slow - 1) : slow; was = t; if (slow > 9 && sharp > 1.4 && !passing) { sharp *= 0.8; slow = 0; fit(); }
 if (passing || !S) return; const { over: o } = S; let turn = false;
 if (dirty) { dirty = false; delete S.hit; size(); base(ink, S, false, $("light")); turn = true; }
 if (!calm.matches && !$("sheet").open) {
  if (o === "R") { clock += dt; turn = true; } else if (S.R !== undefined) { if (o === "F") { clock += dt; turn = true; } }
  else if (o === "Q") { if (walking && S.list && live.state.also.P !== "O") { tick += dt; if (tick > (n === S.list.length ? 2.2 : 0.85)) { tick = 0; n = (n % S.list.length) + 1; write(); turn = true; } } }
  else if (!S.twisted) { tick += dt; if (tick > 0.34) { tick = 0; step = (step + 1) % S.list.length; S.step = step; nth(); turn = true; } }
 }
 if (turn) moving(glow, S, o === "F" && calm.matches ? null : clock);
}
before = { state: live.state, dpr: 1 }; fit(); undo(); if (calm.matches) stroll(false);
new ResizeObserver(() => { if (!passing) fit(); }).observe($("curve")); addEventListener("resize", fit);
requestAnimationFrame((t) => {
 last = t; run(t); performance.mark("first picture");
 exact().then((e) => { sb = e; write(); }, () => { lost = true; write(); });
});
export { live, change, answers, S as scene_ }; // (for the tests)
