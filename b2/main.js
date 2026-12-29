import {glass} from './glass.js';
import {camera,project,onPlane,extent,critical,least,joined} from './space.js';
import {exact} from './exact.js';

const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const canvas=$('canvas'),pearls=[1,2,3,4,5].map(i=>$('#p'+i)),reduced=matchMedia('(prefers-reduced-motion: reduce)');
let draw=glass(canvas);
if(!draw){$('#none').classList.remove('off');$('#stage').classList.add('off')}

// Points in units of 1/100, like c: whole numbers.
const home=[[-44,104],[60,8],[-30,-111],[-134,-14],[142,-86]];
let points=home.slice(0,3).map(p=>[...p]),kind=0,C=100,answer=null,solve=null,asked=0;
const START=[-.95,0],REST=[.62,1.02];
let cam=camera(...(reduced.matches?REST:START)),flat=0,flatTo=0,rest=REST,way=null;
let dirty=true,old=0,light=0,litUntil=0,slow=0,density=1,view={},hold=null,scale=0,goal=0;
const units=()=>points.map(p=>p.map(x=>x/100));
const text=(e,t)=>{if(e.textContent!==t) e.textContent=t};
const put=(s,t)=>all(s).forEach(e=>text(e,t));
const ranges=()=>[[10,[400,400,1000,3000][points.length-2]],[50,400*points.length],[50,400*points.length]][kind];

function write(){
  const n=points.length,q=units(),c=C/100;
  document.body.className='is'+kind+' m'+n+(flatTo?' flat':'');
  put('.c',String(c));
  points.forEach((p,i)=>['x','y'].forEach((v,k)=>{
    text($('#s'+(i+1)+v),p[k]<0?'+':'−');text($('#n'+(i+1)+v),String(Math.abs(p[k])/100));
  }));
  const slice=flatTo?'Slice z = 0: ':'';
  text($('#what'),kind===0?(slice?slice+'a lemniscate of the polynomial P':n===2?'Cassini ovals turned about their axis, degree 4':'A surface in space of degree '+2*n):
    kind===1?(slice||'')+(slice?'e':'E')+'quipotential '+(slice?'curve':'surface')+' of '+n+' equal charges':
    (slice||'')+(n===2?(slice?'ellipse':'Ellipsoid of revolution')+' with foci p₁, p₂':slice?n+'-ellipse':'Generalized ellipsoid with '+n+' foci'));
  const now=answer&&answer.key===key()?answer.value:null;
  let m=now?now[0]:0,sure=true;
  if(!now){
    sure=false;
    if(kind===0) m=1+critical(q).filter(x=>x.size>c).length;
    if(kind===1) m=joined(q,c);
    if(kind===2) m=least(q)<=c?1:0;
  }
  const word=(sure&&now[1]!=='open'?'':'≈ ')+(m===0?'Empty':m===1?'One piece':m+' pieces')+(sure&&now[1]==='touch'?', touching itself':'');
  text($('#pieces'),now&&now[1]==='open'&&kind===1?'Pieces: not decided here':word);
  text($('#why1'),'The solid where the sum is at least '+c+'. Each of its pieces contains at least one of the points.');
  if(kind===2){
    const l=least(q);
    text($('#why2'),'The solid where the sum is at most '+c+' is convex. The least value of the sum is ≈ '+l.toFixed(3)+'.');
  }
  text($('#nn'),String(n));$('#less').disabled=n===2;$('#more').disabled=n===5;
  for(const k of [0,1,2]) $('#k'+k).ariaPressed=String(k===kind);
  $('#cut').ariaPressed=String(!!flatTo);
  const [lo,hi]=ranges(),u=Math.log(C/lo)/Math.log(hi/lo);
  $('#dot').style.left=100*u+'%';
  const s=$('#slider');s.ariaValueNow=String(Math.round(100*u));s.ariaValueText='c = '+c;
}
const key=()=>JSON.stringify([kind,points,C]);
async function ask(){
  if(!solve) return;
  const k=key(),n=++asked;
  if(answer&&answer.key===k) return;
  try{const value=await solve(kind,points,C);if(value&&n===asked){answer={key:k,value};write();say()}}
  catch(e){console.warn(e)}
}
let quiet;
function say(){
  clearTimeout(quiet);
  quiet=setTimeout(()=>text($('#say'),$('#what').textContent+'. c = '+C/100+'. '+$('#pieces').textContent+'. Points '+units().map(p=>'('+p.join(', ')+')').join(', ')),700);
}

