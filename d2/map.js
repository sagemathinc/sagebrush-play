// The map itself. A point of the torus (R/Z)^2 is written (x, y) with -1/2 <= x, y < 1/2.
// One step of the finger, from (x0, y0) to (x1, y1), all four whole multiples of 1/100:
//   x <- x + (x1 - x0) c(y - y0),  then  y <- y + (y1 - y0) c(x - x1),   c(d) = 1 - 4 (distance from d to the nearest multiple of 1/2)
// Its inverse is the same two lines backwards, with minus. Everything is a finite decimal, so the exact tray can keep every digit.
export const STARTS = [[28, 7], [-22, 16], [13, -31], [-34, -19], [-6, 37], [38, 29], [-41, 41], [18, 42], [-12, -8], [41, -11], [-27, -39], [7, -17], [33, -41], [-44, 9], [4, 22], [-14, -26]];
export const most = 240;             // steps on one way

// ---- in the browser's own numbers: only for the picture, until the engine's answer is there
export const wrap = (v) => v - Math.floor(v + 0.5);
export const c = (d) => 1 - 2 * Math.abs(2 * d - Math.round(2 * d));
function round(v, digits) { if (!digits || digits > 13 || !v) return v; const e = Math.max(0, -Math.floor(Math.log10(Math.abs(v)) + 1e-12) - 1), t = 10 ** (digits + e); return Math.sign(v) * Math.round(Math.abs(v) * t + 1e-7) / t; }
// one step, or its way back; both corners between the two slides are kept for the drawing
export function step([x, y], [way, x0, y0, x1, y1], digits = 0) {
  const dx = way * (x1 - x0) / 100, dy = way * (y1 - y0) / 100, X = (v, u) => round(wrap(v + dx * c(u - y0 / 100)), digits), Y = (v, u) => round(wrap(v + dy * c(u - x1 / 100)), digits);
  if (way > 0) { const a = X(x, y), b = Y(y, a); return { via: [a, y], to: [a, b] }; }
  const b = Y(y, x), a = X(x, b); return { via: [x, b], to: [a, b] };
}
export const begin = (n, digits = 0) => STARTS.slice(0, n).map((p) => p.map((v) => round(v / 100, digits)));

