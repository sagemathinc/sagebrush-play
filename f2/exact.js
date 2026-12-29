// What runs in the engine: whole numbers only. (Python)
// C = 1 + 2 cos(2 pi/n) is a root of  C = 0,  C = 1,  C^2 = C + 1,  C = 2,  C^3 = 2 C^2 + C - 1  for n = 3, 4, 5, 6, 7.
// So every matrix entry is a + b C + c C^2 with whole a, b, c, and "are these two cubes the same?" is a question with a certain answer.
export const EXACT = String.raw`
from math import atan2, cos, degrees, pi
RULE = {3: (0,), 4: (1,), 5: (1, 1), 6: (2,), 7: (-1, 1, 2)}     # C^d in lower powers

def times_C(a, n):
    r = RULE[n]
    t = a[-1]
    if len(r) == 1: return (t*r[0],)
    if len(r) == 2: return (t*r[0], a[0] + t*r[1])
    return (t*r[0], a[0] + t*r[1], a[1] + t*r[2])

def add(a, b): return tuple([x + y for x, y in zip(a, b)])
def sub(a, b): return tuple([x - y for x, y in zip(a, b)])

def one_zero(n):
    d = len(RULE[n])
    return (1,) + (0,)*(d - 1), (0,)*d

def door(M, letter, n):
    """M times the matrix of a door: in each row the entries of that axis and of w change"""
    i = "XxYyZz".index(letter)
    a, plus = i >> 1, i & 1 == 0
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

def centre(M): return tuple([row[3] for row in M])

def square(n):
    """round one edge, a quarter turn at each centre: after which doors is one back in the first cube?"""
    M = start(n)
    home, back = centre(M), []
    for j in range(1, 9):
        M = door(M, "XYxy"[(j - 1) % 4], n)
        if centre(M) == home: back.append(j)
    return back

LAYERS = {}
def count(n, d):
    """how many different cubes are at most d doors away"""
    if n not in LAYERS:
        M = start(n)
        LAYERS[n] = [{centre(M)}, [M], [1]]
    seen, edge, out = LAYERS[n]
    while len(out) <= d:
        new = []
        for M in edge:
            for l in "XxYyZz":
                Q = door(M, l, n)
                c = centre(Q)
                if c not in seen: seen.add(c); new.append(Q)
        LAYERS[n][1] = edge = new
        out.append(len(seen))
    return out[d]

def triangle(n, m):
    """right angle at the first centre, both legs m doors long: T_m(C) exactly, then the other two angles, in degrees"""
    M = start(n)
    for _ in range(m): M = door(M, "X", n)
    T = M[3][3]
    C = 1 + 2*cos(2*pi/n)
    t = sum(x*C**i for i, x in enumerate(T)) if n != 3 else T[0]
    return {"T": list(T), "angle": degrees(atan2(1, t))}
`;
