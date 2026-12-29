import {glass} from './glass.js';
import {move} from './move.js';
import {extent,radius,ground,meet,critical,least,joined} from './space.js';
import {exact} from './exact.js';

const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const canvas=$('canvas'),pearls=[1,2,3,4,5].map(i=>$('#p'+i)),reduced=matchMedia('(prefers-reduced-motion: reduce)');
let draw=glass(canvas);
if(!draw){$('#none').classList.remove('off');$('#stage').classList.add('off')}

// Points in units of 1/10000, c in units of 1/100: whole numbers.
const UNIT=10000,home=[[-44,104],[60,8],[-30,-111],[-134,-14],[142,-86]].map(p=>p.map(x=>100*x));
let points=home.slice(0,3).map(p=>[...p]),kind=0,C=100,answer=null,solve=null,asked=0;
const REST={az:-54.5,el:31.6},ABOVE={az:-90,el:90};
let flat=0,flatTo=0,rest=REST,touched=false;
let dirty=true,old=0,light=0,litUntil=0,slow=0,density=1,moving=1,sharp=false,view={},held=null; // density: pixels for one of the page's; moving: while something moves
const units=()=>points.map(p=>p.map(x=>x/UNIT));
const text=(e,t)=>{if(e.textContent!==t) e.textContent=t};
const put=(s,t)=>all(s).forEach(e=>text(e,t));
const ranges=()=>[[10,[400,400,1000,3000][points.length-2]],[50,400*points.length],[50,400*points.length]][kind];

function write(){
  const n=points.length,q=units(),c=C/100;
  document.body.className='is'+kind+' m'+n+(flatTo?' flat':'')+(m.fitted?'':' near')+(points.some(p=>p.some(x=>x%100))?' fine':'');
  put('.c',String(c));
  points.forEach((p,i)=>['x','y'].forEach((v,k)=>{
    text($('#s'+(i+1)+v),p[k]<0?'+':'−');text($('#n'+(i+1)+v),String(Math.abs(p[k])/UNIT));
  }));
  const slice=flatTo?'Slice z = 0: ':'';
  text($('#what'),kind===0?(slice?slice+'a lemniscate of the polynomial P':n===2?'Cassini ovals turned about their axis, degree 4':'A surface in space of degree '+2*n):
    kind===1?(slice||'')+(slice?'e':'E')+'quipotential '+(slice?'curve':'surface')+' of '+n+' equal charges':
    (slice||'')+(n===2?(slice?'ellipse':'Ellipsoid of revolution')+' with foci p₁, p₂':slice?n+'-ellipse':'Generalized ellipsoid with '+n+' foci'));
  const now=answer&&answer.key===key()?answer.value:null;
  let count=now?now[0]:0,sure=true;
  if(!now){
    sure=false;
    if(kind===0) count=1+critical(q).filter(x=>x.size>c).length;
    if(kind===1) count=joined(q,c);
    if(kind===2) count=least(q)<=c?1:0;
  }
  const word=(sure&&now[1]!=='open'?'':'≈ ')+(count===0?'Empty':count===1?'One piece':count+' pieces')+(sure&&now[1]==='touch'?', touching itself':'');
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
  try{const value=await solve(kind,points,100*C);if(value&&n===asked){answer={key:k,value};write();say()}}
  catch(e){console.warn(e)}
}
let quiet;
function say(){
  clearTimeout(quiet);
  quiet=setTimeout(()=>text($('#say'),$('#what').textContent+'. c = '+C/100+'. '+$('#pieces').textContent+'. Points '+units().map(p=>'('+p.join(', ')+')').join(', ')),700);
}

// - the movement (move.js); the points of the page go first
const m=move($('#stage'),{
  start:{...REST,dist:8,to:[0,0,0]},near:.15,far:60,reach:12,keys:'page',
  lens:()=>({x:view.x,y:view.y,focus:Math.min(view.w,view.h)*1.866}), // the angle of the 3D view, 30 degrees
  moved:()=>{place();dirty=true},
  deaf:()=>$('dialog').open,
  mine:e=>!e.target.closest('#slider')&&(!e.target.closest('button')||!!e.target.closest('.pearl')),
  hold:()=>{touched=true;$('#hint').style.opacity='0'},
  grab(x,y){
    const i=near(x,y);
    if(i<0) return null;
    const [u,v]=m.spot([...units()[i],0]);
    held={dx:u-x,dy:v-y,from:[...points[i]]};
    return i;
  },
  drag(i,x,y){
    const cam=m.camera(),[a,b]=units()[i],[u,v,depth]=m.spot([a,b,0],cam);
    const px=cam.focus/depth,step=px<300?100:px<3000?10:1; // so that a step is hardly seen
    let to;
    if(Math.abs(cam.d[2])<.1){const s=(x+held.dx-u)/px;to=[a+s*cam.r[0],b+s*cam.r[1]]} // the plane from its edge: only sideways
    else to=ground(m.ray(x+held.dx,y+held.dy,cam));
    if(to) set(i,...to.slice(0,2).map(t=>Math.round(t*UNIT/step)*step));
  },
  drop(i,undo){const from=held.from;held=null;if(undo) set(i,...from);frameIt()},
  pick(x,y){
    const i=near(x,y),ray=m.ray(x,y);
    if(i>=0) return [...units()[i],0];
    return flatTo?ground(ray):meet(kind,units(),C/100,ray);
  },
});
const near=(x,y)=>{
  let best=-1,d=36;
  units().forEach((p,i)=>{const [u,v,k]=m.spot([...p,0]),e=Math.hypot(u-x,v-y);if(k>0&&e<d&&seen(u,v)){d=e;best=i}});
  return best;
};
const seen=(x,y)=>x>view.left-14&&x<view.left+view.w+14&&y>view.top-14&&y<view.top+view.h+14; // in the part of the page for the picture

