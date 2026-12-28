// The stirring itself. The tray is a square whose edges meet (what leaves on the right comes in on the left), coordinates from -1/2 to 1/2.
// One step of the finger, from (x0, y0) to (x1, y1), is two slides, one after the other:
//   x += (x1 - x0) * c(y - y0),  then  y += (y1 - y0) * c(x - x1),   with c(d) = 1 - 4 |d - nearest multiple of 1/2|:
// a comb of 4 pins, each of which carries the bead under it along; halfway between two pins nothing moves.
// The step can be undone exactly, by the two slides backwards. All corners of the path are fractions with denominator 512.
export const COUNT = 2600, GRID = 512, MARKED = 987;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

// the start: a sunflower's seeds, put on fractions with denominator 4096 so that both trays and the engine start from the same exact numbers
export const start = new Int32Array(2 * COUNT);
for (let i = 0; i < COUNT; i++) {
  const r = 0.455 * Math.sqrt((i + 0.5) / COUNT), a = i * GOLDEN;
  start[2 * i] = Math.round(4096 * r * Math.cos(a)); start[2 * i + 1] = Math.round(4096 * r * Math.sin(a));
}

// ---- in JavaScript's own numbers (about 16 digits): only for the picture, for the moments until the engine's answer is there
export const wrap = (v) => v - Math.floor(v + 0.5);
const comb = (d) => { d *= 2; d = Math.abs(d - Math.round(d)); return 1 - 2 * d; };
const LOW = Array.from({ length: 24 }, (_, i) => Number(`1e-${i + 1}`)), TEN = Array.from({ length: 60 }, (_, i) => Number(`1e${i}`));
function round(v, digits) {
  const a = Math.abs(v); let e = 0;
  while (a < LOW[e] && e < 20) e++;
  const p = TEN[digits + e], n = Math.round(a * p + (digits < 7 ? 1e-8 : 0)) / p; // (a half is rounded away from 0, also when it comes out a hair too small here)
  return v < 0 ? -n : n;
}
// (the engine's answers come with 30 bits after the point: few digits can be read off again as they were)
export function snap(p, digits) { if (digits < 8) for (let i = 0; i < p.length; i++) p[i] = round(p[i], digits); }
const PLAIN = 14; // (from so many digits on, JavaScript's numbers can't show the rounding any more)
export function rounded(digits) { const p = new Float64Array(2 * COUNT); for (let i = 0; i < p.length; i++) p[i] = digits < PLAIN ? round(start[i] / 4096, digits) : start[i] / 4096; return p; }
// step = [way, x0, y0, x1, y1]; way -1 undoes it. digits = 0: not rounded
export function move(p, [way, x0, y0, x1, y1], digits = 0) {
  x0 /= GRID; y0 /= GRID; x1 /= GRID; y1 /= GRID;
  const dx = way * (x1 - x0), dy = way * (y1 - y0), r = digits > 0 && digits < PLAIN;
  for (let pass = 0; pass < 2; pass++) {
    if ((pass === 0) === (way > 0)) {
      if (dx) for (let i = 0; i < p.length; i += 2) { const v = wrap(p[i] + dx * comb(p[i + 1] - y0)); p[i] = r ? round(v, digits) : v; }
    } else if (dy) for (let i = 0; i < p.length; i += 2) { const v = wrap(p[i + 1] + dy * comb(p[i] - x1)); p[i + 1] = r ? round(v, digits) : v; }
  }
}

