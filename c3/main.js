import {exact} from './exact.js'
import {graph,FUNCTIONS} from './draw.js'
const $=id=>document.getElementById(id)
const {abs,min,max,round}=Math
const clamp=(x,a=0,b=1)=>min(b,max(a,x))
const ease=x=>1-(1-x)**3
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const show=graph($('picture')), page=$('page')
const APART=2, MOST=128
let k=0, rule=1, n=8, ends=[...FUNCTIONS[0].start], began=null, frame=0, drag=null, size=''

function layout(){
 const w=$('stage').clientWidth+24,h=$('stage').clientHeight
 if(h<20||size===w+'/'+h+'/'+devicePixelRatio)return
 size=w+'/'+h+'/'+devicePixelRatio
 show.resize(w,h);paint(performance.now())
}
function paint(time){
 frame=0
 const {unit}=FUNCTIONS[k],[a,b]=ends.map(t=>t*unit)
 // after a new choice the slices stand up one after the other, from left to right, within 0.9 s
 const t=began===null?1:clamp((time-began)/900)
 if(t===1)began=null
 // the knobs don't cover each other and stay on the screen
 const x=[show.X(a),show.X(b)],apart=max(0,48-(x[1]-x[0]))/2,edge=26
 const shift=max(0,edge-x[0]+apart)-max(0,x[1]+apart-(show.X(null)-edge)),knobs=[x[0]-apart+shift,x[1]+apart+shift]
 $('a').style.left=knobs[0]-12+'px';$('b').style.left=knobs[1]-12+'px'
 show.draw(rule,n,a,b,knobs,i=>t===1?1:ease(clamp((t*1.25-.6*(i+.5)/n)/.5)),clamp((t-.85)/.15))
 if(began!==null)request()
}
function request(){frame||=requestAnimationFrame(paint)}
function rise(){ began=reduce.matches?null:performance.now();request() }

const minus=text=>text.replace('-','−')
// a and b: multiples of pi/12 for the sine, decimal numbers for the others. As text, and as MathML from its two or three numbers.
function parts(t){
 if(k)return [t<0,(abs(t)*FUNCTIONS[k].unit).toFixed(k===4?2:1)]
 let p=t,q=12
 for(const d of [2,2,3])if(p%d===0&&q%d===0){p/=d;q/=d}
 return [false,p,q]
}
function spoken(t){
 const [negative,p,q]=parts(t)
 return k?(negative?'−':'')+p:p===0?'0':(p===1?'':p)+'π'+(q===1?'':'/'+q)
}
function typeset(t){
 const [negative,p,q]=parts(t)
 if(k)return negative?`<mo>−</mo><mn>${p}</mn>`:`<mn>${p}</mn>`
 if(p===0)return '<mn>0</mn>'
 if(q===1)return p===1?'<mi>π</mi>':`<mn>${p}</mn><mi>π</mi>`
 return p===1?`<mi>π</mi><mo>/</mo><mn>${q}</mn>`:`<mn>${p}</mn><mi>π</mi><mo>/</mo><mn>${q}</mn>`
}
const every=(selector,act)=>document.querySelectorAll(selector).forEach(act)
function state(){
 page.className='g'+k+' r'+rule
 for(let i=0;i<5;i++)$('f'+i).setAttribute('aria-pressed',i===k)
 for(let i=0;i<3;i++)$('r'+i).setAttribute('aria-pressed',i===rule)
 every('.n',e=>e.textContent=n);every('.nn',e=>e.textContent=2*n)
 $('less').disabled=n===1;$('more').disabled=n===MOST
 ends.forEach((t,i)=>{
  const knob=$('ab'[i]),{from,to}=FUNCTIONS[k]
  every(i?'.to':'.from',e=>e.innerHTML=typeset(t))
  $(i?'at-b':'at-a').textContent=spoken(t)
  knob.setAttribute('aria-valuemin',i?ends[0]+APART:from);knob.setAttribute('aria-valuemax',i?to:ends[1]-APART)
  knob.setAttribute('aria-valuenow',t);knob.setAttribute('aria-valuetext',(i?'b = ':'a = ')+spoken(t))
 })
 numbers();request()
}
function put(i,t){
 const {from,to}=FUNCTIONS[k]
 t=i?clamp(t,ends[0]+APART,to):clamp(t,from,ends[1]-APART)
 if(t===ends[i])return
 ends[i]=t;began=null;state()
}

let sums=null,failed=false
const IDS=['S','Sn','h','error','ratio','low','high']
async function numbers(){
 const mine=[k,rule,n,...ends].join()
 if(!sums){ for(const id of IDS)$(id).textContent=failed?'?':'…';return }
 page.setAttribute('aria-busy','true')
 try{
  const r=await sums(k,rule,n,...ends)
  if(!r||mine!==[k,rule,n,...ends].join())return
  IDS.forEach((id,i)=>$(id).textContent=minus(r[i]??''))
  // an error below 1/1000 is written with a power of ten
  const tiny=/^(-?)0\.(000*)([1-9])(\d\d)$/.exec(r[3]),small=tiny!==null&&tiny[2].length>2
  if(small){$('error').textContent=(tiny[1]?'−':'')+tiny[3]+'.'+tiny[4];$('power').textContent='−'+(tiny[2].length+1)}
  page.classList.toggle('small-error',small)
  page.classList.toggle('exact1',r[7]);page.classList.toggle('exact2',r[8])
  page.classList.toggle('zero',r[3]==='0');page.classList.toggle('undefined',r[4]===null)
  page.setAttribute('aria-busy','false')
 }catch{sums=null;failed=true;page.setAttribute('aria-busy','false');numbers()}
}
for(let i=0;i<5;i++)$('f'+i).onclick=()=>{k=i;show.choose(i);ends=[...FUNCTIONS[i].start];state();rise()}
for(let i=0;i<3;i++)$('r'+i).onclick=()=>{rule=i;state();rise()}
$('less').onclick=()=>{n=max(1,n/2);state();rise()}
$('more').onclick=()=>{n=min(MOST,n*2);state();rise()}

// anywhere on the graph: the nearer end follows the finger
const stage=$('stage')
stage.onpointerdown=e=>{
 if(drag||!e.isPrimary||e.button!==0)return
 const box=stage.getBoundingClientRect(),x=e.clientX-box.left+12,at=ends.map(t=>show.X(t*FUNCTIONS[k].unit))
 const held=e.target.closest('.knob'),i=held?+(held===$('b')):+(abs(x-at[1])<abs(x-at[0]))
 drag={id:e.pointerId,i,off:held||abs(x-at[i])<30?at[i]-x:0}
 stage.setPointerCapture(e.pointerId);stage.onpointermove(e)
}
stage.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const x=e.clientX-stage.getBoundingClientRect().left+12+drag.off
 put(drag.i,round(show.back(x)/FUNCTIONS[k].unit))
}
stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null}
for(const i of [0,1])$('ab'[i]).onkeydown=e=>{
 const by={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:4,PageDown:-4,Home:-99,End:99}[e.key]
 if(by){e.preventDefault();put(i,ends[i]+by)}
}
const dialog=$('about').parentNode.parentNode
$('why').onclick=()=>{dialog.showModal();dialog.scrollTop=0}
$('close').onclick=()=>dialog.close()
dialog.onclick=e=>{const r=dialog.getBoundingClientRect();if(e.target===dialog&&(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right))dialog.close()}

new ResizeObserver(layout).observe(stage)
state();layout();rise()
requestAnimationFrame(()=>{
 performance.mark('first picture')
 exact().then(e=>{sums=e;numbers()},()=>{failed=true;numbers()})
})
