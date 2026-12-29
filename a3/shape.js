// Where the vertices stand: floating point, for the picture only. A good place shows as many automorphisms as possible as
// turns and mirrors of space. So a finite group H of automorphisms is chosen, a space of dimension 3 on which it acts
// among the eigenvectors of the graph (its adjacency matrix, disturbed a little in a way that H doesn't notice), and from
// there the distances are relaxed, still under H. Points: arrays of three numbers; permutations: arrays g, i goes to g[i].
const zero=()=>[0,0,0],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],size=a=>Math.sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]);
const scale=(a,s)=>[a[0]*s,a[1]*s,a[2]*s],unit=a=>scale(a,1/(size(a)||1));
export const apply=(R,p)=>[dot(R[0],p),dot(R[1],p),dot(R[2],p)];
export const det=R=>dot(R[0],cross(R[1],R[2]));
const after=(g,h)=>g.map(x=>h[x]); // first g, then h

export function neighbours(n,edges){
  const near=Array.from({length:n},()=>new Set());
  for(const [a,b] of edges){near[a].add(b);near[b].add(a);}
  return near;
}
function distances(n,near){
  const out=[];
  let most=1;
  for(let v=0;v<n;v++){
    const d=new Array(n).fill(-1),todo=[v];
    d[v]=0;
    for(const x of todo)for(const y of near[x])if(d[y]<0){d[y]=d[x]+1;todo.push(y);most=Math.max(most,d[y]);}
    out.push(d);
  }
  for(const d of out)for(let i=0;i<n;i++)if(d[i]<0)d[i]=most+1.5; // another piece of the graph
  return out;
}

// eigenvectors of a symmetric matrix (Jacobi), the smallest eigenvalue first. A generator, like all that takes long.
function* eigen(M){
  const n=M.length,A=M.map(r=>Float64Array.from(r)),V=A.map((_,i)=>{const r=new Float64Array(n);r[i]=1;return r;});
  for(let sweep=0;sweep<14;sweep++){
    let off=0;
    for(let p=0;p<n;p++)for(let q=p+1;q<n;q++)off+=A[p][q]*A[p][q];
    if(off<1e-20*n)break;
    for(let p=0;p<n;p++){
     if(p%4===3)yield;
     for(let q=p+1;q<n;q++){
      const x=A[p][q];
      if(Math.abs(x)<1e-14)continue;
      const h=(A[q][q]-A[p][p])/(2*x),t=(h<0?-1:1)/(Math.abs(h)+Math.sqrt(h*h+1)),c=1/Math.sqrt(t*t+1),s=t*c;
      for(let k=0;k<n;k++){const a=A[k][p],b=A[k][q];A[k][p]=c*a-s*b;A[k][q]=s*a+c*b;}
      const P=A[p],Q=A[q],U=V[p],W=V[q];
      for(let k=0;k<n;k++){
        const a=P[k],b=Q[k];P[k]=c*a-s*b;Q[k]=s*a+c*b;
        const u=U[k],w=W[k];U[k]=c*u-s*w;W[k]=s*u+c*w;
      }
     }
    }
  }
  return V.map((v,i)=>({value:A[i][i],v})).sort((a,b)=>a.value-b.value);
}

// ---- finite groups of automorphisms, as lists
function sampler(gens,n,rng){ // random products, for choosing only
  const list=[];
  while(list.length<Math.max(10,gens.length))list.push(gens[list.length%gens.length].slice());
  const step=()=>{
    const i=Math.floor(rng()*list.length);
    let j=Math.floor(rng()*(list.length-1));
    if(j>=i)j++;
    return list[i]=rng()<.5?after(list[i],list[j]):after(list[j],list[i]);
  };
  for(let k=0;k<60;k++)step();
  return step;
}
function closure(gens,n,most){
  const one=Array.from({length:n},(_,i)=>i),seen=new Set([one.join()]),out=[one];
  for(const p of out)for(const g of gens){
    const q=after(p,g),k=q.join();
    if(seen.has(k))continue;
    if(out.length>=most)return null;
    seen.add(k);out.push(q);
  }
  return out;
}
function power(g){ // a power of g of small order
  const powers=[g];
  for(let q=after(g,g);q.some((x,i)=>x!==g[i])&&powers.length<200;q=after(q,g))powers.push(q);
  return powers; // the last one is the identity
}