function place(){ // the pearls and the letters at the axes
  const at=X=>{const [u,v]=project(cam,X);return [view.x+u*scale,view.y-v*scale]};
  const move=(e,[x,y])=>{e.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)'};
  units().forEach(([a,b],i)=>move(pearls[i],at([a,b,0])));
  const w=kind===0?critical(units()):[];
  for(let i=0;i<4;i++){
    const e=$('#x'+(i+1));e.classList.toggle('off',!w[i]);
    if(w[i]){move(e,at([...w[i].w,0]));e.classList.toggle('out',w[i].size>C/100)}
  }
  const l=Math.min(2.25,(Math.min(view.w,view.h)/2-12)/scale);
  move($('#lx'),at([l,0,0]).map((x,i)=>x-[4,12][i]));move($('#ly'),at([0,l,0]).map((x,i)=>x-[4,12][i]));
  move($('#lz'),at([0,0,1.8]).map((x,i)=>x-[4,14][i]));
  $('#lz').style.opacity=String(Math.max(0,Math.min(1,cam.tilt*5-1)));
}
function frameIt(){ // the scale: the surface and the points stay inside
  const q=units(),c=C/100;
  const far=Math.max(extent(kind,q,c),...q.map(p=>Math.hypot(...p)));
  const half=Math.min(view.w/2-14,view.h/2+(view.h>view.w?30:0)),to=Math.min(half/1.85,half/Math.max(1,far*.97),(view.w/2-46)/Math.max(...q.map(p=>Math.hypot(...p)),1));
  goal=!hold||hold.what!=='point'||to<goal?to:goal;
  if(!scale||reduced.matches) scale=goal;
}
function change(){frameIt();place();write();say();dirty=true;ask()}

function fit(){
  const w=innerWidth,h=innerHeight,r=$('#scene').getBoundingClientRect();
  view={x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height,W:w,H:h,left:r.left,top:r.top};
  resolution(Math.min(devicePixelRatio||1,1.5,Math.sqrt(900000/(w*h))));
  frameIt();place();
}
function resolution(d){
  density=d;
  const W=Math.round(view.W*d),H=Math.round(view.H*d);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  dirty=true;
}
const ease=u=>u*u*(3-2*u);
function go(to,flatEnd,time){
  if(reduced.matches) time=1;
  way={from:[cam.turn,cam.tilt],to,flat:[flat,flatEnd],start:performance.now(),time};
}
function frame(t){
  const dt=t-old;old=t;
  if(dirty&&dt>26&&dt<400) slow++;else slow=Math.max(0,slow-1);
  if(slow>5&&density>.6){resolution(Math.max(.6,density*.75));slow=0}
  if(way){
    const u=Math.min(1,Math.max(0,(t-way.start)/way.time)),e=ease(u);
    cam=camera(...way.from.map((x,i)=>x+(way.to[i]-x)*e));flat=way.flat[0]+(way.flat[1]-way.flat[0])*e;
    if(u===1) way=null;
    place();dirty=true;
  }
  if(Math.abs(goal/scale-1)>.002){
    scale=goal+(scale-goal)*Math.exp(-dt/140);
    place();dirty=true;
  }
  if(dirty) litUntil=t+1400;
  if(dirty||(!reduced.matches&&t<litUntil)){
    light+=Math.min(dt,40)*.0007;
    draw({frame:[view.W/2/scale,view.H/2/scale,(view.x-view.W/2)/scale,(view.H/2-view.y)/scale],points:units(),cam,kind,c:C/100,px:1/scale/density,time:reduced.matches?0:light,flat});
    dirty=false;
  }
  requestAnimationFrame(frame);
}

