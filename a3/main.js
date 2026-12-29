import {engine} from "../engine.js";
import {graphs,setup} from "./graphs.js";
import {scene,way} from "./scene.js";

const $=id=>document.getElementById(id),still=matchMedia("(prefers-reduced-motion: reduce)");
const stage=$("stage"),key=(a,b)=>Math.min(a,b)+" "+Math.max(a,b);
let world=null;
try{world=scene(stage);}catch{$("room").textContent="This browser gives no WebGL, so the graph can't be drawn. The numbers are right.";}

let which=0,edges=[],on=null,held=-1,first=-1,editing=false,move=null,said="";
let order=[]; // order[k]: the place where bead k is now
let sb,failed=false,serial=0,facts=null,stable=null,dirty=true,idle=true;
const n=()=>graphs[which].at.length;
const changed=()=>edges.map(e=>key(...e)).sort().join()!==graphs[which].edges.map(e=>key(...e)).sort().join();

// ---- what is said. MathML from fixed text and whole numbers only.
const bar=`<mo stretchy="false" lspace="0" rspace="0">|</mo>`;
const aut=`<mi>Aut</mi><mo stretchy="false" lspace="0" rspace="0">(</mo><mi>G</mi><mo stretchy="false" lspace="0" rspace="0">)</mo>`;
function html(el,s){el.innerHTML=s;} // the only place where text becomes HTML
function num(v){ // every number that goes into it: digits and nothing else
  const s=String(v);
  if(!/^-?\d+(\.\d+)?$/.test(s))throw new Error("not a number");
  return s;
}
function setFormula(el,text){html(el,`<math>${text}</math>`);}
const commas=s=>s.replace(/\B(?=(\d{3})+$)/g,",");
const many=(k,one,more)=>k+" "+(k===1?one:more);
function say(){
  const {group}=graphs[which];
  html($("size"),`<math>${bar}${aut}${bar}<mo>=</mo><mn class="number">${facts?commas(num(facts.order)):failed?"?":"…"}</mn></math>`+
    (facts&&group&&!changed()?` <math class="known">${aut}<mo>≅</mo>${group}</math>`:""));
  $("size").className=facts?.order==="1"?"one":"";
  $("degree").textContent=n();
  $("counts").textContent=`${many(n(),"vertex","vertices")}, ${many(edges.length,"edge","edges")}`+
    (facts?`, ${many(facts.orbits.length,"orbit","orbits")}`:failed?"":". The engine is starting");
  const alone=facts?.order==="1";
  if(alone)more();
  $("goal").textContent=alone?"Only the identity is left: no symmetry.":"Goal: change edges until only the identity is left.";
  $("how").textContent=!editing?"Tap “Change edges”, then two vertices.":first<0?"Tap two vertices to add or remove their edge.":`Now tap the other end of the edge from ${first+1}.`;
  if(said)$("orbit").textContent=said;
  else if(held>=0&&facts){
    const orbit=facts.orbits.find(o=>o.includes(held)),v=held+1;
    const part=what=>`${bar}<mtext>${what}&nbsp;</mtext><mn>${num(v)}</mn>${bar}`;
    if(stable===null)$("orbit").textContent=`Orbit of ${v}: ${many(orbit.length,"vertex","vertices")}`;
    else setFormula($("orbit"),part("orbit of")+"<mo>·</mo>"+part("stabilizer of")+`<mo>=</mo><mn>${num(orbit.length)}</mn><mo>·</mo><mn>${commas(num(stable))}</mn><mo>=</mo><mn>${commas(num(facts.order))}</mn>`);
  }else $("orbit").textContent=failed?"The engine did not start, so nothing is computed.":"Tap a vertex to see its orbit.";
}
function buttons(){
  const box=$("gens"),words=document.createElement("p");
  box.replaceChildren(words);
  if(!facts){words.textContent=failed?"":"Generators: …";return;}
  words.textContent=facts.gens.length?"Generators. Tap one: the bead at i goes to g(i).":"No generators: the identity is the only automorphism.";
  facts.gens.forEach(g=>{
    const b=document.createElement("button"),seen=new Set();
    g.forEach((_,i)=>{
      if(seen.has(i)||g[i]===i)return;
      const cycle=[];
      for(let j=i;!seen.has(j);j=g[j]){seen.add(j);cycle.push(j+1);}
      const s=document.createElement("span");
      s.textContent="("+cycle.join("\u2009\u00a0")+")";
      b.append(s);
    });
    b.className=seen.size>12?"long":"";
    b.onclick=()=>go(g,b);
    box.append(b);
  });
}
function ask(){
  const ticket=++serial;
  facts=null;stable=null;
  if(!sb||failed){say();buttons();return;}
  sb.compute("group(n,edges,wish)",{vars:{n:n(),edges,wish:graphs[which].wish},onlyLatest:true}).then(answer=>{
    if(!answer||ticket!==serial)return;
    facts=answer;say();buttons();glow();
    if(held>=0)orbit(held);
  }).catch(broken);
}
function broken(){
  failed=true;facts=null;say();buttons();
}
function orbit(v){
  held=v;stable=null;said="";
  glow();say();
  const ticket=serial;
  if(!sb||failed||!facts||v<0)return;
  sb.compute("stabilizer(n,edges,v)",{vars:{n:n(),edges,v},onlyLatest:true,key:"stabilizer"}).then(answer=>{
    if(!answer||ticket!==serial||held!==v)return;
    stable=answer;say();
  }).catch(broken);
}
function glow(){
  const orbit=held>=0&&facts?facts.orbits.find(o=>o.includes(held)):null;
  on=orbit?order.map(p=>orbit.includes(p)):null;
  world?.light(on,editing?first:held);
  dirty=true;
}

