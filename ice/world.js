// A world: a page for a family of objects. Its state is object + knobs + eye; it can be undone and sent as an address (world.md).
import { read, write, latex, float, Q, isRounded, record, no, say } from "./objects.js";

const each = Object.entries;
export const LONGEST = 6000; // characters in an address

// - knobs: { says, from, to, step, start } with exact numbers, or { says, of: ["one", "another"], start }
export const steps = (k) => Q.div(Q.sub(Q.of(k.to), Q.of(k.from)), Q.of(k.step));
export function turned(k, v, what) { // a knob's value, or a sentence
 if (k.of) return k.of.includes(v) ? v : no(`${what} must be one of ${k.of.join(", ")}, not ${say(v)}.`);
 const s = read({ kind: "rational", value: v }).value, at = Q.div(Q.sub(Q.of(s), Q.of(k.from)), Q.of(k.step));
 return at[1] === 1n && at[0] >= 0n && at[0] <= steps(k)[0] ? s : no(`${what} goes from ${k.from} to ${k.to} in steps of ${k.step}; ${s} isn't one of them.`);
}
export const snap = (k, x) => { const n = Math.round(Math.max(0, Math.min(1, (x - float(k.from)) / (float(k.to) - float(k.from)))) * Q.float(steps(k))); return Q.str(Q.add(Q.of(k.from), Q.mul([BigInt(n), 1n], Q.of(k.step)))); }; // the value nearest to a finger

// - the declaration (test/workshop.mjs checks that it's complete)
export function world(d) {
 const w = { knobs: {}, eye: {}, numbers: {}, gives: {}, things: {}, acts: {}, checks: {}, ...d, claims: (d.claims ?? []).map(read) };
 w.carries = [d.start, ...(d.carries ?? []), ...w.claims].map(read);
 w.start = begin(w, d.start);
 return Object.freeze(w);
}

// - states: { object, knobs: { z: "1/2" }, eye: { yaw: 30 } }
const taken = (w, x) => { // a statement or a proof only if the world itself brings it: anybody can write "proved"
 const o = read(x), fits = w.takes.kinds.includes(o.kind) ? w.takes.fits?.(o) ?? true : `This page takes ${w.takes.kinds.join(" or ")}, not ${o.kind}.`;
 if (fits !== true) no(fits);
 return /^(statement|proof)$/.test(o.kind) && !w.carries.some((c) => write(c) === write(o)) ? no(`This ${o.kind} doesn't come from this page, so what it says of itself isn't taken over.`) : o;
};
export const begin = (w, object) => state(w, { object, knobs: record(each(w.knobs).map(([k, v]) => [k, v.start])), eye: record(each(w.eye).map(([k, v]) => [k, v[2]])) });
function state(w, s) {
 const eye = {}, knobs = {};
 for (const [k, v] of each(w.knobs)) knobs[k] = turned(v, s.knobs[k], k);
 for (const [k, [from, to]] of each(w.eye)) { const v = s.eye[k]; eye[k] = Number.isInteger(v) && v >= from && v <= to ? v : no(`${k} is a whole number from ${from} to ${to}, not ${say(v)}.`); }
 return Object.freeze({ object: taken(w, s.object), knobs: Object.freeze(knobs), eye: Object.freeze(eye) });
}
export function changed(w, s, c) { // a state and { object, knobs, eye }, each perhaps -> the next state
 for (const [part, of] of [["knobs", w.knobs], ["eye", w.eye]]) for (const k of Object.keys(c[part] ?? {})) if (!Object.hasOwn(of, k)) no(`There is no ${say(k)} among the ${part}.`);
 for (const k of Object.keys(c)) if (!["object", "knobs", "eye"].includes(k)) no(`A change has no part ${say(k)}.`);
 return state(w, { object: c.object ?? s.object, knobs: { ...s.knobs, ...c.knobs }, eye: { ...s.eye, ...c.eye } });
}

