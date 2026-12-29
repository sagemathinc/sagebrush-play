// Mathematics as MathML. Every text is fixed; only numbers are put in.
// The one way for a number into HTML, whether it is the page's own or the engine's: nothing but digits, a minus sign and a point.
export function num(v) { const s = String(v); if (!/^-?\d+(\.\d+)?$/.test(s)) throw new Error("not a number"); return s; }
export const I = (x) => `<mi>${x}</mi>`, O = (x) => `<mo>${x}</mo>`;
export const N = (x) => { const s = num(x); return s[0] === "-" ? `<mrow><mo form="prefix">−</mo><mn>${s.slice(1)}</mn></mrow>` : `<mn>${s}</mn>`; };
export const row = (...x) => `<mrow>${x.join("")}</mrow>`, sup = (a, b) => `<msup>${a}${b}</msup>`, sub = (a, b) => `<msub>${a}${b}</msub>`, sqrt = (...x) => `<msqrt>${x.join("")}</msqrt>`;
export const frac = (a, b) => `<mfrac>${a}${b}</mfrac>`, root = (a, k) => `<mroot>${a}${k}</mroot>`;
const OPEN = `<mo stretchy="false">(</mo>`, SHUT = `<mo stretchy="false">)</mo>`;
export const par = (...x) => row(OPEN, ...x, SHUT);
export const M = (...x) => `<math>${x.join("")}</math>`;
// no line break between a formula and the sign after it
const tidy = (text) => text.replace(/(<math>(?:(?!<math>).)*?<\/math>)([.,:;]|-th)/g, `<span class="hold">$1$2</span>`);
// the only place where a text becomes HTML
export function html(el, text) { el.innerHTML = tidy(text); }
export function setFormula(el, ...parts) { html(el, M(...parts)); }

export const C = `<mi class="c">c</mi>`, Z = I("z");
export const zk = (k) => sub(Z, N(k));
// z^n - n z + c, with something else in the place of c if wanted
export const poly = (n, last = C) => sup(Z, N(n)) + O("−") + N(n) + Z + O("+") + last;
export const radicand = (n) => (n === 2 ? N(1) + O("−") + C : (n === 3 ? sup(C, N(2)) + O("−") + N(4) : sup(C, N(4)) + O("−") + N(256)));
export const radical = (n) => sqrt(radicand(n));
export const Sym = (n) => sub(I("S"), N(n)), Alt = (n) => sub(I("A"), N(n));
export const loop = (k) => sub(I("γ"), N(k)), back = (k) => `<msubsup>${I("γ")}${N(k)}${row(O("−"), N(1))}</msubsup>`;
export const commutator = (a, b, now = -1) => [loop(a), loop(b), back(a), back(b)].map((x, i) => (i === now ? `<mrow class="now">${x}</mrow>` : `<mrow>${x}</mrow>`)).join(`<mspace width="0.12em"></mspace>`);
// a permutation p of 0..n-1 in cycles, written with 1..n
export function cycles(p) {
  const seen = new Set(), out = [];
  p.forEach((_, i) => { const c = []; for (let j = i; !seen.has(j); j = p[j]) { seen.add(j); c.push(j); } if (c.length > 1) out.push(c); });
  return out;
}
export const cycleText = (p) => cycles(p).map((c) => par(c.map((j) => N(j + 1)).join(`<mspace width="0.3em"></mspace>`))).join("") || I("id");
export const ways = (p) => cycles(p).map((c) => M([...c, c[0]].map((j) => zk(j + 1)).join(O("→")))).join(", ");

// a complex number x + y i, whose digits can be changed without setting it anew
export const NUMBER = `<mrow class="num"><mo form="prefix" lspace="0" rspace="0"></mo><mn></mn><mo form="infix"></mo><mn></mn><mi>i</mi></mrow>`;
const digits = (x) => { const s = Math.abs(x).toFixed(2); return [x < 0 && +s !== 0 ? "−" : "", s]; };
export function setNumber(el, [x, y]) {
  const [s, a] = digits(x), [t, b] = digits(y), k = el.children, now = [s, a, t || "+", b];
  now.forEach((v, i) => { if (k[i].textContent !== v) k[i].textContent = v; });
}