// ---- in the engine: a number is a pair (n, k), meaning n / 10^k, with whole numbers of any length
export const python = `
STARTS = ${JSON.stringify(STARTS)}
def tidy(n, k):                              # no zeros at the end
    while k > 60 and n % 10**50 == 0: n //= 10**50; k -= 50
    while k > 0 and n % 10 == 0: n //= 10; k -= 1
    return n, k
def comb(b, at):                             # c(b - at/100), and its slope at that place (from the right at a corner)
    m, l = b; q = max(l, 2); one = 10**q
    t = 2 * (m * 10**(q - l) - at * 10**(q - 2)); t -= one * ((2 * t + one) // (2 * one))
    return (one - 2 * abs(t), q), (4 if t < 0 else -4)
def slide(a, b, d, at):                      # a + d/100 * c(b - at/100), mod 1
    (n, k), (u, q) = a, comb(b, at)[0]
    K = max(k, q + 2); w = 10**K
    v = n * 10**(K - k) + d * u * 10**(K - q - 2)
    return tidy((v + w // 2) % w - w // 2, K)
def fl(a, D):                                # to D significant digits, a half goes away from 0
    n, k = a; L = len(str(abs(n)))
    if L <= D: return a
    q = 10**(L - D); m = (abs(n) + q // 2) // q
    return tidy(m if n > 0 else -m, k - L + D)
def root(n):                                 # the whole part of the square root
    if n < 2: return n
    r = 1 << ((n.bit_length() + 1) // 2)
    while True:
        s = (r + n // r) // 2
        if s >= r: return r
        r = s
def fresh(beads, digits, ring):
    global E, R, D, K, M, W, G, last, turned
    D, K = digits, ring
    E = [((a, 2), (b, 2)) for a, b in STARTS[:beads]]
    E = [(tidy(*a), tidy(*b)) for a, b in E]; R = [(fl(a, D), fl(b, D)) for a, b in E]
    M, W, G, last, turned = [(1, 0, 0, 1, 0)], [], ("1", True), None, False
def go(steps):
    global last, G, turned
    for s in steps:
        way, x0, y0, x1, y1 = s; dx, dy = way * (x1 - x0), way * (y1 - y0); note = []
        if way > 0:
            if turned: turned = False
            x, y = E[K]; f = comb(y, y0)[1] * dx; g = comb(slide(x, y, dx, y0), x1)[1] * dy
            a, b, c, d, q = M[-1]             # the derivative of all steps so far, at the ringed bead: this matrix / 10^q
            a, b, c, d = 100 * a + f * c, 100 * b + f * d, 100 * c, 100 * d
            a, b, c, d = 100 * a, 100 * b, 100 * c + g * a, 100 * d + g * b
            M.append((a, b, c, d, q + 4)); W.append(s[1:])
        else:
            if not turned: G = sigma(); turned = True
            if W.pop() != s[1:]: raise ValueError("not this step")
            M.pop()
        for tray, r in ((E, lambda v: v), (R, lambda v: fl(v, D))):
            for i, (x, y) in enumerate(tray):
                if way > 0:
                    p = slide(x, y, dx, y0); X = r(p); o = slide(y, X, dy, x1); Y = r(o)
                    if i == K: note.append([x, (dx, 2), comb(y, y0)[0], p, X, y, (dy, 2), comb(X, x1)[0], o, Y])
                else:
                    o = slide(y, x, dy, x1); Y = r(o); p = slide(x, Y, dx, y0); X = r(p)
                    if i == K: note.append([x, (dx, 2), comb(Y, y0)[0], p, X, y, (dy, 2), comb(x, x1)[0], o, Y])
                tray[i] = (X, Y)
        last = (way, x0, y0, x1, y1, note)
def sigma():                                 # the largest singular value s of the matrix; its determinant is 1, so s^2 + 1/s^2 = T, the sum of the squares of its entries
    a, b, c, d, q = M[-1]
    if a * d - b * c != 10**(2 * q): raise ArithmeticError("the determinant isn't 1")
    T, one = a*a + b*b + c*c + d*d, 10**(2 * q)
    s = root((T + root(T*T - 4 * one * one)) * 10**24 // (2 * one))     # s * 10^12, rounded down
    return num(tidy(s, 12), 3), T == 2 * one
def plain(a):
    n, k = a; t = str(abs(n)).rjust(k + 1, "0")
    return ("\\u2212" if n < 0 else "") + (t[:-k] + "." + t[-k:] if k else t)
def cut(a, places):                          # so many decimals, and dots if there are more
    t = plain(a); i = t.find(".")
    return t if i < 0 or len(t) - i - 1 <= places else t[:i + 1 + places] + "\\u2026"
def num(a, sig):                             # so many digits from the first that isn't 0
    n, k = a; return cut(a, max(0, k - len(str(abs(n)))) + sig) if n else "0"
def sub(a, b):
    k = max(a[1], b[1]); w = 10**k; v = a[0] * 10**(k - a[1]) - b[0] * 10**(k - b[1])
    return tidy((v + w // 2) % w - w // 2, k)
def tiny(a):                                 # two digits, with a power of ten if it is small
    n, k = a; t = str(abs(n)); e = len(t) - 1 - k
    if not n or e > -4: return num(a, 2)
    return ("\\u2212" if n < 0 else "") + t[0] + ("." + t[1] if len(t) > 1 else "") + ("\\u2026" if len(t) > 2 else "") + "\\u00b710" + "".join("\\u207b" if c == "-" else "\\u2070\\u00b9\\u00b2\\u00b3\\u2074\\u2075\\u2076\\u2077\\u2078\\u2079"[int(c)] for c in str(e))
def val(a): return a[0] / 10**a[1] if a[1] < 300 else a[0] // 10**(a[1] - 30) / 1e30
def tell():
    x, r = E[K][0], R[K][0]; start = [(tidy(a, 2), tidy(b, 2)) for a, b in STARTS[:len(E)]]; home = not W
    rows = None
    if last:
        way, x0, y0, x1, y1, note = last
        rows = {"way": way, "finger": [x0, y0, x1, y1], "exact": [cut(tidy(*v), 5) for v in note[0]],
                "round": [cut(tidy(*v), D + 6) for v in note[1]]}
    return {"e": [[val(a), val(b)] for a, b in E], "r": [[val(a), val(b)] for a, b in R], "x": cut(x, 400), "places": x[1], "short": plain(r), "same": E[K] == R[K],
            "sigma": (G if turned else sigma())[0], "rows": rows, "home": home and E == start, "off": sum(1 for a, b in zip(R, start) if a != (fl(b[0], D), fl(b[1], D))), "miss": [tiny(sub(E[K][i], R[K][i])) for i in (0, 1)], "steps": len(W)}
`;
