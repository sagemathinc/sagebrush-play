// A world: a page for a family of objects. Its state is object + further objects + knobs + eye; it can be undone (world.md).
// This copy adds `also`: { P: { says, start, read(x, state) } }, more objects that belong to the first (a point on a curve), checked together with it;
// and a gift may be null, where there is nothing to give. It has no addresses.
import { read, write, latex, float, Q, isRounded, record, no, say } from "./objects.js";

const each = Object.entries;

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
 const w = { also: {}, knobs: {}, eye: {}, numbers: {}, gives: {}, things: {}, acts: {}, checks: {}, ...d, claims: (d.claims ?? []).map(read) };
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
export const begin = (w, object) => state(w, { object, also: record(each(w.also).map(([k, v]) => [k, typeof v.start === "function" ? v.start(object) : v.start])), knobs: record(each(w.knobs).map(([k, v]) => [k, v.start])), eye: record(each(w.eye).map(([k, v]) => [k, v[2]])) });
function state(w, s) {
 const eye = {}, knobs = {};
 for (const [k, v] of each(w.knobs)) knobs[k] = turned(v, s.knobs[k], k);
 for (const [k, [from, to]] of each(w.eye)) { const v = s.eye[k]; eye[k] = Number.isInteger(v) && v >= from && v <= to ? v : no(`${k} is a whole number from ${from} to ${to}, not ${say(v)}.`); }
 const next = { object: taken(w, s.object), also: {}, knobs: Object.freeze(knobs), eye: Object.freeze(eye) };
 for (const [k, v] of each(w.also)) next.also[k] = Object.freeze(v.read(s.also[k], next)); // (in their order: one may look at those before it)
 Object.freeze(next.also); return Object.freeze(next);
}
export function changed(w, s, c) { // a state and { object, knobs, eye }, each perhaps -> the next state
 for (const [part, of] of [["also", w.also], ["knobs", w.knobs], ["eye", w.eye]]) for (const k of Object.keys(c[part] ?? {})) if (!Object.hasOwn(of, k)) no(`There is no ${say(k)} among the ${part}.`);
 for (const k of Object.keys(c)) if (!["object", "also", "knobs", "eye"].includes(k)) no(`A change has no part ${say(k)}.`);
 return state(w, { object: c.object ?? s.object, also: { ...s.also, ...c.also }, knobs: { ...s.knobs, ...c.knobs }, eye: { ...s.eye, ...c.eye } });
}

export function door(from, s, give, to) { // -> a state of the world `to`
 const g = from.gives[give] ?? no(`${from.id} gives no ${say(give)}.`), o = read(g.of(s) ?? no(`Here ${from.id} has nothing to give as ${give}.`));
 return begin(to, o.kind === g.kind ? o : no(`${from.id} says it gives ${g.kind}, but gives ${o.kind}.`));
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
  const as = (k) => JSON.stringify(next[k]) === JSON.stringify(s[k]), same = (next.object === s.object || as("object")) && as("also") && as("knobs");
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
   numbers: () => numbers(w, s, told),
  tell(when, values) { if (when !== stamp) return false; numbers(w, s, values); told = { ...told, ...values }; show(s); return true; }, // what the engine found for that stamp
  look: () => ({ world: w.id, title: w.title, object: s.object, latex: latex(s.object), also: s.also, knobs: s.knobs, eye: s.eye, numbers: numbers(w, s, told), pointed }),
  point(thing) { if (thing !== null && !Object.hasOwn(w.things, thing)) no(`There is no ${say(thing)} to point at.`); pointed = thing; show(s); },
  do(act, args = {}) {
   const a = Object.hasOwn(w.acts, act) ? w.acts[act] : no(`There is no act ${say(act)}.`), given = {};
   for (const k of Object.keys(args)) if (!Object.hasOwn(a.args ?? {}, k)) no(`${act} has no ${say(k)}.`);
   for (const [k, v] of each(a.args ?? {})) given[k] = turned(v, args[k] ?? v.start, k);
   return change(a.run(s, given));
  },
 };
}
