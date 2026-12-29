// The map on one wing. The wing is two convex polygons that share the seam from
// (7,14) to (104,4); a pane is a jewel's Voronoi cell cut to the wing.
export const fore=[[7,-43],[30,-72],[67,-107],[115,-140],[154,-159],[176,-164],[182,-159],[181,-130],[172,-74],[155,-35],[134,-12],[104,4],[7,14]];
export const hind=[[7,14],[104,4],[146,18],[153,36],[150,60],[134,87],[110,111],[86,125],[64,123],[45,111],[27,92],[17,72],[7,26]];
export const frame=[fore,hind];
export const outline=[...fore.slice(0,-1),...hind.slice(2)];
export const seam=[[7,14],[104,4]];

// a, b, c of a*x + b*y <= c: the points at least as near to p as to q
const nearer=([x,y],[u,v])=>[2*(u-x),2*(v-y),u*u+v*v-x*x-y*y];

// Is every pane in one piece? A cell that reaches both halves of the wing has to cross the seam.
export function inOnePiece(points){
  const cut=(polygon,sides)=>{ // does a cell meet the inside of this convex polygon? (floating point, with a margin)
    let shape=polygon;
    for(const s of sides)shape=clip(shape,s);
    return area(shape)>1e-7;
  };
  return points.every((p,i)=>{
    const sides=points.filter((_,j)=>j!==i).map(q=>nearer(p,q));
    let lo=[0,1],hi=[1,1];
    const [[ax,ay],[bx,by]]=seam;
    for(const [a,b,c] of sides){
      const d=a*(bx-ax)+b*(by-ay),r=c-a*ax-b*ay; // t*d <= r
      if(d>0&&r*hi[1]<hi[0]*d)hi=[r,d];
      else if(d<0&&-r*lo[1]>lo[0]*-d)lo=[-r,-d];
      else if(d===0&&r<0)hi=[-1,1];
    }
    return lo[0]*hi[1]<hi[0]*lo[1]||!(cut(fore,sides)&&cut(hind,sides));
  });
}
function clip(shape,[a,b,c]){
  const out=[];
  let q=shape.at(-1);
  for(const p of shape){
    const s=a*q[0]+b*q[1]-c,t=a*p[0]+b*p[1]-c;
    if((s<=0)!==(t<=0)){
      const k=s/(s-t);
      out.push([q[0]+k*(p[0]-q[0]),q[1]+k*(p[1]-q[1])]);
    }
    if(t<=0)out.push(p);
    q=p;
  }
  return out;
}
const area=s=>s.reduce((sum,[x,y],i)=>{const [u,v]=s[(i+1)%s.length];return sum+x*v-u*y;},0)/2;

// The picture (floating point): the panes, and each border as line segments
export function picture(points){
  const cells=points.map((p,i)=>frame.map(shape=>{
    points.forEach((q,j)=>{if(j!==i&&shape.length)shape=clip(shape,nearer(p,q));});
    return shape;
  }));
  const borders=new Map();
  points.forEach((p,i)=>points.forEach((q,j)=>{
    if(j<=i)return;
    const [a,b,c]=nearer(p,q),parts=[];
    const mx=(p[0]+q[0])/2,my=(p[1]+q[1])/2,size=Math.hypot(a,b),dx=-b/size,dy=a/size;
    for(const half of frame){
      let lo=-1e4,hi=1e4;
      const limit=(e,f,g)=>{ // e*x + f*y <= g
        const d=e*dx+f*dy,r=g-e*mx-f*my;
        if(d>1e-12)hi=Math.min(hi,r/d);else if(d<-1e-12)lo=Math.max(lo,r/d);else if(r<0)hi=-1e5;
      };
      points.forEach((o,k)=>{if(k!==i&&k!==j)limit(...nearer(p,o));});
      half.forEach(([x,y],k)=>{const [u,v]=half[(k+1)%half.length];limit(v-y,x-u,x*v-y*u);});
      if(hi-lo>1e-7)parts.push([mx+lo*dx,my+lo*dy,mx+hi*dx,my+hi*dy]);
    }
    if(parts.length)borders.set(i+" "+j,parts);
  }));
  return {cells,borders};
}

// How much of a border can be seen? The part where, a little to either side, there is still glass of the two panes
// and not the frame of the wing.
const FRAME=3,SIDE=4;
export const SHORTEST=7; // a border of less than this to the eye isn't allowed (no border is: such panes aren't neighbours)
export const NECK=9; // at least this wide is the pane that goes round the notch
const walls=outline.map(([x,y],k)=>{
  const [u,v]=outline[(k+1)%outline.length],dx=u-x,dy=v-y;
  return {x,y,dx,dy,size:dx*dx+dy*dy};
});
export function fromRim(px,py){
  let best=1e9;
  for(const {x,y,dx,dy,size} of walls){
    const t=Math.max(0,Math.min(1,((px-x)*dx+(py-y)*dy)/size));
    best=Math.min(best,(x+t*dx-px)**2+(y+t*dy-py)**2);
  }
  return Math.sqrt(best);
}
const nearestTo=(points,x,y)=>{
  let best=1e9,i=-1;
  for(let k=0;k<points.length;k++){
    const d=(points[k][0]-x)**2+(points[k][1]-y)**2;
    if(d<best){best=d;i=k;}
  }
  return i;
};
export function seen(points,i,j,parts){
  const [x,y]=points[i],[u,v]=points[j],far=Math.hypot(u-x,v-y),dx=(u-x)/far*SIDE,dy=(v-y)/far*SIDE;
  let length=0;
  for(const [a,b,c,d] of parts){
    const size=Math.hypot(c-a,d-b),steps=Math.ceil(size);
    for(let k=0;k<steps;k++){
      const t=(k+.5)/steps,p=a+t*(c-a),q=b+t*(d-b);
      if(nearestTo(points,p-dx,q-dy)===i&&nearestTo(points,p+dx,q+dy)===j&&fromRim(p,q)>FRAME&&
        fromRim(p-dx,q-dy)>FRAME&&fromRim(p+dx,q+dy)>FRAME)length+=size/steps;
    }
  }
  return length;
}
export function neck(points){ // from the tip of the notch to the next border
  const [x,y]=seam[1],i=nearestTo(points,x,y);
  return Math.min(...points.map((q,j)=>{
    if(j===i)return 1e9;
    const [a,b,c]=nearer(points[i],q);
    return (c-a*x-b*y)/Math.hypot(a,b);
  }));
}
export function clearToSee(points,view){
  if(neck(points)<NECK)return false;
  const all=[...view.borders];
  if(all.some(([,parts])=>parts.reduce((s,[x,y,u,v])=>s+Math.hypot(u-x,v-y),0)<SHORTEST))return false;
  return all.every(([key,parts])=>seen(points,...key.split(" ").map(Number),parts)>=SHORTEST);
}

