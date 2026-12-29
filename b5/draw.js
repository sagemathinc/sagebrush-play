import {direction,same} from './curve.js';

const TAU=2*Math.PI, FONT="'STIX Two Text','Times New Roman',Times,serif";
// Closed colour scales in i/n for the point iG₁ + jG₂: one for j = 0, one (moved by j/m) for the others.
const scales=[['#ffc65c','#ff8a5e','#ff5f8f','#d568ff','#ff8fd0','#ffd0a0'],['#58f0c8','#3ec6ff','#6d8cff','#53e6ff']]
  .map(list=>list.map(h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))));
const mix=(p,q,k)=>'rgb('+p.map((v,j)=>Math.round(v+(q[j]-v)*k)).join(',')+')';
const shade=(u,c)=>{const list=scales[c],v=(u%1+1)%1*list.length,k=Math.floor(v);return mix(list[k],list[(k+1)%list.length],v-k)};
const color=(E,P)=>{const w=E.where(P);return w?shade(w[0]/E.n+w[1]/E.m,w[1]?1:0):'#ff9b6b'};
export const colors={P:'#ffe3a6',Q:'#a9f0ff',R:'#ffffff',other:'#b9a2ff'};
// the trace: 0 dark grey, negative (more points) blue, positive red
export const trace=(t,p)=>{const u=Math.min(1,Math.abs(t)/(2*Math.sqrt(p)));return mix([52,56,92],t<0?[96,232,255]:[255,108,160],u**.75)};

export function views(E,box){
  const v={},p=E.p,h=E.F.h;
  const c=box.curve,s=Math.min((c.w-(c.w<600?84:150))/p,(c.h-26)/p),S=s*p;
  v.curve={s,S,left:c.w<600?c.x+14:c.x+(c.w-S)/2,top:c.y+(c.h-S)/2};
  v.curve.x=v.curve.left+S/2;v.curve.y=v.curve.top+S/2;
  v.curve.to=([x,y])=>[v.curve.x+x*s,v.curve.y-y*s];
  v.curve.from=(x,y)=>[(x-v.curve.x)/s,(v.curve.y-y)/s];
  v.O=[v.curve.left+S+(c.w<600?35:44),v.curve.top+22];
  const g=box.group,dx=Math.min(26,(g.w-54)/(E.n-1||1)),free=g.h-34,dy=E.m>1?Math.min(16,(free-8)/(E.m-1)):0;
  v.group={dx,dy,x:g.x+(g.w-dx*(E.n-1))/2,y:g.y+28+free/2+dy*(E.m-1)/2};
  v.group.to=([i,j])=>[v.group.x+i*dx,v.group.y-j*dy];
  // the plane of T, with the bars over T = t/2: a bar's height is N(t)·π/(p-1) in the plane's unit
  const d=box.traces,R=Math.sqrt(p),high=Math.max(R*1.05,...[...E.F.count.values()].map(n=>n*Math.PI/(p-1)));
  const k=Math.min((d.w-34)/(2*R),(d.h-76)/high);
  v.traces={s:k,R,x:d.x+d.w/2,y:d.y+d.h-68};
  v.traces.to=([x,y])=>[v.traces.x+x*k,v.traces.y-y*k];
  const b=box.ab,q=Math.min((b.w-22)/p,(b.h-34)/p);
  v.ab={s:q,x:b.x+b.w-12-q*p/2,y:b.y+b.h-6-q*p/2};
  v.ab.to=([x,y])=>[v.ab.x+x*q,v.ab.y-y*q];
  v.ab.from=(x,y)=>[(x-v.ab.x)/q,(v.ab.y-y)/q];
  return v;
}

