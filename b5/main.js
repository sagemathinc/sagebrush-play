import {primes,curve,same,direction} from './curve.js';
import {views,base,live,inside,path} from './draw.js';
import {exact} from './exact.js';

const $=s=>document.querySelector(s);
const canvas=$('#base'),over=$('#live'),ink=canvas.getContext('2d'),glow=over.getContext('2d');
const still=matchMedia('(prefers-reduced-motion: reduce)');
const knobs={ab:$('#kab'),P:$('#kP'),Q:$('#kQ')};
let want=[-1,1],E=curve(31,-1,1),T,P,Q,walk,inP,mode='walk';
let box={},v,w,h,dpr,dirty=true,step=1,clock=0,along=0,last=0;
let solve=null,answer=null,asked=0;

const text=(s,t)=>{const e=$(s);t=String(t);if(e.textContent!==t) e.textContent=t};
const show=(s,on)=>$(s).classList.toggle('off',!on);
const int=n=>String(n).replace('-','−'),pair=P=>P?'('+int(P[0])+', '+int(P[1])+')':'O';
const scene=()=>({w,h,dpr,E,box,v,P,Q,R:E.add(P,Q),mode,inP});
const group=(m,n)=>(m>1?'Z/'+m+' × ':'')+'Z/'+n;

function term(s,n,x){show('#e'+s,n!==0);text('#s'+s,n<0?'−':'+');text('#n'+s,x&&Math.abs(n)===1?'':Math.abs(n))}
function structure(s,m,n){show(s+'m',m>1);text(s+'m .m',m);text(s+' .n',n)}
function write(){
  const {p,a,b}=E,bad=!E.D;
  document.querySelectorAll('.p').forEach(e=>{if(e.textContent!==String(p)) e.textContent=p});
  document.body.classList.toggle('singular',bad);
  document.body.dataset.mode=mode;
  term('a',a,true);term('b',b,false);
  text('#ab0',int(a));text('#ab1',int(b));
  text('#N',E.N);structure('#g',E.m,E.n);
  if(bad){
    text('#where',(E.kind==='cusp'?'Cusp at ':'Node at ')+pair(E.bad)+(E.kind==='cusp'?'':E.kind==='split'?', split':', nonsplit'));
    text('#smooth',E.n);
  }else{
    text('#t',int(E.t));text('#j',int(E.j));text('#kind',E.t===0?'supersingular':'ordinary');
    show('#pit',E.t!==0);text('#pis',E.t>0?'−':'+');text('#pin',Math.abs(E.t)===1?'':Math.abs(E.t));
  }
  text('#pairs',p*p-p);
  text('#P',pair(P));text('#o',walk.length);show('#gen',walk.length===E.N);
  text('#P2',pair(P));text('#Q2',pair(Q));const R=E.add(P,Q);text('#R2',pair(R));text('#third',pair(R&&[R[0],-R[1]]));show('#mirror',!!R);
  const l=E.slope(P,Q);show('#slope',l!==null);show('#upright',l===null);show('#tangent',same(P,Q));text('#l',l===null?'':int(l));
  const [u,w]=direction(E,l);show('#frac',l!==null&&u!==1);text('#fr',int(w)+'/'+u); // the direction that is drawn: λ = w/u
  text('#N2',T.N);structure('#h',T.m,T.n);text('#smooth2',T.n);
  text('#dm',E.d<0?'−':'');text('#dn',E.d<0?'':E.d);
  show('#ta',a!==0);text('#tas',a<0?'−':'+');text('#tan',Math.abs(a)===1?'':Math.abs(a));show('#tb',b!==0);text('#tbs',b<0?'−':'+');text('#tbn',Math.abs(b));
  show('#one',E.m===1);show('#two',E.m>1);
  text('#G',pair(E.G));text('#len',E.n);text('#all',2*p+2);text('#G1',pair(E.G));text('#G2',pair(E.H));
  $('#less').disabled=p===primes[0];$('#more').disabled=p===primes.at(-1);
  tell();sheet();
}
function tell(){ // the place of the light
  const k=step%walk.length;
  text('#kn',k===1?'':k);text('#kP1',pair(walk[k]));
}
function sheet(){
  const o=answer&&answer.p===E.p&&answer.a===E.a&&answer.b===E.b?answer:null;
  document.querySelectorAll('.whenE').forEach(e=>e.classList.toggle('off',!o));
  text('#none',o?'':E.D?(solve?'The engine is computing.':'The engine is loading.'):'Singular: the engine is not asked.');
  if(!o) return;
  const good=o.N===E.N&&o.t===E.t&&o.j===E.j&&o.D===E.D&&o.ss===(E.t===0)&&o.twist===T.N&&o.two===E.N*T.N&&
    group(1,o.inv.join())===group(1,E.m>1?[E.m,E.n].join():String(E.n))&&o.tinv.join()===(T.m>1?[T.m,T.n].join():String(T.n))&&o.gens.every(E.where);
  text('#xD',int(o.D));text('#xj',int(o.j));text('#xN',o.N);text('#xt',int(o.t));text('#xg',o.inv.map(n=>'Z/'+n).join(' × '));
  text('#xG',o.gens.map(pair).join(', '));text('#xT',o.twist);text('#x2',o.two);
  text('#agree',good?'The page counts points by itself and finds the same.':'The page finds something else: one of the two is wrong.');
  if(!good) console.error('engine and page differ: '+JSON.stringify(o));
}
let quiet;
function say(){
  clearTimeout(quiet);
  quiet=setTimeout(()=>text('#say','p = '+E.p+', a = '+E.a+', b = '+E.b+'. '+(E.D?E.N+' points, trace '+E.t+', group '+group(E.m,E.n)+', j = '+E.j+', '+$('#kind').textContent:'Singular. '+$('#where').textContent)+'. P = '+pair(P)+' has order '+walk.length+'.'),700);
}
async function ask(){
  if(!solve||!E.D||answer&&answer.p===E.p&&answer.a===E.a&&answer.b===E.b) return;
  const n=++asked;
  try{
    const o=await solve(E.p,E.a,E.b,E.d);
    if(o&&n===asked){answer=o;sheet()}
  }catch(e){console.error(String(e))}
}

