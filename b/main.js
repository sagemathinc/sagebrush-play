import {glass} from './glass.js';
import {counter,preview,unit} from './count.js';
const $=s=>document.querySelector(s);
const canvas=$('canvas'), pearls=Array.from(document.querySelectorAll('.pearl'));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let draw=glass(canvas);
if(!draw) {
  $('#unavailable').hidden=false;
  $('#pearls').hidden=true;
  for(const el of [...pearls,$('footer'),$('#sound')]) el.style.display='none';
}

const home=[[-.44,-1.04],[.52,-.08],[-.30,1.11]];
const lattice=p=>p.map(v=>Math.round(v*unit)/unit);
let focus=home.map(lattice), scale, frame, ox,oy, active=-1,pointer=null;
let exact, previous, version=0;
let start=0,old,wide,limits;
let dirty=true,density,lastTime=0,slow=0,lastDraw=0,litUntil=0,light=0;
let sound=null;
function chime(pitch){
  if(!sound||$('#sound').ariaPressed!=='true') return;
  const now=sound.currentTime;
  for(const [mult,amp] of [[1,.065],[2.36,.019],[3.83,.006]]){
    const osc=sound.createOscillator(), gain=sound.createGain();
    osc.frequency.setValueAtTime(pitch*mult*.93,now);
    osc.frequency.exponentialRampToValueAtTime(pitch*mult,now+.05);
    gain.gain.setValueAtTime(.0001,now);
    gain.gain.exponentialRampToValueAtTime(amp,now+.015);
    gain.gain.exponentialRampToValueAtTime(.0001,now+1.1/mult);
    osc.connect(gain).connect(sound.destination);
    osc.start(now);osc.stop(now+1.2);
  }
}
$('#sound').onclick=()=>{
  const on=$('#sound').ariaPressed!=='true';
  if(on){
    sound??=new AudioContext();
    sound.resume();
  }else sound.suspend();
  $('#sound').ariaPressed=String(on);
  chime(460);
};
$('#info').onclick=()=> $('dialog').showModal();
$('#close').onclick=()=> $('dialog').close();
function glint([_,u,v],split){
  if(reduced.matches)return;
  const [x,y]=project([u,v]);
  const ring=document.createElement('div');
  ring.className='ring';
  ring.style.cssText='left:'+(ox+scale*x)+'px;top:'+(oy+scale*y)+'px';
  document.body.append(ring);
  ring.animate([
    {transform:'scale('+(split ? .16 : 1.1)+')',opacity:.85},
    {transform:'scale('+(split?1.6:.05)+')',opacity:0}
  ],{duration:640,easing:'cubic-bezier(.17,.75,.25,1)'}).onfinish=()=>ring.remove();
}
let shown='';
function report(n,pinch,saddles,estimate=false) {
  const key=[n,pinch,estimate].join('/');
  if(key===shown) return;
  shown=key;
  $('output').textContent=(estimate?'≈ ':'')+(pinch?'Pinch point':['','One drop','Two drops','Three drops'][n]);
  $('#hint').textContent=n===1?'Pull the pearls apart':n===2?'Pull apart or bring together':'Bring the pearls together';
  if(estimate&&exact) $('#method').textContent='The exact count is unavailable. Both the picture and the count are approximate.';
  if(!estimate){
    $('#method').textContent='The picture is approximate. Sagebrush counts connected drops exactly for the pearl positions, on a grid of 1/1024 unit. It checks the two critical values of a cubic whose roots are the three pearls.';
    if(previous!==undefined&&previous!==n) {
      chime(n>previous?780:280);
      saddles.slice(0,Math.abs(previous-n)).forEach(point=>glint(point,n>previous));
    }
    previous=n;
  }
}
async function solve(){
  const seq=++version;
  if(!exact){
    if(!document.body.classList.contains('invite')) report(preview(focus),false,null,true);
    return;
  }
  try{
    const result=await exact(focus.map(p=>p.map(x=>Math.round(x*unit))));
    if(seq===version&&result) report(...result);
  }catch{if(seq===version) report(preview(focus),false,null,true)}
}
const project=([x,y])=>wide?[-y,x]:[x,y];
const unproject=([x,y])=>wide?[y,-x]:[x,y];
function position(){
  dirty=true;
  focus.map(project).forEach(([x,y],i)=>pearls[i].style.transform='translate('+(ox+x*scale)+'px,'+(oy+y*scale)+'px)');
  solve();
}
function resolution(d){
  density=d;
  canvas.width=Math.round(innerWidth*d);
  canvas.height=Math.round(innerHeight*d);
  dirty=true;
}
function fit(){
  const w=innerWidth,h=innerHeight;
  wide=w>h*1.22;
  resolution(Math.min(devicePixelRatio,1.5,Math.sqrt(900000/(w*h))));
  ox=w/2;oy=h/2;
  const header=$('header').getBoundingClientRect(),footer=$('footer').getBoundingClientRect();
  const borders=Math.max(h-footer.top,header.bottom)+28;
  const sx=ox-(wide?Math.max(header.left+72,75):37);
  const sy=oy-(wide?36:borders);
  scale=Math.max(1,Math.min(wide?h*.36:w*.369,wide?w*.198:h*.198,
    ...focus.map(project).map(([x,y])=>Math.min(sx/Math.max(.8,Math.abs(x)),sy/Math.max(.8,Math.abs(y))))));
  frame=[ox/scale,oy/scale];
  limits=[sx/scale,sy/scale];
  position();
}
function render(t) {
  const dt=t-lastTime;lastTime=t;
  if(dt>24&&dt<120) slow++;
  else slow=Math.max(0,slow-1);
  if(slow>=4&&density>1){
    resolution(Math.max(1,density*.74));
    slow=0;
  }
  if(start){
    const u=Math.min(1,(t-start)/520);
    focus=home.map((p,i)=>lattice(p.map((v,j)=>v+(old[i][j]-v)*(1-u)**3)));
    if(u>=1) start=0;
    position();
  }
  if(dirty) litUntil=t+1400;
  if(dirty||(!reduced.matches&&t<litUntil&&t-lastDraw>=33)){
    light+=Math.min(t-lastDraw,40)*.0007;
    draw(focus.map(project),frame,reduced.matches?0:light,active);
    lastDraw=t;dirty=false;
  }
  requestAnimationFrame(render);
}
function reset(){
  active=-1;pointer=null;
  pearls.forEach(p=>p.classList.remove('active'));
  if(reduced.matches){focus=home.map(lattice);position()}
  else {old=focus;start=performance.now()}
  chime(350);
}
$('#reset').onclick=reset;
function move(i,x,y){
  const limit=(v,m)=>Math.min(m,Math.max(-m,v));
  const p=lattice(unproject([limit(x,limits[0]),limit(y,limits[1])]));
  if(focus[i][0]===p[0]&&focus[i][1]===p[1])return;
  focus[i]=p;
  position();
}
let delta;
function down(e){
  if(pointer!==null || e.button!==0) return;
  pointer=e.pointerId;
  start=0;
  document.body.classList.remove('invite');dirty=true;
  const x=(e.clientX-ox)/scale,y=(e.clientY-oy)/scale;
  const pts=focus.map(project);
  const d=pts.map(([u,v])=>Math.hypot(u-x,v-y));
  active=pearls.includes(e.currentTarget)?pearls.indexOf(e.currentTarget):d.indexOf(Math.min(...d));
  delta=[pts[active][0]-x,pts[active][1]-y];
  pearls[active].classList.add('active');
  e.currentTarget.setPointerCapture(e.pointerId);
  chime([380,470,560][active]);
}
function release(e){
  if(pointer!==e.pointerId) return;
  pearls[active].classList.remove('active');
  active=-1;pointer=null;dirty=true;
}
for(const el of [...pearls,canvas]){
  el.addEventListener('pointerdown',down);
  el.addEventListener('pointermove',e=>{
    if(pointer===e.pointerId) move(active,(e.clientX-ox)/scale+delta[0],(e.clientY-oy)/scale+delta[1]);
  });
  for(const ev of ['pointerup','pointercancel','lostpointercapture']) el.addEventListener(ev,release);
}
pearls.forEach((el,i)=>el.onkeydown=e=>{
  const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(d){
    e.preventDefault();start=0;
    document.body.classList.remove('invite');
    const [x,y]=project(focus[i]);
    move(i,x+d[0]/16,y+d[1]/16);
  }
});
if(draw) {
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored',()=>{
    const next=glass(canvas);
    if(next){draw=next;fit()}
  });
  addEventListener('resize',fit);fit();
  render(0);
  requestAnimationFrame(()=>{
    performance.mark('first picture');
    counter().then(f=>{exact=f;solve()}).catch(()=>{$('#method').textContent='The exact count could not load. Both the picture and the count are approximate.'});
  });
}