// ---- the graph: another one, an edge more or less, a permutation
function rest(){
  if(!world)return;
  const at=world.places();
  world.set(order.map(p=>at[p]),edges,i=>at[i],false);
  dirty=true;
}
function choose(k){
  move=null;which=k;held=first=-1;said="";
  $("gens").className=graphs[k].at.length>12?"tall":"";
  edges=graphs[k].edges.map(e=>e.slice());
  order=graphs[k].at.map((_,i)=>i);
  world?.show(graphs[k].at);
  world?.pose(k===0?.42:k===1?.62:k===2?.3:k===3?.3:.12,k===0?.36:k===3?.5:.2);
  [...$("graphs").children].slice(0,-1).forEach((b,i)=>b.setAttribute("aria-pressed",i===k));
  rest();glow();ask();
}
function toggle(a,b){
  const k=edges.findIndex(e=>key(...e)===key(a,b));
  if(k>=0)edges.splice(k,1);else edges.push([Math.min(a,b),Math.max(a,b)]);
  held=-1;said=k>=0?`Edge ${key(a+1,b+1).replace(" "," – ")} removed.`:`Edge ${key(a+1,b+1).replace(" "," – ")} added.`;
  rest();glow();ask();
}
function go(g,button){
  if(!world||move)return;
  move={g,start:performance.now(),time:still.matches?1100:2300,path:way(world.places(),g),button};
  button.className+=" on";
  said="";say();dirty=true;
}
function land(){
  const {g,button}=move,have=new Set(edges.map(e=>key(...e)));
  const good=edges.filter(([a,b])=>have.has(key(g[a],g[b]))).length;
  order=order.map(p=>g[p]);
  move=null;
  button.className=button.className.replace(" on","");
  said=`${good} of ${edges.length} edges landed on edges.`;
  rest();glow();say();
}
function tap(v){
  if(move)return;
  if(!editing)return orbit(v===held?-1:v);
  if(v<0||v===first)first=-1;
  else if(first<0)first=v;
  else{const a=first;first=-1;toggle(a,v);return;}
  said="";held=-1;glow();say();
}
function offer(k){
  const b=document.createElement("button");
  html(b,graphs[k].label);b.onclick=()=>choose(k);
  b.setAttribute("aria-pressed","false");
  $("edit").before(b);
}
const last=graphs.length-1;
function more(){ // the example without symmetry is offered only when the goal has been reached
  if($("graphs").children.length<=graphs.length)offer(last);
}
for(let k=0;k<last;k++)offer(k);
$("restart").onclick=()=>choose(which);
$("edit").onclick=()=>{
  editing=!editing;first=held=-1;said="";
  $("edit").setAttribute("aria-pressed",editing);
  glow();say();
};
function detail(on){
  $("detail").hidden=!on;
  $("info").setAttribute("aria-expanded",on);
  (on?$("close"):$("info")).focus({preventScroll:true});
}
$("info").onclick=()=>detail(true);
$("close").onclick=()=>detail(false);

