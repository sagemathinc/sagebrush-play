import {N,point,level} from './curve.js';

const TAU=2*Math.PI, FONT="'STIX Two Text','Times New Roman',Times,serif";
// Closed colour scales in z/ω₁: one for the component of O, one for the oval.
const scales=[['#ffc65c','#ff8a5e','#ff5f8f','#d568ff','#ff8fd0','#ffd0a0'],['#58f0c8','#3ec6ff','#6d8cff','#53e6ff']]
  .map(list=>list.map(h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))));
const shades=scales.map(list=>Array.from({length:200},(_,i)=>{
  const u=i/200*list.length,k=Math.floor(u),p=list[k],q=list[(k+1)%list.length];
  return 'rgb('+p.map((v,j)=>Math.round(v+(q[j]-v)*(u-k))).join(',')+')';
}));
export const shade=(u,c)=>shades[c][Math.floor((u%1+1)%1*200)%200];
export const colors={P:'#ffe3a6',Q:'#a9f0ff',R:'#ffffff'};

export function views(E,box){
  const v={};
  const c=box.curve;
  const s=Math.min(c.w/7.4,c.h/6.5);
  v.curve={s,x:c.x+c.w*.5+(c.w<600?Math.max(0,c.w-7.4*s)*.32:0),y:c.y+c.h*.53};
  v.curve.to=([x,y])=>[v.curve.x+x*s,v.curve.y-y*s];
  const l=box.lattice;
  v.top=l.h>130?58:38;
  let w1=E.w1,re=0,h=E.h;
  if(E.w2) re=E.w2[0];
  else{
    w1=E.kind==='point'?E.finite:3;
    h=E.kind==='node'?E.finite:3;
  }
  const m=Math.min(58,(l.w-70)/(w1+re),(l.h-26-v.top)/h),W=(w1+re)*m,H=h*m;
  v.lattice={s:m,w1,h,re,x:l.x+(l.w-W)/2,y:l.y+v.top+(l.h-26-v.top+H)/2};
  v.lattice.to=([x,y])=>[v.lattice.x+x*m,v.lattice.y-y*m];
  const d=box.domain,im=E.tau?E.tau[1]:2;
  const t=Math.max(2.05,im+.25),k=Math.min((d.h-48)/(t-.78),d.w*.62);
  v.domain={s:k,t,x:d.x+d.w*.5,y:d.y+d.h-46+.78*k};
  v.domain.to=([x,y])=>[v.domain.x+x*k,v.domain.y-y*k];
  const p=box.ab,g=Math.min(p.w/8,p.h/8.7);
  v.ab={s:g,x:p.x+p.w*.58,y:p.y+p.h*.5};
  v.ab.to=([x,y])=>[v.ab.x+x*g,v.ab.y-y*g];
  v.ab.from=(x,y)=>[(x-v.ab.x)/g,(v.ab.y-y)/g];
  return v;
}

const clip=(c,b)=>{c.save();c.beginPath();c.rect(b.x,b.y,b.w,b.h);c.clip()};
function line(c,...pts){c.beginPath();pts.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke()}
function label(c,text,[x,y],color='#c9cce2',align='center',font='italic 18px '){
  c.font=font+FONT;c.textAlign=align;c.textBaseline='middle';
  c.lineWidth=5;c.strokeStyle='#070813cc';c.lineJoin='round';c.strokeText(text,x,y);
  c.fillStyle=color;c.fillText(text,x,y);
}
function pearl(c,[x,y],color,r=7){
  const g=c.createRadialGradient(x,y,0,x,y,r*3.4);
  g.addColorStop(0,color);g.addColorStop(.3,color+'66');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.beginPath();c.arc(x,y,r*3.4,0,TAU);c.fill();
  const p=c.createRadialGradient(x-r*.35,y-r*.4,r*.1,x,y,r);
  p.addColorStop(0,'#fff');p.addColorStop(.45,color);p.addColorStop(1,'#5b4a66');
  c.fillStyle=p;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
  c.strokeStyle='#ffffffaa';c.lineWidth=.8;c.stroke();
}

