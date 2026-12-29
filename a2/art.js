const TAU = Math.PI * 2;
function random(seed) {
  return () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
}
function surface(w,h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c.getContext("2d");
}
function gradient(g,...colors) {
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function dot(c,x,y,r,fill) {
  c.fillStyle=fill;
  c.beginPath(); c.arc(x,y,r,0,TAU); c.fill();
}
function poly(points) {
  const p = new Path2D();
  for (const [x,y] of points) p.lineTo(x,y);
  p.closePath();return p;
}
function lead(c,p,width,ink){
  c.lineWidth=width;c.strokeStyle=ink;c.stroke(p);
}
function arch(c,x,y,u,v,a,b,color,width) {
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(u,v,a,b);
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function gold(c,x,y,u,v) {
  return gradient(c.createLinearGradient(x,y,u,v),"#965130","#fff3bf","#be7d41","#ffdc86","#a15536","#ffe9a4");
}

// four paints, each lighter to darker, and the clear glass
export const paints=[
  {label:"Amber",glass:["#fff0a8","#f6b02c","#b4560f"]},
  {label:"Teal",glass:["#a6f7ea","#17a99f","#0a5560"]},
  {label:"Rose",glass:["#ffc3d4","#e0406f","#7c1238"]},
  {label:"Blue",glass:["#a9c4ff","#3a62d8","#1a2a86"]}
];
const clear=["#e9f6ff8c","#a5cbe04d","#6f9dba48"];

export function sky(c,w,h,ox,oy) {
  const g=c.createRadialGradient(ox,oy,0,ox,oy,Math.max(w,h)*.64);
  c.fillStyle=gradient(g,"#26404a","#142935","#0c1827","#080f1b","#060c15");
  c.fillRect(0,0,w,h);
}

// Hammered glass, made once from warped ripples and a little grain.
let glass;
function texture(){
  if(glass)return glass;
  const w=400,h=640,c=surface(w,h),rand=random(33),img=c.createImageData(w,h),a=img.data;
  const sin=Math.sin,cos=Math.cos;
  for(let j=0,k=0;j<h;j++) for(let i=0;i<w;i++,k+=4){
    const x=i+.3*rand(),y=j+.3*rand();
    const u=x+7*sin(y*.1+x*.04)+16*sin(x*.027+y*.034);
    const v=y+12*cos(x*.064-y*.06)+8*sin(x*.04+y*.012);
    const f=sin(u*.18+v*.09)+.65*cos(u*.071-v*.26)+.38*sin(x*.66+y*.17+3*cos(v*.2));
    const shade=15*f + 34*sin(u*.048+v*.019) + 38*(rand()-.5)+70*Math.exp(-Math.abs(f)*14);
    a[k]=a[k+1]=a[k+2]=shade>0 ? 255 : 0;a[k+3]=Math.abs(shade)*.8;
  }
  c.putImageData(img,0,0);
  return glass=c.canvas;
}
let finish;
function inlay(outline){
  if(finish)return finish;
  const c=surface(400,720),p=poly(outline);
  c.setTransform(2,0,0,2,0,360);
  c.lineJoin=c.lineCap="round";
  c.drawImage(texture(),0,-175,200,320);
  lead(c,p,14,"#ffdf9430");lead(c,p,10,"#120d2380");
  return finish=c.canvas;
}
function gemstone(c,x,y,r,bright,base) {
  dot(c,x,y,r+1.6,"#130e15c0");
  dot(c,x,y,r+1.05,gradient(c.createLinearGradient(x,y-r,x,y+r),"#fff4c5","#ae6839","#ffe79a"));
  dot(c,x,y,r,gradient(c.createRadialGradient(x-r*.3,y-r*.42,0,x,y,r),"#ffffec",bright?"#ffdf7d":base,"#160f20"));
  dot(c,x-r*.3,y-r*.42,r*.25,"#fffce7");
}

export function body() {
  const c=surface(360,720);
  c.setTransform(3,0,0,3,180,360);
  const brass=gold(c,0,-47,0,84);
  c.lineCap="round";
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    arch(c,2,-46,6,-85,44,-111,"#170d13",2.7);
    arch(c,2,-46,6,-85,44,-111,"#f2cb86",1.1);
    gemstone(c,44,-111,2.2,false,"#ad4b26");
    c.restore();
  }
  const shell=new Path2D("M0 -47 C-18 -39 -9 17 -6 42 Q-4 71 0 84 Q4 71 6 42 C9 17 18 -39 0 -47Z");
  c.fillStyle=gradient(c.createLinearGradient(-8,0,8,0),"#100e1b","#423331","#140e1c","#080814");
  c.fill(shell);lead(c,shell,2.5,"#120f1c");lead(c,shell,1.25,brass);
  for(let i=0;i<9;i++){
    const y=5+i*7.5,w=7-i*.46;
    arch(c,-w,y,0,y+6,w,y,brass,.95);
  }
  gemstone(c,0,-22,5,false,"#008b87");
  return c.canvas;
}

// One wing. borders: "i j" -> segments [x,y,u,v]; have[i]: the paint of pane i or -1
export function wing(c,{outline,points,cells,borders,have,held,chosen,graph}) {
  const scale=c.canvas.width/200;
  c.setTransform(scale,0,0,scale,0,180*scale);
  c.clearRect(0,-180,200,360);
  c.lineJoin=c.lineCap="round";
  const rim=gold(c,48,-169,135,128),edge=poly(outline);
  lead(c,edge,6.4,"#0f0a14");
  c.save();c.clip(edge);
  c.fillStyle="#101c2ce0";c.fillRect(0,-180,200,360);
  cells.forEach((halves,i)=>{
    const [x,y]=points[i],color=paints[have[i]]?.glass??clear;
    c.fillStyle=c.strokeStyle=gradient(c.createLinearGradient(x-22,y-30,x+26,y+32),...color);
    const p=new Path2D();
    for(const half of halves)if(half.length>2)p.addPath(poly(half));
    c.fill(p);
    if(have[i]>=0){c.lineWidth=.8;c.stroke(p);} // hides the seam between the halves of one pane
    if(i===held||i===chosen){c.fillStyle="#fff3c22e";c.fill(p);}
  });
  c.drawImage(inlay(outline),0,-180,200,360);
  const web=new Path2D(),clash=new Path2D();
  for(const [key,parts] of borders){
    const [i,j]=key.split(" ").map(Number),into=have[i]>=0&&have[i]===have[j]?clash:web;
    for(const [x,y,u,v] of parts){into.moveTo(x,y);into.lineTo(u,v);}
  }
  lead(c,web,6,"#110b1e3b");lead(c,web,3.4,"#271220");lead(c,web,1.35,rim);
  lead(c,clash,13,"#ff2a1a3a");lead(c,clash,8,"#ff3c2890");lead(c,clash,4.6,"#fff");lead(c,clash,1.6,"#ff2414");
  c.restore();
  lead(c,edge,3.4,rim);
  if(graph){
    const web=new Path2D();
    for(const key of borders.keys()){
      const [i,j]=key.split(" ").map(Number);
      web.moveTo(...points[i]);web.lineTo(...points[j]);
    }
    c.save();lead(c,web,4.4,"#07101cd8");lead(c,web,2,"#ffffff");c.restore();
    points.forEach(([x,y],i)=>{
      dot(c,x,y,7.4,"#07101c");dot(c,x,y,6.2,"#fff");
      dot(c,x,y,5,paints[have[i]]?.glass[1]??"#33475a");
    });
    return;
  }
  points.forEach(([x,y],i)=>{
    if(i===held)dot(c,x,y,17,gradient(c.createRadialGradient(x,y,0,x,y,17),"#ffe97b","#ffe97b42","#ffe97b00"));
    gemstone(c,x,y,i===held?5.6:3.5,i===held,"#e8d9b0");
  });
}
export const layer=()=>surface(600,1080);