// ---- symmetries of points that stand somewhere: every permutation that keeps edges and distances
export function symmetries(...x){const it=symmetriesOf(...x);let r;do r=it.next();while(!r.done);return r.value;}
function* symmetriesOf(at,near,most=260,slack=.02){
  const n=at.length;
  if(!n)return [];
  const c=scale(at.reduce((s,p)=>[s[0]+p[0],s[1]+p[1],s[2]+p[2]],zero()),1/n),P=at.map(p=>minus(p,c));
  const big=Math.max(...P.map(size),1e-9),tol=slack*big,r=P.map(size);
  // three vertices that span as much as possible, the first one with few rivals
  const rivals=P.map((_,i)=>P.reduce((s,_,j)=>s+(Math.abs(r[i]-r[j])<tol&&near[i].size===near[j].size),0));
  let a=-1,b=-1,d=-1;
  P.forEach((_,i)=>{if(r[i]>.3*big&&(a<0||rivals[i]<rivals[a]))a=i;});
  if(a<0)return [];
  let best=.12*big*big;
  P.forEach((p,i)=>{const s=size(cross(P[a],p));if(s>best*1.02){best=s;b=i;}});
  if(b<0)return line(P,near,tol);
  const w=cross(P[a],P[b]);
  best=.1*big*size(w);
  P.forEach((p,i)=>{const s=Math.abs(dot(w,p));if(s>best*1.02){best=s;d=i;}});
  const flat=d<0,F=[P[a],P[b],flat?unit(w):P[d]],D=dot(F[0],cross(F[1],F[2]));
  const dual=[cross(F[1],F[2]),cross(F[2],F[0]),cross(F[0],F[1])].map(v=>scale(v,1/D)); // rows
  const can=(i,j)=>Math.abs(r[i]-r[j])<tol&&near[i].size===near[j].size,gap=(i,j)=>size(minus(P[i],P[j]));
  const ab=gap(a,b),ad=flat?0:gap(a,d),bd=flat?0:gap(b,d),out=[];
  const attempt=(i,j,k)=>{
    const T=[P[i],P[j],k<0?unit(cross(P[i],P[j])):P[k]];
    let R=[0,1,2].map(x=>[0,1,2].map(y=>T[0][x]*dual[0][y]+T[1][x]*dual[1][y]+T[2][x]*dual[2][y]));
    R=polar(R);
    const g=[],used=new Set();
    for(let v=0;v<n;v++){
      const q=apply(R,P[v]);
      let to=-1,least=2.2*tol;
      for(let u=0;u<n;u++){
        const x=q[0]-P[u][0],y=q[1]-P[u][1],z=q[2]-P[u][2],e=x*x+y*y+z*z;
        if(e<least*least&&!used.has(u)){least=Math.sqrt(e);to=u;}
      }
      if(to<0)return;
      g.push(to);used.add(to);
    }
    if(!keeps(g,near))return;
    out.push({g,R});
  };
  for(let i=0;i<n;i++)if(can(a,i)){
   if(i%4===3)yield;
   for(let j=0;j<n;j++)if(j!==i&&can(b,j)&&near[a].has(b)===near[i].has(j)&&Math.abs(gap(i,j)-ab)<2*tol){
    if(flat)attempt(i,j,-1);
    else for(let k=0;k<n;k++)if(k!==i&&k!==j&&can(d,k)&&Math.abs(gap(i,k)-ad)<2*tol&&Math.abs(gap(j,k)-bd)<2*tol)attempt(i,j,k);
    if(out.length>most)return out;
   }
  }
  return out;
}
function line(P,near,tol){ // all on one line through the middle
  const out=[{g:P.map((_,i)=>i),R:[[1,0,0],[0,1,0],[0,0,1]]}],a=P.reduce((m,p)=>size(p)>size(m)?p:m,zero()),u=unit(a);
  const g=P.map(p=>P.findIndex(q=>size([p[0]+q[0],p[1]+q[1],p[2]+q[2]])<2*tol));
  if(P.length>1&&g.every(x=>x>=0)&&new Set(g).size===g.length&&keeps(g,near)&&g.some((x,i)=>x!==i)){
    const w=unit(Math.abs(u[1])<.9?cross(u,[0,1,0]):cross(u,[1,0,0])); // half a turn about w
    out.push({g,R:[0,1,2].map(x=>[0,1,2].map(y=>2*w[x]*w[y]-(x===y)))});
  }
  return out;
}
export const keeps=(g,near)=>new Set(g).size===g.length&&near.every((s,v)=>s.size===near[g[v]].size&&[...s].every(w=>near[g[v]].has(g[w])));
function polar(R,rounds=8){ // the orthogonal matrix next to R
  for(let k=0;k<rounds;k++){
    const D=det(R),C=[cross(R[1],R[2]),cross(R[2],R[0]),cross(R[0],R[1])];
    R=R.map((r,i)=>r.map((x,j)=>(x+C[i][j]/D)/2));
  }
  return R;
}

