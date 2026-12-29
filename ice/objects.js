// Mathematical objects in one exact written form (objects.md). Exact numbers are texts, "-5/2"; a rounded one is
// {"rounded":"2.38"}, off by less than one unit of its last place. read() gives a checked object, or throws.
export class Refused extends Error {}
export const record = Object.fromEntries, keys = Object.keys, no = (why) => { throw new Refused(why); }, make = (n, f) => Array.from({ length: n }, (_, i) => f(i));
export const MOST = 60000; // characters in one object's written form

// - fractions: [numerator, denominator], BigInt, lowest terms, denominator > 0
const abs = (a) => (a < 0n ? -a : a), gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return abs(a); };
const frac = (n, d = 1n) => { const g = (gcd(n, d) || 1n) * (d < 0n ? -1n : 1n); return [n / g, d / g]; };
export const isRounded = (x) => x !== null && typeof x === "object" && "rounded" in x;
const places = (x) => 10n ** BigInt((x.rounded.split(".")[1] ?? "").length);
export const Q = {
 of(x) { if (isRounded(x)) return frac(BigInt(x.rounded.replace(".", "")), places(x)); const [n, d = 1] = String(x).split("/"); return frac(BigInt(n), BigInt(d)); },
 add: ([a, b], [c, d]) => frac(a * d + c * b, b * d), sub: ([a, b], [c, d]) => frac(a * d - c * b, b * d),
 mul: ([a, b], [c, d]) => frac(a * c, b * d), div: ([a, b], [c, d]) => (c ? frac(a * d, b * c) : no("A division by zero.")),
 cmp: ([a, b], [c, d]) => { const x = a * d - c * b; return x > 0n ? 1 : x < 0n ? -1 : 0; },
 str: ([a, b]) => (b === 1n ? `${a}` : `${a}/${b}`), float: ([a, b]) => Number(a) / Number(b),
};
export const float = (x) => Q.float(Q.of(x));
export const round = (x, digits = 6) => { const s = Number(x).toFixed(digits); return { rounded: Number(s) ? s : s.replace("-", "") }; };

// - strict reading
export const say = (x) => { const s = JSON.stringify(x) ?? String(x); return s.length > 40 ? s.slice(0, 40) + "…" : s; };
const not = (why, x) => no(`${why}, not ${say(x)}.`), plain = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
function shape(x, what, must, may = "") { // an object with exactly these keys
 if (!plain(x)) not(`${what} must be written in braces`, x);
 must = must.split(" ").filter(Boolean);
 for (const k of must) if (!Object.hasOwn(x, k)) no(`${what} needs "${k}".`);
 for (const k of keys(x)) if (!must.includes(k) && !may.split(" ").includes(k)) no(`${what} has a key ${say(k)} that isn't known.`);
 return x;
}
function list(x, what, least, most, f = (y) => y) {
 if (!Array.isArray(x)) not(`${what} must be a list`, x);
 if (x.length < least || x.length > most) no(`${what}: ${x.length} entries, allowed are ${least === most ? least : `${least} to ${most}`}.`);
 return x.map((y, i) => f(y, `${what}, entry ${i + 1}`));
}
const count = (x, what, from, to) => (Number.isInteger(x) && x >= from && x <= to ? x : not(`${what} must be a whole number from ${from} to ${to}, without quotes`, x));
const oneOf = (x, what, ...all) => (all.includes(x) ? x : not(`${what} must be one of ${all.join(", ")}`, x));
function words(x, what, most = 600) {
 if (typeof x !== "string" || !x.trim() || x.length > most) no(`${what} must be a text of at most ${most} characters.`);
 return /[^\P{C}\n]|[\p{Zl}\p{Zp}]/u.test(x) ? no(`${what} has characters one doesn't see.`) : x;
}
function exact(x, what, whole) { // -> its canonical text
 if (typeof x === "number") no(`${what}: write numbers in quotes, "${x}", so that they stay exact.`);
 if (typeof x !== "string" || x.length > 300 || !(whole ? /^-?\d+$/ : /^-?\d+(\/0*[1-9]\d*)?$/).test(x)) not(`${what} must be an integer${whole ? "" : " or a fraction"} in quotes, of at most 300 characters`, x);
 return Q.str(Q.of(x));
}
const integer = (x, what) => exact(x, what, true);
function number(x, what) { // exact, or marked as rounded
 if (!plain(x)) return exact(x, what);
 const s = shape(x, what, "rounded").rounded;
 if (typeof s !== "string" || s.length > 300 || !/^-?(0|[1-9]\d*)(\.\d+)?$/.test(s)) not(`${what}: a rounded number is a decimal in quotes`, s);
 return { rounded: /[1-9]/.test(s) ? s : s.replace("-", "") };
}
const modulus = (over) => (over[0] === "G" ? BigInt(over.slice(3, -1)) : 0n);
function ring(x, ...all) { // ZZ, QQ, RR (where numbers may be rounded) or GF(p)
 if (typeof x !== "string" || !/^GF\([1-9]\d{0,8}\)$/.test(x)) return oneOf(x, '"over"', ...all, "GF(p)");
 const p = Number(modulus(x)); let d = 2;
 while (d * d <= p && p % d) d++;
 return p > 1 && d * d > p ? x : no(`${p} isn't a prime.`);
}
const entry = (over) => (x, what) => {
 if (over === "RR") return number(x, what);
 const s = exact(x, what, over !== "QQ"), p = modulus(over);
 return p && (BigInt(s) < 0n || BigInt(s) >= p) ? no(`${what} must be from 0 to ${p - 1n} in ${over}, not ${s}.`) : s;
};
const twice = (list, what) => { if (new Set(list.map((x) => JSON.stringify(x))).size < list.length) no(`${what} stands there twice.`); return list; };

// - equal: true, false, or null: it can't be known
const all = (list) => (list.includes(false) ? false : list.includes(null) ? null : true);
function deep(a, b) {
 if (isRounded(a) || isRounded(b)) {
  const [n, d] = Q.sub(Q.of(a), Q.of(b)), room = [a, b].reduce((s, x) => (isRounded(x) ? Q.add(s, [1n, places(x)]) : s), [0n, 1n]);
  return Q.cmp([abs(n), d], room) >= 0 ? false : null;
 }
 if (typeof a !== "object" || typeof b !== "object") return a === b;
 const k = keys(a);
 return k.length === keys(b).length && all(k.map((i) => Object.hasOwn(b, i) && deep(a[i], b[i])));
}