// The coloured lines: once blurred (a small canvas, enlarged) and once sharp.
function lights(c,E,v,box,flat,wide){
  const b=box.curve;
  c.lineCap='round';c.lineJoin='round';
  if(!flat){
    clip(c,b);
    E.parts.forEach((p,k)=>{
      const step=wide?10:5,seen=q=>q&&Math.abs(v.curve.to(q)[1]-b.y-b.h/2)<b.h/2+60;
      c.lineWidth=wide||4;
      for(let i=0;i<p.length-1;i+=step){
        const run=p.slice(i,i+step+1).filter(seen);
        if(run.length<2||(run[0][1]*run[run.length-1][1]<0&&Math.abs(run[0][1])>3)) continue;
        const q=run.map(v.curve.to),Y=q[q.length>>1][1],alpha=Math.min(1,Math.min(Y-b.y,b.y+b.h-Y)/38+.1);
        if(alpha<=0) continue;
        c.globalAlpha=alpha;c.lineCap=alpha<1?'butt':'round';c.strokeStyle=shade((i+step/2)/N,k);
        line(c,...q);
      }
    });
    c.restore();
  }
  c.lineCap='round';
  const l=box.lattice,g=v.lattice;
  clip(c,l);
  const rows=E.kind==='two'||E.kind==='node'?2:1;
  for(let n=-4;n<=8;n++) for(let k=0;k<rows;k++){
    const y=g.y-(n+k/rows)*g.h*g.s;
    if(E.kind==='point'&&(n||k)||E.kind==='cusp'&&n||y<l.y-9||y>l.y+l.h+9) continue;
    const finite=E.w2||E.kind==='point';
    const from=finite?-6:0,to=finite?9:1;
    for(let m=from;m<to;m++){
      const x0=finite?g.x+(m*g.w1+n*g.re)*g.s:l.x,x1=finite?x0+g.w1*g.s:l.x+l.w;
      if(x1<l.x||x0>l.x+l.w) continue;
      const far=finite&&(m||n),g2=c.createLinearGradient(x0,0,x1,0);
      for(let i=0;i<=24;i++) g2.addColorStop(i/24,shade(i/24,k));
      c.globalAlpha=far?.22:1;c.strokeStyle=g2;c.lineWidth=wide||(far?2:4);
      line(c,[x0,y],[x1,y]);
    }
  }
  c.restore();
  c.globalAlpha=1;
}

// What paint draws, blurred: at a quarter of the size, averaged twice over its neighbours, enlarged.
let soft;
function glow(c,w,h,paint){
  soft??=[0,1].map(()=>document.createElement('canvas'));
  const [A,B]=soft,W=Math.ceil(w/4),H=Math.ceil(h/4);
  for(const x of soft){x.width=W;x.height=H}
  const a=A.getContext('2d'),b=B.getContext('2d');
  a.setTransform(.25,0,0,.25,0,0);paint(a);a.setTransform(1,0,0,1,0,0);
  for(const r of [1,1.6]) for(const [from,to] of [[A,b],[B,a]]){
    to.globalCompositeOperation='copy';to.globalAlpha=1/5;to.drawImage(from,0,0);
    to.globalCompositeOperation='lighter';
    for(const n of [-2*r,-r,r,2*r]) to.drawImage(from,to===b?n:0,to===b?0:n);
  }
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.9;c.imageSmoothingQuality='high';
  c.drawImage(A,0,0,W*4,H*4);c.restore();
}

export function base(c,{w,h,dpr,E,box,v,P,Q,R,two,flat}){
  c.setTransform(dpr,0,0,dpr,0,0);
  c.globalAlpha=1;c.fillStyle='#070813';c.fillRect(0,0,w,h);
  const [mx,my]=[box.curve.x+box.curve.w/2,box.curve.y+box.curve.h/2];
  const sky=c.createRadialGradient(mx,my,0,mx,my,box.curve.w*.95);
  sky.addColorStop(0,'#1a1f48');sky.addColorStop(.55,'#0f1230');sky.addColorStop(1,'#07081300');
  c.fillStyle=sky;c.fillRect(0,0,w,h);

  // axes of the large picture
  const b=box.curve,cv=v.curve;
  clip(c,b);
  c.strokeStyle='#aeb6ff40';c.lineWidth=1;
  line(c,[b.x,cv.y],[b.x+b.w,cv.y]);line(c,[cv.x,b.y],[cv.x,b.y+b.h]);
  for(let i=-9;i<=9;i++) if(i){line(c,[cv.x+i*cv.s,cv.y-4],[cv.x+i*cv.s,cv.y+4]);line(c,[cv.x-4,cv.y-i*cv.s],[cv.x+4,cv.y-i*cv.s])}
  c.restore();
  plane(c,E,v,box);
  domain(c,E,v,box);
  cell(c,E,v,box);

  glow(c,w,h,s=>{lights(s,E,v,box,flat,9);if(flat) roots(s,E,v,box,8)});
  lights(c,E,v,box,flat);
  if(flat) roots(c,E,v,box);

  // what is written on the axes
  clip(c,b);
  label(c,flat?'Re x':'x',[b.x+b.w-(flat?28:16),cv.y+14]);
  label(c,flat?'Im x':'y',[cv.x+(flat?25:14),b.w>600?b.y+16:cv.y-1.4*cv.s]);
  label(c,'1',[cv.x+cv.s,cv.y+17],'#aab0d8','center','16px ');
  label(c,flat?'i':'1',[cv.x-13,cv.y-cv.s],'#aab0d8','center',flat?'italic 17px ':'16px ');
  c.restore();

  marks(c,E,v,box);
  if(E.D&&!flat) chord(c,E,v,box,P,Q,R,two);
  if(E.D) logs(c,E,v,P,Q,R,two);
  if(!E.D&&!flat){
    const [x,y]=cv.to([E.r,0]);
    c.strokeStyle='#fff';c.lineWidth=1.6;c.beginPath();c.arc(x,y,11,0,TAU);c.stroke();
    if(E.kind==='point'){c.fillStyle='#fff';c.beginPath();c.arc(x,y,4,0,TAU);c.fill()}
  }
}

