import {curve,add,point,N} from './curve.js';
import {views,base,live,lift,inside,nodal} from './draw.js';
import {exact} from './exact.js';

const $=s=>document.querySelector(s);
const canvas=$('#base'),over=$('#live'),ink=canvas.getContext('2d'),glow=over.getContext('2d');
const still=matchMedia('(prefers-reduced-motion: reduce)');
const knobs={ab:$('#kab'),P:$('#kP'),Q:$('#kQ')};
let E=curve(-250,100),P=[200,1],Q=[585,0],two=false,flat=false;
let box={},v,w,h,dpr,dirty=true,phase=0,last=0;
let solve=null,answer=null,asked=0;

const text=(s,t)=>{const e=$(s);if(e.textContent!==t) e.textContent=t};
const show=(s,on)=>$(s).classList.toggle('off',!on);
const scene=()=>({w,h,dpr,E,box,v,P,Q,R:add(P,Q),two,flat});

// integers over 100 as decimals
const cents=n=>String(Math.abs(n)/100);
const signed=(sign,digits,x,s)=>{show(sign,x<0&&Number(s)!==0);text(digits,s)};
function short(x,n){
  const y=Math.abs(x);
  return y.toFixed(y>=1e6?0:y>=1e4?1:y>=100?2:n);
}
function delta(D){ // 16 D / 10^6, D an integer below 2^40
  const s=String(16*Math.abs(D)).padStart(7,'0');
  return (s.slice(0,-6)+'.'+s.slice(-6)).replace(/\.?0+$/,'');
}
const thousandths=k=>(k/N).toFixed(3);

function write(){
  const {A,B,D}=E,ready=answer&&answer.A===A&&answer.B===B?answer:null;
  show('#ea',A!==0);text('#sa',A<0?'−':'+');text('#na',Math.abs(A)===100?'':cents(A));
  show('#eb',B!==0);text('#sb',B<0?'−':'+');text('#nb',cents(B));
  signed('#as','#an',A,cents(A));signed('#bs','#bn',B,cents(B));
  signed('#ds','#dn',-D,delta(D));
  const j=D?6912*A**3/D:0,whole=D&&(6912*A**3)%D===0;
  text('#je',!D&&!A?'is':!D||whole?'=':'≈');
  if(D) signed('#js','#jn',j,whole?String(Math.abs(j)):short(j,4));
  else{show('#js',false);text('#jn',A?'∞':'undefined')}
  text('#pieces',D<0?'E(ℝ): two components':D>0?'E(ℝ): one component':'Δ = 0: singular, not an elliptic curve');
  document.body.classList.toggle('singular',!D);
  if(D){
    const pt=(id,o,[k,c],E1)=>{text(id,thousandths(k));show(o,c===1)};
    pt('#zP','#oP',P);pt('#zQ','#oQ',Q);pt('#zR','#oR',add(P,Q));
    const p=point(E,P);
    if(p){signed('#xs','#xn',p[0],short(p[0],3));signed('#ys','#yn',p[1],short(p[1],3))}
    $('#rP').classList.toggle('far',!p);
  }else text('#bad',E.kind==='cusp'?'Cusp at (0, 0). The smooth points form the additive group ℂ.':
    (E.kind==='node'?'Node at (':'Node at (−')+Math.abs(E.r)+', 0), tangents '+(E.kind==='node'?'real. The smooth points form ℂ* ≅ ℂ/ℤω₂.':'not real: an isolated real point. The smooth points form ℂ* ≅ ℂ/ℤω₁.'));

  // the periods: twelve digits at once, the others when the engine has them
  const digits=(id,x,full)=>{
    const s=full||x.toPrecision(12),cut=full?full.slice(0,11):s.slice(0,11);
    text(id,cut);text(id+'x',full?full.slice(11):'');
  };
  show('#half',E.kind==='one');show('#unit',E.kind!=='point'&&E.kind!=='cusp');
  text('#kind',E.kind==='one'?'and ':E.kind==='point'?'other period ':'period ');
  if(D){
    digits('#w1',E.w1,ready?.w1);digits('#w2',E.h,ready?.h);
    // (on a narrow screen fewer digits here; the sheet has all)
    const edge=$('#periods').getBoundingClientRect().right-6;
    for(const [id,x] of [['#w1x','#w1x'],['#w2x','#unit']]) for(let n=0;ready&&n<12&&$(x).getBoundingClientRect().right>edge;n++) text(id,$(id).textContent.slice(0,-1));
  }
  else{
    text('#w1',E.kind==='point'?E.finite.toPrecision(11):'∞');text('#w1x','');
    text('#w2',E.kind==='node'?E.finite.toPrecision(11):'∞');text('#w2x','');
  }
  show('#tv',D);show('#tx',!D&&A!==0);show('#tcap',D);show('#tval',D||A);
  if(D){
    const re=E.tau[0];
    show('#tr',re!==0);show('#tp',re!==0);
    text('#tr',re===.5?'0.5':re.toFixed(5));
    // which element of SL₂(ℤ) moves ω₂/ω₁ into the domain: read off the signs (as in the exact part)
    const g=D<0?+(B>0):A<=0?(B<0?0:2):B<=0?3:4;
    for(let i=0;i<5;i++) show('#t'+i,i===g);
    text('#ti',E.tau[1]===1?'':E.tau[1].toFixed(5));
  }
  if(ready) sheet(ready);
}
function sheet(o){
  text('#xa',(E.A<0?'−':'')+cents(E.A));text('#xb',(E.B<0?'−':'')+cents(E.B));
  text('#xd',o.delta.replace('-','−'));
  document.querySelectorAll('.whenE').forEach(e=>e.classList.toggle('off',!o.j));
  if(!o.j) return;
  text('#xj',o.j[0].replace('-','−')+(o.j[1]==='1'?'':'/'+o.j[1]));
  text('#x1',o.w1);text('#x2',o.h);text('#x3',o.kind==='one'?'ω₁/2':'0');
  text('#xt',(o.tau[0]==='0'?'':o.tau[0]+' + ')+(o.tau[1]==='1'?'':o.tau[1]+' ')+'i');
  o.g.forEach((n,i)=>text('#g'+i,String(n).replace('-','−')));
}
let quiet;
function say(){
  clearTimeout(quiet);
  quiet=setTimeout(()=>{
    text('#say','y² = x³ + ('+E.a+') x + ('+E.b+'). Discriminant '+(E.D>0?'−':'')+delta(E.D)+'. '+$('#pieces').textContent+'. '+
      (E.w1?'Real period '+E.w1.toFixed(6)+', imaginary part of the second period '+E.h.toFixed(6)+', tau = '+E.tau[0].toFixed(4)+' + '+E.tau[1].toFixed(4)+' i.':$('#bad').textContent));
  },700);
}
async function ask(){
  if(!solve||answer&&answer.A===E.A&&answer.B===E.B) return;
  const n=++asked;
  try{
    const o=await solve(E.A,E.B);
    if(o&&n===asked){answer=o;write()}
  }catch(e){console.warn(e)}
}