// - LaTeX, as look.js sets it
const cut = (s) => (s.length > 24 ? `${s.slice(0, 9)}\\ldots ${s.slice(-6)}` : s);
const tex = (x) => { if (isRounded(x)) return x.rounded.replace(/^-?/, "$&{\\approx}"); const [, m, n, d] = /^(-?)(\d+)\/?(\d*)$/.exec(x); return m + (d ? `\\frac{${cut(n)}}{${cut(d)}}` : cut(n)); };
const power = (x, k) => (k ? (k === 1 ? x : `${x}^{${k}}`) : "");
function sum(terms, most = 8) {
 const out = terms.filter(([c]) => c !== "0").map(([c, m]) => { const t = tex(c); return (t[0] === "-" ? "-" : "+") + (m && /^-?1$/.test(t) ? m : t.replace("-", "") + m); });
 return out.length ? out.slice(0, most).join("").replace(/^\+/, "") + (out.length > most ? "+\\cdots" : "") : "0";
}
const field = (over) => (modulus(over) ? `\\mathbb{F}_{${modulus(over)}}` : `\\mathbb{${over[0]}}`);
const grid = (rows, most = 5) => (rows.length > most || rows[0].length > most ? "" : `\\begin{pmatrix}${rows.map((r) => r.map(tex).join(" & ")).join(" \\\\ ")}\\end{pmatrix}`);

// - lattices: positive definite? and a normal form of the group that rows generate
function positive(a) {
 for (let k = 0; k < a.length; k++) {
  if (a[k][k][0] <= 0n) return false;
  for (let i = k + 1; i < a.length; i++) { const f = Q.div(a[i][k], a[k][k]); a[i] = a[i].map((x, j) => Q.sub(x, Q.mul(f, a[k][j]))); }
 }
 return true;
}
function hermite(rows) {
 const f = rows.map((r) => r.map(Q.of)), den = f.flat().reduce((m, [, d]) => (m / gcd(m, d)) * d, 1n), a = f.map((r) => r.map(([n, d]) => n * (den / d)));
 for (let c = 0, r = 0; r < a.length; c++) for (;;) {
  const left = [...a.keys()].filter((i) => i >= r && a[i][c]).sort((i, j) => (abs(a[i][c]) < abs(a[j][c]) ? -1 : 1));
  if (!left.length) break;
  [a[r], a[left[0]]] = [a[left[0]], a[r]];
  if (a[r][c] < 0n) a[r] = a[r].map((x) => -x);
  a.forEach((row, i) => { if (i !== r) { const q = (row[c] - (((row[c] % a[r][c]) + a[r][c]) % a[r][c])) / a[r][c]; a[i] = row.map((x, j) => x - q * a[r][j]); } });
  if (left.length === 1) { r++; break; }
 }
 return a.map((r) => r.map((x) => Q.str(frac(x, den))).join(" ")).join(";");
}

// - permutation groups: a chain of stabilisers (Schreier, Sims); in then(p, q) p acts first
const then = (p, q) => p.map((i) => q[i]), inverse = (p) => { const q = []; p.forEach((x, i) => { q[x] = i; }); return q; }, trivial = (p) => p.every((x, i) => x === i);
function chain(o) {
 const levels = [], less = (g) => g.map((x) => x - 1);
 const sift = (g, i) => { for (; i < levels.length; i++) { const u = levels[i].way.get(g[levels[i].base]); if (!u) return g; g = then(g, inverse(u)); } return g; };
 function extend(i, g) {
  if (trivial(g)) return;
  if (!levels[i]) { const base = g.findIndex((x, k) => x !== k); levels[i] = { base, gens: [], way: new Map([[base, g.map((_, k) => k)]]) }; }
  const l = levels[i], todo = [...l.way.keys()].map((b) => [b, g]);
  l.gens.push(g);
  while (todo.length) {
   const [b, s] = todo.pop(), c = s[b], u = then(l.way.get(b), s);
   if (l.way.has(c)) extend(i + 1, sift(then(u, inverse(l.way.get(c))), i + 1));
   else { l.way.set(c, u); for (const t of l.gens) todo.push([c, t]); }
  }
 }
 for (const g of o.gens) extend(0, sift(less(g), 0));
 return { order: levels.reduce((n, l) => n * BigInt(l.way.size), 1n), has: (g) => trivial(sift(less(g), 0)) };
}
export const groupOrder = (o) => String(chain(o).order), inGroup = (o, g) => chain(o).has(g);
export function cycles(g) { // [2,1,4,3] -> [[1,2],[3,4]]
 const seen = new Set(), out = [];
 g.forEach((_, i) => { const c = []; for (let j = i + 1; !seen.has(j); j = g[j - 1]) { seen.add(j); c.push(j); } if (c.length > 1) out.push(c); });
 return out;
}