// the same shape, turned (or mirrored) so that it lies as near as possible to where the vertices are
export function aligned(form,at){
  if(form.at.length!==at.length||at.length<4)return form;
  const M=[0,1,2].map(x=>[0,1,2].map(y=>form.at.reduce((s,p,i)=>s+at[i][x]*p[y],0)));
  const s=Math.max(...M.flat().map(Math.abs));
  if(s<1e-3||Math.abs(det(M))<1e-3*s**3)return form;
  const Q=polar(M.map(r=>scale(r,1/s)),40),turn=R=>{ // Q R Q^T
    const A=Q.map(q=>[0,1,2].map(j=>q[0]*R[0][j]+q[1]*R[1][j]+q[2]*R[2][j]));
    return A.map(a=>Q.map(q=>dot(a,q)));
  };
  if(!Q.flat().every(Number.isFinite))return form;
  return {...form,at:form.at.map(p=>apply(Q,p)),group:form.group.map(({g,R})=>({g,R:turn(R)}))};
}

// ---- relaxing: distances in space become like distances in the graph; group: [{g,R}] or null
function project(X,group){
  const n=X.length,out=Array.from({length:n},zero);
  for(const {g,R} of group)for(let v=0;v<n;v++){ // R^-1 x_g(v)
    const p=X[g[v]],o=out[v];
    for(let k=0;k<3;k++)o[k]+=R[0][k]*p[0]+R[1][k]*p[1]+R[2][k]*p[2];
  }
  return out.map(p=>scale(p,1/group.length));
}
function centred(X){
  const c=scale(X.reduce((s,p)=>[s[0]+p[0],s[1]+p[1],s[2]+p[2]],zero()),1/X.length);
  return X.map(p=>minus(p,c));
}
function* relax(X,far,edges,near,rounds,group){
  const n=X.length;
  for(let t=0;t<rounds;t++){
    if(t%(n>60?5:25)===4)yield;
    const Y=X.map((x,i)=>{
      const s=zero();
      let sum=0;
      for(let j=0;j<n;j++){
        if(j===i)continue;
        const p=X[j],d=far[i][j],a=x[0]-p[0],b=x[1]-p[1],c=x[2]-p[2],l=Math.sqrt(a*a+b*b+c*c)+1e-9,w=1/(d*d),k=d/l;
        s[0]+=w*(p[0]+k*a);s[1]+=w*(p[1]+k*b);s[2]+=w*(p[2]+k*c);sum+=w;
      }
      return sum?scale(s,1/sum):x;
    });
    if(t%3===0&&edges.length<=220)for(const [a,b] of edges){ // no vertex on somebody else's edge
      const A=Y[a],B=Y[b],e=minus(B,A),l=dot(e,e)+1e-9;
      for(let v=0;v<n;v++){
        if(v===a||v===b)continue;
        const f=minus(Y[v],A),s=dot(f,e)/l;
        if(s<=.05||s>=.95)continue;
        const q=[f[0]-s*e[0],f[1]-s*e[1],f[2]-s*e[2]],h=size(q);
        if(h<.3&&h>1e-5){const k=.25*(.3-h)/h;Y[v]=[Y[v][0]+k*q[0],Y[v][1]+k*q[1],Y[v][2]+k*q[2]];}
      }
    }
    X=group?project(Y,group):Y;
  }
  return centred(X);
}
const normal=X=>{const r=Math.max(...X.map(size),1e-9);return X.map(p=>scale(p,1/r));};

