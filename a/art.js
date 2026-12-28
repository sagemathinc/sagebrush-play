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
function aura(c,x,y,r,color) {
  dot(c,x,y,r,gradient(c.createRadialGradient(x,y,0,x,y,r),color,color+"42",color+"00"));
}
function star(c,x,y,r,color) {
  c.fillStyle=color;
  c.beginPath();c.moveTo(x,y-r);c.quadraticCurveTo(x,y,x+r*.65,y);c.quadraticCurveTo(x,y,x,y+r);
  c.quadraticCurveTo(x,y,x-r*.65,y);c.quadraticCurveTo(x,y,x,y-r);c.fill();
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

export function sky(c,w,h,ox,oy,size) {
  const r=random(909);
  const g=c.createRadialGradient(ox,oy,0,ox,oy,Math.max(w,h)*.64);
  c.fillStyle=gradient(g,"#26404a","#142935","#0c1827","#080f1b","#060c15");
  c.fillRect(0,0,w,h);
  c.save();
  for(let i=0;i<920;i++){
    const x=r()*w,y=r()*h;
    c.globalAlpha=r()*.60+.08;
    dot(c,x,y,r()**4*1.1+.2,i%2 ? "#ffdc98":"#e3faff");
  }
  c.translate(ox,oy);c.scale(size,size);
  c.globalAlpha=.3;
  for(const radius of [177,181]){
    c.beginPath();c.arc(0,0,radius,0,TAU);c.strokeStyle="#d4bb81";c.lineWidth=.55;c.stroke();
  }
  for(let i=0;i<120;i++){
    const a=i*TAU/120;
    dot(c,Math.sin(a)*173,Math.cos(a)*173,i%5?.4:1,"#e4b963");
  }
  c.globalAlpha=.76;
  for(const [x,y,z] of [[-106,-163,4],[70,-153,5],[-60,-114,3],[-158,136,6],[136,152,4],[169,-4,2],[0,-179,7],[0,179,7],[56,143,2],[-44,162,3]]){
    star(c,x,y,z,"#ffdb9a");
  }
  c.restore();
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
    a[k]=a[k+1]=a[k+2]=shade>0 ? 255 : 0;a[k+3]=Math.abs(shade)*.95;
  }
  c.putImageData(img,0,0);
  return glass=c.canvas;
}

let finish;
function inlay(frame){
  if(finish)return finish;
  const c=surface(400,720);
  c.setTransform(2,0,0,2,0,360);
  c.lineJoin=c.lineCap="round";
  c.drawImage(texture(),0,-175,200,320);
  for(const shape of frame){
    const p=poly(shape);
    lead(c,p,26,"#15102f66");lead(c,p,25,"#ffdf9468");lead(c,p,23,"#11153340");
    lead(c,p,12,"#ffde9940");lead(c,p,10,"#120d23b5");
  }
  return finish=c.canvas;
}

function gemstone(c,x,y,r,active,base="#137778") {
  dot(c,x,y,r+1.6,"#130e15c0");
  dot(c,x,y,r+1.05,gradient(c.createLinearGradient(x,y-r,x,y+r),"#fff4c5","#ae6839","#ffe79a"));
  dot(c,x,y,r,gradient(c.createRadialGradient(x-r*.3,y-r*.42,0,x,y,r),"#ffffec",active?"#ffdf7d":base,"#160f20"));
  dot(c,x-r*.3,y-r*.42,r*.25,"#fffce7");
}

function body(c) {
  const brass=gold(c,0,-47,0,84);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    arch(c,2,-46,6,-85,44,-111,"#170d13",2.7);
    arch(c,2,-46,6,-85,44,-111,"#f2cb86",1.1);
    arch(c,32,-101,37,-107,44,-111,"#ffdb90",2);
    gemstone(c,44,-111,2.2,false,"#ad4b26");
    c.restore();
  }
  const shell=new Path2D("M0 -47 C-18 -39 -9 17 -6 42 Q-4 71 0 84 Q4 71 6 42 C9 17 18 -39 0 -47Z");
  c.fillStyle=gradient(c.createLinearGradient(-8,0,8,0),"#100e1b","#423331","#140e1c","#080814");
  c.fill(shell);lead(c,shell,2.5,"#120f1c");lead(c,shell,1.25,brass);
  for(let i=0;i<9;i++){
    const y=5+i*7.5,w=7-i*.46;
    arch(c,-w,y,0,y+6,w,y,brass,.95);
    dot(c,0,y+5,1,"#bd8745");
  }
  gemstone(c,0,-46,5,false,"#742e29");
  gemstone(c,0,-22,7,false,"#008b87");
  star(c,0,-5,5,"#ffe09d");
  star(c,0,-35,4,"#ffe09d");
}

export function wing(frame,points,palette,sel,result,paint) {
  const c=paint, scale=c.canvas.width/200;
  c.setTransform(scale,0,0,scale,0,180*scale);
  c.clearRect(0,-180,200,360);
  c.lineJoin=c.lineCap="round";
  const rim = gold(c,48,-169,135,128);
  const outline=new Path2D();
  for(const shape of frame) outline.addPath(poly(shape));
  const plumage=new Path2D("M92 106 Q111 141 104 163 Q128 144 122 91Z");
  c.fillStyle=palette[0][1];c.fill(plumage);lead(c,plumage,3,"#1c1120");lead(c,plumage,1.4,rim);
  arch(c,112,105,118,131,106,159,rim,.85);
  gemstone(c,111,142,3,false,palette[4][1]);
  lead(c,outline,6,"#0f0a14");lead(c,outline,4,rim);
  c.fillStyle="#231524";c.fill(outline);
  c.save();c.clip(outline);
  const web=new Path2D();
  let selected=new Path2D();
  result.cells.forEach((parts,i)=>{
    const [x,y,index]=points[i],color=palette[index];
    const shine=gradient(c.createLinearGradient(x-18,y-26,x+24,y+28),color[0],color[1],color[2]);
    for(const piece of parts) {
      if(piece.length<3)continue;
      const p=poly(piece);
      c.fillStyle=shine;c.fill(p);
      if(i===sel)selected.addPath(p);
      web.addPath(p);
    }
  });
  c.drawImage(inlay(frame),0,-180,200,360);
  lead(c,web,7,"#110b1e3b");lead(c,web,3.6,"#271220");lead(c,web,1.35,rim);
  c.translate(-.45,-.4);lead(c,web,.42,"#fff4c699");c.translate(.45,.4);
  c.fillStyle="#ffe78d36";c.fill(selected);
  lead(c,selected,2.2,"#fff7c6");
  c.restore();
  for(const [x,y] of [...frame[0],...frame[1]]) dot(c,x,y,1.55,"#ffe2a2");
  points.forEach(([x,y,k],i)=>{
    if(i===sel) return;
    gemstone(c,x,y,2.7,false,palette[k][2]);
  });
  const [x,y]=points[sel];
  aura(c,x,y,21,"#ffe97b");
  gemstone(c,x,y,5.7,true);
  star(c,x,y,9,"#fff8d6");
}

export function layers(){
  const paint=surface(400,720);
  const thorax=surface(300,600);thorax.setTransform(2.5,0,0,2.5,150,300);body(thorax);
  return {paint,mirror:surface(400,720),body:thorax.canvas};
}
