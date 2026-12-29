import {engine} from '../engine.js'
// Intervals [lo, hi] of integers over S = 2^80; every operation rounds outward.
const setup=`
from fractions import Fraction
S = 1 << 80

def root(n):
    if n == 0:
        return 0
    x = 1 << ((n.bit_length() + 1)//2)
    while True:
        y = (x + n//x)//2
        if y >= x:
            return x
        x = y

def add(a, b): return (a[0] + b[0], a[1] + b[1])
def sub(a, b): return (a[0] - b[1], a[1] - b[0])
def mul(a, b):
    p = [a[0]*b[0], a[0]*b[1], a[1]*b[0], a[1]*b[1]]
    return (min(p)//S, -(-max(p)//S))
def div(a, b):
    assert b[0] > 0 and a[0] >= 0
    return (a[0]*S//b[1], -(-a[1]*S//b[0]))
def sqrt(a):
    assert a[0] >= 0
    return (root(a[0]*S), root(a[1]*S) + 1)
def dot(u, v): return add(add(mul(u[0], v[0]), mul(u[1], v[1])), mul(u[2], v[2]))
def minus(u, v): return [sub(x, y) for x, y in zip(u, v)]
def cross(u, v):
    return [sub(mul(u[1], v[2]), mul(u[2], v[1])), sub(mul(u[2], v[0]), mul(u[0], v[2])), sub(mul(u[0], v[1]), mul(u[1], v[0]))]
def unit(u):
    r = sqrt(dot(u, u))
    out = []
    for x in u:
        q = [x[0]*S//r[0], x[0]*S//r[1], -(-x[1]*S//r[0]), -(-x[1]*S//r[1])]
        out.append((min(q), max(q)))
    return out
def middle(u, v): return unit([add(x, y) for x, y in zip(u, v)])

def nearest(x, d):
    # the decimal number with d places nearest to every number of the interval x
    a, b = [(2*t*10**d + S)//(2*S) for t in x]
    return decimal(a, d) if a == b else None
def decimal(n, d):
    s = str(abs(n)).rjust(d + 1, "0")
    return ("-" if n < 0 else "") + s[:-d] + "." + s[-d:]

known = {}
def pyramids(k, d=4):
    if k in known:
        return known[k]
    zero, one = (0, 0), (S, S)
    r5 = sqrt((5*S, 5*S))
    phi = ((S + r5[0])//2, (S + r5[1] + 1)//2)
    neg = (-S, -S)
    # one face of the icosahedron; the other nineteen are congruent to it
    todo = [(unit([zero, one, phi]), unit([zero, neg, phi]), unit([phi, zero, one]))]
    for _ in range(k):
        finer = []
        for a, b, c in todo:
            p, q, r = middle(b, c), middle(c, a), middle(a, b)
            finer += [(a, r, q), (r, b, p), (q, p, c), (p, q, r)]
        todo = finer
    dets = areas = outer = zero
    for a, b, c in todo:
        n = cross(minus(b, a), minus(c, a))
        det = dot(a, n)
        assert det[0] > 0
        size = sqrt(dot(n, n))
        dets, areas = add(dets, det), add(areas, size)
        outer = add(outer, div(mul(size, mul(size, size)), mul(det, det)))
    base = (10*areas[0], 10*areas[1])
    height = div(dets, areas)
    low = 20*dets[0]*10**d//(6*S)
    high = -(-20*outer[1]*10**d//(6*S))
    known[k] = [len(todo)*20, nearest(base, d), nearest(height, d + 1), decimal(low, d), decimal(high, d)]
    return known[k]

def arctan_inverse(m):
    # the series alternates and its terms fall: two partial sums enclose it
    total, k, sums = Fraction(0), 0, []
    while len(sums) < 40:
        total += Fraction((-1)**k, (2*k + 1)*m**(2*k + 1))
        sums.append(total)
        k += 1
    return min(sums[-2:]), max(sums[-2:])
u, v = arctan_inverse(5), arctan_inverse(239)
PI = (16*u[0] - 4*v[1], 16*u[1] - 4*v[0])

def times_pi(q, d=4):
    a, b = [(2*q*p*10**d + 1)//2 for p in PI]
    return decimal(int(a), d) if a == b else None
def plain(q, d):
    n = q*10**d
    assert n.denominator == 1
    return decimal(int(n), d)
def short(s):
    # 0.0900 -> 0.09, but at least two places
    while s[-1] == "0" and s[-3] != ".":
        s = s[:-1]
    return s
def slices(k):
    z = Fraction(k, 50)
    ring = 1 - z*z
    below = Fraction(2, 3) + z - z**3/3
    return [short(plain(z*z, 4)), short(plain(ring, 4)), times_pi(ring), times_pi(below)]
`
export async function exact(){
 const sb=await engine({sage:false,setup})
 return {
  pyramids:k=>sb.compute('pyramids(k)',{vars:{k},onlyLatest:true,key:'p'}),
  slices:k=>sb.compute('slices(k)',{vars:{k},onlyLatest:true,key:'s'})
 }
}
