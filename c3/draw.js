// The graph is to scale in the plane of the page; the depth of the slices is only drawn, slanting up to the right.
const {PI,sin,cos,exp,sqrt,abs,min,max,ceil}=Math
// f, the units of a and b (so many to the unit of x), range of a and b, window, ticks
export const FUNCTIONS=[
 {f:sin,unit:PI/12,from:0,to:24,x:[0,2*PI],y:[-1.12,1.18],xs:[[PI/2,'π/2'],[PI,'π'],[3*PI/2,'3π/2'],[2*PI,'2π']],ys:[[1,'1'],[-1,'−1']],start:[0,12]},
 {f:x=>x*x,unit:.1,from:-20,to:20,x:[-2.05,2.05],y:[0,4.25],xs:[[-2,'−2'],[-1,'−1'],[1,'1'],[2,'2']],ys:[[1,'1'],[2,'2'],[3,'3'],[4,'4']],start:[-5,20]},
 {f:x=>1/x,unit:.1,from:3,to:40,x:[0,4.05],y:[0,3.5],xs:[[1,'1'],[2,'2'],[3,'3'],[4,'4']],ys:[[1,'1'],[2,'2'],[3,'3']],start:[5,30]},
 {f:x=>exp(-x*x),unit:.1,from:-25,to:25,x:[-2.55,2.55],y:[0,1.12],xs:[[-2,'−2'],[-1,'−1'],[1,'1'],[2,'2']],ys:[[1,'1']],top:1,start:[-10,15]},
 {f:x=>sqrt(max(0,1-x*x)),unit:.05,from:-20,to:20,x:[-1.04,1.04],y:[0,1.1],xs:[[-1,'−1'],[1,'1']],ys:[[1,'1']],top:1,round:true,start:[-20,20]}
]
const INK='#134e39', ERROR='#f4590e'
const GREEN={front:['#7cc08c99','#3f8f5b99'],top:'#b9e0b4d0',side:'#2f7048c0'}
const BLUE={front:['#5b9fc299','#8cc4d899'],top:'#a7d3e2b0',side:'#2c6684c0'}

