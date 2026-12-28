// What the engine does: it follows the stars along the walk the finger drew and PROVES where each one went, in whole numbers.
//
// For distinct numbers z_1..z_n and a monic polynomial q of degree n, the discs round z_i with radius n |q(z_i)| / prod |z_i - z_j|
// hold all its roots, and discs that touch no other hold exactly one (Gershgorin's theorem for diag(z) - w 1^T, w_i = q(z_i)/prod).
// Along a straight piece of the walk only c changes, so with z fixed the radius is largest at an end of the piece. If each radius
// is under a quarter of the distance to the nearest other z at both ends, each star stays in its own disc for the whole piece.
// Two pieces are joined where they meet: |z_i - z'_i| < d_i/4 and d_i <= 3/2 d'_i force the same root in both discs.
// All of it is tested in integers (scale 2^20). Floating point only proposes the z's; a bad proposal fails the test.
export const PROOF = String.raw`
from math import cos, sin, pi
__S = 1 << 20

def __near(n, c, z):
    out = []
    for x in z:
        for k in range(6):
            p = x**(n - 1)
            d = n*p - n
            if d == 0: break
            e = (p*x - n*x + c)/d
            x = x - e
            if abs(e) < 1e-13: break
        out.append(x)
    return out

def __apart(n, Z, ends):
    s = __S**(n - 1)
    near = []
    for i in range(n):
        x, y = Z[i]
        d, p = None, 1
        for j in range(n):
            if j != i:
                e = (x - Z[j][0])**2 + (y - Z[j][1])**2
                p *= e
                if d is None or e < d: d = e
        a, b = 1, 0
        for k in range(n):
            a, b = a*x - b*y, a*y + b*x
        a -= n*x*s
        b -= n*y*s
        for (cx, cy) in ends:
            if not 16*n*n*((a + cx*s)**2 + (b + cy*s)**2) < d*p: return None
        near.append(d)
    return near

def __joined(P, d, Q, e):
    return 16*((P[0] - Q[0])**2 + (P[1] - Q[1])**2) < d and 4*d <= 9*e

def __word(w):
    r = []
    for l in w:
        if r and r[-1] == -l: r.pop()
        else: r.append(l)
    return r

def __letters(n, pts):
    # crossings of the cuts, exactly: a cut starts within 2^-19 of its post; a crossing that near a post decides nothing
    S, w = __S, []
    P = [(round(S*cos(2*pi*k/(n - 1))), round(S*sin(2*pi*k/(n - 1)))) for k in range(n - 1)]
    for (a, b) in zip(pts, pts[1:]):
        here = []
        for k, (p, q) in enumerate(P):
            sa, sb = a[1]*p - a[0]*q, b[1]*p - b[0]*q
            if (sa >= 0) == (sb >= 0): continue
            ra, rb = a[0]*p + a[1]*q, b[0]*p + b[1]*q
            top, low = ra*(sa - sb) + sa*(rb - ra), sa - sb
            if low < 0: top, low = -top, -low
            one = (p*p + q*q)*low
            if abs(top - one)*1024 < one: return None
            if top > one: here.append((sa/(sa - sb), k + 1 if sb >= 0 else -k - 1))
        here.sort()
        for (s, t) in zip(here, here[1:]):
            if abs(s[0] - t[0]) < 1e-9: return None
        w += [l for (t, l) in here]
    return __word(w)

def walk(n, flat, before):
    """flat: the walk's points x, y in 1/4096 of the lake's unit, from home to home. before: the thread's turns until then."""
    S = __S
    lake = [(256*flat[i], 256*flat[i + 1]) for i in range(0, len(flat), 2)]
    if lake[0] != (0, 0) or lake[-1] != (0, 0): return None
    pts = [((n - 1)*x, (n - 1)*y) for (x, y) in lake]
    r = n**(1/(n - 1))
    z = [0j] + [complex(r*cos(2*pi*k/(n - 1)), r*sin(2*pi*k/(n - 1))) for k in range(n - 1)]
    whole = lambda z: [(round(x.real*S), round(x.imag*S)) for x in z]
    H = whole(z)
    dH = __apart(n, H, [(0, 0)])
    Z, d, steps = H, dH, 0
    for (a, b) in zip(pts, pts[1:]):
        todo = [(a, b)]
        while todo:
            a, b = todo.pop()
            m = ((a[0] + b[0])//2, (a[1] + b[1])//2)
            w = __near(n, complex(m[0]/S, m[1]/S), z)
            W = whole(w)
            e = __apart(n, W, [a, b])
            if e and all(__joined(Z[i], d[i], W[i], e[i]) for i in range(n)):
                Z, d, z, steps = W, e, w, steps + 1
            elif max(abs(a[0] - b[0]), abs(a[1] - b[1])) < 64: return None
            else:
                # (the middle is rounded down to a whole number: the walk bends there by at most 2^-20)
                todo.append((m, b))
                todo.append((a, m))
    to = []
    for i in range(n):
        at = [j for j in range(n) if __joined(Z[i], d[i], H[j], dH[j])]
        if len(at) != 1: return None
        to.append(at[0])
    w = __letters(n, lake)
    if w is None: return None
    return dict(to=to, steps=steps, **thread(n, __word(list(before) + w)))

def thread(n, word):
    place = list(range(n))
    at, left = [0]*(n - 1), {}
    for l in word:
        k = abs(l)
        place = [k if x == 0 else 0 if x == k else x for x in place]
        if l < 0: at[k - 1] -= 1
        key = (k, tuple(at))
        left[key] = left.get(key, 0) + (1 if l > 0 else -1)
        if l > 0: at[k - 1] += 1
    return dict(word=word, places=place, turns=at, loose=sum(abs(m) for m in left.values()))

def tower(n):
    """how many orders of the stars can be reached by walks, by walks unwound once, twice, ...: the derived series, by listing the groups"""
    def times(p, q): return tuple([q[i] for i in p])
    def back(p):
        r = [0]*n
        for i, x in enumerate(p): r[x] = i
        return tuple(r)
    def all_of(gens):
        seen, edge = {tuple(range(n))}, [tuple(range(n))]
        while edge:
            new = []
            for p in edge:
                for g in gens:
                    q = times(p, g)
                    if q not in seen:
                        seen.add(q)
                        new.append(q)
            edge = new
        return seen
    def swap(k):
        p = list(range(n))
        p[0], p[k] = k, 0
        return tuple(p)
    G = all_of([swap(k) for k in range(1, n)])
    sizes = [len(G)]
    while True:
        few, H = [], {tuple(range(n))}
        for a in G:
            if len(few) > 8: break
            for b in G:
                q = times(times(a, b), times(back(a), back(b)))
                if q not in H:
                    few.append(q)
                    H = all_of(few)
        sizes.append(len(H))
        if len(H) == sizes[-2] or len(H) == 1: return sizes
        G = H

def fewest(n, places):
    """the least number of turns that brings star i from places[i] ... to colours' places, by trying all orders of the stars"""
    goal, start = tuple(range(n)), tuple(places)
    seen, edge, k = {start}, [start], 0
    while goal not in seen:
        k += 1
        new = []
        for p in edge:
            for j in range(1, n):
                q = list(p)
                q[0], q[j] = q[j], q[0]
                q = tuple(q)
                if q not in seen:
                    seen.add(q)
                    new.append(q)
        edge = new
    return k
`;
