// y² = x³ + ax + b over ℝ and ℂ, in floating point, for the picture. a = A/d, b = B/d with whole numbers A, B, d.
// The curve is drawn by x = ℘(z), y = ℘′(z)/2 at z = (k/N) ω₁, and for the oval at z = (k/N) ω₁ + ω₂/2.
export const N=1000;
export const agm=(x,y)=>{
  for(let i=0;i<60&&Math.abs(x-y)>1e-15*x;i++) [x,y]=[(x+y)/2,Math.sqrt(x*y)];
  return (x+y)/2;
};

// sn, cn, dn for the parameter m = 1 - m1, by descending arithmetic-geometric means
function jacobi(u,m1){
  const as=[1],cs=[Math.sqrt(1-m1)];
  let b=Math.sqrt(m1),n=0;
  while(cs[n]>1e-15*as[n]&&n<40){
    const a=as[n];
    as.push((a+b)/2);cs.push((a-b)/2);
    b=Math.sqrt(a*b);n++;
  }
  let phi=2**n*as[n]*u;
  for(;n>0;n--) phi=(phi+Math.asin(Math.max(-1,Math.min(1,cs[n]*Math.sin(phi)/as[n]))))/2;
  const s=Math.sin(phi),c=Math.cos(phi);
  return [s,c,Math.sqrt(m1+(1-m1)*c*c)];
}

export function curve(A,B,d){
  const a=A/d,b=B/d,D=4*A**3+27*d*B**2;
  const f=x=>(x*x+a)*x+b;
  const polish=x=>{
    for(let i=0;i<4;i++){const d=3*x*x+a;if(d) x-=f(x)/d}
    return x;
  };
  const E={A,B,d,a,b,D,f};
  if(D===0){
    const r=Math.sqrt(-a/3);
    E.kind=A===0?'cusp':B>0?'node':'point';
    E.r=B>0?r:-r;
    E.roots=[[E.r,0],[E.r,0],[-2*E.r,0]];
    // the period that stays finite: π/√(3r) times 1 or i
    E.finite=r?Math.PI/Math.sqrt(3*r):Infinity;
    E.parts=[[],[]];
    const c=Math.sqrt(3*r);
    for(let k=1;k<N;k++){
      if(E.kind==='cusp'){
        const z=9*Math.tan(Math.PI*(k/N-.5));
        E.parts[0].push([1/z**2,-1/z**3]);
      }else if(E.kind==='point'){
        const s=Math.sin(Math.PI*k/N),t=Math.cos(Math.PI*k/N);
        E.parts[0].push([-r+3*r/s**2,-3*r*c*t/s**3]);
      }else{
        const z=Math.atanh(2*k/N-1+1e-12)*2;
        E.parts[0].push([r+3*r/Math.sinh(z)**2,-3*r*c*Math.cosh(z)/Math.sinh(z)**3]);
        E.parts[1].push([r-3*r/Math.cosh(z)**2,3*r*c*Math.sinh(z)/Math.cosh(z)**3]);
      }
    }
    return E;
  }
  let at;
  if(D<0){
    const r=2*Math.sqrt(-a/3),t=Math.acos(Math.max(-1,Math.min(1,3*b/(a*r))))/3;
    const [e1,e2,e3]=[0,1,2].map(k=>polish(r*Math.cos(t-2*Math.PI*k/3))).sort((x,y)=>y-x);
    const g=e1-e3,q=Math.sqrt(g),m1=(e1-e2)/g;
    E.kind='two';E.roots=[[e1,0],[e2,0],[e3,0]];
    E.w1=Math.PI/agm(q,Math.sqrt(e1-e2));
    E.h=Math.PI/agm(q,Math.sqrt(e2-e3));
    E.w2=[0,E.h];
    const t2=E.h/E.w1;
    E.tau=[0,B>0?1/t2:t2];
    at=(z,oval)=>{
      const [s,c,d]=jacobi(z*q,m1);
      return oval?[e3+(e2-e3)*s*s,(e2-e3)*q*s*c*d]:[e3+g/(s*s),-g*q*c*d/s**3];
    };
  }else{
    let e=0;
    if(B){
      const u=Math.cbrt(-b/2-Math.sign(b)*Math.sqrt(b*b/4+a**3/27));
      e=polish(u-a/(3*u));
    }
    const H=Math.sqrt(3*e*e+a),q=Math.sqrt(H),im=Math.sqrt(3*e*e/4+a);
    E.kind='one';E.roots=[[e,0],[-e/2,im],[-e/2,-im]];
    E.w1=2*Math.PI/agm(2*q,Math.sqrt(2*H+3*e));
    E.h=Math.PI/agm(2*q,Math.sqrt(2*H-3*e));
    E.w2=[E.w1/2,E.h];
    const t2=E.h/E.w1,n=t2*t2+.25;
    E.tau=A<=0?[.5,B<0?t2:1/(4*t2)]:[Math.abs(t2*t2-.25)/n,t2/n];
    if(B===0) E.tau=[0,1];
    at=z=>{
      const [s,c,d]=jacobi(2*q*z,.5+.75*e/H);
      return [e+H*(1+c)/(1-c),-2*H*q*s*d/(1-c)**2];
    };
  }
  E.at=at;
  E.parts=(E.kind==='two'?[0,1]:[0]).map(oval=>Array.from({length:N+1},(_,k)=>
    !oval&&k%N===0?null:at(k/N*E.w1,oval)));
  return E;
}

// The place of a real point (x, y) as [t, c]: z = t ω₁ + (c/2) ω₂, 0 <= t < 1. (x is monotone on half of each component.)
export function place(E,x,y){
  const c=E.kind==='two'&&x<(E.roots[0][0]+E.roots[1][0])/2?1:0;
  let l=0,h=.5;
  for(let i=0;i<52;i++){const m=(l+h)/2;if((E.at(m*E.w1,c)[0]<x)===(c===1)) l=m;else h=m}
  const t=y===0?h>.25?.5:0:(l+h)/2;
  return [(y<0)===(c===0)||t===0?t:1-t,c];
}
export const times=(n,[t,c])=>[((n*t)%1+1)%1,(n*c)%2];
export const point=(E,[t,c])=>!c&&Math.min(t,1-t)<1e-7?null:E.at(t*E.w1,c);

// Solutions x of f(x) = exp(iθ), followed continuously: the curve |f(x)| = 1 in the x-plane.
export function level(E){
  const M=720,out=[[],[],[]];
  let xs=E.roots.map(([x,y],i)=>[x+.4*Math.cos(2*i+.3),y+.4*Math.sin(2*i+.3)]);
  for(let i=0;i<=M;i++){
    const t=2*Math.PI*i/M,c=Math.cos(t),s=Math.sin(t);
    for(let n=0;n<(i?14:200);n++) xs=xs.map(([x,y],j)=>{
      // f(x) - exp(iθ), divided by the product of the differences (Weierstrass's iteration)
      const u=x*x-y*y+E.a,v=2*x*y;
      let p=x*u-y*v+E.b-c,q=x*v+y*u-s;
      xs.forEach(([g,h],l)=>{
        if(l===j) return;
        const dx=x-g,dy=y-h,d=dx*dx+dy*dy||1e-30;
        [p,q]=[(p*dx+q*dy)/d,(q*dx-p*dy)/d];
      });
      return [x-p,y-q];
    });
    xs.forEach((x,j)=>out[j].push(x));
  }
  return out;
}
