// The surfaces x0^3 + x1^3 + x2^3 + x3^3 + t x4^3 = 0 with x0 + ... + x4 = 0: Clebsch's at t = 1, Cayley's at t = 1/4.
// With y_i = x_i + x4/2 (i < 4) and s = y0 + ... + y3 = x4 the sum is 3 (e3(y) + c s^3), where t = 1/4 + 3c; and c = e^2 for e >= 0, -e^2 for e < 0.
// The frame: x_i = X[i] . (p, 1), and the picture is what lies in the ball |p| <= R.
export const R = 3;
export const X = [[0.381, -0.42, 0.741, -0.646], [0.309, -1, -0.647, -0.217], [-1.38, 0, -0.188, 0], [0.309, 1, -0.647, 0.217]]; // (the fifth is minus their sum)
const FIFTH = [0, 1, 2, 3].map((k) => -(X[0][k] + X[1][k] + X[2][k] + X[3][k])), Y = X.map((row) => row.map((v, k) => v + FIFTH[k] / 2));
export const square = (e) => (e < 0 ? -e * e : e * e), weight = (e) => 0.25 + 3 * square(e);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], along = (p, v, s) => [p[0] + s * v[0], p[1] + s * v[1], p[2] + s * v[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// - the lines, each as two equations in y. The order is that of PROOF
const PAIRS = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
export const LINES = [
 ...PAIRS.map((p) => ({ kind: 0, p, s: 0 })),
 ...PAIRS.flatMap((p) => [p, [p[1], p[0]]].flatMap((q) => [1, -1].map((s) => ({ kind: 1, p: q, s })))),
 ...PAIRS.flatMap((p) => [p, [p[1], p[0]]].flatMap((q) => [1, -1].map((s) => ({ kind: 2, p: q, s })))),
];
export function equations({ kind, p: [[a, b], [c, d]], s }, e) {
 const u = [0, 0, 0, 0], v = [0, 0, 0, 0], r = (4 * e) / (1 + Math.sqrt(1 + 16 * e * e));
 if (kind === 0) { u[a] = u[b] = 1; v[c] = v[d] = 1; }
 if (kind === 1) { u[c] = u[d] = 1; v[c] = 1; v[a] = v[b] = -s * e; }
 if (kind === 2) { u[c] = u[d] = 1; u[a] = u[b] = r * r; v[c] = 1; v[d] = -1; v[a] = -s * r; v[b] = s * r; }
 return [u, v];
}
const inFrame = (u) => [0, 1, 2, 3].map((k) => u[0] * Y[0][k] + u[1] * Y[1][k] + u[2] * Y[2][k] + u[3] * Y[3][k]);
// the piece of a line in the ball: { p, u, l }, from p in the direction u (length 1) as far as l; null if it isn't real or misses the ball
export function piece(line, e) {
 if (e < 0 && line.kind) return null;
 const [m, n] = equations(line, e).map(inFrame), w = cross(m, n), q = dot(w, w), l = Math.sqrt(q);
 const mid = along(cross(n, w).map((v) => (-m[3] * v) / q), cross(w, m), -n[3] / q), h = R * R - dot(mid, mid);
 if (!(h > 0)) return null;
 const u = w.map((v) => v / l), half = Math.sqrt(h);
 return { p: along(mid, u, -half), u, l: 2 * half };
}

// - points, given in y: Clebsch's ten Eckardt points, six of which stay for every t > 1/4; Cayley's four nodes
const solve = (y) => { // Y (p, 1) proportional to y
 const m = Y.map((r, i) => [...r.slice(0, 3), -y[i], -r[3]]);
 for (let i = 0; i < 4; i++) {
  let k = i; for (let j = i; j < 4; j++) if (Math.abs(m[j][i]) > Math.abs(m[k][i])) k = j;
  [m[i], m[k]] = [m[k], m[i]];
  for (let j = 0; j < 4; j++) if (j !== i) { const f = m[j][i] / m[i][i]; m[j] = m[j].map((v, n) => v - f * m[i][n]); }
 }
 return [0, 1, 2].map((i) => m[i][4] / m[i][i]);
};
export const POINTS = [
 ...PAIRS.flat().map(([a, b]) => ({ kind: "six", y: [0, 1, 2, 3].map((i) => (i === a ? 1 : i === b ? -1 : 0)) })),
 ...[0, 1, 2, 3].map((a) => ({ kind: "four", y: [0, 1, 2, 3].map((i) => (i === a ? 1 : -1)) })),
 ...[0, 1, 2, 3].map((a) => ({ kind: "node", y: [0, 1, 2, 3].map((i) => (i === a ? 1 : 0)) })),
].map((v) => ({ ...v, p: solve(v.y) }));

// - along the ray o + s v the equation is a cubic in s
export function along3(o, v, t) {
 let a = 0, b = 0, c = [0, 0, 0, 0];
 const add = (x, d, w) => { c = [c[0] + w * x * x * x, c[1] + 3 * w * x * x * d, c[2] + 3 * w * x * d * d, c[3] + w * d * d * d]; };
 for (const r of X) { const x = dot(r, o) + r[3], d = dot(r, v); add(x, d, 1); a -= x; b -= d; }
 add(a, b, t);
 return c;
}
export function inBall(o, v) { const b = dot(o, v), h = b * b - dot(o, o) + R * R; return h > 0 ? [-b - Math.sqrt(h), -b + Math.sqrt(h)] : null; }
export function first(o, v, t) { // the first point of the surface on a ray, or null
 const ends = inBall(o, v); if (!ends || ends[1] <= 0) return null;
 const c = along3(o, v, t), f = (s) => ((c[3] * s + c[2]) * s + c[1]) * s + c[0], q = c[2] * c[2] - 3 * c[3] * c[1], from = Math.max(0, ends[0]);
 const k = q > 0 ? -(c[2] + Math.sign(c[2] || 1) * Math.sqrt(q)) : 0, turns = q > 0 ? [k / (3 * c[3]), c[1] / k].filter((s) => s > from && s < ends[1]).sort((x, y) => x - y) : [], at = [from, ...turns, ends[1]];
 for (let i = 0; i + 1 < at.length; i++) {
  let [lo, hi] = [at[i], at[i + 1]]; const sign = f(lo) < 0;
  if (sign === f(hi) < 0) continue;
  for (let n = 0; n < 60; n++) { const m = (lo + hi) / 2; if (f(m) < 0 === sign) lo = m; else hi = m; }
  return along(o, v, lo);
 }
 return null;
}
// how many sheets lie between the eye and a point of the surface: the cubic has the root 0 there, so a quadratic is left
export function sheets(p, eye, t) {
 const w = along(eye, p, -1), l = Math.hypot(...w), v = w.map((x) => x / l), c = along3(p, v, t), far = Math.min(l, inBall(p, v)?.[1] ?? 0), q = c[2] * c[2] - 4 * c[3] * c[1];
 if (q <= 0) return 0;
 const k = -(c[2] + Math.sign(c[2] || 1) * Math.sqrt(q)) / 2;
 return [k / c[3], c[1] / k].filter((s) => s > 2e-3 && s < far).length;
}

// - which lines meet: exact, in Q(sqrt(25 + k^2)), where e = k/20. A number a + b sqrt(D) is the pair (a, b) of integers
export const PROOF = `
from itertools import combinations
from fractions import Fraction

def cubic(k):
    D = 25 + k*k
    mul = lambda x, y: (x[0]*y[0] + D*x[1]*y[1], x[0]*y[1] + x[1]*y[0])
    add = lambda x, y: (x[0] + y[0], x[1] + y[1])
    neg = lambda x: (-x[0], -x[1])
    O = (0, 0)
    pairs = [((0,1),(2,3)), ((0,2),(1,3)), ((0,3),(1,2))]
    both = [q for p in pairs for q in (p, p[::-1])]
    def point(p, a, b, c, d):
        y = [O]*4
        y[p[0][0]], y[p[0][1]], y[p[1][0]], y[p[1][1]] = a, b, c, d
        return y
    I = (1, 0)
    L = [(point(p, I, neg(I), O, O), point(p, O, O, I, neg(I))) for p in pairs]
    if k >= 0:
        for p in both:
            for s in (1, -1):
                L.append((point(p, (20, 0), O, (s*k, 0), (-s*k, 0)), point(p, O, (20, 0), (s*k, 0), (-s*k, 0))))
        # r = (sqrt(D) - 5)/k: the sum of two is -r^2 times that of the others, the difference s*r times theirs. All times 2*k^2
        K, r, r2 = ((2*k*k, 0), (-5*k, k), (D + 25, -10)) if k else ((2, 0), O, O)
        for p in both:
            for s in (1, -1):
                u = r if s == 1 else neg(r)
                L.append((point(p, K, O, add(neg(r2), u), add(neg(r2), neg(u))), point(p, O, K, add(neg(r2), neg(u)), add(neg(r2), u))))
    # 400 e3 + k|k| s^3 is 0 at four points of each line, so on the line
    def F(y):
        s = O
        for v in y: s = add(s, v)
        t = mul(mul(s, s), s); t = (k*abs(k)*t[0], k*abs(k)*t[1])
        for a, b, c in combinations(y, 3):
            m = mul(mul(a, b), c); t = add(t, (400*m[0], 400*m[1]))
        return t
    on = all(F([add(mul((a, 0), x), mul((b, 0), y)) for x, y in zip(P, Q)]) == O for P, Q in L for a, b in ((1, 0), (0, 1), (1, 1), (1, -1)))
    def minors(P, Q): return [add(mul(P[i], Q[j]), neg(mul(P[j], Q[i]))) for i, j in combinations(range(4), 2)]
    G = [minors(P, Q) for P, Q in L]
    def meet(g, h): # the 4x4 determinant
        t = O
        for i, s in enumerate((1, -1, 1, 1, -1, 1)):
            m = mul(g[i], h[5 - i]); t = add(t, m if s == 1 else neg(m))
        return t == O
    same = lambda g, h: all(add(mul(g[i], h[j]), neg(mul(g[j], h[i]))) == O for i, j in combinations(range(6), 2))
    n = len(L)
    one = [next(i for i in range(j + 1) if same(G[i], G[j])) for j in range(n)]
    real = [i for i in range(n) if one[i] == i]
    M = [[i != j and meet(G[i], G[j]) for j in real] for i in real]
    det3 = lambda a, b, c: add(add(mul(a[0], add(mul(b[1], c[2]), neg(mul(b[2], c[1])))), neg(mul(a[1], add(mul(b[0], c[2]), neg(mul(b[2], c[0])))))), mul(a[2], add(mul(b[0], c[1]), neg(mul(b[1], c[0])))))
    def rank3(rows): # is the rank at most 3?
        return all(meet(minors(a, b), minors(c, d)) for a, b, c, d in combinations(rows, 4))
    planes, stars = [], []
    N = range(len(real))
    for a in N:
        for b in N:
            if b > a and M[a][b]:
                for c in N:
                    if c > b and M[a][c] and M[b][c]:
                        rows = [*L[real[a]], *L[real[b]], *L[real[c]]]
                        flat = rank3(rows)
                        if flat: planes.append([real[a], real[b], real[c]])
                        # three lines through one point: the lines a, b, c, taken as pairs of planes, have a common zero
                        if through(L[real[a]], L[real[b]], L[real[c]], add, neg, mul): stars.append([real[a], real[b], real[c]])
    return {"on": on, "one": one, "real": real, "meets": [[real[j] for j in N if M[i][j]] for i in N], "planes": planes, "stars": stars}

def through(A, B, C, add, neg, mul):
    # the point of A = <P, Q> that lies on B: P*x + Q*y with det(P*x + Q*y, B, w) = 0 for each unit vector w
    O = (0, 0)
    def det4(rows):
        if len(rows) == 1: return rows[0][0]
        t = O
        for j, x in enumerate(rows[0]):
            if x != O:
                m = mul(x, det4([r[:j] + r[j+1:] for r in rows[1:]])); t = add(t, m if j % 2 == 0 else neg(m))
        return t
    unit = [[(int(i == j), 0) for j in range(4)] for i in range(4)]
    def onto(E):
        for w in unit:
            x, y = det4([A[0], E[0], E[1], w]), det4([A[1], E[0], E[1], w])
            if x != O or y != O: return [add(mul(y, p), neg(mul(x, q))) for p, q in zip(*A)]
    p = onto(B)
    return p is not None and all(det4([p, C[0], C[1], w]) == O for w in unit)
`;
