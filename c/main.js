import {engine} from '../engine.js'
import {cut, decorate} from './painting.js'
const $=id=>document.getElementById(id)
const {PI,sin,cos,abs,min,max}=Math
const clamp=x=>min(1,max(x,0))
function ease(x){ x=clamp(x);return x*x*(3-2*x) }
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
let base, n=8, slices=cut(n), t=0, width,height,ratio,R, frame=0,transition,drag=null
const c=$('fruit').getContext('2d')
function shadow(){
 const stamp=document.createElement("canvas")
 stamp.width=stamp.height=200
 const ctx=stamp.getContext('2d')
 const shade=ctx.createRadialGradient(100,100,59,100,100,100)
 shade.addColorStop(0,'#7f3a024a')
 shade.addColorStop(.5,'#7f3a023f')
 shade.addColorStop(.7,'#9733021f')
 shade.addColorStop(1,'#9a4f0000')
 ctx.fillStyle=shade;ctx.fillRect(0,0,200,200)
 return stamp
}
const under=shadow()
function layout(){
 const w=$('stage').clientWidth,h=$('stage').clientHeight
 if(width===w+20 && height===h+40 && ratio===min(devicePixelRatio,1.5))return
 R=min(.40*w,h*.39,242)
 width=Math.ceil(w+20);height=Math.ceil(h+40)
 ratio=min(devicePixelRatio,1.5)
 for(let art of [$('fruit'),$('botany')]){
  art.style.cssText='left:-10px;top:-20px;width:'+width+'px;height:'+height+'px'
  art.width=width*ratio;art.height=height*ratio
 }
 decorate($('botany'),width,height,R,ratio)
 draw()
}
function lengths(r,alpha,opacity){
 const s=sin(alpha)*r,h=cos(alpha)*r,w=n*s
 const clearance=min(26,(height-110-r)/4)
 const y=h/2+clearance, end=r-h+y
 c.save()
 c.setTransform(ratio,0,0,ratio,width*ratio/2,height*ratio/2)
 c.globalAlpha=opacity
 c.lineWidth=1.4;c.textAlign='center';c.font='italic '+min(22,width/17)+'px Georgia, serif'
 c.strokeStyle=c.fillStyle='#134e39'
 c.beginPath()
 for(let j=0;j<n/2;j++)c.arc((2*j+.5)*s-w/2,h-y,r,-PI/2-alpha,-PI/2+alpha)
 c.stroke()
 c.fillText('Half the peel = π',-s/2,-end-12)
 c.strokeStyle=c.fillStyle='#ba410e'
 c.beginPath()
 c.moveTo((s-w)/2,end);c.lineTo((s+w)/2,end)
 for(let side of [-1,1]){
  const x=(s+side*w)/2
  c.moveTo(x,end-4);c.lineTo(x,end+4)
 }
 c.stroke()
 c.fillText(base?'Straight base ≈ '+base:'Straight base',s/2,end+29)
 c.restore()
}
function draw(){
 c.resetTransform();c.clearRect(0,0,c.canvas.width,c.canvas.height)
 const alpha=PI/n, s=sin(alpha), h=cos(alpha)
 const fan=ease(t/.72),lock=ease((t-.72)/.28)
 const shift=lock*s*.5, gap=.08*sin(t*PI), spoke=.024*max(0,1-fan)*min(1,16/n)
 const scale=R+(min((width-48)/(n*s+s+.1),(height-68)/2.3)-R)*ease(t/.52)
 const beta=(1-fan)*alpha, chord=sin(alpha-beta)
 const sag=beta===0?0:2*chord*sin((n/2-1)*beta/2)**2/sin(beta)
 const shadowH=1-.13*fan-.35*lock
 c.setTransform(ratio*scale*(1+.5*fan),0,0,ratio*scale*shadowH,(width*.5+5)*ratio,(height*.5+10)*ratio)
 c.globalAlpha=1-.78*sin(PI*t)
 c.drawImage(under,-1.2,-1.2,2.4,2.4)
 c.globalAlpha=1
 for(let i=0;i<n;i++){
  const side=i<n/2?1:-1
  const j=side===1?i:n-1-i, k=2*j+1-n/2
  const a=k*beta
  const dx=beta===0?k*s:chord*sin(a)/sin(beta)
  const dy=beta===0?0:2*chord*sin(a/2)**2/sin(beta)
  const x=dx-side*shift+spoke*sin(a)
  const y=side*(lock*h/2+dy-sag-gap-spoke*cos(a))
  const tex=slices[i],z=scale*ratio/420
  c.setTransform(z*side*cos(a),z*sin(a),-z*sin(a),z*side*cos(a),(width/2+x*scale)*ratio,(height/2+y*scale)*ratio)
  c.drawImage(tex,-tex.width/2,-421)
 }
 if(lock>.7)lengths(scale,alpha,ease((lock-.7)/.3))
 $('botany').style.opacity=1-ease(t/.48)
 $('ball').style.left=100*t+'%'
 $('rail').style.background='linear-gradient(to right,#154e39 '+100*t+'%,#c8c8a3 '+100*t+'%)'
 $('sweep').setAttribute('aria-valuenow',Math.round(100*t))
 $('caption').textContent=t===0?'Drag to unroll':t===1?(n===512?'Drag to roll up':'Tap + for finer slices'):'Fit the two halves together'
}
function render(time){
 frame=0
 if(transition){
  const {from,to,start,ms}=transition
  const u=clamp((time-start)/ms)
  t=from+(to-from)*ease(u)
  if(u===1){ t=to; transition=null;tick(.65) }
  else request()
 }
 draw()
}
function request(){frame||=requestAnimationFrame(render)}
function glide(to,ms=720){
 if(reduce.matches){transition=null;t=to}
 else transition={from:t,to,start:performance.now(),ms:max(135,ms*abs(t-to))}
 request()
}
let sound=true,ac
function wake(){
 if(!sound||!window.AudioContext)return
 ac??=new AudioContext()
 if(ac.state==='suspended')ac.resume()
}
// A dry, short contact sound made from filtered noise.
function tick(weight=1){
 if(!ac||!sound)return
 const buf=ac.createBuffer(1,Math.floor(.055*ac.sampleRate),ac.sampleRate)
 const samples=buf.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=(Math.random()-.5)*Math.exp(-7*i/samples.length)*weight*.75
 const src=ac.createBufferSource(),filter=ac.createBiquadFilter()
 src.buffer=buf;filter.type='lowpass';filter.frequency.value=1550+500*Math.random()
 src.connect(filter);filter.connect(ac.destination);src.start()
}
document.addEventListener('pointerdown',wake,{capture:true})
$('sound').onclick=()=>{sound=!sound;$('sound').setAttribute('aria-pressed',sound);wake();tick()}
function start(e){
 if(drag||!e.isPrimary||e.button!==0||e.target.closest('button'))return
 const rail=e.currentTarget===$('scrub'),rect=$('rail').getBoundingClientRect()
 const hitBall=!!e.target.closest('#ball')
 transition=null
 drag={id:e.pointerId,rail,x:e.clientX,y:e.clientY,v:t,moved:false,span:rail?rect.width:1.12*R,axis:rail?'x':null}
 if(rail&&!hitBall){drag.v=t=clamp((e.clientX-rect.left)/rect.width);drag.moved=true;request()}
 e.currentTarget.setPointerCapture(e.pointerId)
 tick(.5)
}
function move(e){
 if(!drag||drag.id!==e.pointerId)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(!drag.moved&&max(abs(dx),abs(dy))<4)return
 drag.moved=true
 drag.axis??=abs(dx)>=abs(dy)?'x':'y'
 const delta=(drag.axis==='x'?dx:dy)/drag.span
 const prev=t
 t=clamp(drag.v+delta)
 if((prev<.72)!==(t<.72))tick(.6)
 request()
}
function finish(e){
 if(!drag||drag.id!==e.pointerId)return
 if(!drag.moved)glide(t>=.5?0:1)
 else glide(t>=.5?1:0,510)
 drag=null
}
for(let el of [$('sweep'),$('scrub')]){
 el.onpointerdown=start;el.onpointermove=move
 el.onlostpointercapture=el.onpointerup=el.onpointercancel=finish
}
$('sweep').onkeydown=e=>{
 if(['ArrowRight','ArrowDown','End'].includes(e.key))glide(1)
 if(['ArrowLeft','ArrowUp','Home'].includes(e.key))glide(0)
 if([' ','Enter'].includes(e.key)){e.preventDefault();glide(t>=.5?0:1)}
}
$('round').onclick=()=>glide(0)
$('flat').onclick=()=>glide(1)
$('why').onclick=$('bounds').onclick=()=>{ $('about').parentNode.showModal();$('about').parentNode.scrollTop=0 }
$('close').onclick=()=>$('about').parentNode.close()
function figures(){
 const a=PI/24
 let pieces=''
 for(let i=0;i<24;i++){
  let x=145+(i-11.5)*55*sin(a),y=i%2?32:87
  const dx=55*sin(a),dy=55*cos(a)*(i%2?1:-1)
  pieces+='<path d="M'+x+' '+y+'l'+(-dx)+' '+dy+'a55 55 0 0 '+(i%2?0:1)+' '+2*dx+' 0Z"/>'
 }
 $('drawing').innerHTML=pieces
}
let sb,failed=false
const setup=`
def floor_root(x):
    y = x
    while y*y > x:
        y = (y + x//y)//2
    return y

def enclose(count):
    # [lo,hi] / Q encloses cos(pi/k).
    Q = 10**24
    k, lo, hi = 2, 0, 0
    while k < count:
        lo = floor_root((Q + lo)*Q//2)
        hi = floor_root((Q + hi)*Q//2) + 1
        k *= 2
    a = floor_root(Q*Q - hi*hi)
    b = floor_root(Q*Q - lo*lo) + 1
    places = 3 if count <= 32 else 4 if count <= 128 else 5
    scale = 10**places
    lower = scale*count*a*lo//(Q*Q)
    upper = (scale*count*b + lo-1)//lo
    def decimal(z):
        s = str(z)
        return s[0]+'.'+s[1:]
    left = (count*a*scale + Q//2)//Q
    right = (count*b*scale + Q//2)//Q
    return [decimal(lower),decimal(upper),decimal(left) if left == right else None]
`
function show(low,high,length){
 base=length;request()
 $('low').textContent=low;$('high').textContent=high
}
async function measure(){
 const count=n
 show(...(n===8?['2.828','3.314']:failed?['2','4']:['…','…']))
 if(!sb)return
 try{
  const r=await sb.compute('enclose(count)',{vars:{count},onlyLatest:true})
  if(count===n&&r)show(...r)
 }catch{if(count===n)show('2','4')}
}
function resizeCount(next){
 n=next;slices=cut(n)
 $('count').textContent=n+' slices'
 $('less').disabled=n===8;$('more').disabled=n===512
 tick();request();measure()
}
$('less').onclick=()=>resizeCount(n/2)
$('less').disabled=true
$('more').onclick=()=>resizeCount(n*2)
new ResizeObserver(layout).observe($('stage'))
layout();figures();measure()
requestAnimationFrame(()=>{
 performance.mark('first picture')
 engine({sage:false,setup}).then(e=>{sb=e;measure()},()=>{failed=true;measure()})
})