export function graph(canvas){
 const c=canvas.getContext('2d')
 let width=1,height=1,ratio=1,which=FUNCTIONS[0]
 const LEFT=30,RIGHT=38,TOP=26,BOTTOM=93
 let DEEP=[11,-8]
 const X=x=>x===null?width:LEFT+(x-which.x[0])/(which.x[1]-which.x[0])*(width-LEFT-RIGHT)
 // the half circle is round if there is room
 const Y=y=>{
  const across=(width-LEFT-RIGHT)/(which.x[1]-which.x[0]),up=(height-BOTTOM-TOP)/(which.y[1]-which.y[0])
  return height-BOTTOM-(y-which.y[0])*(which.round?min(across,up):up)
 }
 const back=x=>which.x[0]+(x-LEFT)/(width-LEFT-RIGHT)*(which.x[1]-which.x[0])
 function polygon(points,fill,stroke){
  c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y));c.closePath()
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.stroke()}
 }
 function line(points,color,w,dash=[]){
  c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y))
  c.strokeStyle=color;c.lineWidth=w;c.setLineDash(dash);c.stroke();c.setLineDash([])
 }
 function curve(x0,x1,steps){
  const out=[]
  for(let i=0;i<=steps;i++){const x=x0+(x1-x0)*i/steps,y=which.f(x);out.push([X(x),max(Y(y),-40)])}
  return out
 }
 function tops(rule,n,a,b){
  const h=(b-a)/n,f=which.f
  return Array.from({length:n},(_,i)=>{
   const u=a+i*h,v=u+h
   if(rule===0)return [u,v,f(u),f(u)]
   if(rule===1)return [u,v,f(u+h/2),f(u+h/2)]
   return [u,v,f(u),f(v)]
  })
 }
 // stand: how far slice number i has risen, from 0 to 1
 function draw(rule,n,a,b,knobs,stand,settled){
  c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,width,height)
  c.lineJoin='round'
  const floor=Y(0),slices=tops(rule,n,a,b),thin=(X(b)-X(a))/n
  polygon([[X(a),floor],[X(b),floor],[X(b)+DEEP[0],floor+DEEP[1]],[X(a)+DEEP[0],floor+DEEP[1]]],'#134e3918')
  c.lineWidth=thin>9?1.2:thin>4?.7:0
  const edge=thin>4?'#f6fff0':null
  slices.forEach(([u,v,p,q],i)=>{
   const up=stand(i);if(up<=0)return
   const lean=cos(up*PI/2),high=sin(up*PI/2)
   const at=(x,y,deep)=>{const t=(floor-Y(y))*high,z=abs(floor-Y(y))*lean/20+deep*high;return [X(x)+DEEP[0]*z,floor-t+DEEP[1]*z]}
   // a trapezoid that crosses the axis is two triangles
   const cut=p*q<0?u+(v-u)*p/(p-q):null
   for(const [x0,x1,y0,y1] of cut===null?[[u,v,p,q]]:[[u,cut,p,0],[cut,v,0,q]]){
    const look=y0+y1>=0?GREEN:BLUE
    const shade=c.createLinearGradient(0,floor,0,Y(look===GREEN?which.y[1]:which.y[0]))
    shade.addColorStop(0,look.front[1]);shade.addColorStop(1,look.front[0])
    polygon([at(x1,0,0),at(x1,y1,0),at(x1,y1,1),at(x1,0,1)],look.side,edge)
    if(look===GREEN)polygon([at(x0,y0,0),at(x1,y1,0),at(x1,y1,1),at(x0,y0,1)],look.top,edge)
    else polygon([at(x0,0,0),at(x1,0,0),at(x1,0,1),at(x0,0,1)],look.top,edge)
    polygon([at(x0,0,0),at(x1,0,0),at(x1,y1,0),at(x0,y0,0)],shade,edge)
   }
  })
  if(settled>0){
   c.globalAlpha=settled
   for(const [u,v,p,q] of slices){
    const wide=X(v)-X(u)
    polygon([...curve(u,v,min(60,max(2,ceil(wide/2)))),[X(v),Y(q)],[X(u),Y(p)]],ERROR+'c0')
   }
   c.globalAlpha=1
  }
  // the axes, over the slices
  line([[X(which.x[0])-6,floor],[width-10,floor]],INK,1.6)
  const zero=X(max(0,which.x[0]))
  line([[zero,height-BOTTOM+(which.y[0]<0?4:0)],[zero,8]],INK,1.6)
  polygon([[width-4,floor],[width-13,floor-4],[width-13,floor+4]],INK);polygon([[zero,2],[zero-4,11],[zero+4,11]],INK)
  c.fillStyle=INK;c.font='16px Georgia, "Times New Roman", serif';c.textAlign='center';c.textBaseline='top'
  for(const [x,text] of which.xs){line([[X(x),floor-4],[X(x),floor+4]],INK,1.4);written(text,X(x)+(text==='2π'?9:0),floor+7)}
  c.textAlign='right';c.textBaseline='middle'
  for(const [y,text] of which.ys){line([[zero-4,Y(y)],[zero+4,Y(y)]],INK,1.4);written(text,zero-8,Y(y)-(y===which.top?14:0))}
  const [w0,w1]=which.x,first=which===FUNCTIONS[2]?1/which.y[1]:max(w0,which.from*which.unit),last=min(w1,which.to*which.unit)
  line(curve(first,last,240),'#fff8e8',6);line(curve(first,last,240),'#0c3626',3)
  if(n<=32&&settled>0){
   c.globalAlpha=settled
   const h=(b-a)/n
   for(let i=rule===1?.5:0;i<(rule===2?n+1:n);i++){
    c.beginPath();c.arc(X(a+i*h),Y(which.f(a+i*h)),n>16?2.6:4,0,2*PI);c.fillStyle='#fff8e8';c.fill();c.strokeStyle='#0c3626';c.lineWidth=1.8;c.stroke()
   }
   c.globalAlpha=1
  }
  // from the curve to the axis, and below the tick's label down to the knob
  ;[a,b].forEach((x,i)=>{
   const y=Y(which.f(x)),red='#b23a08',down=max(floor+27,y)
   line([[X(x),y],[X(x),floor]],red,2,[5,4])
   line([[X(x),down],[X(x),max(down,height-78)],[knobs[i],height-58]],red,2,[5,4])
  })
 }
 function written(text,x,y){
  c.strokeStyle='#fff6de';c.lineWidth=5;c.strokeText(text,x,y);c.fillStyle=INK;c.fillText(text,x,y)
 }
 return {draw,X,back,choose(k){which=FUNCTIONS[k]},resize(w,h){
  width=w;height=h;DEEP=[11,-8].map(d=>d*min(1,h/330));ratio=min(devicePixelRatio,3);canvas.width=w*ratio;canvas.height=h*ratio
 }}
}