const place=(k,[x,y])=>{knobs[k].style.transform='translate('+x+'px,'+y+'px)'};
function put(){
  v=views(E,box);
  place('ab',v.ab.to([E.a,E.b]));
  const c=box.curve;
  for(const [k,p] of [['P',P],['Q',Q]]){
    const q=E.D?point(E,p):null;
    knobs[k].classList.toggle('off',!E.D||flat||(k==='Q'&&!two));
    const [x,y]=q?v.curve.to(q):[c.x+c.w-40,c.y+20];
    place(k,[Math.min(c.x+c.w-14,Math.max(c.x+14,x)),Math.min(c.y+c.h-14,Math.max(c.y+14,y))]);
  }
}
function change(){put();write();say();dirty=true;ask()}

function nearest(x,y,most=Infinity){
  let best=null,d=most*most;
  const c=box.curve;
  E.parts.forEach((p,o)=>p.forEach((q,k)=>{
    if(!q) return;
    const [X,Y]=v.curve.to(q),e=(X-x)**2+(Y-y)**2;
    if(e<d&&inside([X,Y],c)){d=e;best=[k%N,o]}
  }));
  return best;
}
function setAB(A,B){
  A=Math.max(-440,Math.min(330,A));B=Math.max(-420,Math.min(420,B));
  if(A===E.A&&B===E.B) return;
  const old=E.D?[P,Q].map(p=>point(E,p)):null;
  E=curve(A,B);v=views(E,box);
  // z/ω₁ is kept; if the components change, the point goes to the nearest one of the new curve
  if(E.D&&old&&(E.parts.length!==kinds)) [P,Q]=[P,Q].map((p,i)=>old[i]?nearest(...v.curve.to(old[i]))||[p[0],0]:p);
  else if(E.D&&E.parts.length===1) [P,Q]=[P,Q].map(([k])=>[k,0]);
  if(E.D) kinds=E.parts.length;
  change();
}
let kinds=2;
function snap(a,b){
  const close=nodal.find(([x,y])=>Math.hypot(x-a,y-b)<.075);
  if(close) [a,b]=close;
  else{if(Math.abs(a)<.045) a=0;if(Math.abs(b)<.045) b=0}
  setAB(Math.round(a*100),Math.round(b*100));
}

