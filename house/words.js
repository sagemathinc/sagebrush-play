// The formulas of a room: up to four lines, numbers as in data.js or computed by math.js.
import * as M from "./math.js";
export const signed = (n, v, first) => (n === 0 ? "" : `${n < 0 ? "-" : first ? "" : "+"}${Math.abs(n) === 1 && v ? "" : Math.abs(n)}${v}`);
export const equation = ([a1, a2, a3, a4, a6]) => `y^2${signed(a1, "xy")}${signed(a3, "y")}=x^3${signed(a2, "x^2")}${signed(a4, "x")}${signed(a6, "")}`;
export const cut = (s, n) => { const [, m, a, b] = /^(-?)(\d+)\.(\d+)$/.exec(s), lead = a === "0" ? /^0*/.exec(b)[0].length : -a.length, k = Math.min(b.length, Math.max(0, n + lead)), x = BigInt(a + b.slice(0, k)) + (b[k] >= "5" ? 1n : 0n), t = String(x).padStart(k + 1, "0"); return `${m}${t.slice(0, t.length - k)}${k ? "." + t.slice(-k) : ""}`; }; // (n digits, rounded)
export const group = (r, t) => [r ? `\\mathbb{Z}${r > 1 ? `^${r}` : ""}` : "", ...t.map((n) => `\\mathbb{Z}/${n}`)].filter(Boolean).join("\\times") || "0";
const typeset = (type) => { const num = /\d+/.exec(type)?.[0]; return `${num ? `I_{${num}}` : `\\text{${type.replace("*", "")}}`}${type.endsWith("*") ? "^{*}" : ""}`; };
// what stands as light on the wall of a prime's room: L from tate.js if p is bad, else the field
export function wall(E, p, made) {
 const b = E.bad.find((x) => x[0] === p), Q = `E(\\mathbb{Q}_{${p}})`, F = made.field, a = b ? b[3] : M.trace(E, p);
 if (!b) return [`\\#E(\\mathbb{F}_{${p}})=${p}+1${a < 0 ? "+" : "-"}${Math.abs(a)}=${F.order},\\quad a_{${p}}=${a}`, `${Q}/E_1\\cong E(\\mathbb{F}_{${p}})\\cong ${group(0, [F.m, F.n].filter((n) => n > 1))}`, `E_1/E_2\\cong\\mathbb{Z}/${p}`];
 const n = made.fibre.n; return [`${typeset(b[1])},\\quad a_{${p}}=${a}${n > 1 ? `,\\quad ${n}\\,\\text{components}` : ""}`, `${Q}/E_0\\cong ${group(0, made.L.group)},\\quad c_{${p}}=${b[2]}`, `E_0/E_1\\cong Ẽ_{\\text{ns}}(\\mathbb{F}_{${p}})\\cong ${group(0, p - a > 1 ? [p - a] : [])}`, `E_1/E_2\\cong\\mathbb{Z}/${p}`];
}
const factorial = (n) => (n < 2 ? 1 : n * factorial(n - 1)), order = (E) => [`L(E,1)=L'(E,1)=L''(E,1)=L'''(E,1)=0`, `\\text{ord}_{s=1}L(E,s)=4=\\text{rank}\\,E(\\mathbb{Q})`], lead = (E) => (E.r === 0 ? "L(E,1)" : E.r === 4 ? "\\frac{L^{(4)}(E,1)}{4!}" : E.r === 1 ? "L'(E,1)" : `\\frac{1}{${factorial(E.r)}}L^{(${E.r})}(E,1)`), NO = "\\text{not proved here}", about = (s, n) => (s ? `\\approx ${cut(s, n)}` : `:\\quad ${NO}`);
export function words(E, id, made) {
 const T2 = E.tors.reduce((a, b) => a * b, 1), c = E.bad.reduce((a, b) => a * b[2], 1), p = /^p(\d+)$/.exec(id)?.[1];
 if (p) {
  const b = E.bad.find((x) => x[0] === +p); if (!b) { const F = made.field, a = M.trace(E, +p); return [`\\#E(\\mathbb{F}_{${p}})=${F.order},\\quad a_{${p}}=${a}`, `E(\\mathbb{F}_{${p}})\\cong ${group(0, [F.m, F.n].filter((n) => n > 1))}`]; }
  const [, type, t, a] = b, kind = typeset(type); return [`${kind},\\quad c_{${p}}=${t},\\quad a_{${p}}=${a}`, `\\#Ẽ_{\\text{ns}}(\\mathbb{F}_{${p}})=${+p - a}`];
 }
 if (E.r === null && ["hall", "L"].includes(id)) return [`\\text{rank}:\\quad ${NO}`]; if (id === "hall") return [...(E.r === 4 ? order(E) : []), `${lead(E)}${about(E.L, 9)}`, `\\frac{Ω\\,Reg\\,\\#Ш\\,∏c_p}{\\#E(\\mathbb{Q})_{\\text{tors}}^2}${about(E.right, 9)}`];
 if (id === "R") return [`E(\\mathbb{R})\\cong\\mathbb{R}/{\\mathbb{Z}}${E.sign > 0 ? "\\times\\mathbb{Z}/2" : ""}`, `Ω\\approx ${cut(E.omega, 12)}`];
 if (id === "C") { const [re, im] = made.A.w2; return [`E(\\mathbb{C})=\\mathbb{C}/(\\mathbb{Z}ω_1+\\mathbb{Z}ω_2)`, `ω_1\\approx ${made.A.w1.toFixed(6)},\\quad ω_2\\approx ${Math.abs(re) < 1e-12 ? "" : re.toFixed(4) + "+"}${im.toFixed(4)}\\,i`]; }
 if (id === "Q") return E.r === null ? [`E(\\mathbb{Q}):\\quad ${NO}`] : [`E(\\mathbb{Q})\\cong ${group(E.r, E.tors)}`, E.r ? `Reg${about(E.reg, 12)}` : ""];
 if (id === "L" && E.r === 4) return [...order(E), `${lead(E)}${about(E.L, 12)}`]; if (id === "L") return [`${lead(E)}${about(E.L, 12)}`, E.r === null ? "" : `\\text{order }${E.r}\\text{ at }s=1`];
 if (id === "S") { if (E.sha === null) return [`\\#Ш:\\quad ${NO}`]; const n = Math.sqrt(E.sha); return [n === 1 ? "Ш=0" : `Ш\\cong (\\mathbb{Z}/${n})^2`, n === 1 ? "" : `\\#Ш=${E.sha}`]; }
 return [equation(E.a), ""];
}
// a formula as one row of letters, for a sign: [text, level (0, 1 above, -1 below), slanted]
const LETTER = { Z: "ℤ", Q: "ℚ", R: "ℝ", C: "ℂ", F: "𝔽" }, SIGN = { cong: " ≅ ", approx: " ≈ ", times: " × ", quad: "    ", cdot: " · ", ldots: "…", le: " ≤ ", to: " → ", in: " ∈ ", int: "∫", ge: " ≥ ", "{": "{", "}": "}" };
export function row(tex) {
 let i = 0; const out = [], put = (t, level, slant = false) => { const l = out.at(-1); if (l && l[1] === level && l[2] === slant) l[0] += t; else out.push([t, level, slant]); };
 const arg = (level) => { if (tex[i] === "{") { i++; run(level); i++; } else one(level); };
 function one(level) {
  const c = tex[i++]; if (c === "^" || c === "_") { arg(c === "^" ? 1 : -1); return; } if (c === "{") { i--; arg(level); return; } if (c === "-") { put("−", level); return; } if (c === "=") { put(level ? "=" : " = ", level); return; }
  if (c !== "\\") { put(c, level, /[a-zA-Zω]/.test(c) && !/Reg/.test(tex.slice(Math.max(0, i - 3), i + 2))); return; } const w = /^([a-zA-Z]+|.)/.exec(tex.slice(i))[0]; i += w.length; if (/[a-z]/.test(w) && tex[i] === " ") i++;
  if (w === "mathbb") { i++; put(LETTER[tex[i++]], level); i++; } else if (w === "text") { const e = tex.indexOf("}", i); put(tex.slice(i + 1, e), level); i = e + 1; } else if (w === "frac") { arg(level); put(" / ", level); arg(level); } else if (w === "," || w === " ") put(" ", level); else if (w === "#") put("#", level); else if (SIGN[w]) put(SIGN[w], level); else throw new Error(`no sign for ${w}`);
 }
 function run(level) { while (i < tex.length && tex[i] !== "}") one(level); } run(0); return out;
}
