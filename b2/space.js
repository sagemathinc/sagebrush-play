// Floating-point numbers for the picture and for the moment before the engine answers.
const plus=(p,q,s)=>p.map((x,i)=>x+s*q[i]);
export function level(kind,points,x,y,z=0){
  const d=points.map(([a,b])=>Math.hypot(x-a,y-b,z));
  return kind===0?d.reduce((s,t)=>s*t,1):kind===1?d.reduce((s,t)=>s+1/t,0):d.reduce((s,t)=>s+t,0);
}
const inside=(kind,points,c,x,y,z)=>{const f=level(kind,points,x,y,z);return kind===1?f>=c:f<=c};
// every point of the solid has at most this distance from one of the points
export const radius=(kind,n,c)=>kind===0?c**(1/n):kind===1?n/c:c/n;
// largest distance from the origin at which the surface was found, on rays from the points
export function extent(kind,points,c){
  let far=.3;
  for(const [a,b] of points) for(let i=0;i<40;i++) for(const s of [0,.6]){
    const t=i/40*2*Math.PI,u=Math.cos(t)*Math.cos(s),v=Math.sin(t)*Math.cos(s),w=Math.sin(s);
    let r=14;
    while(r>.02&&!inside(kind,points,c,a+r*u,b+r*v,r*w)) r*=.93;
    if(r>.02) far=Math.max(far,Math.hypot(a+r*u,b+r*v,r*w)*1.04);
  }
  return far;
}
// where the ray eye + k dir (dir of any length) meets the plane z = 0, if in front of the eye
export function ground({eye,dir}){
  const k=-eye[2]/dir[2];
  return k>0&&k<1e6?plus(eye,dir,k):null;
}
// where the ray first meets the surface: steps that can't cross it, as in the picture
export function meet(kind,points,c,{eye,dir}){
  const n=points.length,l=Math.hypot(...dir),v=dir.map(x=>x/l),sign=inside(kind,points,c,...eye)?-1:1;
  for(let k=0,i=0;i<600&&k<80;i++){
    const X=plus(eye,v,k),d=points.map(([a,b])=>Math.max(1e-9,Math.hypot(X[0]-a,X[1]-b,X[2]))),f=level(kind,points,...X),b=d.reduce((s,t)=>s+1/t,0);
    const s=kind===0?(sign>0?1-c/f:Math.log(c/f))/b:kind===1?Math.min(...d)*(sign>0?1-f/c:f/c-1):sign*(f-c)/n;
    if(s<1e-5) return X;
    k+=s;
  }
  return null;
}
const mul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c],over=([a,b],[c,d])=>{const n=c*c+d*d||1e-300;return [(a*c+b*d)/n,(b*c-a*d)/n]};
// critical points w of P(w) = (w-p_1)...(w-p_n), each with |P(w)| (simultaneous iteration on P')
export function critical(points){
  let P=[[1,0]];
  for(const [a,b] of points){
    const Q=[...P.map(x=>x.slice()),[0,0]];
    P.forEach((x,i)=>{const y=mul([a,b],x);Q[i+1][0]-=y[0];Q[i+1][1]-=y[1]});
    P=Q;
  }
  const n=points.length,D=P.slice(0,-1).map(([a,b],i)=>[a*(n-i)/n,b*(n-i)/n]);
  const at=(A,w)=>A.reduce((s,a)=>{const m=mul(s,w);return [m[0]+a[0],m[1]+a[1]]},[0,0]);
  const middle=points.reduce(([a,b],[c,d])=>[a+c/n,b+d/n],[0,0]);
  let w=Array.from({length:n-1},(_,i)=>[middle[0]+.7*Math.cos(2.4*i+.5),middle[1]+.7*Math.sin(2.4*i+.5)]);
  for(let k=0;k<80;k++) w=w.map((x,i)=>{
    let q=at(D,x);
    w.forEach((y,j)=>{if(i!==j) q=over(q,[x[0]-y[0],x[1]-y[1]])});
    return [x[0]-q[0],x[1]-q[1]];
  });
  return w.map(x=>({w:x,size:Math.hypot(...at(P,x))}));
}
// the least value of the sum of the distances (Weiszfeld's iteration)
export function least(points){
  let x=points.reduce((s,p)=>s+p[0],1e-7)/points.length,y=points.reduce((s,p)=>s+p[1],2e-7)/points.length;
  for(let i=0;i<200;i++){
    let s=0,u=0,v=0;
    for(const [a,b] of points){const w=1/Math.max(1e-9,Math.hypot(x-a,y-b));s+=w;u+=a*w;v+=b*w}
    x=u/s;y=v/s;
  }
  return Math.min(level(2,points,x,y),...points.map(([a,b])=>level(2,points,a,b)));
}
// how many classes of points are joined by the solid in the plane z = 0, on a grid (only until the engine answers)
export function joined(points,c){
  const m=120,B=2+points.length/c,cell=x=>Math.floor((x+B)/(2*B)*m),seen=new Uint8Array(m*m);
  let count=0;
  for(const [a,b] of points){
    const stack=[cell(a)+m*cell(b)];
    if(seen[stack[0]]) continue;
    count++;seen[stack[0]]=1;
    while(stack.length){
      const k=stack.pop(),i=k%m,j=(k-i)/m;
      for(const [u,v] of [[i+1,j],[i-1,j],[i,j+1],[i,j-1]]){
        if(u<0||v<0||u>=m||v>=m||seen[u+m*v]||level(1,points,(u+.5)/m*2*B-B,(v+.5)/m*2*B-B)<c) continue;
        seen[u+m*v]=1;stack.push(u+m*v);
      }
    }
  }
  return count;
}