const place=(k,[x,y])=>{knobs[k].style.transform='translate('+x+'px,'+y+'px)'};
const spot=P=>P?v.curve.to(P):v.O;
function put(){
  v=views(E,box);
  place('ab',v.ab.to([E.a,E.b]));
  $('#ab p').style.top=Math.max(0,v.ab.y-v.ab.s*E.p/2-box.ab.y-28)+'px';
  for(const [k,p] of [['P',P],['Q',Q]]){knobs[k].classList.toggle('off',mode==='twist'||(k==='Q'&&mode!=='sum'));place(k,spot(p))}
}
function moved(){walk=E.multiples(P);inP=new Set(walk.map(E.word));step=1;clock=0;along=0;put();write();say();dirty=true}
function start(){begin();moved();ask()}
function begin(){ // a new curve
  T=curve(E.p,E.a*E.d**2%E.p,E.b*E.d**3%E.p);
  P=E.G;Q=E.add(E.multiples(P)[3%E.n],E.H);
  walk=E.multiples(P);inP=new Set(walk.map(E.word));
}
function setAB(a,b){
  const h=E.F.h;a=Math.max(-h,Math.min(h,a));b=Math.max(-h,Math.min(h,b));
  if(a===E.a&&b===E.b) return;
  want=[a,b];E=curve(E.p,a,b);start();
}
function setP(i){ // the same integers a, b modulo another prime
  const p=primes[Math.max(0,Math.min(primes.length-1,i))];
  if(p===E.p) return;
  E=curve(p,...want);start();
}