function plane(c,E,v,box){
  const b=box.ab,p=v.ab;
  clip(c,b);
  const branch=(d)=>Array.from({length:81},(_,i)=>{const t=(i/80)**.8*2;return p.to([-3*t*t,d*2*t**3])});
  const all=[...branch(1).reverse(),...branch(-1).slice(1)];
  const g=c.createLinearGradient(...p.to([-4.5,0]),...p.to([0,0]));
  g.addColorStop(0,'#3e8bff55');g.addColorStop(1,'#58f0c81c');
  c.fillStyle=g;c.beginPath();all.forEach((q,i)=>i?c.lineTo(...q):c.moveTo(...q));c.closePath();c.fill();
  c.strokeStyle='#aeb6ff40';c.lineWidth=1;
  line(c,[b.x,p.y],[b.x+b.w,p.y]);line(c,[p.x,b.y],[p.x,b.y+b.h]);
  for(let i=-4;i<=3;i++) if(i){line(c,[p.x+i*p.s,p.y-3],[p.x+i*p.s,p.y+3]);line(c,[p.x-3,p.y+i*p.s],[p.x+3,p.y+i*p.s])}
  c.strokeStyle='#ff9b6b';c.lineWidth=2.2;line(c,...all);
  c.fillStyle='#ffd0b0';
  for(const [x,y] of nodal){c.beginPath();c.arc(...p.to([x,y]),3,0,TAU);c.fill()}
  label(c,'a',[b.x+b.w-12,p.y+14]);label(c,'b',[p.x-12,b.y+12]);
  label(c,'Δ = 0',[p.x+13,p.y+3.55*p.s],'#ffb592','left','16px ');
  c.strokeStyle='#ffb59266';c.lineWidth=1;line(c,[p.x+9,p.y+3.4*p.s],p.to([-2.55,-1.62]));
  label(c,'Δ > 0',p.to([-2.72,.02]),'#a5dcff','center','16px ');
  label(c,'Δ < 0',p.to([1.7,-1.2]),'#c9cce2','center','16px ');
  c.restore();
}
// The multiples of 1/100 with 4a³ + 27b² = 0 in the picture: a = -3t², b = 2t³.
export const nodal=[[0,0],[-.75,.25],[-.75,-.25],[-3,2],[-3,-2]];

function domain(c,E,v,box){
  const b=box.domain,d=v.domain,at=d.to;
  clip(c,b);
  const arc=(from,to)=>{c.arc(d.x,d.y,d.s,-from,-to,from<to)};
  const high=b.y-5;
  c.beginPath();c.moveTo(at([-.5,0])[0],high);c.lineTo(...at([-.5,Math.sqrt(3)/2]));
  arc(TAU/3,TAU/6);c.lineTo(at([.5,0])[0],high);c.closePath();
  const g=c.createLinearGradient(0,b.y,0,b.y+b.h);
  g.addColorStop(0,'#8a6bff0a');g.addColorStop(1,'#8a6bff50');
  c.fillStyle=g;c.fill();
  c.strokeStyle='#aeb6ff88';c.lineWidth=1.2;c.stroke();
  // where j is real, in the half with Re τ ≥ 0
  c.strokeStyle='#d9b8ff';c.lineWidth=2.4;c.beginPath();
  c.moveTo(d.x,high);c.lineTo(...at([0,1]));arc(TAU/4,TAU/6);c.lineTo(at([.5,0])[0],high);c.stroke();
  label(c,'i',[d.x-11,at([0,1])[1]-9],'#e6d6ff','center','italic 18px ');
  label(c,'ρ',[at([.5,0])[0]+13,at([0,.866])[1]],'#e6d6ff','center','italic 18px ');
  c.restore();
}