const clip=(c,b)=>{c.save();c.beginPath();c.rect(b.x,b.y,b.w,b.h);c.clip()};
function line(c,...pts){c.beginPath();pts.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke()}
const dot=(c,[x,y],r)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
const ring=(c,[x,y],r)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.stroke()};
function label(c,text,[x,y],color='#c9cce2',align='center',font='italic 18px '){
  c.font=font+FONT;c.textAlign=align;c.textBaseline='middle';
  c.lineWidth=5;c.strokeStyle='#070813cc';c.lineJoin='round';c.strokeText(text,x,y);
  c.fillStyle=color;c.fillText(text,x,y);
}
function pearl(c,[x,y],color,r=7){
  const g=c.createRadialGradient(x,y,0,x,y,r*3.4);
  g.addColorStop(0,color);g.addColorStop(.3,color+'66');g.addColorStop(1,color+'00');
  c.fillStyle=g;dot(c,[x,y],r*3.4);
  const p=c.createRadialGradient(x-r*.35,y-r*.4,r*.1,x,y,r);
  p.addColorStop(0,'#fff');p.addColorStop(.45,color);p.addColorStop(1,'#5b4a66');
  c.fillStyle=p;dot(c,[x,y],r);
  c.strokeStyle='#ffffffaa';c.lineWidth=.8;c.stroke();
}
const size=v=>Math.max(1.7,Math.min(6.5,v.curve.s*.36));

// The points, once large for the glow and once sharp. inP: the multiples of P.
function points(c,{E,v,box,inP,mode},wide){
  const cv=v.curve,r=size(v)*(wide?1.9:1),p=E.p;
  clip(c,box.curve);
  const twist=mode==='twist',list=twist?E.other:E.all;
  if(!wide) for(const P of list) for(const i of [-1,0,1]) for(const j of [-1,0,1]) if(i||j){ // the square repeated: the torus
    const q=cv.to([P[0]+i*p,P[1]+j*p]);
    if(Math.hypot(q[0]-v.O[0],q[1]-v.O[1])<22) continue;
    if(q[0]<box.curve.x-9||q[0]>box.curve.x+box.curve.w+9||q[1]<box.curve.y-9||q[1]>box.curve.y+box.curve.h+9) continue;
    c.globalAlpha=.22;c.fillStyle=twist?colors.other:color(E,P);dot(c,q,r*.9);
  }
  if(twist){
    c.globalAlpha=wide?.15:.45;for(const P of E.all){c.fillStyle='#8f96c4';dot(c,cv.to(P),r*.62)}
    c.globalAlpha=1;for(const P of E.other){c.fillStyle=colors.other;dot(c,cv.to(P),r)}
  }else for(const P of E.all){
    const own=inP.has(E.word(P)),bad=same(P,E.bad);
    if(wide&&!own) continue;
    c.globalAlpha=own||mode==='sum'||bad?1:.5;c.fillStyle=color(E,P);dot(c,cv.to(P),own?r:r*.8);
  }
  c.restore();
  if(twist){c.globalAlpha=1;return}
  const g=v.group,rg=Math.max(1.5,Math.min(5,g.dx*.4,(g.dy||99)*.42))*(wide?1.9:1);
  E.at.forEach((row,j)=>row.forEach((P,i)=>{
    const own=inP.has(E.word(P));
    if(wide&&!own) return;
    c.globalAlpha=own||mode==='sum'?1:.5;c.fillStyle=color(E,P);dot(c,g.to([i,j]),own?rg:rg*.8);
  }));
  c.globalAlpha=1;
}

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
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.8;c.imageSmoothingQuality='high';
  c.drawImage(A,0,0,W*4,H*4);c.restore();
}

