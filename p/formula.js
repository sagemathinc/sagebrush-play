// One function sets every formula of the page: setFormula(element, text), as MathML, which the browser itself sets. In the text one
// letter is a variable, ~ and ' are spaces, a word of several letters a function's called, "R" in quotes an upright letter or words; ^{..} and _{..} raise
// and lower, frac{..}{..} is a fraction, root{..} a root, matrix{a}{b}{c}{d}
// a matrix of two rows.
const mathTag = () => document.createElementNS("http://www.w3.org/1998/Math/MathML", "math"), mrow = () => document.createElementNS("http://www.w3.org/1998/Math/MathML", "mrow");
const mi = () => document.createElementNS("http://www.w3.org/1998/Math/MathML", "mi"), mn = () => document.createElementNS("http://www.w3.org/1998/Math/MathML", "mn");
const mo = () => document.createElementNS("http://www.w3.org/1998/Math/MathML", "mo"), mtext = () => document.createElementNS("http://www.w3.org/1998/Math/MathML", "mtext");
const msup = () => document.createElementNS("http://www.w3.org/1998/Math/MathML", "msup"), msub = () => document.createElementNS("http://www.w3.org/1998/Math/MathML", "msub");
const mfrac = () => document.createElementNS("http://www.w3.org/1998/Math/MathML", "mfrac"), msqrt = () => document.createElementNS("http://www.w3.org/1998/Math/MathML", "msqrt");
const mtable = () => document.createElementNS("http://www.w3.org/1998/Math/MathML", "mtable"), mtr = () => document.createElementNS("http://www.w3.org/1998/Math/MathML", "mtr"), mtd = () => document.createElementNS("http://www.w3.org/1998/Math/MathML", "mtd");
const msubsup = () => document.createElementNS("http://www.w3.org/1998/Math/MathML", "msubsup");
const mspace = () => document.createElementNS("http://www.w3.org/1998/Math/MathML", "mspace");

const TOKEN = /\s*(?:([0-9][0-9.\u2009]*°?|∞)|"([^"]*)"|([A-Za-z]{2,})|([~'])|(\S))/uy;
const has = (make, ...parts) => { const e = make(); e.append(...parts); return e; };
export function formula(text) {
  let at = 0;
  const peek = () => { TOKEN.lastIndex = at; return TOKEN.exec(text); };
  const group = () => { const m = peek(); if (m?.[5] !== "{") return one(); at = TOKEN.lastIndex; const r = row(); at = text.indexOf("}", at) + 1; return r; };
  const bracket = (sign) => { const e = has(mo, sign); e.setAttribute("stretchy", "false"); return e; };
  let out = [];
  const one = () => {
    const [, number, words, called, space, sign] = peek(); at = TOKEN.lastIndex;
    if (number) return has(mn, number);
    if (words !== undefined) { if (words.length > 1) return has(mtext, words.replace(/^ | $/g, "\u00a0")); const e = has(mi, words); e.setAttribute("mathvariant", "normal"); return e; }
    if (called === "frac") { const a = group(), b = group(); return has(mfrac, a, b); }
    if (called === "matrix") { const [a, b, c, d] = [group(), group(), group(), group()]; return has(mrow, has(mo, "("), has(mtable, has(mtr, has(mtd, a), has(mtd, b)), has(mtr, has(mtd, c), has(mtd, d))), has(mo, ")")); }
    if (called === "root") return has(msqrt, group());
    if (called) { // (a thin space between a function and its argument, if that has no brackets)
      const e = has(mi, called); if (!peek() || /^[(})]$/.test(peek()[5] ?? "")) return e;
      const gap = mspace(); gap.setAttribute("width", "0.17em"); return has(mrow, e, gap, one());
    }
    if (sign === "(") { const r = row(")"); at = text.indexOf(")", at) + 1; return has(mrow, bracket("("), r, bracket(")")); }
    if (space) { const e = mspace(); e.setAttribute("width", space === "~" ? "0.35em" : "0.17em"); return e; }
    if (/\p{L}/u.test(sign)) return has(mi, sign);
    if (/[⦃⦄⟨⟩]/.test(sign)) return bracket({ "⦃": "{", "⦄": "}" }[sign] ?? sign);
    const e = has(mo, sign === "-" ? "−" : sign);
    if (sign === "-" && (!out.length || /^[=<>(,≤≥]$/.test(out.at(-1).textContent))) e.setAttribute("form", "prefix"); // (a sign, not a difference)
    return e;
  };
  const row = (end = "}") => {
    const outer = out, mine = out = [];
    for (let m; (m = peek()) && m[5] !== end;) {
      if (m[5] === "^" || m[5] === "_") { at = TOKEN.lastIndex; const base = out.pop(), to = group(); if (m[5] === "^" && base.localName === "msub") out.push(has(msubsup, ...base.childNodes, to)); else out.push(has(m[5] === "^" ? msup : msub, base, to)); } else out.push(one());
    }
    out = outer;
    return has(mrow, ...mine);
  };
  const e = has(mathTag, row());
  e.setAttribute("aria-label", spoken(text));
  return e;
}
const shown = new WeakMap();
export function setFormula(el, text) { if (shown.get(el) !== text) { shown.set(el, text); el.replaceChildren(formula(text)); fit(el); } }
export function fit(el) { // a line too long for a narrow screen is set smaller
  el.style.fontSize = ""; const have = el.clientWidth, need = el.scrollWidth;
  if (have && need > have) el.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(el).fontSize) * have / need * 10) / 10}px`;
}
// the same formula as words, for a screen reader
const spoken = (t) => t.replace(/["{}~']/g, " ").replace(/frac/g, "").replace(/root/g, "root of ").replace(/matrix/g, "matrix ").replace(/∈/g, " in ").replace(/∉/g, " not in ").replace(/\^\s*2\b/g, " squared").replace(/\^\s*3\b/g, " cubed").replace(/_/g, " ").replace(/-/g, " minus ").replace(/·/g, " times ").replace(/\s+/g, " ").trim();