function cell(c,E,v,box){
  const l=box.lattice,g=v.lattice,to=g.to;
  clip(c,l);
  c.lineWidth=1;c.strokeStyle='#aeb6ff30';
  if(E.w2){
    for(let n=-4;n<=8;n++){
      const p=to([n*g.re-9*g.w1,n*g.h]);
      if(p[1]>l.y-9&&p[1]<l.y+l.h+9) line(c,p,to([n*g.re+12*g.w1,n*g.h]));
    }
    for(let m=-9;m<=12;m++) line(c,to([m*g.w1-4*g.re,-4*g.h]),to([m*g.w1+8*g.re,8*g.h]));
    const q=[[0,0],[g.w1,0],[g.w1+g.re,g.h],[g.re,g.h]].map(to);
    const f=c.createLinearGradient(...q[0],...q[2]);
    f.addColorStop(0,'#8a6bff44');f.addColorStop(1,'#3ec6ff33');
    c.fillStyle=f;c.beginPath();q.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.fill();
    c.strokeStyle='#e4e2ffb0';c.lineWidth=1.4;c.stroke();
  }else if(E.kind==='node'){
    c.fillStyle='#8a6bff38';c.fillRect(l.x,g.y-g.h*g.s,l.w,g.h*g.s);
  }else if(E.kind==='point'){
    c.fillStyle='#8a6bff38';c.fillRect(g.x,l.y,g.w1*g.s,l.h);
    line(c,[g.x,l.y],[g.x,l.y+l.h]);line(c,[g.x+g.w1*g.s,l.y],[g.x+g.w1*g.s,l.y+l.h]);
  }
  c.restore();
}

function marks(c,E,v,box){
  const l=box.lattice,g=v.lattice,to=g.to;
  clip(c,l);
  c.fillStyle='#fff';
  const dot=(p,r)=>{c.beginPath();c.arc(...p,r,0,TAU);c.fill()};
  const O=E.kind==='node'?[l.w/2/g.s-(g.x-l.x)/g.s,0]:[0,0];
  for(let n=-4;n<=8;n++) for(let m=-9;m<=12;m++){
    if(!E.w2&&(E.kind==='cusp'&&(m||n)||E.kind==='node'&&m||E.kind==='point'&&n)) continue;
    const near=(n===0||n===1)&&(m===0||m===1);
    c.globalAlpha=near||!E.w2?1:.4;
    dot(to([O[0]+m*g.w1+n*g.re,n*g.h]),near?3.4:2.6);
  }
  c.globalAlpha=1;
  const [ox,oy]=to(O);
  label(c,'0',[ox-10,oy+14],'#fff','center','17px ');
  if(E.w2||E.kind==='point') label(c,'ω₁',[g.x+g.w1*g.s+4,g.y+15],'#fff');
  if(E.w2||E.kind==='node'){
    const [x,y]=to([O[0]+g.re,g.h]);
    label(c,'ω₂',[x-18,y-3],'#fff');
  }
  // the unit on the real axis
  const [ux,uy]=to([O[0]+1,0]);
  c.strokeStyle='#fff';c.lineWidth=1.4;line(c,[ux,uy-5],[ux,uy+5]);
  label(c,'1',[ux,uy+15],'#c9cce2','center','16px ');
  c.restore();
  const d=v.domain;
  if(E.tau){clip(c,box.domain);pearl(c,d.to(E.tau),'#e7b9ff',6);c.restore()}
  pearl(c,v.ab.to([E.a,E.b]),'#ffd98f',8);
}

