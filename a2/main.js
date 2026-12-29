import {engine} from "../engine.js";
import {setup,picture,inOnePiece,clearToSee,frame,outline,fore,hind} from "./map.js";
import {sky,wing,layer,body,paints} from "./art.js";

const initial=[
  [29,-33],[55,-66],[101,-102],[138,-121],[140,-80],[96,-61],[68,-21],[108,-22],
  [35,22],[77,53],[124,58],[87,94],[38,63]
];
const $=id=>document.getElementById(id);
const copy=ps=>ps.map(p=>p.slice()), count=n=>String(n).replace(/\B(?=(\d{3})+$)/g,",");
const wings=$("wings"),night=$("night"),sheet=layer(),mirror=layer(),middle=body();
mirror.canvas.className="mirror wing";sheet.canvas.className="wing";middle.className="body";
wings.append(mirror.canvas,sheet.canvas,middle);
mirror.canvas.style.left="0";

let points=copy(initial),have=points.map(()=>-1),past=[];
let sb,failed=false,finished=false,serial=0,facts=null,view=picture(points);
let paint=0,graph=false,held=-1,chosen=-1,press=null,dirty=true,scale=1;

// ---- what is said
// MathML from fixed text and whole numbers. Each term is a formula of its own, so that lines can break between them.
function html(el,s){el.innerHTML=s;} // the only place where text becomes HTML
function num(v){ // every number that goes into it: digits and nothing else
  const s=String(v);
  if(!/^-?\d+(\.\d+)?$/.test(s))throw new Error("not a number");
  return s;
}
function setFormula(el,terms){html(el,terms.map(t=>`<math>${t}</math>`).join(" "));}
function polynomial(p){
  const terms=[`<mi>P</mi><mo stretchy="false" lspace="0" rspace="0">(</mo><mi>G</mi><mo>,</mo><mi>k</mi><mo stretchy="false" lspace="0" rspace="0">)</mo><mo>=</mo>`];
  for(let n=p.length-1;n>0;n--){
    const c=BigInt(p[n]),size=c<0n?-c:c;
    if(!size)continue;
    const sign=c<0n?`<mo form="infix" lspace="0" rspace="0.22em">−</mo>`:terms.length>1?`<mo form="infix" lspace="0" rspace="0.22em">+</mo>`:"";
    terms.push(sign+(size===1n?"":`<mn>${num(size)}</mn>`)+(n>1?`<msup><mi>k</mi><mn>${num(n)}</mn></msup>`:"<mi>k</mi>"));
  }
  setFormula($("polynomial"),terms);
}
function say(){
  if(!facts)return;
  const {borders,clashes,ways,four,three}=facts,painted=have.filter(c=>c>=0).length;
  $("panes").textContent=points.length;
  $("borders").textContent=borders.length;
  $("clashes").textContent=clashes.length;
  $("clash-word").textContent=clashes.length===1?"clash":"clashes";
  $("number").textContent=count(ways);
  $("four").textContent=count(four);
  $("three").textContent=count(three);
  const clash=clashes.length>0,full=painted===points.length;
  document.body.className=(clash?"clash":ways===0?"stuck":full?"done":"")+(three>0?" three":"");
  $("meaning").textContent=clash?"ways to finish: two neighbours match":ways===0?"ways to finish from here: undo":
    full?"way to finish: this one. Done":(ways===1?"way":"ways")+(painted?" to finish with 4 colours":" to paint it with 4 colours");
  if(full&&!clash)finished=true;
  $("goal").textContent=three>0?"This map can be painted with only 3 colours.":
    finished?"Next: move jewels until 3 colours are enough.":`Paint all ${points.length} panes so that neighbours differ.`;
  polynomial(facts.polynomial);
}
function ask(){
  const ticket=++serial;
  dirty=true;
  if(!sb||failed)return;
  sb.compute("the_map(halves,pts,have)",{vars:{halves:frame,pts:points,have},onlyLatest:true}).then(answer=>{
    if(!answer||ticket!==serial&&!press?.moving)return;
    facts=answer;say();
  }).catch(broken);
}
function broken(){
  failed=true;
  facts=null;
  for(const id of ["borders","clashes","four","three"])$(id).textContent="–";
  $("number").textContent="";
  $("meaning").textContent="The engine did not start, so nothing is counted";
}

