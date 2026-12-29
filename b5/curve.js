// y² = x³ + ax + b over F_p, 5 ≤ p < 100: integers only. Elements are the integers from -(p-1)/2 to (p-1)/2, null is O.
export const primes=[5,7,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73,79,83,89,97];
const fields=new Map();
export function field(p){
  if(fields.has(p)) return fields.get(p);
  const h=p>>1,m=n=>(n%p+p)%p,c=n=>{n=m(n);return n>h?n-p:n};
  const inv=new Int16Array(p),roots=Array.from({length:p},()=>[]);
  for(let i=1;i<p;i++) for(let j=1;j<p;j++) if(i*j%p===1){inv[i]=j;break}
  for(let y=-h;y<=h;y++) roots[m(y*y)].push(y);
  // the quadratic character, and the twisting factor: -1 if it isn't a square, else the smallest positive nonsquare
  const chi=roots.map((r,i)=>i?r.length-1:0);
  let d=-1;
  if(chi[p-1]===1) for(d=2;chi[d]===1;) d++;
  const F={p,h,m,c,inv:n=>inv[m(n)],roots,chi:n=>chi[m(n)],d};
  // t(a,b) = -Σ χ(x³+ax+b) for all p² pairs, and how many nonsingular pairs have each t
  const t=new Int8Array(p*p),flat=new Uint8Array(p*p),count=new Map();
  for(let a=0;a<p;a++){
    const often=new Int8Array(p);
    for(let x=0;x<p;x++) often[(x*x*x+a*x)%p]++;
    for(let b=0;b<p;b++){
      let s=0;
      for(let v=0;v<p;v++) if(often[v]) s-=often[v]*chi[(v+b)%p];
      t[a*p+b]=s;
      if((4*a*a*a+27*b*b)%p===0) flat[a*p+b]=1;
      else count.set(s,(count.get(s)||0)+1);
    }
  }
  F.t=(a,b)=>t[m(a)*p+m(b)];F.flat=(a,b)=>!!flat[m(a)*p+m(b)];F.count=count;
  F.square=n=>{const r=Math.floor(Math.sqrt(n));return r*r===n};
  fields.set(p,F);
  return F;
}
export const same=(P,Q)=>P===Q||!!P&&!!Q&&P[0]===Q[0]&&P[1]===Q[1];

export function curve(p,a,b){
  const F=field(p),{m,c}=F;
  a=c(a);b=c(b);
  const E={p,F,a,b,D:c(-16*(4*a*a*a+27*b*b)),t:F.t(a,b)},f=x=>m(x*x*x+a*x+b);
  E.d=F.d;E.all=[];E.other=[];
  for(let x=-F.h;x<=F.h;x++){
    for(const y of F.roots[f(x)]) E.all.push([x,y]);
    for(const y of F.roots[m(f(x)*F.inv(F.d))]) E.other.push([x,y]); // d y² = f(x)
  }
  if(E.D) E.j=c(1728*4*a*a*a%p*F.inv(4*a*a*a+27*b*b));
  else{ // the singular point: f = f' = 0. With r = -3b/(2a) (0 at a cusp) f = (x-r)²(x+2r)
    const r=a?c(-3*b*F.inv(2*a)):0;
    E.bad=[r,0];E.kind=!a?'cusp':F.chi(3*r)===1?'split':'nonsplit';
  }
  E.points=[null,...E.all.filter(P=>!same(P,E.bad))];
  E.N=E.points.length;
  E.slope=(P,Q)=>!P||!Q?null:same(P,Q)?(P[1]?c((3*P[0]*P[0]+a)*F.inv(2*P[1])):null):P[0]===Q[0]?null:c((Q[1]-P[1])*F.inv(Q[0]-P[0]));
  E.add=(P,Q)=>{
    if(!P) return Q;if(!Q) return P;
    const l=E.slope(P,Q);
    if(l===null) return null;
    const x=c(l*l-P[0]-Q[0]);
    return [x,c(l*(P[0]-x)-P[1])];
  };
  E.multiples=P=>{const r=[null];for(let Q=P;Q;Q=E.add(Q,P)) r.push(Q);return r}; // 0, P, 2P, ...
  // Z/m × Z/n, m | n: G₁ of the largest order n, and G₂ of order m with no multiple but O in the group of G₁
  const orders=E.points.map(P=>E.multiples(P).length),n=Math.max(...orders),k=E.N/n;
  const size=P=>Math.abs(P[0])*200+Math.abs(P[1])*2+(P[1]<0);
  const sorted=E.points.map((P,i)=>[P,orders[i]]).filter(q=>q[0]).sort((q,r)=>size(q[0])-size(r[0]));
  E.n=n;E.m=k;
  E.G=E.N>1?sorted.find(q=>q[1]===n)[0]:null;
  const word=P=>P?P[0]+','+P[1]:'O',walk=E.multiples(E.G),in1=new Set(walk.map(word));
  E.H=null;
  if(k>1) E.H=sorted.find(([P,o])=>o===k&&E.multiples(P).slice(1).every(Q=>!in1.has(word(Q))))[0];
  E.place=new Map();E.at=[];
  const step=E.H?E.multiples(E.H):[null];
  step.forEach((H,j)=>{E.at.push(walk.map((G,i)=>{const P=E.add(G,H);E.place.set(word(P),[i,j]);return P}))});
  E.where=P=>E.place.get(word(P));
  E.word=word;
  return E;
}

// The line through two points (the tangent if they're equal) as a closed straight line on the torus:
// its direction is the shortest vector (u, v) with v ≡ λu mod p; it passes through all p points of the line over F_p.
export function direction(E,l){
  if(l===null) return [0,1];
  let best=[1,l];
  for(let u=1;u<=E.F.h;u++){const v=E.F.c(l*u);if(u*u+v*v<best[0]**2+best[1]**2) best=[u,v]}
  return best;
}