export function base(c,s){
  const {w,h,dpr,E,box,v,P,Q,R,mode}=s;
  c.setTransform(dpr,0,0,dpr,0,0);
  c.globalAlpha=1;c.fillStyle='#070813';c.fillRect(0,0,w,h);
  const cv=v.curve,b=box.curve;
  const sky=c.createRadialGradient(cv.x,cv.y,0,cv.x,cv.y,cv.S*.95);
  sky.addColorStop(0,'#1a1f48');sky.addColorStop(.55,'#0f1230');sky.addColorStop(1,'#07081300');
  c.fillStyle=sky;c.fillRect(0,0,w,h);

  // the square, its repetitions, and the axes x = 0, y = 0
  clip(c,b);
  const L=cv.left,T=cv.top,S=cv.S;
  const f=c.createLinearGradient(L,T+S,L+S,T);
  f.addColorStop(0,'#8a6bff2a');f.addColorStop(1,'#3ec6ff20');c.fillStyle=f;c.fillRect(L,T,S,S);
  c.lineWidth=1;c.strokeStyle='#aeb6ff30';
  for(const i of [-1,0,1,2]){line(c,[L+i*S,b.y],[L+i*S,b.y+b.h]);line(c,[b.x,T+i*S],[b.x+b.w,T+i*S])}
  c.strokeStyle='#aeb6ff40';line(c,[L,cv.y],[L+S,cv.y]);line(c,[cv.x,T],[cv.x,T+S]);
  c.strokeStyle='#e4e2ffb0';c.lineWidth=1.4;c.strokeRect(L,T,S,S);
  c.restore();

  if(mode==='sum') chord(c,s);
  glow(c,w,h,g=>points(g,s,true));
  points(c,s,false);
  label(c,'x',[L+S-11,cv.y+13],'#aab0d8');label(c,'y',[cv.x+12,T+13],'#aab0d8');
  if(E.bad&&mode!=='twist'){c.strokeStyle='#ff9b6b';c.lineWidth=1.8;ring(c,cv.to(E.bad),10)}

  // O isn't in the square
  c.fillStyle='#fff';dot(c,v.O,4);c.strokeStyle='#ffffff88';c.lineWidth=1;ring(c,v.O,8.5);
  label(c,'O',[v.O[0],v.O[1]+23],'#fff','center','italic 19px ');

  if(mode!=='twist'){const [x,y]=v.group.to([0,0]);label(c,'O',[x-14,y],'#c9cce2','center','italic 16px ')}
  if(mode==='sum'){mark(c,s,R,'P+Q',colors.R,1);mark(c,s,Q,'Q',colors.Q,1)}
  if(mode!=='twist') mark(c,s,P,'P',colors.P,-1);
  traces(c,s);
  plane(c,s);
}

function mark(c,{E,v},P,text,col,side){
  const q=P?v.curve.to(P):v.O,L=v.curve.left,wide=text.length>1?30:16;
  pearl(c,q,col,7);
  if(P){if(q[0]+side*wide<L+8) side=1;if(q[0]+side*wide>L+v.curve.S-8) side=-1}
  label(c,text,[q[0]+side*wide,q[1]+(q[1]<v.curve.top+24?15:-14)],col,'center','italic 19px ');
  const g=v.group.to(E.where(P));
  pearl(c,g,col,5.5);
}