export const inside=([x,y],b,m=0)=>x>=b.x-m&&x<=b.x+b.w+m&&y>=b.y-m&&y<=b.y+b.h+m;
function spot(c,E,v,box,p,text,color,r,side){
  const b=box.curve;
  if(!p) return;
  const q=v.curve.to(p);
  if(inside(q,b)){pearl(c,q,color,r);label(c,text,[q[0]+side*(text.length>1?28:17),q[1]-14],color,'center','italic 19px ')}
  else{ // outside the picture: written where it left
    const up=q[1]<b.y+b.h/2,x=Math.min(b.x+b.w-40,Math.max(b.x+40,q[0]));
    label(c,text+(up?' ↑':' ↓'),[x-8,up?b.y+16:b.y+b.h-16],color,'center','italic 18px ');
  }
}
function chord(c,E,v,box,P,Q,R,two){
  const p=point(E,P),cv=v.curve,b=box.curve;
  if(two){
    const q=point(E,Q),r=point(E,R),far=60;
    clip(c,b);
    c.strokeStyle='#ffffffb0';c.lineWidth=1.3;
    if(p||q){
      let u;
      if(!p||!q||!r) u=[0,1];
      else if(P[0]===Q[0]&&P[1]===Q[1]) u=[2*p[1],3*p[0]**2+E.a];
      else u=[q[0]-p[0],q[1]-p[1]];
      const o=p||q,n=Math.hypot(...u)||1;
      line(c,cv.to([o[0]-u[0]/n*far,o[1]-u[1]/n*far]),cv.to([o[0]+u[0]/n*far,o[1]+u[1]/n*far]));
      if(r&&p&&q){
        c.setLineDash([4,5]);line(c,cv.to([r[0],r[1]]),cv.to([r[0],-r[1]]));c.setLineDash([]);
        c.fillStyle='#fff';c.beginPath();c.arc(...cv.to([r[0],-r[1]]),3.2,0,TAU);c.fill();
        const t=cv.to([r[0],-r[1]]);
        if([p,q,r].every(o=>Math.hypot(cv.to(o)[0]-t[0],cv.to(o)[1]-t[1])>50)) label(c,'−(P+Q)',[t[0]+36,t[1]+14],'#c9cce2','center','italic 16px ');
      }
    }
    c.restore();
    spot(c,E,v,box,r,'P+Q',colors.R,7,1);
    spot(c,E,v,box,q,'Q',colors.Q,7,1);
  }
  spot(c,E,v,box,p,'P',colors.P,7,-1);
}
export const lift=(E,[k,o])=>{
  const h=E.w2;
  return [k/N*E.w1+(o?h[0]/2:0),o?h[1]/2:0];
};
function logs(c,E,v,P,Q,R,two){
  const put=(p,t,col,dy)=>{const q=v.lattice.to(lift(E,p));pearl(c,q,col,6);label(c,t,[q[0],q[1]+dy],col,'center','italic 17px ')};
  if(two){put(R,'P+Q',colors.R,-17);put(Q,'Q',colors.Q,17)}
  put(P,'P',colors.P,two?17:-17);
}

const cache=new Map();
function roots(c,E,v,box,wide){
  const key=E.A+','+E.B;
  if(!cache.has(key)){cache.clear();cache.set(key,level(E))}
  clip(c,box.curve);
  c.lineCap='round';c.lineJoin='round';c.strokeStyle='#b9a2ff';c.lineWidth=wide||3;
  for(const l of cache.get(key)) line(c,...l.map(v.curve.to));
  if(!wide) for(const r of E.roots) pearl(c,v.curve.to(r),'#ffe3a6',8);
  c.restore();
}

// The light: z moves with dz/dt = 1, in both pictures.
let sprite;
export function live(c,{w,h,dpr,E,box,v,flat},phase){
  c.setTransform(dpr,0,0,dpr,0,0);
  c.clearRect(0,0,w,h);
  if(!E.w2) return;
  if(!sprite){
    sprite=document.createElement('canvas');sprite.width=sprite.height=48;
    const s=sprite.getContext('2d'),g=s.createRadialGradient(24,24,0,24,24,24);
    g.addColorStop(0,'#fff');g.addColorStop(.22,'#ffffffcc');g.addColorStop(.5,'#ffffff33');g.addColorStop(1,'#ffffff00');
    s.fillStyle=g;s.fillRect(0,0,48,48);
  }
  E.parts.forEach((p,o)=>{
    for(let i=26;i>=0;i--){
      let u=phase-i*.011/E.w1;
      u-=Math.floor(u);
      const k=u*N,n=Math.floor(k),f=k-n,r=(i?6:11)*(1-i/30);
      c.globalAlpha=i?.32*(1-i/27):1;
      const put=([x,y],b)=>{if(inside([x,y],b,-4)) c.drawImage(sprite,x-r,y-r,2*r,2*r)};
      if(!flat&&p[n]&&p[n+1]) put(v.curve.to([p[n][0]*(1-f)+p[n+1][0]*f,p[n][1]*(1-f)+p[n+1][1]*f]),box.curve);
      put(v.lattice.to([u*E.w1+(o?E.w2[0]/2:0),o?E.w2[1]/2:0]),box.lattice);
    }
  });
  c.globalAlpha=1;
}