// - the address: [edition, object, [knobs], [eye]] as JSON in base64url
export function address(w, s) {
 const bytes = new TextEncoder().encode(JSON.stringify([w.edition, s.object, Object.values(s.knobs), Object.values(s.eye)]));
 const text = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
 return text.length > LONGEST ? no("This object is too large for an address.") : text;
}
export function fromAddress(w, text) { // a stranger may have written it: checked in full, or refused
 if (typeof text !== "string" || text.length > LONGEST || !/^[\w-]+$/.test(text)) no("This address isn't one of ours.");
 let x;
 try { x = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0)))); } catch { no("This address is damaged."); }
 if (!Array.isArray(x) || x.length !== 4 || !Array.isArray(x[2]) || !Array.isArray(x[3])) no("This address is damaged.");
 if (x[0] !== w.edition) no("This address was made by another edition of the page.");
 const names = each(w.knobs), eyes = each(w.eye);
 if (x[2].length > names.length || x[3].length > eyes.length) no("This address has more knobs than the page.");
 return state(w, { object: x[1], knobs: record(names.map(([k, v], i) => [k, i < x[2].length ? x[2][i] : v.start])), eye: record(eyes.map(([k, v], i) => [k, i < x[3].length ? x[3][i] : v[2]])) }); // (a knob added later stands at its start)
}
export function door(from, s, give, to) { // -> an address of the world `to`
 const g = from.gives[give] ?? no(`${from.id} gives no ${say(give)}.`), o = read(g.of(s));
 return address(to, begin(to, o.kind === g.kind ? o : no(`${from.id} says it gives ${g.kind}, but gives ${o.kind}.`)));
}

// - numbers: { count: { says, mark, value } }; the value must be written as the mark says
function marked(n, v, k) {
 if (v === null || v === undefined) return null; // (not there yet)
 if (n.mark === "drawn") return typeof v === "number" ? v : no(`${k} is drawn, so it is a plain number.`);
 if (isRounded(v) !== (n.mark === "rounded")) no(`${k} is said to be ${n.mark}, but ${say(v)} isn't.`);
 return n.mark === "exact" ? read({ kind: "rational", value: v }).value : read({ kind: "points", dim: 1, points: [[v]] }).points[0][0];
}
export const numbers = (w, s, told = {}) => record(each(w.numbers).map(([k, n]) => [k, { says: n.says, mark: n.mark, ...(n.difference ? { difference: true } : {}), value: marked(n, k in told ? told[k] : n.of?.(s), k) }]));

// - a world that is being played
export function play(w, show = () => {}) {
 let s = w.start, past = [], held = null, stamp = 0, told = {}, pointed = null;
 const keep = (old) => { past.push(old); if (past.length > 200) past.shift(); };
 const set = (next, back) => {
  const as = (k) => JSON.stringify(next[k]) === JSON.stringify(s[k]), same = (next.object === s.object || as("object")) && as("knobs");
  if (same && as("eye")) return s;
  if (!held && !back) keep(s);
  s = same ? { ...next, object: s.object } : next;
  if (!same) { stamp++; told = {}; } // (another view changes no number)
  show(s); return s;
 };
 const change = (c) => set(changed(w, s, c));
 return {
  get state() { return s; }, get stamp() { return stamp; }, get pointed() { return pointed; }, get canUndo() { return past.length > 0; },
  change,
  hold() { held ??= { from: s }; }, // until release() all is one step for undo: a drag
  release() { const h = held; held = null; if (h && h.from !== s) { keep(h.from); show(s); } },
  undo() { held = null; return past.length ? set(past.pop(), true) : s; },
  enter: (text) => set(fromAddress(w, text)),
  address: () => address(w, s), numbers: () => numbers(w, s, told),
  tell(when, values) { if (when !== stamp) return false; numbers(w, s, values); told = { ...told, ...values }; show(s); return true; }, // what the engine found for that stamp
  look: () => ({ world: w.id, title: w.title, object: s.object, latex: latex(s.object), knobs: s.knobs, eye: s.eye, numbers: numbers(w, s, told), pointed }),
  point(thing) { if (thing !== null && !Object.hasOwn(w.things, thing)) no(`There is no ${say(thing)} to point at.`); pointed = thing; show(s); },
  do(act, args = {}) {
   const a = Object.hasOwn(w.acts, act) ? w.acts[act] : no(`There is no act ${say(act)}.`), given = {};
   for (const k of Object.keys(args)) if (!Object.hasOwn(a.args ?? {}, k)) no(`${act} has no ${say(k)}.`);
   for (const [k, v] of each(a.args ?? {})) given[k] = turned(v, args[k] ?? v.start, k);
   return change(a.run(s, given));
  },
 };
}