// ---- changes
function remember(){
  past.push({points:copy(points),have:have.slice()});
  if(past.length>200)past.shift();
  $("undo").classList.remove("faint");
}
function brush(i,c){
  if(have[i]===c&&c<0)return;
  remember();
  have[i]=have[i]===c?-1:c;
  ask();
}
function show(){view=picture(points);dirty=true;}
$("undo").classList.add("faint");
$("undo").onclick=()=>{
  const before=past.pop();
  if(!before)return;
  if(!past.length)$("undo").classList.add("faint");
  ({points,have}=before);
  show();ask();
};
$("restart").onclick=()=>{
  if(have.every(c=>c<0)&&String(points)===String(initial))return;
  remember();
  points=copy(initial);have=points.map(()=>-1);
  show();ask();
};
$("graph").onclick=()=>{
  graph=!graph;dirty=true;
  $("graph").setAttribute("aria-pressed",graph);
};
function choose(k){
  paint=k;
  [...$("paints").children].forEach((b,i)=>b.setAttribute("aria-pressed",i===k));
}
paints.forEach(({label,glass},k)=>{
  const b=document.createElement("button"),i=document.createElement("i");
  b.className="paint";b.setAttribute("aria-label",label);
  i.style.background=`radial-gradient(circle at 34% 18%,#fffb,transparent 38%),linear-gradient(140deg,${glass})`;
  b.append(i);b.onclick=()=>choose(k);
  $("paints").append(b);
});
choose(0);
function detail(on){
  $("detail").hidden=!on;
  $("info").setAttribute("aria-expanded",on);
  (on?$("close"):$("info")).focus({preventScroll:true});
}
$("info").onclick=()=>detail(true);
$("close").onclick=()=>detail(false);

