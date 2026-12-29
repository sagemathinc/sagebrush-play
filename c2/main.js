import {exact} from './exact.js'
import {theatre} from './scene.js'
const $=id=>document.getElementById(id)
const {PI,abs,min,max,round}=Math
const clamp=(x,a=0,b=1)=>min(b,max(a,x))
const ease=x=>x*x*(3-2*x)
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const show=theatre($('picture'))
const FINEST=4, STEPS=50
let way=1, k=2, spread=0, level=15, yaw=-.35, pitch=0, turned=false, frame=0, glide=null, drag=null, size=''
if(!show)$('nothing').hidden=false
show?.cut(k)

function layout(){
 const w=$('stage').clientWidth,h=$('stage').clientHeight
 if(!show||!w||!h||size===w+'/'+h+'/'+devicePixelRatio)return
 size=w+'/'+h+'/'+devicePixelRatio
 show.resize(w+24,h);draw()
}
function draw(){
 if(!show)return
 if(way===1)show.drawPyramids(spread,yaw,clamp(slope(spread)+pitch,-1.45,1.45))
 else{
  const z=level/STEPS,r=Math.sqrt(1-z*z),floor=$('stage').clientHeight-13
  show.drawSlices(z,innerWidth<innerHeight)
  const put=(tag,x,y,depth,right,down)=>{
   const [a,b]=show.spot(x,y,depth)
   $(tag).style.transform='translate('+(a-12+right)+'px,'+min(b+down,floor)+'px) translate(-50%,-50%)'
  }
  put('left',-show.X,-1,1,0,16);put('right',show.X,-1,1,-8,16)
  // the right triangle with the sides z, sqrt(R^2 - z^2), R
  put('side1',-show.X+r*.5,z*.5,0,r>.5?9:14,z<0?-11:13);put('side2',-show.X,z*.5,0,-12,0);put('side3',-show.X+r*.5,z,0,0,z<0?18:-19)
  $('side1').hidden=abs(z)<.12||r<.2;$('side2').hidden=abs(z)<.2;$('side3').hidden=r<.5
 }
}
// The height of the eye: above the open ball, and below the flat net, where one sees the bases.
function slope(t){return .5-.1*t-1.25*ease(clamp((t-.4)/.6))}
function paint(time){
 frame=0
 if(glide){
  const u=clamp((time-glide.start)/glide.ms)
  set(glide.from+(glide.to-glide.from)*ease(u))
  if(glide.turn&&!turned)yaw=-.35+glide.turn*ease(u)
  if(u<1)request();else glide=null
 }
 draw()
}
function request(){frame||=requestAnimationFrame(paint)}
const value=()=>way===1?spread:(level/STEPS+1)/2
function go(to,ms=1100,turn=0){
 if(reduce.matches){glide=null;set(to);request()}
 else{glide={from:value(),to,turn,start:performance.now(),ms:max(140,ms*abs(to-value()))};request()}
}
// The slider's value from 0 to 1: how far the ball is unfolded, or the height of the plane.
function set(v){
 v=clamp(v)
 if(way===1)spread=v
 else{
  const old=level
  level=round((2*v-1)*STEPS)
  if(old!==level)numbers()
 }
 dial();request()
}
const signed=x=>(x<0?'−':'')+abs(x).toFixed(2)
function dial(){
 const v=value(),rail=$('rail')
 $('knob').style.left=$('fill').style.width=100*v+'%'
 if(way===1){
  rail.setAttribute('aria-valuenow',round(100*v));rail.setAttribute('aria-valuetext',round(100*v)+' percent unfolded')
 }else{
  rail.setAttribute('aria-valuenow',level*2);rail.setAttribute('aria-valuetext','z = '+signed(level/STEPS))
  $('z').textContent=$('z2').textContent=signed(level/STEPS)
  $('less').disabled=level===-STEPS;$('more').disabled=level===STEPS
 }
}
function counted(){
 $('k').textContent=k;$('N').textContent=20*4**k
 $('less').disabled=k===0;$('more').disabled=k===FINEST
}
function choose(which){
 way=which;glide=drag=null
 $('page').className=way===1?'pyramids':'sections'
 $('way1').setAttribute('aria-pressed',way===1);$('way2').setAttribute('aria-pressed',way===2)
 $('end0').textContent=way===1?'ball':'z = −1';$('end1').textContent=way===1?'unfolded':'z = 1'
 $('rail').setAttribute('aria-label',way===1?'Unfold the ball':'Height z of the plane')
 $('rail').setAttribute('aria-valuemin',way===1?0:-100)
 $('less').setAttribute('aria-label',way===1?'Fewer pyramids':'Lower the plane')
 $('more').setAttribute('aria-label',way===1?'More pyramids':'Raise the plane')
 if(way===1)counted()
 dial();numbers();layout();request()
}
function step(by){
 if(way===1){k=clamp(k+by,0,FINEST);show?.cut(k);counted();numbers();request()}
 else{glide=null;set(((level+by)/STEPS+1)/2)}
}
$('way1').onclick=()=>choose(1)
$('way2').onclick=()=>choose(2)
$('less').onclick=()=>step(-1)
$('more').onclick=()=>step(1)

