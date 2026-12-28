// A fast floating-point preview while the worker loads. The engine replaces
// both this geometry and this area estimate as soon as it catches up.
export function preview(frame, seeds, chosen) {
  function clip(shape, x, y, d) {
    const next = [];
    let q = shape.at(-1);
    for (const p of shape) {
      const a = q[0] * x + q[1] * y - d;
      const b = p[0] * x + p[1] * y - d;
      if ((a <= 0) !== (b <= 0)) {
        const t = a / (a - b);
        next.push([q[0] + t * (p[0] - q[0]), q[1] + t * (p[1] - q[1])]);
      }
      if (b <= 0) next.push(p);
      q = p;
    }
    return next;
  }
  const area2 = shape => shape.reduce((s, [x,y], i) => {
    const [u,v] = shape[(i+1)%shape.length];
    return s + x*v - u*y;
  },0);
  const cells = seeds.map(([x,y], i) => frame.map(shape => {
    for (let j=0; j<seeds.length && shape.length; j++) {
      if (j === i) continue;
      const [u,v] = seeds[j];
      shape = clip(shape, 2*(u-x), 2*(v-y), u*u+v*v-x*x-y*y);
    }
    return shape;
  }));
  const sum = a => a.reduce((s,t) => s + area2(t),0);
  return {cells, hundredths:Math.round(10000*sum(cells[chosen])/sum(frame))};
}

// The vertex (X,Y,W,L) represents (X/W,Y/W), W positive. L is the
// integer equation of the incoming edge, so no rounding enters the next cut.
export const setup = `
from math import gcd

def border(points):
    result = []
    r,s = points[-1]
    for x,y in points:
        result.append((x,y,1,(y-s,r-x,r*y-x*s)))
        r,s = x,y
    return result

def cut(poly, side):
    if not poly: return poly
    a,b,c = side
    out = []
    x,y,w,_ = poly[-1]
    inside = a*x+b*y <= c*w
    for point in poly:
        x,y,w,line = point
        here = a*x+b*y <= c*w
        if inside != here:
            r,s,t = line
            X,Y,W = c*s-b*t,a*t-c*r,a*s-b*r
            if W < 0: X,Y,W = -X,-Y,-W
            out.append((X,Y,W,line if inside else side))
        if here: out.append(point)
        inside = here
    return out

def bisector(p,q):
    x,y = p
    u,v = q
    return (2*(u-x),2*(v-y),u*u+v*v-x*x-y*y)

def twice_area(pieces):
    num,den = 0,1
    for poly in pieces:
        if not poly: continue
        u,v,t,_ = poly[-1]
        for x,y,w,_ in poly:
            num = num*t*w + den*(u*y-v*x)
            den *= t*w
            g = gcd(num,den)
            num,den = num//g,den//g
            u,v,t = x,y,w
    return num,den

def stationary(frame,pts,j):
    outer = [border(shape) for shape in frame]
    fixed = []
    for i,p in enumerate(pts):
        chunks = outer
        if i != j:
            for k,q in enumerate(pts):
                if k == i or k == j: continue
                plane = bisector(p,q)
                chunks = [cut(poly,plane) for poly in chunks]
        fixed.append(chunks)
    return fixed, twice_area(outer)[0]

cache = {}
def mosaic(frame,pts,j):
    key = (frame,j,pts[:j]+pts[j+1:])
    if key != cache.get("key"):
        cache["value"] = stationary(frame,pts,j)
        cache["key"] = key
    fixed,whole = cache["value"]
    cells = []
    moving = fixed[j]
    for i,p in enumerate(pts):
        if i == j:
            cells.append(None)
            continue
        plane = bisector(p,pts[j])
        other = tuple(-x for x in plane)
        cells.append([cut(poly,plane) for poly in fixed[i]])
        moving = [cut(poly,other) for poly in moving]
    cells[j] = moving
    n,d = twice_area(moving)
    d *= whole
    g = gcd(n,d)
    return {"cells":[[[[x/w,y/w] for x,y,w,line in poly] for poly in parts] for parts in cells],
            "fraction":[str(n//g),str(d//g)],"hundredths":(20000*n+d)//(2*d)}
`;