// The engine's part, in whole numbers and fractions of them.
export const setup=`
from math import gcd

def nearer(p, q):
    x, y = p
    u, v = q
    return (2*(u-x), 2*(v-y), u*u+v*v-x*x-y*y)

def inside(polygon):
    out = []
    r, s = polygon[-1]
    for x, y in polygon:
        out.append((y-s, r-x, r*y-x*s))
        r, s = x, y
    return out

def interval(start, step, over, sides):
    # the part of the line (start + t*step)/over, t real, that keeps to all sides a*x+b*y <= c
    lo = hi = None
    for a, b, c in sides:
        d = a*step[0] + b*step[1]
        r = c*over - a*start[0] - b*start[1]
        if d == 0:
            if r < 0: return None
        elif d > 0:
            if hi is None or r*hi[1] < hi[0]*d: hi = (r, d)
        else:
            r, d = -r, -d
            if lo is None or r*lo[1] > lo[0]*d: lo = (r, d)
    return (lo, hi) if lo[0]*hi[1] < hi[0]*lo[1] else None

def borders(halves, pts):
    # i, j share a border if a piece of positive length of their bisector is in both cells and in the wing
    n, found = len(pts), []
    walls = [inside([tuple(p) for p in h]) for h in halves]
    for i in range(n):
        x, y = pts[i]
        for j in range(i+1, n):
            u, v = pts[j]
            cell = [nearer(pts[i], pts[k]) for k in range(n) if k != i and k != j]
            if any(interval((x+u, y+v), (y-v, u-x), 2, cell + wall) for wall in walls):
                found.append((i, j))
    return found

def in_turn(n, edges):
    # an order of the panes, and for each the earlier ones that a later pane still has to look at
    near = [set() for _ in range(n)]
    for i, j in edges:
        near[i].add(j)
        near[j].add(i)
    order, done, front = [], set(), set()
    while len(order) < n:
        after = lambda k: {f for f in front | {k} if near[f] - done - {k}}
        i = min(set(range(n)) - done, key=lambda k: (len(after(k)), k))
        front = after(i)
        done.add(i)
        order.append((i, near[i], sorted(front)))
    return order

def finish(n, edges, have):
    # how many proper colourings with the colours 0, 1, 2, 3 agree with "have" (-1: not painted yet)?
    ways, seen = {(): 1}, []
    for i, near, front in in_turn(n, edges):
        look = [a for a, f in enumerate(seen) if f in near]
        seen = seen + [i]
        keep = [seen.index(f) for f in front]
        new = {}
        for state, count in ways.items():
            for c in range(4) if have[i] < 0 else [have[i]]:
                if any(state[a] == c for a in look): continue
                full = state + (c,)
                short = tuple([full[a] for a in keep])
                new[short] = new.get(short, 0) + count
        ways, seen = new, front
    return sum(ways.values())

def polynomial(n, edges):
    # P(G, x), lowest coefficient first. The same walk, but colours have no names: a state says which panes
    # agree, and a colour that isn't in sight can be chosen in x - (number in sight) ways.
    ways, seen = {(): [1]}, []
    for i, near, front in in_turn(n, edges):
        look = [a for a, f in enumerate(seen) if f in near]
        seen = seen + [i]
        keep = [seen.index(f) for f in front]
        new = {}
        for state, p in ways.items():
            m = len(set(state))
            fresh = [u - m*v for u, v in zip([0] + p, p + [0])]
            for c in range(m+1):
                if any(state[a] == c for a in look): continue
                full, names = state + (c,), {}
                short = tuple([names.setdefault(full[a], len(names)) for a in keep])
                q, old = (fresh if c == m else p), new.get(short, [])
                size = max(len(q), len(old))
                new[short] = [u+v for u, v in zip(q + [0]*(size-len(q)), old + [0]*(size-len(old)))]
        ways, seen = new, front
    out = [0]*(n+1)
    for p in ways.values():
        for k, c in enumerate(p): out[k] += c
    return out

def value(p, x):
    out = 0
    for c in reversed(p): out = out*x + c
    return out

def the_map(halves, pts, have):
    pts = [tuple(p) for p in pts]
    edges, n = borders(halves, pts), len(pts)
    p = polynomial(n, edges)
    return {"borders": edges, "clashes": [e for e in edges if have[e[0]] == have[e[1]] >= 0],
            "ways": finish(n, edges, have), "polynomial": p, "four": value(p, 4), "three": value(p, 3)}
`;