// - is a monic integer polynomial irreducible over QQ? P is a prime, larger than twice any coefficient of a factor (Mignotte's
// bound), so f has a true factor only if some product of different factors mod P is one: all are tried.
const P = 2n ** 127n - 1n, mod = (x) => ((x % P) + P) % P, trim = (f) => { while (f.length && !f.at(-1)) f.pop(); return f; };
function inv(a) { let [r, s, x, y] = [P, mod(a), 0n, 1n]; while (s) { const q = r / s; [r, s, x, y] = [s, r - q * s, y, x - q * y]; } return mod(x); }
function divide(f, g, m = mod) { // -> [quotient, rest]
 const r = f.slice(), q = [], k = g.at(-1) === 1n ? 1n : inv(g.at(-1));
 while (r.length >= g.length) { const c = m(r.at(-1) * k), s = r.length - g.length; q[s] = c; g.forEach((x, i) => { r[s + i] = m(r[s + i] - c * x); }); r.pop(); }
 return [q, trim(r)];
}
const times = (f, g) => { const h = Array(Math.max(f.length + g.length - 1, 0)).fill(0n); f.forEach((a, i) => g.forEach((b, j) => { h[i + j] = mod(h[i + j] + a * b); })); return trim(h); };
const minus = (f, g) => trim(make(Math.max(f.length, g.length), (i) => mod((f[i] ?? 0n) - (g[i] ?? 0n))));
const common = (f, g) => { while (g.length) [f, g] = [g, divide(f, g)[1]]; const k = inv(f.at(-1)); return f.map((x) => mod(x * k)); };
const raise = (f, e, m) => { let r = [1n]; for (; e; e >>= 1n) { if (e & 1n) r = divide(times(r, f), m)[1]; f = divide(times(f, f), m)[1]; } return r; };
function irreducible(f) {
 let rest = f.map(mod), x = [0n, 1n], a = 1n;
 const parts = [];
 for (let d = 1; rest.length > 1; d++) {
  if (2 * d > rest.length - 1) { parts.push(rest); break; }
  x = raise(x, P, rest);
  const todo = [common(rest, minus(x, [0n, 1n]))];
  rest = divide(rest, todo[0])[0];
  while (todo.length) { // factors of degree d
   const h = todo.pop();
   if (h.length - 1 <= d) { if (h.length > 1) parts.push(h); continue; }
   const w = common(h, minus(raise([a++, 1n], (P ** BigInt(d) - 1n) / 2n, h), [1n]));
   todo.push(w, divide(h, w)[0]);
  }
 }
 for (let s = 1; s < 2 ** (parts.length - 1); s++) {
  const g = parts.reduce((b, p, i) => ((s >> i) & 1 ? times(b, p) : b), [1n]).map((c) => (2n * c > P ? c - P : c));
  if (!divide(f, g, (c) => c)[1].length) return false;
 }
 return true;
}

// - expressions; no decimals in them, for a decimal is rounded
const CALLS = record("sin cos tan exp log sqrt abs atan sinh cosh tanh".split(" ").map((k) => [k, Math[k]]));
const GREEK = "pi alpha beta gamma delta epsilon kappa lambda mu nu rho sigma omega".split(" ");
function parse(text, what, known) { // -> "12", "x" or [sign, part, part]
 const marks = words(text, what, 400).match(/\d+(\.\d*)?|[A-Za-z]\w*|\S/g), knows = Array.isArray(known) ? (s) => known.includes(s) : known;
 let at = 0, level = 0;
 const next = (...s) => s.includes(marks[at]) && marks[at++], need = (s) => next(s) || no(`${what}: "${s}" is missing.`);
 function add() {
  if (++level > 40) no(`${what} is nested too deeply.`);
  let a = next("-") ? ["neg", mul()] : mul(), s;
  while ((s = next("+", "-"))) a = [s, a, mul()];
  level--; return a;
 }
 function mul() { let a = pow(), s; while ((s = next("*", "/"))) a = [s, a, pow()]; return a; }
 function pow() { const a = atom(); if (!next("^")) return a; if (++level > 40) no(`${what} is nested too deeply.`); const b = next("-") ? ["neg", pow()] : pow(); level--; return ["^", a, b]; }
 function atom() {
  const m = marks[at++];
  if (m === "(") { const a = add(); need(")"); return a; }
  if (/^\d+$/.test(m)) return String(BigInt(m));
  if (/^\d/.test(m)) no(`${what}: ${m} is a decimal; write a fraction, which is exact.`);
  if (m && (Object.hasOwn(CALLS, m) || knows(m + "("))) { need("("); const a = add(); need(")"); return [m, a]; }
  return m === "pi" || m === "e" || (m && knows(m)) ? m : no(`${what}: ${m ? say(m) + " isn't expected there" : "it ends too early"}.`);
 }
 const tree = add();
 return at < marks.length ? no(`${what}: ${say(marks[at])} isn't expected there.`) : tree;
}
const RANK = { "+": 1, "-": 1, neg: 1, "*": 2, "/": 2, "^": 3 }, rank = (t) => (typeof t === "string" ? 4 : RANK[t[0]] ?? 4);
function show(t, tex) { // canonical text or LaTeX
 if (typeof t === "string") { const [u, d] = t.split("_"); return tex ? (GREEK.includes(u) ? `\\${u} ` : u) + (d ? `_{${d}}` : "") : t; }
 const [s, a, b] = t, A = show(a, tex), B = b && show(b, tex), wrap = (x) => (tex ? `\\left(${x}\\right)` : `(${x})`), group = (x, y, least) => (rank(x) < least ? wrap(y) : y);
 if (s === "neg") return "-" + group(a, A, 2);
 if (s === "^") return tex ? `${CALLS[a[0]] && !/abs|sqrt/.test(a[0]) ? wrap(A) : group(a, A, 4)}^{${B}}` : `${group(a, A, 4)}^${group(b, B, 3)}`;
 if (tex && s === "/") return `\\frac{${A}}{${B}}`;
 if (tex && s === "*") return `${group(a, A, 2)}${/^(\d|\\frac)/.test(B) ? "\\cdot " : "\\,"}${group(b, B, 3)}`;
 if (RANK[s]) return group(a, A, RANK[s]) + s + group(b, B, RANK[s] + 1);
 if (!tex) return `${s}(${A})`;
 return s === "sqrt" ? `\\sqrt{${A}}` : s === "exp" ? `e^{${A}}` : s === "abs" ? `\\left|${A}\\right|` : (s[0] === "d" ? `\\partial_{${s[1]}}` : `\\${s === "atan" ? "arctan" : s}`) + wrap(A);
}
function value(t, at) { // floating point, for drawing
 if (typeof t === "string") return /^\d/.test(t) ? Number(t) : at[t] ?? (t === "pi" ? Math.PI : Math.E);
 const [s, a, b] = t, x = value(a, at), y = b && value(b, at);
 return s === "+" ? x + y : s === "-" ? x - y : s === "*" ? x * y : s === "/" ? x / y : s === "^" ? x ** y : s === "neg" ? -x : CALLS[s](x);
}
export const evaluate = (f, at) => value(parse(f, "The expression", keys(at)), at);
const named = (x) => typeof x === "string" && /[a-z]/.test(x);
const place = (x, what) => (named(x) ? show(parse(x, what, [])) : number(x, what)); // "1/2", "2*pi" or rounded
export const placeAt = (x) => (named(x) ? evaluate(x, {}) : float(x));
const placeTex = (x) => (named(x) ? show(parse(x, "", []), true) : tex(x));
const interval = (x, what) => { const e = list(x, what, 2, 2, place), [a, b] = e.map(placeAt); return Number.isFinite(b - a) && a < b ? e : no(`${what} must go from a smaller number to a larger one.`); };