function value(X,far,edges,visible){ // how good the picture is
  const n=X.length;
  if(n<2)return 0;
  let least=9,sum=0,all=0,s1=0,s2=0;
  for(let i=0;i<n;i++)for(let j=0;j<i;j++){const l=size(minus(X[i],X[j]));least=Math.min(least,l);s1+=l/far[i][j];s2+=l*l/far[i][j]/far[i][j];}
  const k=s1/s2;
  for(let i=0;i<n;i++)for(let j=0;j<i;j++){const e=k*size(minus(X[i],X[j]))/far[i][j]-1;sum+=e*e;all++;}
  let near=0,meet=0;
  if(edges.length*n<30000)for(const [a,b] of edges){
    const e=minus(X[b],X[a]),l=dot(e,e)+1e-9;
    let hit=0;
    for(let v=0;v<n;v++){
      if(v===a||v===b)continue;
      const f=minus(X[v],X[a]),s=dot(f,e)/l;
      if(s>0&&s<1)hit=Math.max(hit,1-size([f[0]-s*e[0],f[1]-s*e[1],f[2]-s*e[2]])/.09);
    }
    near+=hit;
  }
  if(edges.length<=130)for(let i=0;i<edges.length;i++)for(let j=0;j<i;j++){
    const [a,b]=edges[i],[c,d]=edges[j];
    if(a===c||a===d||b===c||b===d)continue;
    const u=minus(X[b],X[a]),v=minus(X[d],X[c]),w=cross(u,v),l=size(w),q=minus(X[c],X[a]);
    if(l<1e-6)continue;
    const s=dot(cross(q,v),w)/l/l,t=dot(cross(q,u),w)/l/l;
    if(s>.02&&s<.98&&t>.02&&t<.98&&Math.abs(dot(q,w))/l<.03)meet++;
  }
  const want=.5*Math.cbrt(4/n);
  return Math.log2(Math.min(visible,130))-9*Math.sqrt(sum/all)-(least<want?14*(1-least/want)**2:0)-(least<.03?20:0)-
    7*near/Math.max(edges.length,1)-4*Math.min(1,meet/Math.max(edges.length,1));
}

