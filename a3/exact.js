// The engine's part. Graphs, their groups and the names of the groups are computed here. The text is fixed: what a visitor
// does arrives in variables only. The search for automorphisms is complete; the order it finds is compared with the order
// that the engine's PermutationGroup finds from the generators.
export const setup=`
import itertools, random, time
from math import comb, factorial

# ---- the search: a partition of the vertices is refined until the vertices of a part have equally many neighbours in
# each part; then a vertex is singled out, and so on. rows[v]: the neighbours of v, as bits.
def refine(rows, cells, todo):
    trace, at = [], 0
    while at < len(todo):
        S = todo[at]
        at += 1
        new = []
        for c in cells:
            if len(c) > 1:
                parts = {}
                for v in c: parts.setdefault((rows[v] & S).bit_count(), []).append(v)
                if len(parts) > 1:
                    for k in sorted(parts):
                        p = parts[k]
                        trace.append((at, len(new), k, len(p)))
                        new.append(p)
                        todo.append(sum([1 << v for v in p]))
                    continue
                trace.append((at, len(new), next(iter(parts))))
            new.append(c)
        cells = new
    return cells, trace

def single(rows, cells, i, v):
    c = cells[i]
    return refine(rows, cells[:i] + [[v], [w for w in c if w != v]] + cells[i+1:], [1 << v])

def chain(rows, cells):
    # the levels: (partition, which cell, which vertex of it, what refining it gave)
    cells, first = refine(rows, cells, [sum([1 << v for v in c]) for c in cells])
    levels = []
    while True:
        i = next((i for i, c in enumerate(cells) if len(c) > 1), None)
        if i is None: return levels, cells, first
        v = cells[i][0]
        new, trace = single(rows, cells, i, v)
        levels.append((cells, i, v, trace))
        cells = new

def carried(rows, near, levels, last, k, cells):
    # a map from the graph of "levels" to the graph "near" that takes the partition of level k to "cells"
    if k == len(levels):
        g = {a[0]: b[0] for a, b in zip(last, cells)}
        return g if all(sum([1 << g[w] for w in range(len(rows)) if rows[v] >> w & 1]) == near[g[v]] for v in g) else None
    _, i, _, trace = levels[k]
    for v in cells[i]:
        new, t = single(near, cells, i, v)
        if t == trace:
            g = carried(rows, near, levels, last, k+1, new)
            if g: return g
    return None

def automorphisms(n, rows, cells):
    levels, last, _ = chain(rows, cells)
    order, gens, up = 1, [], list(range(n))
    def top(x):
        while up[x] != x:
            up[x] = up[up[x]]
            x = up[x]
        return x
    for k in range(len(levels)-1, -1, -1):
        cells, i, u, trace = levels[k]
        no = set()
        for v in cells[i][1:]:
            if top(v) == top(u) or top(v) in no: continue
            new, t = single(rows, cells, i, v)
            g = carried(rows, rows, levels, last, k+1, new) if t == trace else None
            if g is None:
                no.add(top(v))
                continue
            gens.append([g[x] for x in range(n)])
            for x in range(n):
                a, b = top(x), top(g[x])
                if a != b: up[a] = b
            no = {top(x) for x in no}
        order *= sum(1 for v in cells[i] if top(v) == top(u))
    names = {}
    return order, [names.setdefault(top(x), len(names)) for x in range(n)], gens

def bits_of(n, edges):
    rows = [0]*n
    for a, b in edges:
        rows[a] |= 1 << b
        rows[b] |= 1 << (a) # (the brackets: the page's check takes the sign and a letter for HTML)
    return rows

# ---- families
def plain(G):
    # a graph of the engine, its vertices numbered
    at = {v: i for i, v in enumerate(G)}
    return len(at), [(at[a], at[b]) for a, b in G.edges(labels=False, sort=False)]

def where(vs, joined):
    vs = list(vs)
    return len(vs), [(i, j) for j in range(len(vs)) for i in range(j) if joined(vs[i], vs[j])]

def bits(n, k):
    return [sum(1 << x for x in c) for c in itertools.combinations(range(n), k)]

def paley(q):
    p = next(p for p in range(2, q + 1) if q % p == 0)
    if p == q:
        squares = {x*x % p for x in range(1, p)}
        return where(range(p), lambda x, y: (x - y) % p in squares)
    # q = p*p: a + b*r, where r*r = d is no square mod p
    d = next(d for d in range(2, p) if all(x*x % p != d for x in range(p)))
    vs = [(a, b) for a in range(p) for b in range(p)]
    squares = {((a*a + d*b*b) % p, 2*a*b % p) for a, b in vs if a or b}
    return where(vs, lambda x, y: ((x[0] - y[0]) % p, (x[1] - y[1]) % p) in squares)

def petersen(n, k):
    return 2*n, [(i, (i+1) % n) for i in range(n)] + [(i, i+n) for i in range(n)] + sorted({tuple(sorted((n+i, n+(i+k) % n))) for i in range(n)})

def regular(n, k, rng):
    # from a circulant graph by many random exchanges ab, cd -> ac, bd; all degrees stay
    edges = [(i, (i+s) % n) for s in range(1, k//2 + 1) for i in range(n)]
    if k % 2: edges += [(i, i + n//2) for i in range(n//2)]
    have = {frozenset(e) for e in edges}
    for _ in range(30*len(edges)):
        i, j = rng.randrange(len(edges)), rng.randrange(len(edges))
        (a, b), (c, d) = edges[i], edges[j]
        if rng.random() < .5: c, d = d, c
        if len({a, b, c, d}) < 4 or frozenset((a, c)) in have or frozenset((b, d)) in have: continue
        have -= {frozenset((a, b)), frozenset((c, d))}
        have |= {frozenset((a, c)), frozenset((b, d))}
        edges[i], edges[j] = (a, c), (b, d)
    return n, edges

def any_tree(n, rng):
    # from a random word of length n-2, so that every tree on n numbered vertices is equally likely
    word = [rng.randrange(n) for _ in range(n - 2)]
    left, edges = [1 + word.count(v) for v in range(n)], []
    for v in word:
        leaf = left.index(1)
        edges.append((leaf, v))
        left[leaf] -= 1
        left[v] -= 1
    edges.append(tuple(v for v in range(n) if left[v] == 1))
    return n, edges

def even_tree(r, h):
    edges, last, n = [], [0], 1
    for _ in range(h):
        new = []
        for v in last:
            for _ in range(r):
                edges.append((v, n))
                new.append(n)
                n += 1
        last = new
    return n, edges

def hamiltonian(n, jumps):
    # a circle through all vertices, and from vertex i a chord to i + jumps[i], again and again
    circle = {frozenset((i, (i+1) % n)) for i in range(n)}
    return n, sorted(tuple(sorted(e)) for e in circle | {frozenset((i, (i + jumps[i % len(jumps)]) % n)) for i in range(n)})

def special(which):
    if which == 1:
        from _sage_graph import graphs
        return plain(graphs.ChvatalGraph())
    if which == 2: # five pentagons and five pentagrams
        return where([(s, h, j) for s in (0, 1) for h in range(5) for j in range(5)], lambda x, y:
            x[1] == y[1] and (x[2] - y[2]) % 5 in ((1, 4) if x[0] == 0 else (2, 3)) if x[0] == y[0] else (x[1]*y[1] + x[2] - y[2]) % 5 == 0)
    return hamiltonian(*{3: (14, [5, -5]), 4: (18, [5, 7, -7, 7, -7, -5]), 5: (30, [-13, -9, 7, -7, 9, 13]),
        6: (54, [-25, 7, -7, 13, -13, 25]), 7: (12, [-5, -2, -4, 2, 5, -2, 2, 5, -2, -5, 4, 2])}[which])

def solid(faces):
    if faces == 20:
        five = range(5)
        return 12, [(0, 1+i) for i in five] + [(1+i, 1+(i+1) % 5) for i in five] + [(1+i, 6+i) for i in five] + \\
            [(1+i, 6+(i+4) % 5) for i in five] + [(6+i, 6+(i+1) % 5) for i in five] + [(6+i, 11) for i in five]
    if faces == 12: return petersen(10, 2)
    if faces == 8: return where(range(6), lambda x, y: x//2 != y//2)
    return (4, list(itertools.combinations(range(4), 2))) if faces == 4 else petersen(4, 1)

def family(kind, p, seed):
    from _sage_graph import graphs
    rng = random.Random(seed)
    a, b = (list(p) + [0, 0])[:2]
    n, edges = (
        plain(graphs.CompleteGraph(a)) if kind == "complete" else
        plain(graphs.CompleteBipartiteGraph(a, b)) if kind == "bipartite" else
        where([(i, j) for i in range(a) for j in range(b)], lambda x, y: x[0] != y[0]) if kind == "parts" else
        plain(graphs.CycleGraph(a)) if kind == "cycle" else
        plain(graphs.PathGraph(a)) if kind == "path" else
        plain(graphs.StarGraph(a)) if kind == "star" else
        plain(graphs.WheelGraph(a + 1)) if kind == "wheel" else
        plain(graphs.CubeGraph(a)) if kind == "cube" else
        petersen(a, b) if kind == "petersen" else
        where(range(a), lambda x, y: min(y - x, a - y + x) in p[1:]) if kind == "circulant" else
        where(bits(a, b), lambda x, y: not x & y) if kind == "kneser" else
        where(bits(a, b), lambda x, y: (x & y).bit_count() == b - 1) if kind == "johnson" else
        paley(a) if kind == "paley" else
        plain(graphs.GridGraph([a, b])) if kind == "grid" else
        product(a, plain(graphs.CycleGraph(a))[1], b, plain(graphs.CycleGraph(b))[1], "cartesian") if kind == "torus" else
        solid(a) if kind == "solid" else
        regular(a, b, rng) if kind == "regular" else
        plain(graphs.RandomGNP(a, b/100, seed)) if kind == "random" else
        any_tree(a, rng) if kind == "tree" else
        even_tree(a, b) if kind == "even" else
        special(a))
    return {"n": n, "edges": edges}

# ---- a new graph from the one on the page
def product(n, edges, m, more, kind):
    E, F = {frozenset(e) for e in edges}, {frozenset(e) for e in more}
    def joined(x, y):
        a, b = frozenset((x[0], y[0])), frozenset((x[1], y[1]))
        if kind == "tensor": return a in E and b in F
        return len(a) == 1 and b in F or len(b) == 1 and a in E or kind == "strong" and a in E and b in F
    return where([(i, j) for i in range(n) for j in range(m)], joined)

def derived(n, edges, kind, m, more):
    if kind == "complement":
        have = {frozenset(e) for e in edges}
        n, edges = where(range(n), lambda x, y: frozenset((x, y)) not in have)
    elif kind == "line":
        n, edges = where([set(e) for e in edges], lambda x, y: x & y)
    elif kind == "subdivide":
        n, edges = n + len(edges), [(v, n+i) for i, e in enumerate(edges) for v in e]
    elif kind == "cone":
        n, edges = n + 1, edges + [(v, n) for v in range(n)]
    elif kind == "twice":
        n, edges = 2*n, edges + [(a+n, b+n) for a, b in edges]
    else:
        n, edges = product(n, edges, m, more, kind)
    return {"n": n, "edges": edges}

# ---- the group
def classes(items, moves):
    # the orbits, as a class number for each item; moves: functions
    up = {x: x for x in items}
    def top(x):
        while up[x] != x:
            up[x] = up[up[x]]
            x = up[x]
        return x
    for g in moves:
        for x in items:
            a, b = top(x), top(g(x))
            if a != b: up[a] = b
    names = {}
    return [names.setdefault(top(x), len(names)) for x in items]

def group(n, edges):
    order, cells, found = automorphisms(n, bits_of(n, edges), [list(range(n))] if n else [])
    pairs = [tuple(sorted(e)) for e in edges]
    have = set(pairs)
    for g in found:
        assert sorted(g) == list(range(n)) and all(tuple(sorted((g[a], g[b]))) in have for a, b in pairs)
    assert order == 1 or int(permutations(n, found).order()) == order
    lines = classes(pairs, [lambda e, g=g: tuple(sorted((g[e[0]], g[e[1]]))) for g in found])
    return {"order": str(order), "orbits": cells, "lines": lines, "gens": found}

def fixing(n, edges, v):
    return str(automorphisms(n, bits_of(n, edges), [[v], [w for w in range(n) if w != v]] if n > 1 else [[v]])[0])

def permutations(n, gens):
    from sage_permgroup import PermutationGroup
    return PermutationGroup([[x+1 for x in g] for g in gens] or [list(range(1, n+1))])

def some(n, gens):
    G, still = permutations(n, gens), list(range(n))
    while True:
        r = G.random_element()
        g = [r(x+1) - 1 if x < G.degree() else x for x in range(n)]
        if g != still: return g

def taking(n, gens, edges, a, b):
    # an automorphism with a -> b: the swap of the two if it is one, else a shortest product of the generators
    swap = list(range(n))
    swap[a], swap[b] = b, a
    have = {frozenset(e) for e in edges}
    if all(frozenset((swap[x], swap[y])) in have for x, y in edges): return swap
    way, todo = {a: list(range(n))}, [a]
    for x in todo:
        for g in gens:
            if g[x] not in way:
                way[g[x]] = [g[y] for y in way[x]]
                todo.append(g[x])
    return way.get(b)

def few(n, order, gens, wish):
    # generators of the whole group, the wished ones first, none of them superfluous when taken in turn
    size, out, more, begin = 1, [], [], time.time()
    if len(gens) > 12: # a few mixed products say the same as very many generators
        rng = random.Random(n)
        for _ in range(8):
            g = list(range(n))
            for h in rng.sample(gens, len(gens)):
                if rng.random() < .6: g = [h[x] for x in g]
            more.append(g)
        more.insert(0, min(gens, key=lambda g: sum(1 for x in range(n) if g[x] != x)))
    for g in wish + more + gens:
        new = int(permutations(n, out + [g]).order())
        if new > size:
            size = new
            out.append(g)
        if size == int(order): break
    assert size == int(order)
    if len(out) < 14 and time.time() - begin < .7:
        for g in list(out):
            rest = [h for h in out if h != g]
            if rest and int(permutations(n, rest).order()) == size: out = rest
    return out

# ---- the usual name. A name is a list: ["S", 5], ["x", ...], ["wr", X, m] for X wr S_m, ["sd", p, m], ...
# Each step is a proof, and at the end the order of what is named is compared with the order that was found.
class NoName(Exception): pass
ONE = ["1"]

def size_of(X):
    k = X[0]
    if k == "1": return 1
    if k == "S": return factorial(X[1])
    if k == "A": return factorial(X[1])//2
    if k == "C": return X[1]
    if k == "D": return 2*X[1]
    if k == "sd": return X[1]*X[2]
    if k == "semi": return size_of(X[1])*size_of(X[2])
    if k == "PGL": return X[1]*(X[1]**2 - 1)
    if k == "PSL": return X[1]*(X[1]**2 - 1)//(2 if X[1] % 2 else 1)
    if k == "pow": return size_of(X[1])**X[2]
    if k == "wr": return size_of(X[1])**X[2]*factorial(X[2])
    out = 1
    for Y in X[1:]: out *= size_of(Y)
    return out

def times(parts):
    flat = []
    for X in parts:
        flat += X[1:] if X[0] == "x" else [X[1]]*X[2] if X[0] == "pow" else [] if X == ONE else [X]
    flat.sort(key=lambda X: (-size_of(X), str(X)))
    out = [X if flat.count(X) == 1 else ["pow", X, flat.count(X)] for i, X in enumerate(flat) if X not in flat[:i]]
    return ONE if not out else out[0] if len(out) == 1 else ["x"] + out

def wreath(X, m):
    if m == 1: return X
    if X == ONE: return ["C", 2] if m == 2 else ["S", m]
    if X == ["C", 2] and m < 4: return ["D", 4] if m == 2 else ["x", ["S", 4], ["C", 2]]
    return ["wr", X, m]

def search(vs, adj, colour):
    num, cells = {v: i for i, v in enumerate(vs)}, {}
    for v in vs: cells.setdefault(colour[v], []).append(num[v])
    order, orbits, gens = automorphisms(len(vs), [sum([1 << num[w] for w in adj[v]]) for v in vs], list(cells.values()))
    parts = {}
    for v, o in zip(vs, orbits): parts.setdefault(o, []).append(v)
    return order, list(parts.values()), [dict(zip(vs, [vs[i] for i in g])) for g in gens]

def pieces(vs, adj):
    out, seen = [], set()
    for v in vs:
        if v in seen: continue
        part, todo = {v}, [v]
        for x in todo:
            for y in adj[x]:
                if y not in part:
                    part.add(y)
                    todo.append(y)
        seen |= part
        out.append(sorted(part))
    return out

def factors(vs, adj):
    # the prime factors of a connected graph as a Cartesian product: edges e, f belong together if the distances say so
    # or if they meet in the only common neighbour of their other ends; then the smallest equivalence relation
    n, edges = len(vs), [(a, b) for a in vs for b in adj[a] if a < b]
    if n < 4 or len(edges) > 460 or all(n % d for d in range(2, n)): return None
    far = {}
    for v in vs:
        d, todo = {v: 0}, [v]
        for x in todo:
            for y in adj[x]:
                if y not in d:
                    d[y] = d[x] + 1
                    todo.append(y)
        far[v] = d
    up = list(range(len(edges)))
    def top(i):
        while up[i] != i:
            up[i] = up[up[i]]
            i = up[i]
        return i
    left = len(edges)
    for j, (x, y) in enumerate(edges):
        dx, dy = far[x], far[y]
        gap = {v: dx[v] - dy[v] for v in vs}
        for i in range(j):
            u, v = edges[i]
            together = gap[u] != gap[v]
            if not together and (meet := {x, y} & {u, v}):
                m, = meet
                p, q = x + y - m, u + v - m
                together = adj[p] & adj[q] == {m}
            if together and top(i) != top(j):
                up[top(i)] = top(j)
                left -= 1
                if left == 1: return None
    at = {frozenset(e): top(i) for i, e in enumerate(edges)}
    out = []
    for c in set(at.values()):
        near = {v: {w for w in adj[v] if at[frozenset((v, w))] == c} for v in vs}
        part = next(p for p in pieces(vs, near) if vs[0] in p)
        out.append((part, {v: near[v] for v in part}))
    size = 1
    for part, _ in out: size *= len(part)
    return out if size == n else None

def opposite(vs, adj): return {v: set(vs) - adj[v] - {v} for v in vs}

def alike(vs, adj, ws, bdj):
    if len(vs) != len(ws): return False
    n, rows = len(vs), []
    for us, near in ((vs, adj), (ws, bdj)):
        num = {v: i for i, v in enumerate(us)}
        rows.append([sum([1 << num[w] for w in near[v]]) for v in us])
    levels, last, first = chain(rows[0], [list(range(n))])
    cells, trace = refine(rows[1], [list(range(n))], [(1 << n) - 1])
    return trace == first and carried(rows[0], rows[1], levels, last, 0, cells) is not None

def whole(vs, adj):
    # the name for a graph without colours
    order, _, _ = search(vs, adj, {v: 0 for v in vs})
    if order == 1: return ONE
    if len(vs) > 4 and all(len(adj[v]) == 2 for v in vs) and len(pieces(vs, adj)) == 1: return ["D", len(vs)] # a cycle
    for near in (adj, opposite(vs, adj)):
        if len(pieces(vs, near)) > 1: break
        found = factors(vs, near)
        if found:
            kinds = []
            for part, a in found:
                for k in kinds:
                    if alike(part, a, *k[0]):
                        k[1] += 1
                        break
                else: kinds.append([(part, a), 1])
            return times([wreath(whole(*k), m) for k, m in kinds])
    m = next((m for m in range(5, 13) if factorial(m) == order), 0)
    for k in range(2, m//2 + 1): # the k-subsets of m things: the group of the graph is S_m, for m > 2k
        if comb(m, k) != len(vs) or m == 2*k: continue
        for f in (lambda x, y: not x & y, lambda x, y: (x & y).bit_count() == k - 1):
            _, e = where(bits(m, k), f)
            b = {i: set() for i in range(len(vs))}
            for x, y in e:
                b[x].add(y)
                b[y].add(x)
            ws = list(range(len(vs)))
            if any(alike(vs, adj, ws, c) for c in (b, opposite(ws, b))): return ["S", m]
    return coloured(vs, adj, {v: 0 for v in vs}, True)

def coloured(vs, adj, colour, plainly=False):
    order, orbits, gens = search(vs, adj, colour)
    if order == 1: return ONE
    at = {v: i for i, o in enumerate(orbits) for v in o}
    keep = [v for v in vs if len(orbits[at[v]]) > 1]
    near = {v: {w for w in adj[v] if w in keep} for v in keep} if len(keep) < len(vs) else {v: set(adj[v]) for v in vs}
    big = [o for o in orbits if len(o) > 1]
    # between two orbits (or inside one) the edges and the missing edges say the same: take the fewer
    for i, o in enumerate(big):
        for u in big[:i+1]:
            most = len(o)*(len(o)-1) if u is o else 2*len(o)*len(u)
            if 2*sum(1 for v in o for w in near[v] if w in u)*(1 if u is o else 2) > most:
                U, O = set(u), set(o)
                for v in o: near[v] = near[v] ^ (U - {v})
                if u is not o:
                    for v in u: near[v] = near[v] ^ O
    parts = pieces(keep, near)
    if len(parts) > 1:
        # two pieces are alike exactly if they meet the same orbits
        kinds = {}
        for p in parts: kinds.setdefault(frozenset(at[v] for v in p), []).append(p)
        X = times([wreath(coloured(p[0], {v: near[v] for v in p[0]}, at), len(p)) for p in kinds.values()])
        if size_of(X) != order: raise NoName
        return X
    if len(keep) < len(vs): return coloured(keep, near, at)
    if not plainly:
        if search(vs, near, {v: 0 for v in vs})[0] == order: return whole(vs, near)
        if search(vs, adj, {v: 0 for v in vs})[0] == order: return whole(vs, adj)
    if len(big) > 1:
        # an orbit that says nothing new: nothing but the identity fixes all others, and without it the group is no larger
        for o in sorted(big, key=len, reverse=True):
            rest = [v for v in vs if v not in o]
            pinned = {v: (0, at[v]) if v in o else (1, v) for v in vs}
            if search(vs, adj, pinned)[0] == 1:
                a = {v: {w for w in near[v] if w in rest} for v in rest}
                if search(rest, a, at)[0] == order: return coloured(rest, a, at)
    # twins: vertices with the same neighbours. Each class is permuted freely, and what is left acts on the classes.
    twins, seen = [], set()
    for v in vs:
        if v in seen: continue
        c = [w for w in vs if at[w] == at[v] and near[v] - {w} == near[w] - {v}]
        seen |= set(c)
        twins.append(c)
    if any(len(c) > 1 for c in twins):
        first = [c[0] for c in twins]
        X = times([["S", len(c)] if len(c) > 2 else ["C", 2] if len(c) == 2 else ONE for c in twins])
        Y = coloured(first, {v: {w for w in near[v] if w in first} for v in first}, at)
        Z = X if Y == ONE else ["semi", X, Y]
        if size_of(Z) == order: return Z
    return by_order(order, orbits, gens, vs, near, at)

def as_group(X):
    from sage_permgroup import PermutationGroup, SymmetricGroup, AlternatingGroup, DihedralGroup, CyclicPermutationGroup, PSL, PGL
    k = X[0]
    if k == "S": return SymmetricGroup(X[1])
    if k == "A": return AlternatingGroup(X[1])
    if k == "C": return CyclicPermutationGroup(X[1])
    if k == "D": return DihedralGroup(X[1])
    if k == "PSL": return PSL(2, X[1])
    if k == "PGL": return PGL(2, X[1])
    if k == "wr":
        G, m = as_group(X[1]), X[2]
        d = G.degree()
        gens = [[g(i+1) if i < d else i+1 for i in range(d*m)] for g in G.gens()]
        gens.append([(i+d) % (2*d) + 1 if i < 2*d else i+1 for i in range(d*m)])
        gens.append([(i+d) % (m*d) + 1 for i in range(d*m)])
        return PermutationGroup(gens)
    if k == "sd":
        p, m = X[1], X[2]
        a = next(a for a in range(1, p) if len({pow(a, i, p) for i in range(p)}) == m)
        return PermutationGroup([[(x+1) % p + 1 for x in range(p)], [a*x % p + 1 for x in range(p)]])
    parts = [X[1]]*X[2] if k == "pow" else X[1:]
    groups, gens, at = [as_group(Y) for Y in parts], [], 0
    n = sum(G.degree() for G in groups)
    for G in groups:
        d = G.degree()
        gens += [[g(i-at+1) + at if at <= i < at+d else i+1 for i in range(n)] for g in G.gens()]
        at += d
    return PermutationGroup(gens)

def candidates(N):
    atoms = [["S", m] for m in range(3, 9)] + [["A", m] for m in range(4, 9)] + [["PGL", q] for q in (7, 11, 13)] + [["PSL", q] for q in (7, 8, 11, 13)]
    atoms += [["D", m] for m in range(4, 65)] + [["C", m] for m in range(2, 65)]
    atoms += [["sd", p, m] for p in (5, 7, 11, 13, 17, 19, 23, 29, 31) for m in range(3, p) if (p-1) % m == 0]
    yield from (X for X in atoms if size_of(X) == N)
    yield from (["wr", X, m] for X in atoms for m in (2, 3, 4, 5, 6) if size_of(["wr", X, m]) == N and not (X == ["C", 2] and m < 4))
    if N in (4, 8, 16, 32): yield ["pow", ["C", 2], N.bit_length() - 1]
    for i, X in enumerate(atoms):
        s = size_of(X)
        if N % s == 0:
            yield from (times([X, Y]) for Y in atoms[i:] if s*size_of(Y) == N)
            if N % (4*s) == 0 or N % (2*s) == 0:
                yield from (times([X, Y, ["C", 2]]) for Y in atoms[i:] if 2*s*size_of(Y) == N)

def spectrum(gens, n):
    # how many elements of each order the group has, from a list of all its elements
    from math import lcm
    one = tuple(range(n))
    seen, todo, count = {one}, [one], {}
    for p in todo:
        for g in gens:
            q = tuple([g[x] for x in p])
            if q not in seen:
                seen.add(q)
                todo.append(q)
    for p in todo:
        k, left = 1, set(one)
        while left:
            x = first = left.pop()
            c = 1
            while p[x] != first:
                x = p[x]
                left.discard(x)
                c += 1
            k = lcm(k, c)
        count[k] = count.get(k, 0) + 1
    return count

SPECTRA = {}
def spectrum_of(X):
    from math import lcm
    if str(X) in SPECTRA: return SPECTRA[str(X)]
    if X[0] in ("x", "pow"):
        out = {1: 1}
        for Y in [X[1]]*X[2] if X[0] == "pow" else X[1:]:
            new = {}
            for a, i in out.items():
                for b, j in spectrum_of(Y).items(): new[lcm(a, b)] = new.get(lcm(a, b), 0) + i*j
            out = new
    else:
        H = as_group(X)
        n = H.degree()
        out = spectrum([[g(i+1) - 1 for i in range(n)] for g in H.gens()], n)
    SPECTRA[str(X)] = out
    return out

def by_order(N, orbits, gens, vs, adj, at):
    for o in orbits:
        p = len(o)
        inside = set(o)
        if N not in (p, 2*p) and N % p or p < 3: continue
        if search(vs, adj, {v: (0, v) if v in inside else (1, at[v]) for v in vs})[0] > 1: continue
        # the group acts on the orbit o without a kernel
        if N == factorial(p): return ["S", p]
        if 2*N == factorial(p): return ["A", p]
        if all(p % d for d in range(2, p)) and N < p*(p-1): # p prime, not doubly transitive: inside x -> ax+b
            return ["C", p] if N == p else ["D", p] if N == 2*p else ["sd", p, N//p]
    if N > 12000: raise NoName
    from sage_permgroup import PermutationGroup
    num = {v: i + 1 for i, v in enumerate(vs)}
    G, end = PermutationGroup([[num[g[v]] for v in vs] for g in gens]), time.time() + 4
    commutes = G.is_abelian()
    mine = spectrum([[num[g[v]] - 1 for v in vs] for g in gens], len(vs)) if N <= 2500 else None
    for X in candidates(N):
        if time.time() > end: break
        if mine and spectrum_of(X) != mine: continue # (isomorphic groups agree here; the proof follows)
        H = as_group(X)
        if H.is_abelian() == commutes and G.is_isomorphic(H): return X
    raise NoName

def named(n, edges, order):
    near = {v: set() for v in range(n)}
    for a, b in edges:
        near[a].add(b)
        near[b].add(a)
    try:
        X = whole(list(range(n)), near)
        return X if size_of(X) == int(order) else None
    except NoName: return None
`;