// ---- one finger: a tap chooses a vertex, a drag turns the graph
let press=null;
stage.onpointerdown=e=>{
  if(press)return;
  stage.setPointerCapture(e.pointerId);
  press={id:e.pointerId,x:e.clientX,y:e.clientY,far:0};idle=false;
};
stage.onpointermove=e=>{
  if(press?.id!==e.pointerId)return;
  const dx=e.clientX-press.x,dy=e.clientY-press.y;
  press.far+=Math.hypot(dx,dy);
  if(press.far<8)return;
  press.x=e.clientX;press.y=e.clientY;
  world?.turn(dx*.009,dy*.009);dirty=true;
};
stage.onpointerup=e=>{
  if(press?.id!==e.pointerId)return;
  const {far}=press,r=stage.getBoundingClientRect();
  press=null;
  if(far<8&&world)tap(world.nearest(e.clientX-r.left,e.clientY-r.top,r.width,r.height,38));
};
stage.onpointercancel=stage.onlostpointercapture=e=>{if(press?.id===e.pointerId)press=null;};
let focus=-1;
addEventListener("keydown",e=>{
  if(e.key==="Escape"&&!$("detail").hidden)return detail(false);
  if(document.activeElement!==stage)return;
  const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];
  if(!step)return;
  e.preventDefault();idle=false;
  focus=(Math.max(focus,step>0?-1:0)+step+n())%n();
  if(!move&&!editing)orbit(focus);
});

// ---- the picture
function resize(){
  const r=$("room").getBoundingClientRect();
  Object.assign(stage.style,{left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px"});
  world?.size(r.width,r.height);
  dirty=true;
}
new ResizeObserver(()=>resize()).observe($("room"));
let before=0;
function draw(now){
  if(world){
    if(idle&&!still.matches&&!move){world.turn(Math.min(now-before,50)*.00016,0);dirty=true;}
    if(move){
      const t=Math.min(1,(now-move.start)/move.time),s=t<0?0:t*t*t*(t*(6*t-15)+10),at=world.places(),{path}=move;
      if(t>=1)land();
      else{
        const now=at.map((p,i)=>path(p,s,i));
        world.set(order.map(p=>now[p]),edges,i=>now[i],true);
        world.light(on,-1);
      }
      dirty=true;
    }
    if(dirty)dirty=world.draw();
  }
  before=now;
  requestAnimationFrame(draw);
}
choose(0);resize();draw(performance.now());
requestAnimationFrame(()=>{
  performance.mark("first picture");
  engine({sage:false,setup}).then(e=>{sb=e;ask();},broken);
});
// (for the tests)
export const state=()=>({which,edges,order,facts,held,stable,moving:Boolean(move),spots:world?.places().map(p=>p.toArray()),labels:world?.labels()});
export const spot=v=>{const r=stage.getBoundingClientRect();return world.spot(v,r.width,r.height);};
