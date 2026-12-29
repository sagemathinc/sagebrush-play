import {engine} from '../engine.js'
// Numbers are integers over ONE = 2^160. Each function value is kept as an interval of radius 2^-100,
// far more than the rounding of its series: at most 1000 steps, each off by a few units, none enlarged more than 2^10 times.
const setup=`
from fractions import Fraction
ONE = 1 << 160
R = 1 << 60

def root(n):
    if n == 0:
        return 0
    x = 1 << ((n.bit_length() + 1)//2)
    while True:
        y = (x + n//x)//2
        if y >= x:
            return x
        x = y

def around(v): return (v - R, v + R)
def point(q): return (q*ONE, q*ONE)
def fixed(q): return q.numerator*ONE// q.denominator
def add(a, b): return (a[0] + b[0], a[1] + b[1])
def sub(a, b): return (a[0] - b[1], a[1] - b[0])
def times(a, q):
    # an interval times a rational number, without rounding
    q = Fraction(q)
    return (a[0]*q, a[1]*q) if q >= 0 else (a[1]*q, a[0]*q)
def by_pi(a):
    p = [a[0]*PI[0], a[0]*PI[1], a[1]*PI[0], a[1]*PI[1]]
    return (min(p)//ONE, -(-max(p)//ONE))

def arctan(q):
    # the series, for a rational q with |q| < 1
    t = fixed(q)
    square = q*q
    total, k = 0, 1
    while t:
        total += t//k if k % 4 == 1 else -(t//k)
        t = abs(t)*square.numerator// square.denominator*(1 if t > 0 else -1)
        k += 2
    return total
P = 16*arctan(Fraction(1, 5)) - 4*arctan(Fraction(1, 239))
PI = (P - 2000, P + 2000)

def series(x, first, k):
    # first*(1 - x^2/(k(k+1)) + x^4/(k(k+1)(k+2)(k+3)) - ...)
    square, total, term = x*x//ONE, 0, first
    while term:
        total += term
        size = abs(term)*square//ONE//(k*(k + 1))
        term = -size if term > 0 else size
        k += 2
    return total
def sine(q):
    # q is the angle divided by pi; at multiples of 1/6 with a rational sine the value is exact
    if 6*q in (0, 6, 12):
        return (0, 0)
    if 6*q in (1, 3, 5, 7, 9, 11):
        v = ONE if 6*q in (3, 9) else ONE >> 1
        return (v, v) if q < 1 else (-v, -v)
    x = q.numerator*P// q.denominator
    return around(series(x, x, 2))
def cosine(q):
    # cos(pi q) = sin(pi (q + 1/2)), which is exact where the value is rational
    r = (q + Fraction(1, 2)) % 2
    if 6*r in (0, 1, 3, 5, 6, 7, 9, 11):
        return sine(r)
    return around(series(q.numerator*P// q.denominator, ONE, 1))
def grow(y):
    # exp(y) for a rational y >= 0: all terms are positive
    total, term, k = 0, ONE, 1
    while term:
        total += term
        term = term*y.numerator// (y.denominator*k)
        k += 1
    return total
def bell(q): return (ONE, ONE) if q == 0 else around(ONE*ONE//grow(q*q))
def bell_area(q):
    # integral of exp(-t^2) from 0 to q = exp(-q^2) (q + 2q^3/3 + 4q^5/15 + ...)
    y, total, term, k = 2*q*q, 0, abs(fixed(q)), 3
    while term:
        total += term
        term = term*y.numerator// (y.denominator*k)
        k += 2
    v = total*ONE//grow(q*q)
    return around(v if q > 0 else -v)
def circle_root(q):
    s = 1 - q*q
    return root(s.numerator*ONE*ONE// s.denominator)
def circle(q):
    s = 1 - q*q
    u, v = root(s.numerator), root(s.denominator)
    if u*u == s.numerator and v*v == s.denominator:
        return point(Fraction(u, v))
    r = circle_root(q)
    return (r, r + 1)
def circle_area(q):
    # (q sqrt(1 - q^2) + arcsin q)/2 and arcsin q = 2 arctan(q/(1 + sqrt(1 - q^2)))
    if abs(q) == 1:
        return around(P//4 if q > 0 else -P//4)
    r = circle_root(q)
    return around(q.numerator*r// q.denominator//2 + arctan(q*ONE/(ONE + r)))
def logarithm(q):
    z = (q - 1)/(q + 1)
    square, total, term, k = z*z, 0, fixed(z), 1
    while term:
        total += term//k
        term = term*square.numerator// square.denominator
        k += 2
    return around(2*total)

# value, integral from a to b, step of a and b, points where f changes from rising to falling or back
F = [
    (sine, lambda a, b: sub(cosine(a), cosine(b)), Fraction(1, 12), (Fraction(1, 2), Fraction(3, 2))),
    (lambda q: point(q*q), lambda a, b: point((b**3 - a**3)/3), Fraction(1, 10), (0,)),
    (lambda q: point(1/q), lambda a, b: logarithm(b/a), Fraction(1, 10), ()),
    (bell, lambda a, b: sub(bell_area(b), bell_area(a)), Fraction(1, 10), (0,)),
    (circle, lambda a, b: sub(circle_area(b), circle_area(a)), Fraction(1, 20), (0,)),
]
known = {}
def value(f, q):
    if (f, q) not in known:
        if len(known) > 20000:
            known.clear()
        known[f, q] = F[f][0](q)
    return known[f, q]
def rule_sum(f, rule, n, a, b):
    h, total = (b - a)/n, (0, 0)
    for i in range(1, n + 1):
        if rule == 0:
            total = add(total, value(f, a + (i - 1)*h))
        elif rule == 1:
            total = add(total, value(f, a + (i - Fraction(1, 2))*h))
        else:
            total = add(total, times(add(value(f, a + (i - 1)*h), value(f, a + i*h)), Fraction(1, 2)))
    total = times(total, h)
    return by_pi(total) if f == 0 else total
def between(f, n, a, b):
    h, low, high = (b - a)/n, (0, 0), (0, 0)
    for i in range(n):
        u, v = a + i*h, a + (i + 1)*h
        ys = [value(f, q) for q in [u, v] + [c for c in F[f][3] if u < c < v]]
        low = add(low, (min(y[0] for y in ys), min(y[1] for y in ys)))
        high = add(high, (max(y[0] for y in ys), max(y[1] for y in ys)))
    low, high = times(low, h), times(high, h)
    return (by_pi(low), by_pi(high)) if f == 0 else (low, high)

def decimal(n, d):
    s = str(abs(n)).rjust(d + 1, "0")
    return ("-" if n < 0 else "") + s[:-d] + "." + s[-d:]
def nearest(x, d):
    # the decimal with d places nearest to every number of the interval, or None
    a, b = [(2*t*10**d + ONE)//(2*ONE) for t in x]
    return decimal(a, d) if a == b else None
def is_decimal(x, d):
    # is the number exactly the decimal that is shown?
    return x[0] == x[1] and Fraction(x[0]*10**d, ONE).denominator == 1
def three_digits(x):
    d = 2
    while max(abs(x[0]), abs(x[1]))*10**d < 100*ONE and d < 30:
        d += 1
    return nearest(x, d)
def quotient(x, y):
    q = [Fraction(s, t) for s in x for t in y]
    return nearest((fixed(min(q)), fixed(max(q)) + 1), 2)

def is_zero(x, symmetric):
    # sin(2 pi - x) = -sin x: for a + b = 2 pi the integral is 0, and so is the sum if it is symmetric, too
    if x[0] <= 0 <= x[1]:
        assert x[0] == x[1] or symmetric
        return True
    return False

def riemann(f, rule, n, ka, kb):
    unit = F[f][2]
    a, b = ka*unit, kb*unit
    # sin(2 pi - x) = -sin x
    S = (0, 0) if f == 0 and a + b == 2 else F[f][1](a, b)
    Sn, S2n = [rule_sum(f, rule, m, a, b) for m in (n, 2*n)]
    e, e2 = sub(Sn, S), sub(S2n, S)
    h = nearest(by_pi(around(fixed((b - a)/n))) if f == 0 else point((b - a)/n), 6 if f == 0 else 9)
    if f:
        h = h.rstrip("0")
        h = h + "0" if h[-1] == "." else h
    low, high = between(f, n, a, b)
    symmetric = f == 0 and a + b == 2 and (rule > 0 or a == 0)
    zero, zero2 = is_zero(e, symmetric), is_zero(e2, symmetric)
    error = "0" if zero else three_digits(e)
    ratio = None if zero2 else quotient(e, e2) if not zero else "0.00"
    exact = is_decimal(S, 6)
    return [nearest(S, 6), nearest(Sn, 6), h, error, ratio,
            decimal(low[0]*10**5//ONE, 5), decimal(-(-high[1]*10**5//ONE), 5),
            exact, exact if zero else is_decimal(Sn, 6)]
`
export async function exact(){
 const sb=await engine({sage:false,setup})
 return (f,rule,n,ka,kb)=>sb.compute('riemann(f, rule, n, ka, kb)',{vars:{f,rule,n,ka,kb},onlyLatest:true})
}
