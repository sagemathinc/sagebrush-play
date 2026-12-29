import {N,point,times} from './curve.js';

const TAU=2*Math.PI, FONT="'STIX Two Text','Times New Roman',Times,serif";
// Closed colour scales in z/ω₁: one for the component of O, one for the oval.
const scales=[['#ffc65c','#ff8a5e','#ff5f8f','#d568ff','#ff8fd0','#ffd0a0'],['#58f0c8','#3ec6ff','#6d8cff','#53e6ff']]
  .map(list=>list.map(h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))));
const shades=scales.map(list=>Array.from({length:200},(_,i)=>{
  const u=i/200*list.length,k=Math.floor(u),p=list[k],q=list[(k+1)%list.length];
  return 'rgb('+p.map((v,j)=>Math.round(v+(q[j]-v)*(u-k))).join(',')+')';
}));
export const shade=(u,c)=>shades[c][Math.floor((u%1+1)%1*200)%200];
export const ink={gen:'#ffd98f',fin:'#c9a7ff',now:'#ffffff'};
export const ranks=['#59629a','#2fc4c9','#ffc65c','#ff5f8f','#ffffff'];


export function views(E,box){
  const v={},c=box.curve;
  const s=Math.min(c.w/7.4,c.h/6.9);
  v.curve={s,x:c.x+c.w*.5+(c.w<600?Math.max(0,c.w-7.4*s)*.32:0),y:c.y+c.h*.49};
  v.first={...v.curve};
  v.curve.to=([x,y])=>[v.curve.x+x*v.curve.s,v.curve.y-y*v.curve.s];
  const r=box.ring,R=Math.max(30,Math.min(r.w/2-24,(r.h-80)/2,150));
  v.ring={x:r.x+r.w/2,y:r.y+42+(r.h-66)/2,R};
  // z = t ω₁ (+ ω₂/2): O at the top, t against the clock
  v.ring.to=([t,k],m=1)=>{const a=-TAU/4-TAU*t,q=R*(k?.62:1)*m;return [v.ring.x+q*Math.cos(a),v.ring.y+q*Math.sin(a)]};
  const p=box.ab,g=Math.min(p.w/7.5,p.h/8.5);
  v.ab={s:g,x:p.x+p.w/2+.5*g,y:p.y+p.h/2};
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
function lights(c,E,v,box,wide){
  const b=box.curve;
  c.lineCap='round';c.lineJoin='round';
  clip(c,b);
  E.parts.forEach((p,k)=>{
    const step=wide?10:5,seen=q=>q&&Math.abs(v.curve.to(q)[1]-b.y-b.h/2)<b.h/2+Math.max(60,v.curve.s*.3);
    c.lineWidth=wide||3.4;
    for(let i=0;i<p.length-1;i+=step){
      const run=p.slice(i,i+step+1).filter(seen);
      if(run.length<2||(run[0][1]*run[run.length-1][1]<0&&Math.abs(run[0][1])>3)) continue;
      const q=run.map(v.curve.to),Y=q[q.length>>1][1],alpha=v.curve.moved?1:Math.min(1,Math.min(Y-b.y,b.y+b.h-Y)/38+.1);
      if(alpha<=0) continue;
      c.globalAlpha=alpha;c.lineCap=alpha<1?'butt':'round';c.strokeStyle=shade((i+step/2)/N,k);
      line(c,...q);
    }
  });
  c.restore();
  if(E.D){
    c.globalAlpha=1;c.lineCap='butt';c.lineWidth=wide||3.4;
    E.parts.forEach((p,k)=>{
      for(let i=0;i<120;i++){
        c.strokeStyle=shade((i+.5)/120,k);c.beginPath();
        c.arc(v.ring.x,v.ring.y,v.ring.R*(k?.62:1),-TAU/4-TAU*i/120+.004,-TAU/4-TAU*(i+1)/120-.004,true);c.stroke();
      }
    });
  }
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


const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
// The marks on the axes: multiples of `up`, or of 1/`down` (a power of 2), about a finger's width apart; [number, place]
function ticks(b,cv){
  let up=1,down=1;
  if(cv.s<34) up=[2,5,10,20,50,100,200,500,1000,2000,5000,10000].find(n=>n*cv.s>=34)||20000;
  while(cv.s/down>110) down*=2;
  const step=cv.s*up/down,list=(from,to)=>{const l=[];for(let i=Math.ceil(from/step);i*step<=to;i++) if(i) l.push(i);return l};
  return {up:down>1?0:up,down,x:list(b.x-cv.x,b.x+b.w-cv.x).map(i=>[i,cv.x+i*step]),y:list(cv.y-b.y-b.h,cv.y-b.y).map(i=>[i,cv.y-i*step])};
}
export function base(c,s){
  const {w,h,dpr,E,box,v}=s;
  c.setTransform(dpr,0,0,dpr,0,0);
  c.globalAlpha=1;c.fillStyle='#070813';c.fillRect(0,0,w,h);
  const [mx,my]=[box.curve.x+box.curve.w/2,box.curve.y+box.curve.h/2];
  const sky=c.createRadialGradient(mx,my,0,mx,my,box.curve.w*.95);
  sky.addColorStop(0,'#1a1f48');sky.addColorStop(.55,'#0f1230');sky.addColorStop(1,'#07081300');
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  const b=box.curve,cv=v.curve;
  clip(c,b);
  c.strokeStyle='#aeb6ff40';c.lineWidth=1;
  line(c,[b.x,cv.y],[b.x+b.w,cv.y]);line(c,[cv.x,b.y],[cv.x,b.y+b.h]);
  const k=ticks(b,cv);
  for(const [i,x] of k.x) line(c,[x,cv.y-4],[x,cv.y+4]);
  for(const [i,y] of k.y) line(c,[cv.x-4,y],[cv.x+4,y]);
  c.restore();
  glow(c,w,h,g=>lights(g,E,v,box,9));
  lights(c,E,v,box);
  clip(c,b);
  label(c,'x',[b.x+b.w-16,cv.y+14]);label(c,'y',[cv.x+13,b.y+12]);
  // the numbers: only 1 in the first view, all when the picture has been moved (at the edge if an axis is outside)
  const at=(i)=>k.up?String(i*k.up):i%k.down?i/gcd(i,k.down)+'/'+k.down/gcd(i,k.down):String(i/k.down);
  const ax=Math.max(b.x+4,Math.min(b.x+b.w-20,cv.x-13)),ay=Math.max(b.y+4,Math.min(b.y+b.h-12,cv.y+17));
  for(const [i,x] of k.x) if(cv.moved||i===1) label(c,at(i).replace('-','−'),[x,ay],'#aab0d8','center','16px ');
  for(const [i,y] of k.y) if(cv.moved||i===1) label(c,at(i).replace('-','−'),[ax,y],'#aab0d8',ax<b.x+20?'left':'right','16px ');
  c.restore();
  if(E.D) dots(c,s);
  else{
    const [x,y]=cv.to([E.r,0]);
    c.strokeStyle='#fff';c.lineWidth=1.6;c.beginPath();c.arc(x,y,11,0,TAU);c.stroke();
    if(E.kind==='point'){c.fillStyle='#fff';c.beginPath();c.arc(x,y,4,0,TAU);c.fill()}
  }
  if(s.fam.kind==='ab') grid(c,s);else family(c,s.fam);
}

// The isogeny classes up to N, or the twists of one curve, in their order, coloured by the rank;
// for the twists also the running shares of rank 0 and rank 1 along the order, beside 1/2.
function family(c,f){
  const R=Math.max(1.2,Math.min(5.5,f.p*.36)),seen=[0,0,0,0,0],share=[[],[]];
  for(let i=0;i<f.n;i++){
    const k=f.r(i),q=f.to(i);
    c.beginPath();c.arc(...q,R,0,TAU);
    if(k==='?'){c.strokeStyle='#aeb6ff';c.lineWidth=1.1;c.stroke()}else{c.fillStyle=ranks[k];c.fill();seen[+k]++}
    for(const j of [0,1]) share[j].push(seen[j]/(i+1));
  }
  const q=f.to(f.sel);
  c.strokeStyle='#070813';c.lineWidth=4;c.beginPath();c.arc(...q,R+4.5,0,TAU);c.stroke();
  c.strokeStyle='#fff';c.lineWidth=2;c.stroke();
  const g=f.chart;
  if(!g) return;
  const X=i=>g.x+g.w*i/(f.n-1),Y=u=>g.y+g.h*(1-u);
  c.save();c.strokeStyle='#aeb6ff40';c.lineWidth=1;line(c,[g.x,g.y+g.h],[g.x+g.w,g.y+g.h]);line(c,[g.x,g.y],[g.x,g.y+g.h]);
  c.strokeStyle='#ffffffaa';c.setLineDash([4,4]);line(c,[g.x,Y(.5)],[g.x+g.w,Y(.5)]);c.setLineDash([]);
  c.lineWidth=2;c.lineJoin='round';
  for(const j of [0,1]){c.strokeStyle=ranks[j]==='#59629a'?'#8f98d6':ranks[j];line(c,...share[j].map((u,i)=>[X(i),Y(u)]))}
  c.strokeStyle='#ffffff80';c.lineWidth=1;line(c,[X(f.sel),g.y],[X(f.sel),g.y+g.h]);
  for(const j of [0,1]){const u=share[j][f.sel];c.fillStyle=j?ranks[1]:'#8f98d6';c.beginPath();c.arc(X(f.sel),Y(u),3,0,TAU);c.fill()}
  c.restore();
  label(c,'1/2',[g.x+g.w-2,Y(.5)-9],'#c9cce2','right','14px ');
  // how many of the first ones have rank 0, rank 1
  const k=f.sel+1,c0=Math.round(share[0][f.sel]*k),c1=Math.round(share[1][f.sel]*k);
  label(c,c0+'/'+k,[g.x+16,g.y+8],'#8f98d6','left','14px ');label(c,c1+'/'+k,[g.x+16,g.y+25],ranks[1],'left','14px ');
}

const diamond=(c,[x,y],r)=>{c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y);c.closePath();c.fill();c.stroke()};
// The rational points of small height, on the curve and on the circles; torsion as diamonds, generators in gold.
function dots(c,{E,box,v,points,gens}){
  const o=v.ring.to([0,0]);
  c.strokeStyle='#070813';c.lineWidth=1.2;
  for(const p of points){
    const q=v.curve.to(p.at),r=v.ring.to(p.z);
    c.fillStyle=p.finite?ink.fin:'#f4f1ff';
    for(const [k,s] of [[q,1],[r,.8]]){
      if(s===1&&!inside(k,box.curve,-3)) continue;
      if(p.finite) diamond(c,k,6*s);
      else{c.beginPath();c.arc(...k,3.3*s,0,TAU);c.fill();c.stroke()}
    }
  }
  c.fillStyle=ink.fin;diamond(c,o,5.4);label(c,'O',[o[0],o[1]-14],'#fff','center','italic 17px ');
  gens.forEach(p=>{
    const q=v.curve.to(p.at);
    if(inside(q,box.curve,-3)) pearl(c,q,ink.gen,6.5);
    pearl(c,v.ring.to(p.z),ink.gen,4.6);
  });
}

// Every (a, b) of the grid, coloured by the rank.
function grid(c,{E,box,v,d,rank}){
  const b=box.ab,p=v.ab;
  c.save();
  c.strokeStyle='#aeb6ff40';c.lineWidth=1;
  const r=Math.max(1.5,Math.min(5.5,p.s/d*.36)),[l,t]=p.to([-4,4]),[m,u]=p.to([3,-4]);
  line(c,[l-6,p.y],[m+8,p.y]);line(c,[p.x,t-6],[p.x,u+6]);
  for(let A=-4*d;A<=3*d;A++) for(let B=-4*d;B<=4*d;B++){
    const k=rank(A,B,d),q=p.to([A/d,B/d]);
    c.beginPath();c.arc(...q,k==='s'?r+.6:r,0,TAU);
    if(k==='s'||k==='?'){c.strokeStyle=k==='s'?'#ff9b6b':'#aeb6ff';c.lineWidth=1.3;c.stroke()}
    else{c.fillStyle=ranks[k];c.fill()}
  }
  c.beginPath();c.rect(l-6,t-6,m-l+12,u-t+12);c.clip();
  c.strokeStyle='#ff9b6baa';c.lineWidth=1.3;
  line(c,...Array.from({length:121},(_,i)=>{const s=(i-60)/60*1.3;return p.to([-3*s*s,2*s**3])}));
  c.restore();
  const q=p.to([E.a,E.b]);
  c.strokeStyle='#070813';c.lineWidth=4;c.beginPath();c.arc(...q,r+4.5,0,TAU);c.stroke();
  c.strokeStyle='#fff';c.lineWidth=2;c.stroke();
}

export const inside=([x,y],b,m=0)=>x>=b.x-m&&x<=b.x+b.w+m&&y>=b.y-m&&y<=b.y+b.h+m;

function spot(c,v,box,p,text,color,r,near){
  const b=box.curve;
  if(!p) return;
  const q=v.curve.to(p);
  // the name stands where it is farthest from the other points
  const free=([x,y])=>inside([x,y],b,-12)?Math.min(60,...near.map(o=>Math.hypot(o[0]-x,o[1]-y))):-1;
  const spots=[[1,1],[1,-1],[-1,1],[-1,-1]].map(([i,j])=>[q[0]+i*(text.length>1?25:17),q[1]+15*j]);
  const where=spots.reduce((m,o)=>free(o)>free(m)+4?o:m);
  if(inside(q,b)){pearl(c,q,color,r);label(c,text,where,color,'center','italic 19px ')}
  else{ // outside the picture: written where it left
    const x=Math.min(b.x+b.w-40,Math.max(b.x+40,q[0])),y=Math.min(b.y+b.h-16,Math.max(b.y+16,q[1]));
    label(c,text+(q[1]<b.y?' ↑':q[1]>b.y+b.h?' ↓':q[0]<b.x?' ←':' →'),[x-8,y],color,'center','italic 18px ');
  }
}

const count=x=>x===null?[0,0]:[x[0].replace('-','').length,x[1].length];
// The rows x(nP) = numerator / denominator, and the parabolas with ĥ(P) n²/log 10 digits on each side.
export function rows(box,list,h){
  const b=box.digits,K=list.length,y0=b.y+50,step=Math.min(17,(b.h-54)/K);
  const most=Math.max(...list.map(x=>Math.max(...count(x))),h*K*K/Math.LN10,1);
  const cw=Math.min(8.4,(b.w/2-(b.w>600?60:34))/most);
  return {K,y0,step,cw,x:b.x+b.w/2+7,at:y=>Math.max(1,Math.min(K,Math.floor((y-y0)/step)+1))};
}
function digits(c,{box,list,height:h,n,z}){
  if(!list) return;
  const g=rows(box,list,h),b=box.digits,size=Math.min(g.step*1.02,g.cw/.55);
  c.save();
  c.textBaseline='middle';
  list.forEach((x,i)=>{
    const y=g.y0+(i+.5)*g.step,now=i+1===n,[t,k]=times(i+1,z);
    if(now){c.fillStyle='#ffffff1c';c.fillRect(b.x+6,y-g.step/2,b.w-12,g.step)}
    c.fillStyle=now?'#fff':shade(t,k);
    c.globalAlpha=now?1:.86;
    if(!x){c.font='italic 13px '+FONT;c.textAlign='center';c.fillText('O',g.x,y);return}
    c.font=size+"px 'SF Mono',Menlo,'DejaVu Sans Mono',monospace";
    const [p,q]=[x[0].replace('-',''),x[1]],m=c.measureText('0').width||1;
    const put=(s,from)=>{ // (one digit's place is cw wide)
      c.save();c.translate(from,y);c.scale(g.cw/m,1);c.textAlign='left';c.fillText(s,0,0);c.restore()};
    put(p,g.x-4-p.length*g.cw);put(q,g.x+4,1);
    if(x[0][0]==='-'){c.fillRect(g.x-4-p.length*g.cw-7,y-.6,5,1.2)}
    c.globalAlpha=now?1:.5;c.fillRect(g.x-.6,y-g.step*.38,1.2,g.step*.76);
  });
  c.globalAlpha=1;
  // n at the left edge
  c.textAlign='right';
  list.forEach((x,i)=>{
    const now=i+1===n;
    if(!now&&g.step<11&&(i+1)%5||!now&&Math.abs(i+1-n)<2&&g.step<11) return;
    c.font=(now?'600 ':'')+'13px '+FONT;c.fillStyle=now?'#fff':'#aab0d8';c.fillText(i+1,b.x+24,g.y0+(i+.5)*g.step);
  });
  if(h>0){
    c.strokeStyle='#ffd98f';c.lineWidth=1.5;c.setLineDash([5,4]);
    for(const s of [-1,1]) line(c,...Array.from({length:61},(_,i)=>{const t=i/60*(g.K+.5);return [g.x+s*(4+h*t*t/Math.LN10*g.cw),g.y0+(t-.5)*g.step]}).filter(q=>q[1]>=g.y0));
    c.setLineDash([]);
  }
  c.restore();
}

// What moves: nP on the curve, on the circles and in the rows.
export function live(c,s){
  const {w,h,dpr,E,box,v,z,n}=s;
  c.setTransform(dpr,0,0,dpr,0,0);
  c.clearRect(0,0,w,h);
  if(!E.D||!z) return;
  const R=v.ring,b=box.curve,at=k=>times(k,z);
  // the circles: the path O, P, 2P, ..., nP
  c.lineWidth=1.1;
  for(let k=1;k<=n;k++){c.globalAlpha=.2+.6*Math.max(0,1-(n-k)/6);c.strokeStyle='#e4e2ff';line(c,R.to(at(k-1)),R.to(at(k)))}
  c.globalAlpha=1;
  const p=point(E,at(1)),o=n>1?point(E,at(n-1)):null,q=point(E,at(n));
  clip(c,b);
  for(let k=1;k<n;k++){const t=point(E,at(k));if(t){c.globalAlpha=Math.max(.35,1-(n-k)*.1);c.fillStyle=shade(...at(k));c.strokeStyle='#fff';c.lineWidth=1.2;c.beginPath();c.arc(...v.curve.to(t),4.4,0,TAU);c.fill();c.stroke()}}
  c.globalAlpha=1;
  // the line through (n-1)P and P, its third point -nP, and nP
  if(n>1&&p&&s.exact(n-1)!==null){
    const u=n===2?[2*p[1],3*p[0]**2+E.a]:o?[o[0]-p[0],o[1]-p[1]]:[0,1],m=Math.hypot(...u)||1,far=90+Math.hypot(b.w,b.h)*9/v.curve.s;
    c.strokeStyle='#ffffffa0';c.lineWidth=1.2;
    if(o) line(c,v.curve.to([p[0]-u[0]/m*far,p[1]-u[1]/m*far]),v.curve.to([p[0]+u[0]/m*far,p[1]+u[1]/m*far]));
    if(q&&s.exact(n)!==null){c.setLineDash([4,5]);line(c,v.curve.to(q),v.curve.to([q[0],-q[1]]));c.setLineDash([]);
      c.fillStyle='#fff';c.beginPath();c.arc(...v.curve.to([q[0],-q[1]]),2.6,0,TAU);c.fill()}
  }
  c.restore();
  const others=[...s.gens,...s.points].map(o=>v.curve.to(o.at)),to=(o,m)=>[...others.filter(k=>!o||Math.hypot(k[0]-v.curve.to(o)[0],k[1]-v.curve.to(o)[1])>3),...(m?[v.curve.to(m)]:[])];
  if(n>1) spot(c,v,box,p,'P','#ffe3a6',6,to(p,q));
  if(s.exact(n)!==null) spot(c,v,box,q,n>1?n+'P':'P',n>1?ink.now:'#ffe3a6',7.5,to(q,n>1?p:null));
  pearl(c,R.to(at(n)),ink.now,6);
  digits(c,s);
}