// The line over F_p through P and Q: one closed straight line on the torus through all its p points.
export function path(E,P,Q){
  if(!P&&!Q) return null;
  const o=P||Q,l=E.slope(P,Q);
  if(P&&Q&&l===null) return {o,u:[0,1],l};
  return {o,u:P&&Q?direction(E,l):[0,1],l};
}
function pieces(E,{o,u},from,to){ // the line as segments in the square, parameter from..to (p: once around)
  const e=E.p/2,out=[];let k=from;
  const cell=x=>Math.floor((x+e)/E.p);
  while(k<to-1e-9){
    const m=k+1e-7,ix=cell(o[0]+m*u[0]),iy=cell(o[1]+m*u[1]);
    let next=to;
    if(u[0]) next=Math.min(next,((ix+(u[0]>0))*E.p-e-o[0])/u[0]);
    if(u[1]) next=Math.min(next,((iy+(u[1]>0))*E.p-e-o[1])/u[1]);
    if(next<=k) next=k+1e-6;
    const at=t=>[o[0]+t*u[0]-ix*E.p,o[1]+t*u[1]-iy*E.p];
    out.push([at(k),at(next)]);k=next;
  }
  return out;
}
function chord(c,{E,v,P,Q,R}){
  const g=path(E,P,Q);
  if(!g) return;
  const to=v.curve.to;
  c.lineCap='butt';c.strokeStyle='#ffffff70';c.lineWidth=1.1;
  for(const s of pieces(E,g,0,E.p)) line(c,...s.map(to));
  c.fillStyle='#ffffffa0';
  for(let k=0;k<E.p;k++) dot(c,to([E.F.c(g.o[0]+k*g.u[0]),E.F.c(g.o[1]+k*g.u[1])]),1.7);
  if(R&&P&&Q){
    const t=[R[0],-R[1]];
    c.strokeStyle=colors.R;c.lineWidth=1.4;c.setLineDash([4,5]);line(c,to(t),to(R));c.setLineDash([]);
    ring(c,to(t),size(v)+4);
  }
}

// Bars: how many pairs (a,b) have trace t, over T = t/2. The circle |T| = √p, and π on it over the bar of t.
function traces(c,{E,v,box,mode}){
  const g=v.traces,to=g.to,b=box.traces,p=E.p,most=Math.floor(2*Math.sqrt(p)),wd=Math.max(1.6,Math.min(13,g.s/2-1.2));
  clip(c,b);
  c.strokeStyle='#aeb6ff55';c.lineWidth=1;line(c,[b.x+6,g.y],[b.x+b.w-6,g.y]);
  for(let t=-most;t<=most;t++){
    const n=E.F.count.get(t)||0,[x,y]=to([t/2,n*Math.PI/(p-1)]);
    const on=!E.bad&&(t===E.t||mode==='twist'&&t===-E.t);
    c.globalAlpha=on?1:.62;c.fillStyle=on&&t===E.t?colors.P:on?colors.other:trace(t,p);c.fillRect(x-wd/2,y,wd,g.y-y);
  }
  c.globalAlpha=1;
  c.strokeStyle='#d9b8ff';c.lineWidth=2;c.beginPath();c.arc(g.x,g.y,g.R*g.s,Math.PI,TAU);c.stroke();
  for(const s of [-1,1]) line(c,[g.x+s*g.R*g.s,g.y-4],[g.x+s*g.R*g.s,g.y+4]);
  // under the axis: the ends, 0 and the current t (what would touch it is left out)
  const now=E.bad?null:to([E.t/2,0])[0],free=(x,d)=>now===null||Math.abs(x-now)>d,q=g.R*g.s;
  if(now===null||free(g.x,36)) label(c,'0',[g.x,g.y+13],'#c9cce2','center','16px ');
  const end=(s,x)=>{ // ±2√p, with its bar
    if(!free(x,32)) return;
    label(c,s+p,[x,g.y+13],'#c9cce2','center','16px ');
    const all=c.measureText(s+p).width,n=c.measureText(String(p)).width;
    c.strokeStyle='#c9cce2';c.lineWidth=1;line(c,[x+all/2-n,g.y+6.2],[x+all/2+1,g.y+6.2]);
  };
  end('−2√',g.x-q+9);end('2√',g.x+q-6);
  const roomy=free(g.x-q+9,46)&&free(g.x+q-6,46);
  if(now!==null) label(c,(roomy?'t = ':'')+String(E.t).replace('-','−'),[Math.max(b.x+16,now),g.y+13],colors.P,'center','17px ');
  if(!E.bad){
    // (written outside the circle, but not over the edge)
    const beside=(q,t)=>[q[0]+(t<0?-1:1)*(Math.abs(q[0]-g.x)>g.R*g.s-20?-4:14),q[1]-(Math.abs(q[0]-g.x)>g.R*g.s-20?18:13)];
    const at=s=>to([s*E.t/2,Math.sqrt(4*p-E.t*E.t)/2]);
    if(mode==='twist'){const q=at(-1);pearl(c,q,colors.other,5.5);label(c,'π′',beside(q,-E.t||1),colors.other)}
    const q=at(1);pearl(c,q,colors.P,6);
    label(c,'π',beside(q,E.t),colors.P,'center','italic 20px ');
  }
  c.restore();
}

