const {PI,sin,cos}=Math
let seed
const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
function gradient(g,...colors){
 colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s))
 return g
}
function spot(c,x,y,a,b,t,color){
 c.beginPath();c.ellipse(x,y,a,b,t,0,2*PI);c.fillStyle=color;c.fill()
}
const R=420
export function paper(w,h){
 const d=document.createElement('canvas'); d.width=w;d.height=h;return d
}
function puddle(c,x,y,z,phase,color,bump){
 c.beginPath()
 for(let j=0;j<=256;j++){
  const t=j*2*PI/256,r=z+bump*(sin(t*9+phase)+sin(t*17)+.6*sin(t*39)+.3*sin(t*97))
  c.lineTo(x+r*cos(t),y+r*sin(t))
 }
 c.fillStyle=color;c.fill()
}

// Pigment, pith, membranes and translucent sacs, in that order.
function paint(){
 seed=747
 const d=paper(2*R,2*R), ground=d.getContext('2d',{willReadFrequently:true})
 let c=ground
 c.translate(R,R)
 spot(c,0,0,R,R,0,gradient(c.createRadialGradient(-85,-32,280,0,0,R),'#ffbf18','#ff8c01','#f57000'))
 for(let j=0;j<750;j++){
  let t=rnd()*2*PI,r=R-rnd()*28
  spot(c,r*sin(t),r*cos(t),.4+rnd()*2,.5+rnd()*2,t,rnd()<.6?'#fff99c87':'#bb3b0045')
 }
 puddle(c,0,0,401,.8,gradient(c.createLinearGradient(-320,-320,340,320),'#ffdf83','#fff4c6','#ffcd5a'),1.4)
 puddle(c,0,0,394,0,'#fff0bd',2)
 for(let j=0;j<370;j++){
  let t=rnd()*2*PI,r=R-19-rnd()*37
  spot(c,r*sin(t),r*cos(t),.5+rnd()*3,.5+rnd()*1.8,t,rnd()<.5?'#fffce5b5':'#faac2233')
 }
 const motifs=[]
 for(let i=0;i<8;i++){
  c.save()
  c.rotate((i+.5)*PI/4)
  if (i<2){
  const pulp=paper(300,390)
  c=pulp.getContext("2d",{willReadFrequently:true})
  c.translate(150,390)
  const edge=new Path2D()
  edge.moveTo(0,-28)
  edge.bezierCurveTo(-22,-29,-126,-312,-134,-335)
  edge.quadraticCurveTo(-141,-354,-119,-360)
  edge.bezierCurveTo(-47,-384,54,-384,120,-360)
  edge.quadraticCurveTo(141,-355,131,-326)
  edge.bezierCurveTo(95,-251,23,-28,0,-28)
  edge.closePath()
  c.fillStyle=gradient(c.createRadialGradient(0,0,30,0,0,380),'#ffd05c','#ff9121',i%2?'#ff7116':'#ff8316','#f9640b','#ffb323')
  c.fill(edge)
  for(let j=0;j<50;j++){
   c.save()
   c.rotate((rnd()-.5)*.8)
   c.strokeStyle=j%2?'#ffc75b45':'#f3311015';c.lineWidth=rnd()*5
   c.beginPath();c.moveTo(0,-70);c.quadraticCurveTo(rnd()*40-20,-180,0,-374);c.stroke()
   c.restore()
  }
  // Each juice vesicle has a darker lower rim and a fine glint on the skin.
  for(let j=0;j<300;j++){
   c.save()
   const y=Math.sqrt(rnd())*352+24
   c.rotate((rnd()-.5)*.77);c.translate(0,-y);c.rotate((rnd()-.5)*.51)
   const w=3+rnd()*8,h=(8+rnd()*20)*(y<110?.6:1)
   c.beginPath();c.moveTo(0,-h)
   c.bezierCurveTo(-1.25*w,-h,-w,h*.65,0,h)
   c.bezierCurveTo(.55*w,h*.8,1.43*w,-h,0,-h)
   c.fillStyle=['#fe641c9f','#ffac1787','#ffd038b5','#f7500c63','#ff8e05b2','#ff842aab'][Math.floor(rnd()*6)]
   c.fill()
   c.lineWidth=.85+rnd()*1.1;c.strokeStyle='#ffdb7863';c.stroke()
   if(rnd()<.68){
    c.beginPath();c.moveTo(-w*.4,-h*.77);c.quadraticCurveTo(-w*.93,-h*.35,-w*.4,h*.37)
    c.lineWidth=1+rnd()*2;c.strokeStyle=rnd()<.22?'#ffffc6d6':'#ffd771a0';c.stroke()
   }
   if(rnd()<.18)spot(c,-w*.2,-h*.67,1.8,2.6,0,'#ffffdbb3')
   c.restore()
  }
  c.globalCompositeOperation='destination-in';c.fillStyle='#fff';c.fill(edge)
  c.strokeStyle='#ffcd68';c.lineWidth=4;c.globalCompositeOperation='source-over';c.stroke(edge)
  motifs.push(pulp);c=ground
  }
  c.drawImage(motifs[i%2],-150,-390)
  if(i===1||i===4||i===7){
   c.rotate(i===4?-.17:.13)
   c.translate(0,-(i===1?104:142));c.rotate(.22)
   spot(c,0,0,12,25,0,'#d5420099')
   c.beginPath();c.moveTo(0,-22);c.bezierCurveTo(-21,-10,-7,21,0,23);c.bezierCurveTo(6,20,17,-23,0,-22)
   c.fillStyle=gradient(c.createLinearGradient(-10,0,9,0),'#ffdb80','#fffbec','#ffec9d');c.fill()
  }
  c.restore()
 }
 puddle(c,0,0,24,.6,'#fff8db',2.4)
 puddle(c,0,0,13,.6,'#ffd992',1.2)
 return d
}
let orange
export function cut(n){
 orange??=paint()
 const alpha=PI/n
 const w=Math.ceil(R*sin(alpha))+2
 return Array.from({length:n},(_,i)=>{
  const d=paper(2*w,R+2),c=d.getContext('2d')
  c.translate(w,R+1)
  c.beginPath();c.moveTo(0,0);c.arc(0,0,R,-PI/2-alpha,-PI/2+alpha);c.closePath();c.clip()
  c.rotate(PI/2-(2*i+1)*alpha)
  c.drawImage(orange,-R,-R)
  return d
 })
}
function leaf(c,x,y,w,h,t){
 c.save();c.translate(x,y);c.rotate(t);c.scale(w/150,h/80)
 const shell=new Path2D('M0 0 Q18 -41 66 -39 C105 -37 127 -9 152 -6 C125 7 101 38 58 35 Q14 32 0 0')
 c.fillStyle=gradient(c.createLinearGradient(0,0,136,-20),'#073520','#0b5131','#286d37','#80a338')
 c.fill(shell);c.shadowColor="transparent";c.shadowBlur=0;c.clip(shell)
 const half=new Path2D('M0 0 Q55 -19 152 -6 L150 40 H0Z')
 c.fillStyle=gradient(c.createLinearGradient(6,2,149,23),'#062a1c','#103f27','#26723c');c.fill(half)
 for(let i=0;i<11;i++){
  const a=i*12+5
  for(let k of [-1,1]){
   c.beginPath();c.moveTo(a,-.24*a+.00135*a*a);c.quadraticCurveTo(a+23,-8+k*10,a+43,k*40)
   c.lineWidth=.6;c.strokeStyle='#d0e17063';c.stroke()
  }
 }
 for(let j=0;j<35;j++){
  spot(c,150*rnd(),80*rnd()-40,rnd()*2,rnd()*.75,-.3,rnd()>.5?'#cbeb811f':'#02251424')
 }
 c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(54,-19,152,-6)
 c.strokeStyle='#afbd4d';c.lineWidth=1.5;c.stroke();c.restore()
}
function bloom(c,x,y,s){
 c.save();c.translate(x,y);c.scale(s,s)
 for(let i=0;i<5;i++){
  c.rotate(PI*.4)
  c.fillStyle=gradient(c.createLinearGradient(0,0,0,-34),'#e89a29','#fff7d4','#fffefa')
  c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-30,-38,14,-51,7,-18);c.quadraticCurveTo(5,-7,0,0);c.fill()
 }
 spot(c,0,0,7,7,0,'#ef7427')
 for(let i=0;i<18;i++){
  c.rotate(2.4)
  spot(c,0,6+rnd()*5,1.9,2.3,0,i%2?'#ffab12':'#ffd12b')
 }
 c.restore()
}
export function decorate(canvas,w,h,r,dpr){
 seed=9382
 canvas.width=w*dpr;canvas.height=h*dpr
 const c=canvas.getContext('2d',{willReadFrequently:true})
 c.translate(w*dpr/2,h*dpr/2);c.scale(r*dpr/150,r*dpr/150)

 leaf(c,59,-107,108,57,-.88);leaf(c,84,-106,102,53,-.15)
 leaf(c,-78,106,97,49,2.78)
 bloom(c,-129,110,.79)

 for(let [x,y,s] of [[-128,-108,4],[-141,-92,2],[-119,-114,1.6],[137,88,4],[159,78,2.2],[143,65,2]]){
  spot(c,x,y,s,s,0,'#ffaf27');spot(c,x-s*.34,y-s*.3,s*.37,s*.22,-.8,'#fff8d6')
 }
}