let hold=null,was=0;
const at=e=>[e.clientX,e.clientY];
function aim(x,y){ // which point does the finger mean?
  const where=p=>{const q=point(E,p);return q?v.curve.to(q):[1e6,0]};
  const inLattice=inside([x,y],box.lattice),far=p=>{const [X,Y]=inLattice?v.lattice.to(lift(E,p)):where(p);return Math.hypot(X-x,Y-y)};
  const which=two&&far(Q)<far(P)?'Q':'P';
  return [which,far(which==='P'?P:Q)<34];
}
function drag(x,y){
  if(hold.what==='ab'){
    const [a,b]=v.ab.from(x+hold.dx,y+hold.dy);
    snap(a,b);return;
  }
  let p;
  if(hold.what==='lattice'){
    const g=v.lattice,row=E.kind==='two'?2:1;
    const n=Math.round((g.y-(y+hold.dy))/(g.h*g.s)*row),shift=E.kind==='one'?n*g.re:0;
    const k=Math.round(((x+hold.dx-g.x)/g.s-shift)/E.w1*N);
    p=[(k%N+N)%N,row===2?Math.abs(n)%2:0];
  }else p=nearest(x+hold.dx,y+hold.dy);
  if(!p) return;
  const other=hold.who==='P'?Q:P;
  if(two&&p[1]===other[1]&&Math.abs(p[0]-other[0])<=8) p=other;
  if(hold.who==='P') P=p;else Q=p;
  put();write();dirty=true;
}
$('#stage').addEventListener('pointerdown',e=>{
  if(hold||e.button!==0) return;
  const [x,y]=at(e),knob=e.target.closest('.knob');
  if(!knob&&e.target.closest('button')) return;
  let what=knob===knobs.ab||(!knob&&inside([x,y],box.ab))?'ab':inside([x,y],box.lattice)?'lattice':inside([x,y],box.curve)?'curve':null;
  if(!what||what!=='ab'&&(!E.D||what==='curve'&&flat)) return;
  let who='',from=[x,y];
  if(what==='ab'){const q=v.ab.to([E.a,E.b]);if(Math.hypot(q[0]-x,q[1]-y)<34) from=q}
  else{
    const [k,near]=aim(x,y);who=k;
    const p=k==='P'?P:Q;
    if(near) from=what==='lattice'?v.lattice.to(lift(E,p)):v.curve.to(point(E,p));
  }
  hold={what,who,id:e.pointerId,dx:from[0]-x,dy:from[1]-y};
  $('#stage').setPointerCapture(e.pointerId);
  drag(x,y);
});
$('#stage').addEventListener('pointermove',e=>{if(hold&&hold.id===e.pointerId) drag(...at(e))});
for(const ev of ['pointerup','pointercancel','lostpointercapture']) $('#stage').addEventListener(ev,e=>{if(hold&&hold.id===e.pointerId) hold=null});

for(const [k,el] of Object.entries(knobs)) el.addEventListener('keydown',e=>{
  const d={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(!d) return;
  e.preventDefault();
  const n=e.shiftKey?10:1;
  if(k==='ab'){setAB(E.A+d[0]*n,E.B+d[1]*n);return}
  let [i,o]=k==='P'?P:Q;
  if(d[1]) o=E.kind==='two'?1-o:0;
  i=(i+d[0]*n*4+N)%N;
  if(k==='P') P=[i,o];else Q=[i,o];
  put();write();dirty=true;
});
$('#sum').onclick=()=>{
  two=!two;if(two&&flat) $('#plane').onclick();
  $('#sum').ariaPressed=String(two);document.body.classList.toggle('sum',two);
  put();write();dirty=true;
};
$('#plane').onclick=()=>{
  flat=!flat;$('#plane').ariaPressed=String(flat);document.body.classList.toggle('plane',flat);
  if(flat&&two) $('#sum').onclick();
  put();write();dirty=true;
};
$('#info').onclick=()=>$('dialog').showModal();
$('#close').onclick=()=>$('dialog').close();

let sharp=2.5,slow=0; // (fewer pixels if the device is slow)
function fit(){ // (also measures the places of the four pictures)
  w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,sharp,Math.sqrt(5e6/(w*h)));
  for(const c of [canvas,over]){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}
  for(const k of ['curve','lattice','domain','ab']){
    const r=$('#'+k).getBoundingClientRect();
    box[k]={x:r.left,y:r.top,w:r.width,h:r.height};
  }
  put();write();dirty=true;
}
function frame(t){
  const dt=Math.min(.25,(t-last)/1000);last=t;
  slow=t-was>24&&t-was<200?slow+1:Math.max(0,slow-1);was=t;
  if(slow>9&&sharp>1.4){sharp*=.8;slow=0;fit()}
  if(dirty){dirty=false;base(ink,scene());if(still.matches) live(glow,scene(),0)}
  if(!still.matches&&E.w1){phase=(phase+dt/E.w1)%1;live(glow,scene(),phase)}
  else if(!E.w1) live(glow,scene(),0);
  requestAnimationFrame(frame);
}
addEventListener('resize',fit);
fit();
new ResizeObserver(()=>{const r=$('#curve').getBoundingClientRect(),c=box.curve;if(r.width!==c.w||r.height!==c.h||r.top!==c.y) fit()}).observe($('#curve'));
requestAnimationFrame(t=>{
  last=t;frame(t);
  performance.mark('first picture');
  exact().then(f=>{solve=f;ask()}).catch(()=>text('#none','The engine could not load: the numbers shown have twelve digits, computed in floating point.'));
});