function place(){ // the pearls, the crosses and the letters at the axes
  const cam=m.camera();
  const put=(e,X,dx=0,dy=0)=>{
    const [x,y,k]=m.spot(X,cam),on=k>0&&seen(x,y);
    e.style.visibility=on?'visible':'hidden';
    if(on) e.style.transform='translate('+(x-dx).toFixed(1)+'px,'+(y-dy).toFixed(1)+'px)';
  };
  units().forEach((p,i)=>put(pearls[i],[...p,0]));
  const w=kind===0?critical(units()):[];
  for(let i=0;i<4;i++){
    const e=$('#x'+(i+1));e.classList.toggle('off',!w[i]);
    if(w[i]){put(e,[...w[i].w,0]);e.classList.toggle('out',w[i].size>C/100)}
  }
  const l=Math.min(2.25,.92*(Math.min(view.w,view.h)/2-12)*m.start.dist/cam.focus);
  put($('#lx'),[l,0,0],4,12);put($('#ly'),[0,l,0],4,12);put($('#lz'),[0,0,1.8],4,14);
  $('#lz').style.opacity=String(Math.max(0,Math.min(1,5*Math.hypot(cam.d[0],cam.d[1])-1)));
  document.body.classList.toggle('near',!m.fitted);
}
function frameIt(){ // the start: the surface and the points stay inside
  const q=units(),F=m.camera().focus,far=Math.max(extent(kind,q,C/100),...q.map(p=>Math.hypot(...p)));
  const half=Math.min(view.w/2-14,view.h/2+(view.h>view.w?30:0)),need=(r,px)=>r*Math.hypot(1,F/px); // a ball of radius r is seen px wide
  if(!held) m.fit(Math.max(need(Math.max(1.85,far*.97),half),need(Math.max(...q.map(p=>Math.hypot(...p)),1),view.w/2-46)));
}
function change(){frameIt();place();write();say();dirty=true;ask()}

function fit(){
  const w=innerWidth,h=innerHeight,r=$('#scene').getBoundingClientRect();
  view={x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height,W:w,H:h,left:r.left,top:r.top};
  moving=working();resolution(moving);
  frameIt();place();
}
const working=()=>Math.min(devicePixelRatio||1,1.5,Math.sqrt(900000/(view.W*view.H)));
const finest=()=>Math.min(devicePixelRatio||1,3,Math.sqrt(3500000/(view.W*view.H)));
function resolution(d){
  density=d;
  const W=Math.round(view.W*d),H=Math.round(view.H*d);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  dirty=true;
}
function paint(){
  draw({cam:m.camera(),view,density,points:units(),kind,c:C/100,rho:radius(kind,points.length,C/100),time:reduced.matches?0:light,flat});
}
function frame(t){
  const dt=t-old;old=t;
  if(dirty&&!sharp&&dt>26&&dt<400) slow++;else slow=Math.max(0,slow-1);
  if(slow>5&&moving>.6){moving=Math.max(.6,density*.75);slow=0}
  if(flat!==flatTo){flat=reduced.matches?flatTo:Math.max(0,Math.min(1,flat+Math.sign(flatTo-flat)*Math.min(dt,50)/900));dirty=true}
  if(dirty) litUntil=t+1400;
  if(dirty||(!reduced.matches&&t<litUntil)){
    if(sharp||density!==moving){resolution(moving);sharp=false}
    light+=Math.min(dt,40)*.0007;
    dirty=false;paint();
  }else if(!sharp){ // at rest: once as fine as the screen
    sharp=true;
    if(finest()>density){resolution(finest());dirty=false;paint()}
  }
  requestAnimationFrame(frame);
}

function set(i,x,y){
  const most=v=>Math.max(-1.9*UNIT,Math.min(1.9*UNIT,v));
  [x,y]=[most(x),most(y)];
  if(points[i][0]===x&&points[i][1]===y) return;
  points=points.map((p,j)=>i===j?[x,y]:p);
  change();
}
pearls.forEach((el,i)=>el.addEventListener('keydown',e=>{
  const d={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(!d) return;
  e.preventDefault();
  const px=m.camera().focus/m.spot([...units()[i],0])[2],s=(e.shiftKey?10:1)*(px<300?100:px<3000?10:1);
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
$('#more').onclick=()=>{
  number(points.length+1);
  if(!m.fitted&&units().some(p=>{const [x,y,k]=m.spot([...p,0]);return k<=0||!seen(x,y)})) m.home(); // no point out of sight
};
$('#cut').onclick=()=>{
  const now=m.at;
  flatTo=1-flatTo;m.flat=!!flatTo;
  if(flatTo) rest=now.el>75||now.el<0?REST:{az:now.az,el:now.el};
  Object.assign(m.start,flatTo?ABOVE:REST);
  m.glide({...now,...(flatTo?ABOVE:rest),to:[now.to[0],now.to[1],flatTo?0:now.to[2]]},900,true);
  touched=true;$('#hint').style.opacity='0';write();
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
    if(!reduced.matches){ // first from above, then a slow quarter turn
      m.glide({...m.start,az:-144.4,el:90},0);
      setTimeout(()=>{if(!touched) m.home(5200)},500);
    }
    frame(t);
    performance.mark('first picture');
    exact().then(f=>{solve=f;ask()}).catch(()=>put('#fault','The engine could not load. Counts with the sign ≈ come from floating point.'));
  });
}