// All p² pairs (a,b) in the colour of their trace; Δ = 0 in orange.
const tiles=new Map();
function plane(c,{E,v,box,mode}){
  const p=E.p,F=E.F,g=v.ab,S=g.s*p;
  if(!tiles.has(p)){
    const k=6,t=document.createElement('canvas');t.width=t.height=p*k;
    const x=t.getContext('2d');
    for(let a=-F.h;a<=F.h;a++) for(let b=-F.h;b<=F.h;b++){
      x.fillStyle=F.flat(a,b)?'#ff9b6b':trace(F.t(a,b),p);x.fillRect((a+F.h)*k,(F.h-b)*k,k,k);
    }
    tiles.set(p,t);
  }
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  c.drawImage(tiles.get(p),g.x-S/2,g.y-S/2,S,S);
  c.strokeStyle='#e4e2ff80';c.lineWidth=1;c.strokeRect(g.x-S/2,g.y-S/2,S,S);
  label(c,'a',[g.x+S/2-9,g.y+12],'#fff');label(c,'b',[g.x+10,g.y-S/2+11],'#fff');
  if(mode==='twist'){
    const q=[F.c(E.a*E.d**2),F.c(E.b*E.d**3)];
    const [x,y]=g.to(q),up=E.b-q[1];
    pearl(c,[x,y],colors.other,6);label(c,'E′',[x+(x>g.x?-19:19),y+(up<0?-6:8)],colors.other,'center','italic 17px ');
  }
  pearl(c,g.to([E.a,E.b]),'#ffd98f',8);
}

export const inside=([x,y],b,m=0)=>x>=b.x-m&&x<=b.x+b.w+m&&y>=b.y-m&&y<=b.y+b.h+m;

// The light: O, P, 2P, ... one after the other, in the square and in the group; or along the line through P and Q.
let sprite;
export function live(c,{w,h,dpr,E,v,mode,P,Q},walk,step,along){
  c.setTransform(dpr,0,0,dpr,0,0);
  c.clearRect(0,0,w,h);
  if(!sprite){
    sprite=document.createElement('canvas');sprite.width=sprite.height=48;
    const s=sprite.getContext('2d'),g=s.createRadialGradient(24,24,0,24,24,24);
    g.addColorStop(0,'#fff');g.addColorStop(.22,'#ffffffcc');g.addColorStop(.5,'#ffffff33');g.addColorStop(1,'#ffffff00');
    s.fillStyle=g;s.fillRect(0,0,48,48);
  }
  const put=([x,y],r,a)=>{c.globalAlpha=a;c.drawImage(sprite,x-r,y-r,2*r,2*r)};
  if(mode==='sum'){
    const g=path(E,P,Q);
    if(g&&along!==null) for(let i=20;i>=0;i--){
      const k=along-i*4/Math.hypot(...g.u)/v.curve.s,x=g.o[0]+k*g.u[0],y=g.o[1]+k*g.u[1],m=z=>z-E.p*Math.floor(z/E.p+.5);
      put(v.curve.to([m(x),m(y)]),i?6:10,i?.3*(1-i/21):1);
    }
  }else if(mode!=='twist') for(let i=Math.min(6,step,walk.length-1);i>=0;i--){
    const M=walk[(step-i)%walk.length],r=i?11-i:16,a=i?.6*(1-i/7):1;
    put(M?v.curve.to(M):v.O,r,a);put(v.group.to(E.where(M)),r*.72,a);
  }
  c.globalAlpha=1;
}
