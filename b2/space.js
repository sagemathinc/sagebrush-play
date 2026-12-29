// The camera, and floating-point numbers for the picture and for the moment before the engine answers.
export function camera(turn,tilt){
  const [a,b,s,c]=[Math.cos(turn),Math.sin(turn),Math.sin(tilt),Math.cos(tilt)];
  return {turn,tilt,R:[a,b,0],U:[-c*b,c*a,s],N:[s*b,-s*a,c]};
}
const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
export const project=(cam,X)=>[dot(X,cam.R),dot(X,cam.U)];
// the point of the plane z = 0 that is seen at (u,v)
export function onPlane({turn,tilt},[u,v]){
  const w=v/Math.cos(tilt),a=Math.cos(turn),b=Math.sin(turn);
  return [u*a-w*b,u*b+w*a];
}
export function level(kind,points,x,y,z=0){
  const d=points.map(([a,b])=>Math.hypot(x-a,y-b,z));
  return kind===0?d.reduce((s,t)=>s*t,1):kind===1?d.reduce((s,t)=>s+1/t,0):d.reduce((s,t)=>s+t,0);
}
const inside=(kind,points,c,x,y,z)=>{const f=level(kind,points,x,y,z);return kind===1?f>=c:f<=c};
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
