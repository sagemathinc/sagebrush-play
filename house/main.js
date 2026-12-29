// The page: six curves, for each its house.
import { CURVES } from "./data.js"; import * as M from "./math.js"; import { curveHouse } from "./curve-house.js"; import { show } from "./show.js"; import { words, row, equation, group } from "./words.js"; import { offer } from "./vr.js"; import { carrying } from "./carrying.js"; import { $, setFormula } from "./look.js";
const PATHS = { walk: "M13 4.5a1.4 1.4 0 1 0 .1 0M12.5 9l-3 1.6-1 3M12.5 9l-1 5.2 3 2.6.8 4M11.5 14.2l-1.4 3.6-2.6 2.6M12.5 9l2.2 2.6 2.8.8", glass: "M4.5 8 12 4l7.500 4v8L12 20l-7.500-4zM4.500 8l7.500 4 7.500-4M12 12v8", fly: "M12 14c-2-4-5.500-6-9.500-6 1 3.500 4 6.500 8 7.500M12 14c2-4 5.500-6 9.500-6-1 3.500-4 6.500-8 7.500M12 13v6" };
let E, chosen = 1, doc, room = "hall";
const docOf = (i) => { chosen = i; E = CURVES[i]; const L = M.lfunction(E), primes = [...new Set([...M.sieve(97), ...E.bad.map((b) => b[0])])].sort((a, b) => a - b); $("title").firstChild.textContent = E.label; $("title").setAttribute("aria-label", `The curve ${E.label}`); return (doc = curveHouse(E, primes, (p) => L.ap.get(p))); };
const icon = (m) => $("mode").querySelector("path").setAttribute("d", PATHS[m]);
let C = null;
const said = (id, H) => C?.words(id) ?? words(E, id, H.objects.find((q) => q.room === id && q.made && q.kind !== "pillar")?.made), tell = (id, H) => { room = id; said(id, H).concat("", "").slice(0, 2).forEach((t, i) => { const e = $(`t${i + 1}`); e.classList.toggle("none", !t); if (t) setFormula(e, t); }); }; // (only hidden, never emptied: setFormula remembers what stands there)
const S = show(docOf(chosen), { mode: icon, room: tell, text: (id, H) => said(id, H).filter(Boolean).map(row), more: (c, now, vr) => C?.more(c, now, vr), tapped: (hit, x, y) => S.hands.state.mode !== "glass" && !!C?.touch(S.hands.ray(x, y), hit?.far), hand: () => $("hint").classList.add("gone") }); if (S) { C = carrying({ G: S.api.G, S, curve: () => E }); S.carry = C; } icon("walk");
$("mode").addEventListener("click", () => { const h = S.hands, m = h.state.mode; if (m === "walk") h.mode("glass"); else if (m === "glass") { h.leave(); h.mode("fly"); } else h.mode("walk"); });

// - the choice of the curve: the house changes round the visitor; a point one carries stays behind
const change = (i) => { C.drop(true); S.load(docOf(i), true); };
const rows = CURVES.map((c, i) => { const b = document.createElement("button"), l = document.createElement("b"), e = document.createElement("span"), g = document.createElement("span"); l.textContent = c.label; b.append(l, e, g); b.addEventListener("click", () => { $("choice").close(); if (i !== chosen) change(i); }); $("six").append(b); return [b, () => { setFormula(e, equation(c.a)); setFormula(g, group(c.r, c.tors)); }]; });
$("title").addEventListener("click", () => { $("choice").showModal(); rows.forEach(([b, write], i) => { b.setAttribute("aria-pressed", String(i === chosen)); write(); }); });
for (const [button, sheet] of [["leave", "choice"], ["close", "sheet"]]) $(button).addEventListener("click", () => $(sheet).close());