// - pictures: { lines: [[[x, y], ...]], dots: [[x, y], ...] }, floating point
const dots = (d) => ({ lines: [], dots: d }), circle = (n) => make(n, (i) => [Math.sin((2 * Math.PI * i) / n), Math.cos((2 * Math.PI * i) / n)]);
function curve(a, b, most, ...fs) { // where |f| < most
 const lines = [];
 for (const f of fs) for (let i = 0, l = null, x0 = a; i <= 160; i++) {
  const x = a + ((b - a) * i) / 160, on = (t) => Math.abs(f(t)) < most, now = on(x);
  if (now && !l) lines.push((l = []));
  if (i && now !== on(x0)) { let [u, v] = now ? [x, x0] : [x0, x]; for (let k = 0; k < 40; k++) { const m = (u + v) / 2; if (on(m)) u = m; else v = m; } l.push([u, f(u)]); }
  if (now) l.push([x, f(x)]); else l = null;
  x0 = x;
 }
 return { lines, dots: [] };
}
export function roots(c) { // of a monic polynomial, c[0] the constant term: Weierstrass's iteration
 const n = c.length - 1, size = Math.min(3, 1 + Math.max(...c.map(Math.abs))), by = ([a, b], [u, v]) => [a * u - b * v, a * v + b * u], z = circle(n).map(([x, y]) => [x * size + 0.13, y * size]);
 for (let k = 0; k < 300; k++) z.forEach((w, i) => {
  const p = c.reduceRight((s, a) => { const [x, y] = by(s, w); return [x + a, y]; }, [0, 0]), [a, b] = z.reduce((q, v, j) => (j === i ? q : by(q, [w[0] - v[0], w[1] - v[1]])), [1, 0]), d = a * a + b * b || 1e-30, [u, v] = by(p, [a / d, -b / d]);
  z[i] = [w[0] - u, w[1] - v];
 });
 return z;
}