// All shapes, one by one, the best first. A generator, so that the page can do something else in between and stop it.
export function* shapes(n,edges,gens,seed=1){
  let s=seed*7919+13;
  const rng=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648;};
  const near=neighbours(n,edges),far=distances(n,near),found=[];
  if(n===1)return [{at:[[0,0,0]],group:[],value:0}];
  if(!n)return [{at:[],group:[],value:0}];
  const few=n>40?.6:1;
  const keep=function*(X){
    X=normal(centred(X));
    let group=yield* symmetriesOf(X,near);
    if(group.length>1&&group.length<=260){ // there may be more than was asked for: relax under all of them
      const Y=normal(yield* relax(X.map(p=>scale(p,1)),far,edges,near,1,null)),k=X.length>1?size(X[0])/(size(Y[0])||1):1;
      for(let k=0;k<4;k++){ // nearer and nearer to the exact place
        X=project(X,group);
        const sharp=yield* symmetriesOf(X,near,260,.004);
        if(sharp.length!==group.length)break;
        group=sharp;
      }
      if(!Number.isFinite(k))return;
    }
    group=yield* symmetriesOf(X,near,260,1e-4); // only what is true of the picture is said and played as a turn
    const v=value(X,far,edges,Math.max(1,group.length));
    if(!Number.isFinite(v))return;
    // the same picture as an earlier one?
    const mark=group.length,old=found.findIndex(f=>f.group.length===mark&&Math.abs(f.value-v)<.12);
    const now={at:X,group,value:v};
    if(old<0)found.push(now);else if(found[old].value<v)found[old]=now;
  };
  const start=()=>Array.from({length:n},()=>[rng()-.5,rng()-.5,rng()-.5]);
  // the first eigenvectors of the graph, then free relaxing
  const L=near.map((a,i)=>Array.from({length:n},(_,j)=>(i===j?a.size:a.has(j)?-1:0)+4));
  const low=yield* eigen(L);
  const plain=Array.from({length:n},(_,i)=>[0,1,2].map(k=>(low[k]?low[k].v[i]:0)*Math.sqrt(n)));
  yield* keep(yield* relax(plain.map(p=>p.map(x=>x+.02*(rng()-.5))),far,edges,near,160*few));
  yield found;
  for(let k=0;k<(n<30?5:2);k++){yield* keep(yield* relax(start(),far,edges,near,240*few));yield found;}
  if(gens.length){
    const random=sampler(gens,n,rng),seen=new Map(),jobs=[];
    const offer=H=>{
      if(!H||H.length<2||!spatial(H))return;
      const key=H.length+" "+orbits(H,n);
      if((seen.get(key)??0)>=2)return;
      seen.set(key,(seen.get(key)??0)+1);jobs.push(H);
    };
    offer(closure(gens,n,120));
    const some=()=>{const p=power(random());const o=p.length,d=[2,3,4,5,6].filter(q=>o%q===0);return d.length&&rng()<.8?p[o/d[Math.floor(rng()*d.length)]-1]:p[0];};
    for(let k=0;k<(n>64?70:n>40?120:140);k++){
      const g=some();
      if(k%5===0)offer(closure([g],n,120));else offer(closure(k%2?[g,some()]:[g,some(),some()],n,120));
      yield found;
    }
    jobs.sort((a,b)=>b.length-a.length);
    for(const H of jobs.slice(0,n>64?8:n>40?12:22)){
      for(const X of yield* under(H,n,near,rng))yield* keep(yield* relax(X.at,far,edges,near,120*few,X.group));
      yield found;
    }
  }
  found.sort((a,b)=>b.value-a.value);
  return found;
}
// Could H be a finite group of turns and mirrors? Those of a polyhedron have 12, 24, 48, 60 or 120 elements; any other has
// a cyclic subgroup of index 4 at most.
function spatial(H){
  const k=H.length;
  if(k<=4)return true;
  let most=1;
  for(const g of H)most=Math.max(most,power(g).length);
  return 4*most>=k||[12,24,48,60,120].includes(k)&&most<=10;
}
function orbits(H,n){
  const seen=new Set(),out=[];
  for(let v=0;v<n;v++)if(!seen.has(v)){const o=new Set(H.map(g=>g[v]));for(const x of o)seen.add(x);out.push(o.size);}
  return out.sort((a,b)=>a-b).join();
}
// spaces of dimension 3 among the eigenvectors on which H acts, and on which no two vertices agree
function* under(H,n,near,rng){
  const S=Array.from({length:n},()=>new Float64Array(n)),M=Array.from({length:n},()=>new Float64Array(n));
  for(let i=0;i<n;i++)for(let j=0;j<=i;j++)S[i][j]=S[j][i]=rng()-.5;
  for(const g of H)for(let i=0;i<n;i++)for(let j=0;j<n;j++)M[i][j]+=S[g[i]][g[j]];
  const degree=Math.max(1,near.reduce((s,a)=>s+a.size,0)/n),k=.5*degree/Math.sqrt(H.length);
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)M[i][j]=M[i][j]*k/Math.sqrt(n)*.8+(i===j?near[i].size:near[i].has(j)?-1:0)+40;
  const all=(yield* eigen(M)).slice(0,-1),spaces=[];
  for(const e of all){
    const last=spaces.at(-1);
    if(last&&e.value-last.value<1e-6*(1+Math.abs(e.value))+1e-7)last.v.push(e.v);else spaces.push({value:e.value,v:[e.v]});
  }
  const of=d=>spaces.filter(s=>s.v.length===d),one=of(1).slice(0,4),two=of(2).slice(0,4),three=of(3).slice(0,4),sets=[];
  for(const a of three)sets.push([a]);
  for(const a of two)for(const b of one.slice(0,3))sets.push([a,b]);
  if(sets.length<4)for(let i=0;i<one.length;i++)for(let j=0;j<i;j++)for(let l=0;l<j;l++)sets.push([one[i],one[j],one[l]]);
  sets.sort((a,b)=>a.reduce((s,x)=>s+x.value*x.v.length,0)-b.reduce((s,x)=>s+x.value*x.v.length,0));
  const out=[];
  for(const set of sets.slice(0,9)){
    const v=set.flatMap(s=>s.v),X=Array.from({length:n},(_,i)=>v.map(w=>w[i]));
    const group=H.map(g=>({g,R:[0,1,2].map(x=>[0,1,2].map(y=>{let s=0;for(let i=0;i<n;i++)s+=X[g[i]][x]*X[i][y];return s;}))}));
    const Y=project(Array.from({length:n},()=>[rng()-.5,rng()-.5,rng()-.5]),group),k=Math.sqrt(n);
    const at=X.map((p,i)=>p.map((x,j)=>k*x+.35*Y[i][j]));
    let least=9;
    for(let i=0;i<n;i++)for(let j=0;j<i;j++)least=Math.min(least,size(minus(at[i],at[j])));
    if(least>.02)out.push({at,group});
    if(out.length>=(n>40?2:4))break;
  }
  return out;
}