// ---- one finger: a tap paints, a drag moves the nearest jewel
const far=(x,y,p)=>Math.hypot(x-p[0],y-p[1]);
const rimWalls=[fore,hind].map(half=>half.map(([x,y],k)=>{
  const [u,v]=half[(k+1)%half.length],size=Math.hypot(u-x,v-y);
  return {a:(v-y)/size,b:(x-u)/size,c:(x*v-y*u)/size,seam:Math.abs(u-x)===97};
}));
const depth=(x,y)=>Math.max(...rimWalls.map(walls=>{ // how far inside the rim (negative: outside)
  let d=1e3;
  for(const {a,b,c,seam} of walls){
    const s=c-a*x-b*y;
    if(!seam)d=Math.min(d,s);else if(s<0)return -1e3;
  }
  return d;
}));
const places=[];
for(let y=-160;y<=122;y++)for(let x=13;x<=180;x++)if(depth(x,y)>=7&&far(x,y,[104,4])>=7)places.push([x,y]);
// The jewel goes to the allowed place next to the finger: every pane in one piece, every border long enough to be seen.
function allowed(p){
  const k=String(p);
  if(!press.tried.has(k)){
    const all=points.map((q,i)=>i===held?p:q),drawn=picture(all);
    press.tried.set(k,clearToSee(all,drawn)&&inOnePiece(all));
  }
  return press.tried.get(k);
}
function closest(x,y){
  let best=1e9,to;
  for(const p of press.places){
    const d=(p[0]-x)**2+(p[1]-y)**2;
    if(d<best){best=d;to=p;}
  }
  return to;
}
function moveTo(x,y){ // press.wait: not done in this frame's time, so draw() goes on
  const end=performance.now()+6,[u,v]=points[held];
  const go=to=>{
    if(!to||!allowed(to))return false;
    if(to[0]!==u||to[1]!==v){points[held]=to.slice();show();ask();}
    return true;
  };
  press.wait=null;
  if(go(closest(x,y)))return;
  for(let r=2;r<=40;r+=2)for(let k=0;k<8;k++){ // else a little beside it
    if(performance.now()>end){press.wait=[x,y];return;}
    if(go(closest(x+r*Math.cos(k*Math.PI/4),y+r*Math.sin(k*Math.PI/4))))return;
  }
}
const nearest=(x,y)=>points.reduce((a,p,i)=>far(x,y,p)<far(x,y,points[a])?i:a,0);
function at(e){
  const r=wings.getBoundingClientRect();
  return [Math.abs(e.clientX-r.left-r.width/2)/scale,(e.clientY-r.top-r.height/2)/scale];
}
wings.onpointerdown=e=>{
  if(press)return;
  wings.setPointerCapture(e.pointerId);
  const [x,y]=at(e);
  press={id:e.pointerId,x,y,moving:false,pane:nearest(x,y),inside:depth(x,y)>-10};
  chosen=-1;
};
wings.onpointermove=e=>{
  if(press?.id!==e.pointerId)return;
  const [x,y]=at(e);
  if(!press.moving){
    if(!press.inside||far(x,y,[press.x,press.y])<9/scale)return;
    remember();
    press.moving=true;held=press.pane;
    press.dx=points[held][0]-press.x;press.dy=points[held][1]-press.y;
    press.tried=new Map();
    press.places=places.filter(p=>points.every((q,i)=>i===held||far(...p,q)>=15));
  }
  moveTo(x+press.dx,y+press.dy);
};
wings.onpointerup=e=>{
  if(press?.id!==e.pointerId)return;
  if(press.moving)for(let k=0;k<12&&press.wait;k++)moveTo(...press.wait);
  const {moving,inside,pane}=press;
  press=null;held=-1;dirty=true;
  if(!moving&&inside)brush(pane,paint);
};
wings.onpointercancel=wings.onlostpointercapture=e=>{
  if(press?.id===e.pointerId){press=null;held=-1;dirty=true;}
};
const told=()=>{
  const c=paints[have[chosen]]?.label.toLowerCase()??"clear";
  wings.setAttribute("aria-label",`Pane ${chosen+1} of ${points.length}, ${c}. Arrow keys choose a pane, 1 to 4 paint it, 0 clears it.`);
};
addEventListener("keydown",e=>{
  if(e.key==="Escape"&&!$("detail").hidden)return detail(false);
  if(document.activeElement!==wings)return;
  const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];
  if(step){
    chosen=chosen<0?0:(chosen+step+points.length)%points.length;
    dirty=true;e.preventDefault();
  }else if(chosen>=0&&/^[0-4]$/.test(e.key)){
    const c=Number(e.key)-1;
    if(c!==have[chosen])brush(chosen,c);
  }else return;
  told();
});

// ---- the picture
function resize(){
  const ratio=Math.min(devicePixelRatio,2),room=$("room").getBoundingClientRect();
  scale=Math.min(room.width/376,room.height/308);
  const x=room.left+room.width/2,y=room.top+room.height/2+16*scale;
  Object.assign(wings.style,{left:x-200*scale+"px",top:y-180*scale+"px",width:400*scale+"px",height:360*scale+"px"});
  night.width=innerWidth*ratio;night.height=innerHeight*ratio;
  const c=night.getContext("2d",{alpha:false});
  c.setTransform(ratio,0,0,ratio,0,0);
  sky(c,innerWidth,innerHeight,x,y);
  dirty=true;
}
function draw(){
  if(press?.wait)moveTo(...press.wait);
  if(dirty){
    dirty=false;
    wing(sheet,{outline,points,...view,have,held,chosen,graph});
    mirror.globalCompositeOperation="copy";
    mirror.drawImage(sheet.canvas,0,0);
  }
  requestAnimationFrame(draw);
}
addEventListener("resize",resize);
resize();draw();
requestAnimationFrame(()=>{
  performance.mark("first picture");
  engine({sage:false,setup}).then(e=>{sb=e;ask();},broken);
});
// (for the tests)
export const state=()=>({points,have,facts,serial,picture:[...view.borders.keys()]});