// - the kinds. random(r): r(n) is one of 0, ..., n-1
const K = {}, S = (x) => x.map(String);
const valued = (what, f, random) => ({ read: (x) => ({ value: f(shape(x, what, "value").value, what) }), latex: (o) => tex(o.value), random });
K.integer = valued("An integer", integer, (r) => ({ value: String((r(2) ? 1 : -1) * r(10 ** (1 + r(6)))) }));
K.rational = valued("A rational", exact, (r) => ({ value: Q.str(frac(BigInt(r(400) - 200), BigInt(1 + r(60)))) }));
const total = (e) => e.reduce((a, b) => a + b, 0);
K.polynomial = {
 read(x) {
  shape(x, "A polynomial", "over vars terms");
  const over = ring(x.over, "ZZ", "QQ", "RR"), vars = twice(list(x.vars, "vars", 1, 6, (v) => (typeof v === "string" && /^[a-z]\d?$/.test(v) ? v : not(`A variable is a letter, perhaps with a digit`, v))), "A variable");
  const terms = list(x.terms, "terms", 0, 2000, (t, w) => { const [c, e] = list(t, w, 2, 2), a = entry(over)(c, w); return a === "0" ? no(`${w} has the coefficient 0; leave it out.`) : [a, list(e, w, vars.length, vars.length, (k, v) => count(k, v, 0, 1000))]; });
  twice(terms.map(([, e]) => e), "A power");
  return { over, vars, terms: terms.sort(([, a], [, b]) => { const i = a.findIndex((k, j) => k !== b[j]); return total(b) - total(a) || b[i] - a[i]; }) };
 },
 latex: (o) => sum(o.terms.map(([c, e]) => [c, e.map((k, i) => power(o.vars[i].replace(/\d/, "_{$&}"), k)).join("")])),
 picture(o) {
  if (o.vars.length > 1 || modulus(o.over) || !o.terms.length) return null;
  const c = o.terms.map(([a, [k]]) => [float(a), k]), [a0, n] = c[0], wide = Math.max(1, ...c.slice(1).map(([a, k]) => 1.8 * Math.abs(a / a0) ** (1 / (n - k))));
  const p = (x) => c.reduce((s, [a, k]) => s + a * x ** k, 0);
  return curve(-wide, wide, 1.5 * wide + Math.abs(p(0)), p);
 },
 random: (r) => ({ over: "ZZ", vars: ["x"], terms: make(3 + r(4), (i) => [String(r(19) - 9), [i]]).filter(([c]) => c !== "0") }),
};
const order = (a, b) => { for (let i = 0; i < a.length; i++) { const c = Q.cmp(Q.of(a[i]), Q.of(b[i])); if (c) return c; } return 0; };
K.points = {
 read(x) {
  const dim = count(shape(x, "A set of points", "dim points").dim, "dim", 1, 8);
  return { dim, points: twice(list(x.points, "points", 0, 5000, (p, w) => list(p, w, dim, dim, number)).sort(order), "A point") };
 },
 equal: (a, b) => (a.dim !== b.dim || a.points.length !== b.points.length || [[a, b], [b, a]].some(([s, t]) => s.points.some((p) => t.points.every((q) => deep(p, q) === false))) ? false : deep(a, b) || null),
 latex: (o) => { const n = o.points.length; return n > 3 || o.dim > 3 ? `${n}\\text{ points in }\\mathbb{R}^{${o.dim}}` : `\\{${o.points.map((q) => `(${q.map(tex).join(",\\,")})`).join(",\\ ")}\\}`; },
 picture: (o) => dots(o.points.map((p) => { const [x, y = 0, z = 0] = p.map(float); return [x + 0.45 * z, y + 0.3 * z]; })),
 random: (r) => ({ dim: 2, points: [...new Set(make(3 + r(12), () => `${r(21) - 10} ${r(21) - 10}`))].map((s) => s.split(" ")) }),
};
K.graph = {
 read(x) {
  const n = count(shape(x, "A graph", "n edges").n, "n", 0, 500);
  return { n, edges: twice(list(x.edges, "edges", 0, 5000, (e, w) => { const [i, j] = list(e, w, 2, 2, (v, u) => count(v, u, 1, n)); return i === j ? no(`${w} goes from ${i} to itself.`) : i < j ? [i, j] : [j, i]; }), "An edge").sort((a, b) => a[0] - b[0] || a[1] - b[1]) };
 },
 latex: (o) => `G\\text{: ${o.n} vertices, ${o.edges.length} edges}`,
 picture: (o) => { const p = circle(o.n); return { lines: o.edges.map(([i, j]) => [p[i - 1], p[j - 1]]), dots: p }; },
 random: (r) => { const n = 5 + r(6); return { n, edges: make(n * n, (k) => [1 + Math.floor(k / n), 1 + (k % n)]).filter(([i, j]) => i < j && r(5) < 2) }; },
};
K["permutation-group"] = {
 read(x) {
  const degree = count(shape(x, "A permutation group", "degree gens").degree, "degree", 1, 64);
  return { degree, gens: twice(list(x.gens, "gens", 0, 16, (g, w) => { twice(list(g, w, degree, degree, (i, v) => count(i, v, 1, degree)), `${w}: a value`); return g.every((i, k) => i === k + 1) ? no(`${w} is the identity; leave it out.`) : [...g]; }), "A generator").sort((a, b) => { const i = a.findIndex((v, k) => v !== b[k]); return a[i] - b[i]; }) };
 },
 equal(a, b) { const g = chain(a); return a.degree === b.degree && g.order === chain(b).order && b.gens.every(g.has); },
 latex: (o) => { const s = o.gens.map((g) => cycles(g).map((c) => `(${c.join("\\ ")})`).join("")).join(",\\ "); return s.length < 90 ? `\\langle ${s}\\rangle` : `\\langle ${o.gens.length}\\text{ generators}\\rangle\\le S_{${o.degree}}`; },
 random: (r) => { const n = 4 + r(5), g = make(2, () => { const p = make(n, (i) => i + 1); p.forEach((_, i) => { const j = i + r(n - i); [p[i], p[j]] = [p[j], p[i]]; }); return p; }); return { degree: n, gens: g.filter((p, i) => p.some((x, k) => x !== k + 1) && !(i && String(p) === String(g[0]))) }; },
};
K.lattice = {
 read(x) {
  const by = "gram" in shape(x, "A lattice", "", "basis gram") ? "gram" : "basis";
  if ("basis" in x === "gram" in x) no('A lattice needs either "basis" or "gram".');
  const n = by === "gram" ? x.gram?.length : x.basis?.[0]?.length, m = list(x[by], by, 1, 24, (r, w) => list(r, w, n || 1, Math.min(n || 1, 24), number)), a = m.map((r) => r.map(Q.of));
  if (JSON.stringify(m).length > 6000) no("The lattice's numbers are too long.");
  if (by === "gram" && m.some((r, i) => r.some((c, j) => say(c) !== say(m[j][i])))) no("The Gram matrix isn't symmetric.");
  return positive(by === "gram" ? a : a.map((r) => a.map((s) => r.map((c, i) => Q.mul(c, s[i])).reduce(Q.add)))) ? { [by]: m } : no(by === "gram" ? "The Gram matrix isn't positive definite." : "The rows of the basis are linearly dependent.");
 },
 equal(a, b) {
  if (a.gram || b.gram) return Boolean(a.gram && b.gram) && deep(a.gram, b.gram);
  return a.basis.length !== b.basis.length || a.basis[0].length !== b.basis[0].length ? false : [a.basis, b.basis].flat(2).some(isRounded) ? null : hermite(a.basis) === hermite(b.basis);
 },
 latex: (o) => { const m = o.basis ?? o.gram, g = grid(m, 4); return o.basis ? `\\Lambda=\\mathbb{Z}^{${m.length}}${g || "B"}\\subset\\mathbb{R}^{${m[0].length}}` : `\\Lambda\\cong\\mathbb{Z}^{${m.length}}\\text{, Gram matrix }${g || "G"}`; },
 picture(o) {
  const m = (o.basis ?? o.gram).map((r) => r.map(float)), [[a, b = 0], [c, d] = []] = m, w = Math.sqrt(a);
  if (m.length !== 2) return null;
  const [u, v] = o.basis ? [[a, b], [c, d]] : [[w, 0], [b / w, Math.sqrt(d - (b * b) / a)]];
  return dots(make(81, (k) => [(k % 9) - 4, Math.floor(k / 9) - 4]).map(([i, j]) => [i * u[0] + j * v[0], i * u[1] + j * v[1]]));
 },
 random: (r) => { for (;;) { const [a, b, c, d] = make(4, () => r(11) - 5); if (a * d !== b * c) return { basis: [S([a, b]), S([c, d])] }; } },
};
K.matrix = {
 read(x) { const over = ring(shape(x, "A matrix", "over rows").over, "ZZ", "QQ", "RR"), n = x.rows?.[0]?.length || 1; return { over, rows: list(x.rows, "rows", 1, 64, (r, w) => list(r, w, n, Math.min(n, 64), entry(over))) }; },
 latex: (o) => grid(o.rows) || `M\\in ${field(o.over)}^{${o.rows.length}\\times ${o.rows[0].length}}`,
 random: (r) => ({ over: "ZZ", rows: ((n) => make(n, () => make(n, () => String(r(19) - 9))))(2 + r(3)) }),
};
K["number-field"] = {
 read(x) {
  const poly = list(shape(x, "A number field", "poly").poly, "poly", 2, 13, (c, w) => (integer(c, w).length > 25 ? no(`${w} has too many digits.`) : integer(c, w)));
  if (poly.at(-1) !== "1") no('The last entry of "poly", the coefficient of the highest power, must be 1.');
  return irreducible(poly.map(BigInt)) ? { poly } : no("The polynomial isn't irreducible over ℚ.");
 },
 latex: (o) => `\\mathbb{Q}(\\alpha),\\ ${sum(o.poly.map((c, i) => [c, power("\\alpha ", i)]).reverse())}=0`, picture: (o) => dots(roots(o.poly.map(Number))),
 random: (r) => { for (;;) { const f = [...make(2 + r(3), () => BigInt(r(13) - 6)), 1n]; if (irreducible(f)) return { poly: S(f) }; } },
};
const AI = ["a1", "a2", "a3", "a4", "a6"];
export function discriminant(o) {
 const [a, b, c, d, e] = AI.map((k) => Q.of(o[k] ?? 0)), k = (n, ...x) => x.reduce(Q.mul, [BigInt(n), 1n]), plus = (...x) => x.reduce(Q.add), p = modulus(o.over);
 const b2 = plus(k(1, a, a), k(4, b)), b4 = plus(k(2, d), k(1, a, c)), b6 = plus(k(1, c, c), k(4, e)), b8 = plus(k(1, a, a, e), k(4, b, e), k(-1, a, c, d), k(1, b, c, c), k(-1, d, d));
 const D = plus(k(-1, b2, b2, b8), k(-8, b4, b4, b4), k(-27, b6, b6), k(9, b2, b4, b6));
 return p ? String(((D[0] % p) + p) % p) : Q.str(D);
}
K["elliptic-curve"] = {
 read(x) {
  const o = { over: ring(shape(x, "An elliptic curve", "over a4 a6", "a1 a2 a3").over, "QQ") };
  for (const k of AI) { const c = entry(o.over)(k in x ? x[k] : "0", k); if (c !== "0" || k > "a3") o[k] = c; }
  return discriminant(o) === "0" ? no("The discriminant is 0: the curve is singular.") : o;
 },
 latex(o) { const t = (k, m) => [o[k] ?? "0", m]; return `${sum([["1", "y^{2}"], t("a1", "xy"), t("a3", "y")])}=${sum([["1", "x^{3}"], t("a2", "x^{2}"), t("a4", "x"), t("a6", "")])}${o.over === "QQ" ? "" : `\\ \\text{over }${field(o.over)}`}`; },
 picture(o) {
  const [a, b, c, d, e] = AI.map((k) => float(o[k] ?? 0)), p = Number(modulus(o.over)), f = (x) => ((x + b) * x + d) * x + e, half = (s) => (x) => s * Math.sqrt(f(x) + (a * x + c) ** 2 / 4) - (a * x + c) / 2;
  if (p) return p > 200 ? null : dots(make(p * p, (k) => [k % p, Math.floor(k / p)]).filter(([x, y]) => (y * y + a * x * y + c * y - f(x)) % p === 0));
  const w = 1.6 * Math.max(1, Math.abs(b + (a * a) / 4), Math.abs(d + (a * c) / 2) ** (1 / 2), Math.abs(e + (c * c) / 4) ** (1 / 3));
  return curve(-w, 1.4 * w, 2 * w, half(1), half(-1));
 },
 random: (r) => { for (;;) { const o = { over: "QQ", a4: String(r(21) - 10), a6: String(r(21) - 10) }; if (discriminant(o) !== "0") return o; } },
};
export function sturm(level, weight) { // forms are equal if their coefficients up to here are
 let index = level, m = level;
 for (let p = 2; m > 1; p++) if (m % p === 0) { index += index / p; while (m % p === 0) m /= p; }
 return Math.floor((weight * index) / 12);
}
K["modular-form"] = {
 read(x) {
  shape(x, "A modular form", "level weight q");
  const level = count(x.level, "level", 1, 10000), weight = count(x.weight, "weight", 1, 100), need = sturm(level, weight) + 1, q = list(x.q, "q", 1, 4000, exact);
  if (weight % 2) no("The weight must be even for Γ0(N).");
  if (q.length < need) no(`${q.length} coefficients don't fix the form; ${need} are needed (Sturm's bound).`);
  return q.every((c) => c === "0") ? no("All coefficients are 0.") : { level, weight, q };
 },
 equal(a, b) { const n = Math.min(a.q.length, b.q.length), l = (a.level / Number(gcd(BigInt(a.level), BigInt(b.level)))) * b.level; return a.weight !== b.weight || a.q.slice(0, n).some((c, i) => c !== b.q[i]) ? false : n > sturm(l, a.weight) || null; },
 latex: (o) => `${sum(o.q.map((c, i) => [c, power("q", i)]), 4).replace(/(\+\\cdots)?$/, "+\\cdots")}\\in M_{${o.weight}}(\\Gamma_{0}(${o.level}))`,
 random: (r) => { const c = 1 + r(999); return { level: 1, weight: 4, q: S(make(16, (m) => c * (m ? 240 * total(make(m, (i) => (m % (i + 1) ? 0 : (i + 1) ** 3))) : 1))) }; }, // (c times Eisenstein's E4)
};
K.function = {
 read(x) { shape(x, "A function", "f on"); return { f: show(parse(x.f, "f", ["x"])), on: interval(x.on, "on") }; },
 equal: (a, b) => all([...a.on.map((s, i) => (named(s) || named(b.on[i]) ? s === b.on[i] || null : deep(s, b.on[i]))), a.f === b.f || null]),
 latex: (o) => `f(x)=${show(parse(o.f, "f", ["x"]), true)},\\quad ${placeTex(o.on[0])}\\le x\\le ${placeTex(o.on[1])}`,
 picture: (o) => curve(...o.on.map(placeAt), 1e6, (x) => evaluate(o.f, { x })),
 random: (r) => ({ f: [`${1 + r(4)}*sin(${1 + r(5)}*x)+cos(${1 + r(7)}*x)`, `x^${2 + r(4)}-${1 + r(6)}*x`][r(2)], on: ["-2", "2"] }),
};
const fieldValues = (o) => o.values.split(" ").map((s) => (o.mark === "exact" ? s : { rounded: s }));
K["grid-field"] = {
 read(x) {
  shape(x, "A grid field", "shape box at mark values");
  const size = list(x.shape, "shape", 1, 3, (n, w) => count(n, w, 2, 4096)), n = size.reduce((a, b) => a * b), at = oneOf(x.at, "at", "nodes", "centres"), mark = oneOf(x.mark, "mark", "exact", "rounded"), box = list(x.box, "box", size.length, size.length, interval);
  if (typeof x.values !== "string" || x.values.length > MOST) no(`"values" must be one text, the numbers with a space between two, at most ${MOST} characters.`);
  const v = list(x.values.split(" "), "values", n, n, (s, w) => (mark === "exact" ? exact(s, w) : number({ rounded: s }, w).rounded));
  return { shape: size, box, at, mark, values: v.join(" ") };
 },
 equal: (a, b) => all([deep([a.shape, a.at, a.box], [b.shape, b.at, b.box]), deep(fieldValues(a), fieldValues(b))]),
 latex: (o) => `u\\in\\mathbb{R}^{${o.shape.join("\\times ")}}\\text{, ${o.mark}, at the ${o.at}}`,
 random: (r) => ({ shape: [8, 8], box: [["0", "1"], ["0", "1"]], at: "centres", mark: "exact", values: make(64, () => r(10)).join(" ") }),
};
const AXES = ["x", "y", "z"], UNKNOWN = ["h", "p", "u", "v", "w"];
const anySlope = (t) => /^([hpuvw](_(x{0,4}y{0,4}z{0,4}|tt?))?|d[xyz]\(|[A-Za-z]+)$/.test(t);
K.pde = {
 read(x) {
  shape(x, "A PDE", "box unknowns", "until constants"); shape(x.box, "box", "x", "y z");
  const axes = AXES.filter((a) => a in x.box), timed = "until" in x, constants = {}, unknowns = {}, box = record(axes.map((a) => [a, interval(x.box[a], a)])), until = timed && place(x.until, "until");
  if (timed && !(placeAt(until) > 0)) no('"until", the final time, must be > 0.');
  if ("z" in box && !("y" in box)) no("A box with z needs y, too.");
  for (const k of keys(shape(x.constants ?? {}, "constants", "", keys(x.constants ?? {}).join(" "))).sort()) constants[k] = (/^[A-Za-z]$/.test(k) || GREEK.indexOf(k) > 0) && !"xyzte".includes(k) && !UNKNOWN.includes(k) ? place(x.constants[k], k) : no(`A constant can't be called ${say(k)}.`);
  const mine = UNKNOWN.filter((u) => u in shape(x.unknowns, "unknowns", "", UNKNOWN.join(" "))), known = [...axes, ...keys(constants)], later = timed ? [...known, "t"] : known;
  if (!mine.length) no("There is no unknown.");
  const here = (s) => { const [u, d] = s.split("_"); return later.includes(s) || (/^d[xyz]\($/.test(s) && axes.includes(s[1])) || (mine.includes(u) && (d === undefined || (/^x{0,4}y{0,4}z{0,4}$/.test(d) && d.length > 0 && d.length < 5 && [...d].every((a) => axes.includes(a))))); };
  for (const u of mine) {
   const q = shape(x.unknowns[u], u, timed ? "eq start edge" : "eq edge"), [l, r] = list(q.eq, `${u}: eq`, 2, 2), rate = [`${u}_t`, `${u}_tt`].indexOf(l) + 1, tidy = (names) => (s, w) => show(parse(s, w, names));
   if (timed && !rate) no(`The equation of ${u} must begin with ${u}_t or ${u}_tt, since there is a final time.`);
   const o = (unknowns[u] = { eq: [timed ? l : tidy(here)(l, `${u}: eq`), tidy(here)(r, `${u}: eq`)] });
   if (timed) o.start = list(q.start, `${u}: start`, rate, rate, tidy(known));
   shape(q.edge, `${u}: edge`, axes.join(" "));
   o.edge = record(axes.map((a) => [a, q.edge[a] === "periodic" ? "periodic" : list(q.edge[a], `${u}: edge ${a}`, 2, 2, (c, w) => { const [s, v] = list(c, w, 1, 2); return oneOf(s, w, "value", "slope", "none") === "none" ? (list(c, w, 1, 1), [s]) : [s, tidy(later)(v ?? "", w)]; })]));
  }
  for (const a of axes) if (new Set(mine.map((u) => unknowns[u].edge[a] === "periodic")).size > 1) no(`All unknowns must be periodic in ${a}, or none.`);
  return { box, ...(timed && { until }), ...(keys(constants).length && { constants }), unknowns };
 },
 equal: (a, b) => (String([keys(a.box), keys(a.unknowns)]) === String([keys(b.box), keys(b.unknowns)]) ? deep(a, b) || null : false),
 latex: (o) => Object.values(o.unknowns).map((u) => u.eq.map((s) => show(parse(s, "", anySlope), true)).join("=")).join(",\\quad "),
 random: (r) => ({ box: { x: ["0", "1"] }, until: "1", constants: { k: `1/${2 + r(30)}` }, unknowns: { u: { eq: ["u_t", "k*u_xx"], start: [`sin(${1 + r(5)}*pi*x)+sin(${6 + r(4)}*pi*x)/${2 + r(4)}`], edge: { x: [["value", "0"], ["value", "0"]] } } } }),
};

// - statements and proofs: truth follows from what is known
const squeeze = (s) => s.replace(/\s+/g, " ").trim(), AXIOMS = ["propext", "Classical.choice", "Quot.sound"];
K.proof = {
 read(x) {
  const lean = shape(x, "A proof", "in of", "version text axioms steps").in === "lean", o = { in: oneOf(x.in, "in", "lean", "words"), of: words(x.of, "of", 2000) };
  shape(x, "A proof", `in of ${lean ? "version text axioms" : "steps"}`);
  if (!lean) return { ...o, steps: list(x.steps, "steps", 1, 40, (s, w) => words(s, w)) };
  const t = words(x.text, "text", 20000), axioms = list(x.axioms, "axioms", 0, 3, (a, w) => oneOf(a, w, ...AXIOMS));
  if (/\b(sorry|admit|axiom)\b/.test(t)) no("The proof has a gap, so it isn't one.");
  return squeeze(t).startsWith(squeeze(o.of) + " :=") ? { ...o, version: words(x.version, "version", 120), text: t, axioms } : no("The proof doesn't begin with the statement it is said to prove.");
 },
 equal: (a, b) => deep(a, b) || null,
 latex: (o) => `\\text{proof ${o.in === "lean" ? `in Lean, ${o.text.split("\n").length} lines` : `in words, ${o.steps.length} steps`}}`,
 random: (r) => { const a = 11 + r(80), b = 2 + r(8); return { in: "words", of: `${a} · ${b} = ${a * b}.`, steps: [`${10 * b} · ${Math.floor(a / 10)} + ${b} · ${a % 10} = ${a * b}.`] }; },
};
const BY = ["lean", "literature", "counterexample", "cases", "open"];
K.statement = {
 read(x, deepness) {
  if (plain(x) && "truth" in x) no("A statement's truth isn't written down; it follows from what is known.");
  const o = { says: words(shape(x, "A statement", "says known", "formula lean").says, "says") };
  if ("formula" in x) o.formula = words(x.formula, "formula");
  if ("lean" in x) o.lean = words(x.lean, "lean", 2000);
  o.known = list(x.known, "known", 1, 4, (k, w) => {
   const by = oneOf(plain(k) && k.by, w, ...BY), has = (keys) => shape(k, w, `by ${keys}`), t = (key) => words(k[key], key);
   if (by === "lean") { const proof = inner(has("proof").proof, deepness); return proof.in === "lean" && squeeze(proof.of) === squeeze(o.lean ?? "") ? { by, proof } : no('What is proved in Lean needs a proof in Lean of exactly the statement under "lean".'); }
   if (by === "literature") return has("reference"), { by, reference: t("reference") };
   if (by === "counterexample") return { by, object: inner(has("object why").object, deepness), why: t("why") };
   if (by === "cases") return has("checked how"), { by, checked: t("checked"), how: t("how") };
   return { by, asof: /^\d{4}(-\d\d)?$/.test(has("asof").asof) ? String(k.asof) : no('"asof" must be a year or a month, "2026-12".') };
  }).sort((a, b) => BY.indexOf(a.by) - BY.indexOf(b.by));
  const has = (...by) => o.known.some((k) => by.includes(k.by)), proved = has("lean", "literature"), wrong = has("counterexample");
  return proved && wrong ? no("It is said to be both proved and false.") : (proved || wrong) && has("open") ? no("What is proved or false isn't open.") : o;
 },
 equal: (a, b) => a.says === b.says || null, // (what is known of it isn't part of it)
 latex: (o) => o.formula ?? `\\text{${o.says.replace(/[{}\\]/g, "")}}`,
 random: (r) => { const a = 2 + r(40), b = 2 + r(40), c = a * b, d = c + r(2) * (1 + r(5)); return { says: `${a} · ${b} = ${d}.`, known: [c === d ? { by: "literature", reference: "The multiplication table" } : { by: "counterexample", object: { kind: "integer", value: String(c) }, why: `${a} · ${b} = ${c}` }] }; },
};
// what a page may show of a statement
export function verdict(o) {
 const all = read(o).known, cases = all.find((k) => k.by === "cases"), k = all.find((x) => x.by !== "cases") ?? {}, seen = cases ? ` Checked for ${cases.checked} (${cases.how}).` : "";
 if (k.by === "open") return { truth: null, mark: "open", words: `Open as of ${k.asof}: neither proved nor refuted.${seen}` };
 if (k.by === "counterexample") return { truth: false, mark: "false", words: `False: ${k.why}.` };
 return k.by ? { truth: true, mark: "proved", words: `Proved: ${k.reference ?? `the proof was checked by ${k.proof.version}`}.` } : { truth: null, mark: "checked", words: `Not proved here.${seen}` };
}

// - the doors
export const KINDS = keys(K);
const known = (kind) => (KINDS.includes(kind) ? K[kind] : no(`The kind ${say(kind)} isn't known.`)), done = new WeakSet();
const freeze = (x) => { if (x !== null && typeof x === "object") Object.values(Object.freeze(x)).forEach(freeze); return x; };
function inner(x, deepness = 0) { // an object, perhaps inside a statement
 if (deepness > 3) no("The objects are nested too deeply.");
 if (!plain(x)) not(`An object is written in braces`, x);
 const { kind, ...rest } = x;
 return { kind, ...known(kind).read(rest, deepness + 1) };
}
export function read(x) { // a text or a value -> the checked object, frozen
 if (done.has(x)) return x;
 if (typeof x === "string") {
  if (x.length > MOST) no(`The text has ${x.length} characters, more than the ${MOST} allowed.`);
  try { x = JSON.parse(x); } catch { no("The text isn't JSON."); }
 }
 let o;
 try { o = inner(x); } catch (e) { throw e instanceof Refused ? e : new Refused("The object can't be read."); }
 if (JSON.stringify(o).length > MOST) no(`The object is longer than ${MOST} characters.`);
 done.add(freeze(o));
 return o;
}
export const write = (o) => JSON.stringify(read(o)), latex = (o) => K[(o = read(o)).kind].latex(o), picture = (o) => K[(o = read(o)).kind].picture?.(o) ?? null;
export function equal(a, b) { // the same object? (not: isomorphic)
 a = read(a); b = read(b);
 if (a.kind !== b.kind) return [a, b].every((o) => /^(integer|rational)$/.test(o.kind)) && a.value === b.value;
 return K[a.kind].equal ? K[a.kind].equal(a, b) : deep(a, b);
}
export function dice(seed) { // -> r(n), one of 0, ..., n-1
 let s = (Math.imul(count(seed, "The seed", 0, 4294967295), 2654435761) ^ 0x5bd1e995) >>> 0 || 1;
 const step = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>>= 0); };
 for (let i = 0; i < 8; i++) step();
 return (n) => step() % n;
}
export const random = (kind, seed) => read({ kind, ...known(kind).random(dice(seed)) });