let engine=null,failed=false
function write(values){ for(const id in values)$(id).textContent=values[id]??'…' }
async function numbers(){
 const mine=way===1?k:level,which=way
 const blank=failed?'?':'…'
 if(!engine)return write(way===1?{A:blank,h:blank,V:blank,low:blank,high:blank}:{cone:blank,disc:blank,area:blank,below:blank})
 $('page').setAttribute('aria-busy','true')
 try{
  const r=await (way===1?engine.pyramids(k):engine.slices(level))
  if(!r||which!==way||mine!==(way===1?k:level))return
  if(way===1){const [A,h,low,high]=r.slice(1);write({A,h,V:low,low,high})}
  else{const [cone,disc,area,below]=r;write({cone,disc,area,below})}
  $('page').setAttribute('aria-busy','false')
 }catch{engine=null;failed=true;$('page').setAttribute('aria-busy','false');numbers()}
}

function start(e){
 if(drag||!e.isPrimary||e.button!==0)return
 const rail=e.currentTarget===$('scrub'),box=$('rail').getBoundingClientRect()
 glide=null
 drag={id:e.pointerId,rail,x:e.clientX,y:e.clientY,v:value(),yaw,pitch,span:box.width}
 if(rail&&e.target!==$('knob')){drag.v=clamp((e.clientX-box.left)/box.width);set(drag.v)}
 e.currentTarget.setPointerCapture(e.pointerId)
}
function move(e){
 if(!drag||drag.id!==e.pointerId)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(drag.rail)set(drag.v+dx/drag.span)
 else if(way===1){yaw=drag.yaw-dx*.008;pitch=clamp(drag.pitch+dy*.006,-2.9,2.9);turned=true;$('hint').style.opacity=0;request()}
 else set(drag.v-dy/($('stage').clientHeight*.55))
}
function finish(e){if(drag?.id===e.pointerId)drag=null}
for(const el of [$('stage'),$('scrub')]){
 el.onpointerdown=start;el.onpointermove=move
 el.onpointerup=el.onpointercancel=el.onlostpointercapture=finish
}
$('rail').onkeydown=e=>{
 const by={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:5,PageDown:-5}[e.key]
 if(by){e.preventDefault();glide=null;set(value()+by*(way===1?.05:.01))}
 if(e.key==='Home'||e.key==='End'){e.preventDefault();go(e.key==='End'?1:0)}
}
const dialog=$('about').parentNode.parentNode
$('why').onclick=()=>{dialog.showModal();dialog.scrollTop=0}
$('close').onclick=()=>dialog.close()

new ResizeObserver(layout).observe($('stage'))
counted();dial();layout()
requestAnimationFrame(()=>{
 performance.mark('first picture')
 if(reduce.matches)set(.32);else setTimeout(()=>{if(!drag&&way===1&&spread===0)go(.32,6500,.8)},450)
 exact().then(e=>{engine=e;numbers()},()=>{failed=true;numbers()})
})