// ---- how an automorphism is played. A turn of the picture turns it, a mirror goes through its plane; else each vertex
// goes along an arc of its own. (p, t, i) -> the point where vertex i is at the time t between 0 and 1.
export function way(at,g,R){
  if(R){
    const mirror=det(R)<0,Q=mirror?R.map(r=>scale(r,-1)):R,cos=Math.max(-1,Math.min(1,(Q[0][0]+Q[1][1]+Q[2][2]-1)/2));
    let axis=[Q[2][1]-Q[1][2],Q[0][2]-Q[2][0],Q[1][0]-Q[0][1]],angle=Math.acos(cos);
    if(size(axis)<1e-3){ // no turn at all, or half a turn: the columns of Q + 1
      const c=[0,1,2].map(j=>[0,1,2].map(i=>Q[i][j]+(i===j)));
      axis=cos>0?[0,1,0]:c.reduce((a,b)=>size(b)>size(a)?b:a);
    }
    axis=unit(axis);
    if(mirror)angle-=Math.PI;
    return {kind:mirror?"mirror":"turn",axis,angle,at:(p,t)=>{
      const h=dot(axis,p),q=[p[0]-h*axis[0],p[1]-h*axis[1],p[2]-h*axis[2]],w=cross(axis,q),c=Math.cos(angle*t),s=Math.sin(angle*t),k=mirror?h*(1-2*t):h;
      return [0,1,2].map(i=>k*axis[i]+c*q[i]+s*w[i]);
    }};
  }
  const side=unit([.36,.86,.36]),arcs=at.map((a,i)=>{
    const d=minus(at[g[i]],a),w=cross(d,side);
    return [d,scale(unit(size(w)<1e-6?[1,0,0]:w),.3*size(d))];
  });
  return {kind:"",at:(p,t,i)=>{const [d,w]=arcs[i],s=Math.sin(Math.PI*t);return [0,1,2].map(k=>p[k]+t*d[k]+s*w[k]);}};
}
