import {engine} from "../engine.js";
import {setup,preview} from "./cells.js";
import {sky,wing,layers} from "./art.js";

const frame=[
  [[7,-43],[30,-72],[67,-107],[115,-140],[154,-159],[176,-164],[182,-159],[181,-130],[172,-74],[155,-35],[134,-12],[100,0],[44,10],[6,12]],
  [[7,18],[90,9],[122,11],[146,18],[153,36],[150,60],[134,87],[110,111],[86,125],[64,123],[45,111],[27,92],[17,72],[7,26]]
];
const initial=[
  [34,-29,1],[56,-73,2],[99,-99,3],[136,-128,4],[163,-142,0],
  [153,-95,1],[121,-64,0],[77,-34,4],[147,-42,2],[105,-20,3],
  [35,35,0],[72,27,2],[118,29,1],[129,62,3],[89,71,4],[80,106,0],[49,76,1]
];
const themes=[
  ["Lagoon","709ab6 2b4f7b 1a193c","68eeec 148aa0 132f5d","fffabb 45d2b9 167781","fff3af f2a233 a83419","ffb66c ff6032 7e1c33"],
  ["Ember","ac5b3b 682239 24152e","ffb247 e55224 660f29","fff3c2 feb63f c93a19","fff7e4 ffe3a1 c86824","ff9067 e42438 8a1022"],
  ["Orchid","8176d0 544294 221836","ffb4e5 e9499b 6b155c","ffe1dd d895ee 7928ae","effaff 65dbff 3463bf","ffdc94 ff855a b72685"],
  ["Lunar","6096c3 173d80 0b183c","94cfff 3f77e5 1b2676","fcfefe 84e8f3 2769bd","fffceb eee7c8 629dbf","cbf1ff 78a6ff 4535a7"],
  ["Grove","8aa263 246354 102b32","a8dfa5 389d69 144b50","ffffa6 b2db6a 2d9154","fff1c3 f4c89b b65730","ffe892 ff8c30 b53f16"]
].map(([name,...colors])=>({name,palette:colors.map(s=>s.split(" ").map(x=>"#"+x))}));
const $=id=>document.getElementById(id);
const canvas=$("night"), wings=$("wings");
canvas.removeAttribute("aria-hidden");
canvas.setAttribute("aria-label","Butterfly. Drag the nearest jewel to move its pane and its twin.");
const bg=canvas.getContext("2d",{alpha:false}), parts=layers();
wings.prepend(parts.mirror.canvas,parts.paint.canvas);
parts.body.id="thorax";
wings.after(parts.body);
const lights=[...wings.querySelectorAll(".glint")];
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
let sound=true, audio;
function clink(strength=1){
  if(!sound||!window.AudioContext)return;
  audio??=new AudioContext();
  if(audio.state!=="running")audio.resume().catch(()=>{});
  const t=audio.currentTime;
  for(const [f,d,vol] of [[942,.28,.046],[2213,.15,.025],[3911,.06,.009]]){
    const src=audio.createOscillator(), gain=audio.createGain();
    src.frequency.value=f*(.97+Math.random()*.06);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(vol*strength,t+.003);
    gain.gain.exponentialRampToValueAtTime(.00001,t+d);
    src.connect(gain).connect(audio.destination);src.start(t);src.stop(t+d);
  }
}
$("right").onclick=()=>{
  sound=!sound;
  $("right").setAttribute("aria-pressed",sound);
  clink();
};

