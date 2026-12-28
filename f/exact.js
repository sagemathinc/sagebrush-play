// What runs in the engine: the walk, exactly. (Python; whole numbers of any length, never a rounded one until the last line.)
// C = 1 + 2 cos(2 pi/n) is a root of  C = 0,  C = 1,  C^2 = C + 1,  C = 2,  C^3 = 2 C^2 + C - 1  for n = 3, 4, 5, 6, 7.
// So every matrix entry is a + b C + c C^2 with whole a, b, c, and "is this room home?" is a question with a certain answer.
export const EXACT = String.raw`
from math import isqrt, log
RULE = {3: (0,), 4: (1,), 5: (1, 1), 6: (2,), 7: (-1, 1, 2)}     # C^d in lower powers

def times_C(a, n):
    r = RULE[n]
    t = a[-1]
    if len(r) == 1: return (t*r[0],)
    if len(r) == 2: return (t*r[0], a[0] + t*r[1])
    return (t*r[0], a[0] + t*r[1], a[1] + t*r[2])

def add(a, b): return tuple([x + y for x, y in zip(a, b)])
def sub(a, b): return tuple([x - y for x, y in zip(a, b)])
def neg(a): return tuple([-x for x in a])

def one_zero(n):
    d = len(RULE[n])
    return (1,) + (0,)*(d - 1), (0,)*d

def door(M, letter, n, back=False):
    """M T, or M T^-1: in each row the entries of that axis and of w change."""
    i = "XxYyZz".index(letter)
    a, plus = i >> 1, (i & 1 == 0) != back
    out = []
    for row in M:
        x, w = row[a], row[3]
        Cw = times_C(w, n)
        kw = sub(times_C(Cw, n), w)                                # (C^2 - 1) w
        Cx = times_C(x, n)
        new = list(row)
        new[a] = add(Cx, kw) if plus else sub(Cx, kw)
        new[3] = add(Cw, x) if plus else sub(Cw, x)
        out.append(new)
    return out

def start(n):
    one, zero = one_zero(n)
    return [[one if i == j else zero for j in range(4)] for i in range(4)]

ROOTS = {}
def root(n, bits):
    """floor of C 2^bits, or one less or more"""
    if n == 5: return ((1 << bits) + isqrt(5 << 2*bits)) >> 1
    if (n, bits) in ROOTS: return ROOTS[n, bits]
    x, p = int(2.2469796037174670 * 2**48), 48                     # Newton, twice the digits at each step
    while p < bits + 8:
        q = min(2*p - 8, bits + 8); x <<= q - p; p = q
        for _ in range(2):
            f = (((x - (2 << p))*x >> p) - (1 << p))*x + (1 << 2*p)
            g = (3*x - (4 << p))*x - (1 << 2*p)
            x -= (f << p) // g
    ROOTS[n, bits] = x >> (p - bits)
    return ROOTS[n, bits]

def fixed(a, n, bits):
    """a 2^bits as a whole number (off by less than the last few bits kept in reserve)"""
    if len(a) == 1: return a[0] << bits
    size = max(abs(x) for x in a).bit_length() + 16
    c = root(n, -(-(bits + size) // 128)*128)
    p = -(-(bits + size) // 128)*128
    v = (a[0] << p) + a[1]*c
    if len(a) == 3: v += a[2]*c*c >> p
    return v >> (p - bits)

def number(a, n): return fixed(a, n, 96) / (1 << 96)

def walk(n, word, near):
    """n rooms around each beam; the doors gone through since home. Backwards from here: where is each room of the walk?"""
    M = start(n)
    one, zero = one_zero(n)
    here = (zero, zero, zero, one)
    found = []
    N = len(word)
    for j in range(N, -1, -1):
        if j < N: M = door(M, word[j], n, back=True)
        w = M[3][3]
        if fixed(w, n, 8) <= near:
            found.append([j] + [number(x, n) for row in M for x in row])
    col = [row[3] for row in M]
    v = [fixed(x, n, 96) for x in col]
    big = max(abs(x) for x in v).bit_length()
    cut = max(0, big - 900)
    f = [(x >> cut) for x in v]
    top = max(abs(x) for x in f)
    digits = max(len(str(abs(x))) for e in col for x in e)
    return {"n": n, "word": word, "rooms": found, "home": tuple(col) == here,
            "to": [x / top for x in f], "log": log(top) + (cut - 96)*log(2), "digits": digits}

def count(n, doors):
    """how many different rooms are at most so many doors away"""
    one, zero = one_zero(n)
    seen, edge = {(zero, zero, zero, one)}, [start(n)]
    for _ in range(doors):
        new = []
        for M in edge:
            for l in "XxYyZz":
                Q = door(M, l, n)
                c = tuple([row[3] for row in Q])
                if c not in seen: seen.add(c); new.append(Q)
        edge = new
    return len(seen)
`;
