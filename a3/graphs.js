// Five graphs. Vertices are 0, 1, ... here and 1, 2, ... on the page. group: the usual name of Aut(G), as MathML.
const ring=(n,r,y,from=0)=>Array.from({length:n},(_,i)=>{const a=(i/n+from)*2*Math.PI;return [r*Math.sin(a),y,r*Math.cos(a)];});
const five=[0,1,2,3,4],turn=(k,by)=>five.map(i=>[k+i,k+(i+by)%5]);
export const graphs=[
  {label:"Cube",group:"<msub><mi>S</mi><mn>4</mn></msub><mo>×</mo><msub><mi>C</mi><mn>2</mn></msub>",
    at:[...ring(4,1.633,-1.155,.125),...ring(4,1.633,1.155,.125)],
    edges:[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]],
    wish:[[1,2,3,0,5,6,7,4],[0,3,7,4,1,2,6,5],[6,7,4,5,2,3,0,1]]},
  {label:"Petersen",group:"<msub><mi>S</mi><mn>5</mn></msub>",
    at:[...ring(5,2.1,-.55),...ring(5,1.12,.85)],
    edges:[...turn(0,1),...five.map(i=>[i,i+5]),...turn(5,2)],
    wish:[[1,2,3,4,0,6,7,8,9,5],[9,7,2,3,4,6,5,1,8,0]]},
  {label:"Dodecahedron",group:"<msub><mi>A</mi><mn>5</mn></msub><mo>×</mo><msub><mi>C</mi><mn>2</mn></msub>",
    at:[...ring(5,1.214,1.589),...ring(5,1.964,.375),...ring(5,1.964,-.375,.1),...ring(5,1.214,-1.589,.1)],
    edges:[...turn(0,1),...five.flatMap(i=>[[i,i+5],[5+i,10+i],[5+i,10+(i+4)%5],[10+i,15+i]]),...turn(15,1)],
    wish:[[1,2,3,4,0,6,7,8,9,5,11,12,13,14,10,16,17,18,19,15],[0,4,9,14,5,1,3,13,19,10,2,8,18,15,6,7,12,17,16,11],[17,18,19,15,16,12,13,14,10,11,8,9,5,6,7,3,4,0,1,2]]},
  {label:"K<sub>3,3</sub>",group:"<msub><mi>S</mi><mn>3</mn></msub><mo>≀</mo><msub><mi>C</mi><mn>2</mn></msub>",
    at:[...ring(3,1.75,1.05),...ring(3,1.75,-1.05,1/12)],
    edges:[0,1,2].flatMap(i=>[3,4,5].map(j=>[i,j])),
    wish:[[1,2,0,3,4,5],[1,0,2,3,4,5],[3,4,5,0,1,2]]},
  {label:"An asymmetric graph",group:"",
    at:[[-1.75,1.05,.3],[-.8,.05,-.2],[.75,.15,.35],[1.35,-.95,-.2],[2,-1.75,.5],[.1,1.45,-.5]],
    edges:[[0,1],[1,2],[2,3],[3,4],[1,5],[2,5]],wish:[]}
];

// The engine's part. automorphisms() is the engine's own search, the one behind Graph(...).automorphism_group().
export const setup=`
from _sage_graph_search import automorphisms

class Plain:
    # as much of a graph as the search reads: the neighbours of each vertex
    def __init__(self, n, edges):
        self._adj = {v: {} for v in range(n)}
        for a, b in edges:
            self._adj[a][b] = self._adj[b][a] = [None]
    def __iter__(self): return iter(self._adj)
    def __len__(self): return len(self._adj)
    def __contains__(self, v): return v in self._adj

def generated(n, gens):
    # all products of the given permutations
    start = tuple(range(n))
    seen, todo = {start}, [start]
    while todo:
        p = todo.pop()
        for g in gens:
            q = tuple([g[x] for x in p])
            if q not in seen:
                seen.add(q)
                todo.append(q)
    return seen

def group(n, edges, wish):
    order, orbits, found = automorphisms(Plain(n, edges), None, False, True)
    have = {frozenset(e) for e in edges}
    maps = lambda g: {frozenset((g[a], g[b])) for a, b in edges} == have
    assert all(maps(g) for g in found)
    gens = [tuple(g) for g in found]
    if order <= 1500:
        wish = [tuple(g) for g in wish]
        if wish and all(maps(g) for g in wish) and len(generated(n, wish)) == order:
            gens = wish
        else:
            few, part = [], generated(n, [])
            for g in gens:
                if g not in part:
                    few.append(g)
                    part = generated(n, few)
            for g in list(few):
                rest = [h for h in few if h != g]
                if len(generated(n, rest)) == order: few = rest
            gens = few
            assert len(generated(n, gens)) == order
    return {"order": str(order), "orbits": [sorted(o) for o in orbits], "gens": gens}

def stabilizer(n, edges, v):
    return str(automorphisms(Plain(n, edges), [[v], [w for w in range(n) if w != v]], False, False)[0])
`;