const near=(x,y)=>{
  let best=-1,d=36;
  units().forEach(([a,b],i)=>{const [u,v]=project(cam,[a,b,0]),e=Math.hypot(view.x+u*scale-x,view.y-v*scale-y);if(e<d){d=e;best=i}});
  return best;
};
const seen=(x,y)=>[(x-view.x)/scale,(view.y-y)/scale];
$('#stage').addEventListener('pointerdown',e=>{
  if(hold||e.button!==0||e.target.closest('#slider')||(e.target.closest('button')&&!e.target.closest('.pearl'))) return;
  const x=e.clientX,y=e.clientY,pearl=e.target.closest('.pearl');
  const i=pearl?pearls.indexOf(pearl):near(x,y);
  if(i<0&&(y<view.top||y>view.top+view.h||flatTo)) return;
  if(way&&!flatTo&&!flat) way=null;
  $('#hint').style.opacity='0';
  if(i>=0){
    const [u,v]=project(cam,[...units()[i],0]),[a,b]=seen(x,y);
    hold={what:'point',i,id:e.pointerId,dx:u-a,dy:v-b};
  }else hold={what:'turn',id:e.pointerId,x,y,turn:cam.turn,tilt:cam.tilt};
  $('#stage').setPointerCapture(e.pointerId);
});
$('#stage').addEventListener('pointermove',e=>{
  if(!hold||hold.id!==e.pointerId) return;
  if(hold.what==='turn'){
    cam=camera(hold.turn-(e.clientX-hold.x)*.009,Math.max(0,Math.min(1.35,hold.tilt-(e.clientY-hold.y)*.008)));
    rest=[cam.turn,cam.tilt];place();dirty=true;return;
  }
  const [a,b]=seen(e.clientX,e.clientY);
  set(hold.i,...onPlane(cam,[a+hold.dx,b+hold.dy]).map(x=>Math.round(100*x)));
});
for(const ev of ['pointerup','pointercancel','lostpointercapture']) $('#stage').addEventListener(ev,e=>{
  if(hold&&hold.id===e.pointerId){hold=null;frameIt();place();dirty=true}
});
function set(i,x,y){
  const m=v=>Math.max(-190,Math.min(190,v));
  [x,y]=[m(x),m(y)];
  if(points[i][0]===x&&points[i][1]===y) return;
  points=points.map((p,j)=>i===j?[x,y]:p);
  change();
}
pearls.forEach((el,i)=>el.addEventListener('keydown',e=>{
  const d={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(!d) return;
  e.preventDefault();
  const s=e.shiftKey?10:1;
  set(i,points[i][0]+d[0]*s,points[i][1]+d[1]*s);
}));

function setC(c){
  const [lo,hi]=ranges();
  c=Math.max(lo,Math.min(hi,Math.round(c)));
  if(c!==C){C=c;change()}
}
const slider=$('#slider');
const slide=e=>{
  const r=slider.getBoundingClientRect(),u=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),[lo,hi]=ranges();
  const c=lo*(hi/lo)**u,near1=Math.round(c/100)*100;
  setC(Math.abs(c-near1)<.02*c&&near1?near1:c);
};
let sliding=false;
slider.addEventListener('pointerdown',e=>{sliding=true;slider.setPointerCapture(e.pointerId);slide(e)});
slider.addEventListener('pointermove',e=>{if(sliding) slide(e)});
for(const ev of ['pointerup','pointercancel']) slider.addEventListener(ev,()=>{sliding=false});
slider.addEventListener('keydown',e=>{
  const d={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];
  if(d){e.preventDefault();setC(C+d*(e.shiftKey?10:1))}
});
// a constant with something to see: 1 (or just above the largest critical value), 1.2 n, a fifth above the least value
const usual=()=>kind===0?(points.length<4?100:Math.min(ranges()[1],Math.ceil(11*Math.max(...critical(units()).map(x=>x.size)))*10)):kind===1?120*points.length:Math.ceil(least(units())*24)*5;
for(const k of [0,1,2]) $('#k'+k).onclick=()=>{if(kind!==k){kind=k;C=usual();write();fit();change()}};
const number=n=>{
  points=n<points.length?points.slice(0,n):[...points,[...home[n-1]]];
  C=usual();
  write();fit();change();
};
$('#less').onclick=()=>number(points.length-1);
$('#more').onclick=()=>number(points.length+1);
$('#cut').onclick=()=>{
  if(!flatTo){flatTo=1;rest=way&&!flat?REST:[cam.turn,cam.tilt];go([0,0],1,900)}
  else{flatTo=0;go(rest[1]<.3?REST:rest,0,900)}
  $('#hint').style.opacity='0';write();
};
$('#info').onclick=()=>$('dialog').showModal();
$('#close').onclick=()=>$('dialog').close();

if(draw){
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored',()=>{const next=glass(canvas);if(next){draw=next;dirty=true}});
  addEventListener('resize',fit);
  write();fit();
  new ResizeObserver(()=>{const r=$('#scene').getBoundingClientRect();if(r.width!==view.w||r.height!==view.h) fit()}).observe($('#scene'));
  requestAnimationFrame(t=>{
    old=t;
    if(!reduced.matches) way={from:START,to:REST,flat:[0,0],start:t+500,time:5200};
    frame(t);
    performance.mark('first picture');
    exact().then(f=>{solve=f;ask()}).catch(()=>put('#fault','The engine could not load. Counts with the sign ≈ come from floating point.'));
  });
}
