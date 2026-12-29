// What the engine does: it follows the roots along the loop that c went and PROVES where each one ends, in integers.
//
// For distinct numbers z_1..z_n and a monic polynomial q of degree n, the discs round z_i with radius n |q(z_i)| / prod |z_i - z_j|
// hold all its roots, and discs that touch no other hold exactly one (Gershgorin's theorem for diag(z) - w 1^T, w_i = q(z_i)/prod).
// Along a straight piece of the path only c changes, so with z fixed the radius is largest at an end of the piece. If each radius
// is under a quarter of the distance to the nearest other z at both ends, each root stays in its own disc for the whole piece.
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

def walk(n, flat):
    """flat: the vertices x, y of a closed path of u = c/(n - 1), in units of 1/4096, from 0 to 0"""
    S = __S
    path = [(256*flat[i], 256*flat[i + 1]) for i in range(0, len(flat), 2)]
    if path[0] != (0, 0) or path[-1] != (0, 0): return None
    pts = [((n - 1)*x, (n - 1)*y) for (x, y) in path]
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
                # (the middle is rounded down to a whole number: the path bends there by at most 2^-20)
                todo.append((m, b))
                todo.append((a, m))
    to = []
    for i in range(n):
        at = [j for j in range(n) if __joined(Z[i], d[i], H[j], dH[j])]
        if len(at) != 1: return None
        to.append(at[0])
    return dict(to=to, steps=steps)

def group(n, gens):
    """the order of the group that these permutations of 0..n-1 generate, by listing it"""
    return len(__all_of(n, [tuple(g) for g in gens]))

def __times(p, q): return tuple([q[i] for i in p])

def __all_of(n, gens):
    one = tuple(range(n))
    seen, edge = {one}, [one]
    while edge:
        new = []
        for p in edge:
            for g in gens:
                q = __times(p, g)
                if q not in seen:
                    seen.add(q)
                    new.append(q)
        edge = new
    return seen

def series(n):
    """the orders of S_n, its commutator subgroup, the commutator subgroup of that, ... until they stay the same"""
    def back(p):
        r = [0]*n
        for i, x in enumerate(p): r[x] = i
        return tuple(r)
    def swap(k):
        p = list(range(n))
        p[0], p[k] = k, 0
        return tuple(p)
    G = __all_of(n, [swap(k) for k in range(1, n)])
    sizes = [len(G)]
    while True:
        few, H = [], {tuple(range(n))}
        for a in G:
            for b in G:
                q = __times(__times(a, b), __times(back(a), back(b)))
                if q not in H:
                    few.append(q)
                    H = __all_of(n, few)
        sizes.append(len(H))
        if len(H) == sizes[-2] or len(H) == 1: return sizes
        G = H
`;