// ---- in the engine: whole numbers of any length, so nothing is ever lost in the exact tray
export const python = `
import struct, base64
N = ${COUNT}
START = [${start.join(",")}]
S = 40                       # the rounded tray's numbers are whole multiples of 10^-40, and keep D digits from the first that isn't 0 (D up to 20)
ONE = 10**S
def fresh(d=None):           # both trays (d given: only the rounded one) back to the start
    global X, Y, mx, my, past, RX, RY, D
    if d is None:
        X, Y, mx, my, past = START[0::2], START[1::2], 12, 12, []      # x = X/2^mx, exactly
    else:
        D = d
        RX, RY = ([cut(v * ONE // 4096 * 128) for v in START[a::2]] for a in (0, 1))
def cut(v):                  # v/128 rounded to D digits (a half goes away from 0)
    a = -v if v < 0 else v
    u, t = 128 * 10**(S - D), 128 * ONE // 10
    while a < t and u > 128: u //= 10; t //= 10
    a = (a + u // 2) // u * (u // 128)
    return -a if v < 0 else a
def slide(A, B, ma, mb, k, j):               # A += k/512 * c(B - j/512); its unit gets 7 bits finer than B's
    q = 1 << (mb - 2); p = 2*q - 1; c = (j << (mb - 9)) - q
    m = mb + 7; s = m - ma; h = 1 << (m - 1); w = 2*h - 1
    return [(((a << s) + k * (q - abs(((b - c) & p) - q)) + h) & w) - h for a, b in zip(A, B)], m
def unslide(A, B, ma, mb, k, j):             # the same backwards: A's last bits must come out as 0, else something was lost
    q = 1 << (mb - 2); p = 2*q - 1; c = (j << (mb - 9)) - q
    m = mb + 7; s = m - ma; h = 1 << (m - 1); w = 2*h - 1; z = (1 << s) - 1
    R = [((a - k * (q - abs(((b - c) & p) - q)) + h) & w) - h for a, b in zip(A, B)]
    if any([a & z for a in R]): raise ArithmeticError("not exact")
    return [a >> s for a in R]
def rslide(A, B, k, j):                      # A += k/512 * c(B - j/512), worked out exactly, then rounded once to D digits
    q = ONE // 4; p = 2*q; c = j * ONE // 512 - q; h = 64 * ONE; w = 2*h
    u0 = 128 * 10**(S - D); t0 = 128 * ONE // 10; h0 = u0 // 2; g0 = u0 // 128
    u1 = u0 // 10; t1 = t0 // 10; h1 = u1 // 2; g1 = u1 // 128
    V = [(128 * a + k * (q - abs((b - c) % p - q)) + h) % w - h for a, b in zip(A, B)]
    return [(v + h0) // u0 * g0 if v >= t0 else -((h0 - v) // u0 * g0) if v <= -t0 else (v + h1) // u1 * g1 if v >= t1 else -((h1 - v) // u1 * g1) if v <= -t1 else cut(v) for v in V]
def go(exact, rough):
    global X, Y, mx, my, RX, RY
    for way, x0, y0, x1, y1 in exact:
        if way > 0:
            past.append((mx, my))
            X, mx = slide(X, Y, mx, my, x1 - x0, y0)
            Y, my = slide(Y, X, my, mx, y1 - y0, x1)
        else:
            nx, ny = past.pop()
            Y, my = unslide(Y, X, ny, mx, y1 - y0, x1), ny
            X, mx = unslide(X, Y, nx, my, x1 - x0, y0), nx
    for way, x0, y0, x1, y1 in rough:
        if way > 0: RX = rslide(RX, RY, x1 - x0, y0); RY = rslide(RY, RX, y1 - y0, x1)
        else: RY = rslide(RY, RX, y0 - y1, x1); RX = rslide(RX, RY, x0 - x1, y0)
def bits(A, m):              # for the picture: 30 bits
    s = m - 30
    return [a >> s for a in A] if s > 0 else [a << -s for a in A]
def digits(n, m):            # n/2^m written out: all its decimals
    if n == 0: return "0"
    v = abs(n) * 5**m; w = []; C = 10**1000
    while v: v, r = divmod(v, C); w.append(str(r).rjust(1000, "0"))    # (in pieces: Python refuses to write very long numbers at once)
    t = "".join(reversed(w)).lstrip("0").rjust(m, "0")
    return ("-" if n < 0 else "") + "0." + (t.rstrip("0") or "0")
def rdigits(a):
    if a == 0: return "0"
    t = str(abs(a)).rjust(S, "0"); u = t.rstrip("0")
    return ("-" if a < 0 else "") + "0." + u.ljust(len(t) - len(t.lstrip("0")) + D, "0")
def tell():
    k = ${MARKED}
    e = bits(X, mx) + bits(Y, my) + [(a << 30) // ONE for a in RX] + [(a << 30) // ONE for a in RY]
    return {"at": base64.b64encode(struct.pack("<%di" % len(e), *e)).decode(), "long": digits(X[k], mx), "short": rdigits(RX[k]),
            "home": not past and X == START[0::2] and Y == START[1::2]}
fresh(); fresh(2)
`;
export function untell(b64) {
  const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i);
  const n = new Int32Array(u.buffer), e = new Float64Array(2 * COUNT), r = new Float64Array(2 * COUNT), f = 2 ** -30;
  for (let i = 0; i < COUNT; i++) { e[2 * i] = n[i] * f; e[2 * i + 1] = n[COUNT + i] * f; r[2 * i] = n[2 * COUNT + i] * f; r[2 * i + 1] = n[3 * COUNT + i] * f; }
  return { e, r };
}