// - behind "i": the conventions
$("info").addEventListener("click", () => {
 const out = $("exact"), f = (tex) => { const e = document.createElement("p"); e.className = "f"; out.append(e); setFormula(e, tex); }, say = (...parts) => { const e = document.createElement("p"); for (const p of parts) { if (p[0] === "$") { const s = document.createElement("span"); setFormula(s, p.slice(1)); e.append(s); } else e.append(p); } out.append(e); }, head = (tex) => { const e = document.createElement("p"); e.className = "head"; out.append(e); setFormula(e, tex); }, K = doc.scale.K, log = doc.lines.find((l) => l.id === "logarithm");
 out.replaceChildren(); $("sheet").showModal();
 head("E"); f(equation(E.a)); say("Global minimal model, ", "$ω=\\frac{dx}{2y+a_1x+a_3}", ".");
 head("E(\\mathbb{Q}_p)"); f(`\\int_{E(\\mathbb{Q}_p)}|ω|=\\frac{c_p\\,\\#Ẽ_{\\text{ns}}(\\mathbb{F}_p)}{p}`); say(`Width of the room: ${K.toFixed(K % 1 ? 2 : 0)} m times this; depth and height are the same for all. The torus has the angles of `, "$\\mathbb{Z}/m\\times\\mathbb{Z}/n", ", its colour is ", "$a_p/2\\sqrt{p}", ". Bad ", "$p", ": the special fibre of the minimal regular model.");
 head("E(\\mathbb{R}),\\,E(\\mathbb{C})"); say("Floor of the room: ", `$${(K * doc.scale.depth).toFixed(K % 1 ? 1 : 0)}\\,Ω`, " square metres, ", "$Ω=\\int_{E(\\mathbb{R})}|ω|", ". For negative discriminant the torus is drawn as a group only: its angles are not those of the lattice.");
 head("E(\\mathbb{Q})"); say("On the ground the distance of ", "$P", " and ", "$Q", " is proportional to ", "$\\sqrt{ĥ(P-Q)}", "; a tree is as tall as ", "$ĥ(P)", ", up to one scale. ", "$ĥ(P)=\\langle P,P\\rangle=\\text{lim}\\,\\frac{\\log\\,\\text{max}(|n|,|d|)}{m^2}", " with ", "$x(mP)=\\frac{n}{d}", ".");
 head("L(E,s)"); say("Height: ", "$|L(σ+it)|", ", ", "$1\\le σ\\le 2.4", ", ", "$-10\\le t\\le 10", "; colour: the argument."); if (log) say("On the gallery’s ceiling: ", "$∏_{q\\le p}\\frac{c_q\\,\\#Ẽ_{\\text{ns}}(\\mathbb{F}_q)}{q}", E.r ? " and " : " and the constant ", `$${E.r ? `c\\,(\\log p)^${E.r}` : "c"}`, ", ", `$c\\approx ${log.constant.toFixed(3)}`, " fitted on ", "$10<p<100", ".");
 head("\\#Ш"); say("Pillars: natural logarithms. ", "$\\#Ш", " is the only integer in the enclosure of ", "$\\frac{L^{(r)}(E,1)}{r!}\\cdot\\frac{\\#E(\\mathbb{Q})_{\\text{tors}}^2}{Ω\\,Reg\\,∏c_p}", ". Theorem: openai/math 387, December 25, 2026.");
 say("Computed with Sagebrush. ", "$Ω", ", ", "$Reg", " and the leading coefficient are rounded from proved enclosures; ranks, generators, torsion, reduction types, ", "$c_p", " and ", "$a_p", " are proved. Floating point: ", "$ω_1", ", ", "$ω_2", " and the shapes.");
 $("sheet").scrollTop = 0;
});

if (matchMedia("(pointer: coarse)").matches) $("hint").append(document.createElement("i")); else for (const k of ["W", "A", "S", "D", "G", "X"]) { const b = document.createElement("b"); b.textContent = k; $("hint").append(b); }
setTimeout(() => $("hint").classList.add("gone"), 9000); document.fonts?.ready.then(() => { if (S) tell(room, S.house); });
if (S) $("stage").sagebrush = Object.assign(S, { choose: change }); // for tests, as in the 3D view
if (S) offer($("vr"), S.api);