function nearest(x,y){
  let best=null,d=Math.hypot(v.O[0]-x,v.O[1]-y);
  for(const P of E.points) if(P){const [X,Y]=v.curve.to(P),e=Math.hypot(X-x,Y-y);if(e<d){d=e;best=P}}
  return best;
}
function inGroup(x,y){
  const g=v.group,i=Math.round((x-g.x)/(g.dx||1)),j=g.dy?Math.round((g.y-y)/g.dy):0;
  return E.at[Math.max(0,Math.min(E.m-1,j))][(i%E.n+E.n)%E.n];
}
let hold=null,next=null;
function catchUp(){if(hold&&next){const q=next;next=null;drag(...q)}}
const at=e=>[e.clientX,e.clientY];
function drag(x,y){
  x+=hold.dx;y+=hold.dy;
  if(hold.what==='ab'){setAB(...v.ab.from(x,y).map(Math.round));return}
  const p=hold.what==='group'?inGroup(x,y):nearest(x,y);
  if(same(p,hold.who==='P'?P:Q)) return;
  if(hold.who==='P') P=p;else Q=p;
  moved();
}
$('#stage').addEventListener('pointerdown',e=>{
  if(hold||e.button!==0) return;
  const [x,y]=at(e),knob=e.target.closest('.knob');
  if(!knob&&e.target.closest('button')) return;
  const what=knob===knobs.ab||(!knob&&inside([x,y],box.ab))?'ab':inside([x,y],box.group)?'group':inside([x,y],box.curve)?'curve':null;
  if(!what||what!=='ab'&&mode==='twist') return;
  let who='',from=[x,y];
  if(what==='ab'){const q=v.ab.to([E.a,E.b]);if(Math.hypot(q[0]-x,q[1]-y)<24) from=q}
  else{
    const where=p=>what==='group'?v.group.to(E.where(p)):spot(p),far=p=>{const [X,Y]=where(p);return Math.hypot(X-x,Y-y)};
    who=mode==='sum'&&far(Q)<far(P)?'Q':'P';
    const p=who==='P'?P:Q;
    if(far(p)<16) from=where(p);
  }
  hold={what,who,id:e.pointerId,dx:from[0]-x,dy:from[1]-y};
  $('#stage').setPointerCapture(e.pointerId);
  drag(x,y);
});
$('#stage').addEventListener('pointermove',e=>{if(hold&&hold.id===e.pointerId) next=at(e)}); // (done once a frame)
for(const ev of ['pointerup','pointercancel','lostpointercapture']) $('#stage').addEventListener(ev,e=>{if(hold&&hold.id===e.pointerId){catchUp();hold=null;next=null}});

for(const [k,el] of Object.entries(knobs)) el.addEventListener('keydown',e=>{
  const d={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(!d) return;
  e.preventDefault();
  if(k==='ab'){setAB(E.a+d[0],E.b+d[1]);return}
  const [i,j]=E.where(k==='P'?P:Q),p=E.at[(j+d[1]+E.m)%E.m][(i+d[0]+E.n)%E.n]; // ± G₁, ± G₂
  if(k==='P') P=p;else Q=p;
  moved();
});
function turn(m){
  mode=mode===m?'walk':m;
  for(const k of ['sum','twist']) $('#'+k).ariaPressed=String(mode===k);
  moved();
}
$('#sum').onclick=()=>turn('sum');
$('#twist').onclick=()=>turn('twist');
$('#less').onclick=()=>setP(primes.indexOf(E.p)-1);
$('#more').onclick=()=>setP(primes.indexOf(E.p)+1);
$('#info').onclick=()=>$('dialog').showModal();
$('#close').onclick=()=>$('dialog').close();

let sharp=2.5,slow=0,was=0; // (fewer pixels if the device is slow)
function fit(){
  w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,sharp,Math.sqrt(5e6/(w*h)));
  for(const c of [canvas,over]){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}
  for(const k of ['curve','group','traces','ab']){
    const r=$('#'+k).getBoundingClientRect();
    box[k]={x:r.left,y:r.top,w:r.width,h:r.height};
  }
  put();write();dirty=true;
}
function frame(t){
  const dt=Math.min(.25,(t-last)/1000);last=t;
  catchUp();
  const now=dirty;
  slow=now&&t-was>24&&t-was<400?slow+1:now?Math.max(0,slow-1):slow;was=t;
  if(slow>9&&sharp>1.4){sharp*=.8;slow=0;fit()}
  if(dirty){dirty=false;base(ink,scene())}
  if(still.matches){if(now) live(glow,scene(),walk,step,null)}
  else if(mode==='sum'){
    const g=path(E,P,Q);
    if(g) along=(along+dt*150/Math.hypot(...g.u)/v.curve.s)%E.p;
    live(glow,scene(),walk,step,along);
  }else{
    clock+=dt;
    if(clock>.32){clock=0;step=(step+1)%walk.length;tell()}
    if(now||clock===0) live(glow,scene(),walk,step,null);
  }
  requestAnimationFrame(frame);
}
begin();
addEventListener('resize',fit);
fit();
new ResizeObserver(()=>{const r=$('#curve').getBoundingClientRect(),c=box.curve;if(r.width!==c.w||r.height!==c.h||r.top!==c.y) fit()}).observe($('#curve'));
requestAnimationFrame(t=>{
  last=t;frame(t);
  performance.mark('first picture');
  exact().then(f=>{solve=f;sheet();ask()}).catch(()=>text('#none','The engine could not load. The numbers on the page come from counting, in integers.'));
});