let palette=themes[0].palette,points=initial.map(p=>p.slice()),selected=7;
let sb, result, drag, interacted=false, serial=0, dirty=true, failed=false, pending=false;
function pulse(){
  if(reduced.matches)return;
  for(const l of lights) l.animate([
    {boxShadow:"0 0 0 2px #fff5ce",opacity:1},
    {boxShadow:"0 0 1px 22px #ffeba000",opacity:0}
  ],{duration:460,easing:"ease-out"});
}
const state={};
function resize(){
  drag=null;wings.style.animationPlayState="running";
  const ratio=Math.min(devicePixelRatio,2);
  canvas.width=innerWidth*ratio;canvas.height=innerHeight*ratio;
  bg.setTransform(ratio,0,0,ratio,0,0);
  const box=document.querySelector("main").getBoundingClientRect();
  const landscape=matchMedia("(orientation:landscape)").matches;
  const w=box.width*(landscape? .574:1), h=box.height*(landscape?1:.53);
  Object.assign(state,{w:innerWidth,h:innerHeight,x:box.left+w*.5,y:box.top+box.height*(landscape?.5:.485),s:Math.min(w/390,h/374)});
  const {s,x,y}=state;
  for(const [layer,w,h] of [[wings,400,360],[parts.body,120,240]]){
    Object.assign(layer.style,{left:(x-w*s/2)+"px",top:(y-h*s/2)+"px",width:w*s+"px",height:h*s+"px"});
  }
  sky(bg,innerWidth,innerHeight,state.x,state.y,state.s);
  dirty=true;
}
function readout(){
  if(!interacted)return;
  $("read").classList.remove("idle");
  $("value").textContent="≈ "+(result.hundredths/100).toFixed(2)+"%";
  const label=result.fraction&&!drag?"of the wings  ·  tap for exact":"of the wings";
  if($("label").textContent!==label)$("label").textContent=label;
  if(result.fraction) [...$("fraction").children].forEach((n,i)=>n.textContent=result.fraction[i]);
}
function showDetail(open){
  $("detail").hidden=!open;
  $("read").setAttribute("aria-expanded",open);
}
$("close").onclick=()=>showDetail(false);
$("read").onclick=()=>{
  if(drag||pending)return;
  interacted=true;
  readout();showDetail(Boolean(result.fraction));
};
function recalc(){
  const ticket=++serial;
  pending=true;
  const seeds=points.map(([x,y])=>[x,y]);
  if(!sb || failed || !drag){
    pending=false;result=preview(frame,seeds,selected);dirty=true;readout();
  }
  if(!sb||failed)return;
  sb.compute("mosaic(frame,pts,j)",{vars:{frame,pts:seeds,j:selected},onlyLatest:true}).then(answer=>{
    if(!answer || ticket!==serial)return;
    pending=false;result=answer;dirty=true;readout();
  }).catch(err=>{
    failed=true;console.warn(err.message);recalc();
  });
}
for(const [i,t] of themes.entries()){
  const b=document.createElement("button");
  b.className="swatch";b.setAttribute("aria-label",t.name);b.setAttribute("aria-pressed",i===0);
  b.style.setProperty("--a",t.palette[1][1]);
  b.style.setProperty("--b",t.palette[4][1]);
  b.style.setProperty("--c",t.palette[2][1]);
  b.appendChild(document.createElement("i"));
  b.onclick=()=>{
    palette=t.palette;
    for(const item of $("soundbar").children)item.setAttribute("aria-pressed",item===b);
    dirty=true;pulse();clink(.65);
  };
  $("soundbar").append(b);
}
$("left").onclick=()=>{
  drag=null;wings.style.animationPlayState="running";selected=7;points=initial.map(p=>p.slice());showDetail(false);
  pulse();clink();recalc();
};
function at(e) {
  const x=Math.abs(e.clientX-state.x)/(drag?.scale ?? wings.getBoundingClientRect().width/400);
  return [x,(e.clientY-state.y)/state.s];
}
const dist=(x,y,p)=>(x-p[0])**2+(y-p[1])**2;
// Intersect each integer scan line with both inset convex outlines. On
// pointer down subtract disks around the other jewels, leaving legal spans.
function inset(shape){
  const rows=[];
  for(let y=-164;y<=125;y++){
    let lo=19, hi=182, q=shape.at(-1);
    for(const p of shape){
      const dx=p[0]-q[0],dy=p[1]-q[1];
      const z=dx*(y-q[1])+q[0]*dy-7*Math.hypot(dx,dy);
      if(dy>0)hi=Math.min(hi,Math.floor(z/dy));
      else if(dy<0)lo=Math.max(lo,Math.ceil(z/dy));
      else if(z<0){hi=-1;break;}
      q=p;
    }
    if(hi>=lo)rows.push([lo,hi,y]);
  }
  return rows;
}
const rows=frame.flatMap(inset);
function freeSpans(){
  const free=[];
  for(const [lo,hi,y] of rows){
    let spans=[[lo,hi]];
    for(let i=0;i<points.length;i++){
      const [x,v]=points[i];
      if(i===selected||Math.abs(y-v)>=15)continue;
      const r=Math.ceil(Math.sqrt(225-(y-v)**2));
      const next=[];
      for(const [a,b] of spans){
        if(a<=x-r)next.push([a,Math.min(x-r,b)]);
        if(b>=x+r)next.push([Math.max(x+r,a),b]);
      }
      spans=next;
    }
    for(const [a,b] of spans)free.push([a,b,y]);
  }
  return free;
}
function position(x,y){
  const u=Math.round(x);
  let best=Infinity,X,Y;
  for(const [a,b,v] of drag.spans){
    const w=Math.max(a,Math.min(b,u));
    const d=(w-x)**2+(v-y)**2;
    if(d<best){best=d;X=w;Y=v;}
  }
  if(points[selected][0]===X&&points[selected][1]===Y)return;
  points[selected][0]=X;points[selected][1]=Y;
  recalc();
}
canvas.onpointerdown=e=>{
  if(drag)return;
  showDetail(false);
  canvas.setPointerCapture(e.pointerId);
  wings.style.animationPlayState="paused";
  const [x,y]=at(e);
  selected=points.reduce((a,p,i)=>dist(x,y,p)<dist(x,y,points[a])?i:a,0);
  const [u,v]=points[selected];
  drag={id:e.pointerId,dx:u-x,dy:v-y,spans:freeSpans(),scale:wings.getBoundingClientRect().width/400};
  interacted=true;pulse();clink();
  recalc();
};
canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  const [x,y]=at(e);
  position(x+drag.dx,y+drag.dy);
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(drag?.id!==e.pointerId)return;
  drag=null;wings.style.animationPlayState="running";if(!pending)readout();pulse();clink(.35);
};
function draw(){
  // When a worker call misses the display deadline, preview this frame.
  if(pending){
    result=preview(frame,points,selected);
    readout();dirty=true;pending=false;
  }
  const density=drag?1:2;
  if(parts.paint.canvas.width!==200*density){
    for(const layer of [parts.paint,parts.mirror]){
      layer.canvas.width=200*density;
      layer.canvas.height=360*density;
    }
    dirty=true;
  }
  if(dirty){
    wing(frame,points,palette,selected,result,parts.paint);
    parts.mirror.globalCompositeOperation="copy";
    parts.mirror.drawImage(parts.paint.canvas,0,0);
    const [x,y]=points[selected];
    lights.forEach((l,i)=>{
      l.style.left=(200+(i?x:-x))/4+"%";
      l.style.top=(180+y)/3.6+"%";
    });
    dirty=false;
  }
  requestAnimationFrame(draw);
}
addEventListener("resize",resize);
resize();recalc();draw(performance.now());
requestAnimationFrame(()=>{
  performance.mark("first picture");
  engine({sage:false,setup}).then(e=>{sb=e;recalc();},err=>{console.warn(err.message);failed=true;});
});
