// What runs in the engine: lattices in Q_p^2, exactly. (Python; fractions of whole numbers of any length)
// A lattice is M Z_p^2 for a matrix M over Q. Up to scaling and up to the choice of its basis, each has exactly one matrix
// [[p^m, b], [0, 1]] with m whole and b in Z[1/p], 0 <= b < p^m: normal() finds it.
export const EXACT = String.raw`
from fractions import Fraction as Q

def val(x, p):
    """how often p divides x (None: x = 0)"""
    if x == 0: return None
    a, b, v = x.numerator, x.denominator, 0
    while a % p == 0: a //= p; v += 1
    while b % p == 0: b //= p; v -= 1
    return v

def power(p, m): return Q(p)**m

def residue(x, p, m):
    """the number of Z[1/p] in [0, p^m) that differs from x by an element of p^m Z_p"""
    v = val(x, p)
    if v is None or v >= m: return Q(0)
    u, n = x/power(p, v), p**(m - v)
    return power(p, v)*(u.numerator*pow(u.denominator, -1, n) % n)

def times(M, N): return [[sum(M[i][k]*N[k][j] for k in (0, 1)) for j in (0, 1)] for i in (0, 1)]

def normal(M, p):
    """column operations over Z_p and scaling: M -> (m, b)"""
    (a, b), (c, d) = M
    vc, vd = val(c, p), val(d, p)
    if vd is None or (vc is not None and vc < vd): a, b, c, d = b, a, d, c     # the second column has the lower entry that divides the other
    b, a = b/d, (a - b*c/d)/d                                                  # (then the first column's lower entry becomes 0, the second's 1)
    m = val(a, p)
    return m, residue(b, p, m)

def matrix(p, m, b): return [[power(p, m), b], [Q(0), Q(1)]]

def door(p, m, b, j):
    """to the neighbour: j = 0 ... p-1 inside, of index p; j = p is the door called infinity"""
    return normal(times(matrix(p, m, b), [[Q(p), Q(j)], [Q(0), Q(1)]] if j < p else [[Q(1), Q(0)], [Q(0), Q(p)]]), p)

def distance(p, m, b):
    """from Z_p^2, by the elementary divisors of the matrix"""
    M = matrix(p, m, b)
    v = [val(x, p) for row in M for x in row if x != 0]
    return val(M[0][0]*M[1][1] - M[0][1]*M[1][0], p) - 2*min(v)

def digits(b, p, m, low):
    """b written in base p, from the place m-1 down to the place low, with a point after the place 0"""
    n, out = b/power(p, low), []
    n = n.numerator
    for i in range(low, m): out.append(str(n % p) + ("." if i == 0 and low < 0 else "")); n //= p
    return "".join(reversed(out))

def look(p, m, b, doors, x):
    """from the vertex (m, b) through these doors; what the page says there"""
    b, x = Q(b), Q(x)
    for j in doors: m, b = door(p, m, b, j)
    d, q = distance(p, m, b), (x - b)/power(p, m)
    v = val(q, p)
    inside = v is None or v >= 0
    low = min(0, val(x, p))
    return {"p": p, "m": m, "b": str(b), "d": d, "least": (m - d)//2, "many": (p + 1)*p**(d - 1) if d else 1, "q": str(q), "inside": inside,
            "digits": digits(b, p, m, low) if inside and m > 0 else "", "length": m if inside and m > 0 else 0}
`;
