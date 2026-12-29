import {engine} from "../engine.js";
import {setup} from "./exact.js";
import {shapes,aligned,symmetries,neighbours,keeps,way,det} from "./shape.js";
import {scene,jewel} from "./scene.js";

const $=id=>document.getElementById(id),still=matchMedia("(prefers-reduced-motion: reduce)"),stage=$("stage");
const MOST=128,EDGES=1500;
let world=null;
try{world=scene(stage,$("labels"));}catch{$("nothing").hidden=false;}

// ---- text and formulas
function html(el,s){el.innerHTML=s;} // the only place where text becomes HTML
function num(v){ // every number that goes into it: digits and nothing else
  const s=String(v);
  if(!/^-?\d+(\.\d+)?$/.test(s))throw new Error("not a number");
  return s;
}
const commas=s=>s.replace(/\B(?=(\d{3})+$)/g,",");
const many=(k,one,more)=>`${k} ${k===1?one:more}`;
const sub=(letter,k)=>`<msub>${letter}<mn>${num(k)}</mn></msub>`;
const sub2=(letter,j,k)=>`<msub>${letter}<mrow><mn>${num(j)}</mn><mo>,</mo><mn>${num(k)}</mn></mrow></msub>`;
const lpar=`<mo stretchy="false" lspace="0" rspace="0">(</mo>`,rpar=`<mo stretchy="false" lspace="0" rspace="0">)</mo>`,bar=`<mo stretchy="false" lspace="0" rspace="0">|</mo>`;
const list=ks=>ks.map(k=>`<mn>${num(k)}</mn>`).join(`<mo>,</mo>`);
const aut=`<mi>Aut</mi>${lpar}<mi>G</mi>${rpar}`;
const K=`<mi>K</mi>`,C=`<mi>C</mi>`,P=`<mi>P</mi>`,S=`<mi>S</mi>`,D=`<mi>D</mi>`;
// the group's name, a list from the engine: only these letters, and numbers
function groupName([kind,...x]){
  const low=X=>["x","sd","semi"].includes(X[0])||X[0]==="wr"||X[0]==="pow"?`<mrow>${lpar}${groupName(X)}${rpar}</mrow>`:groupName(X);
  switch(kind){
    case "1":return `<mn>1</mn>`;
    case "S":return sub(S,x[0]);
    case "A":return sub(`<mi>A</mi>`,x[0]);
    case "C":return sub(C,x[0]);
    case "D":return sub(D,x[0]);
    case "PSL":return `<mrow>${sub(`<mi>PSL</mi>`,2)}${lpar}<mn>${num(x[0])}</mn>${rpar}</mrow>`;
    case "PGL":return `<mrow>${sub(`<mi>PGL</mi>`,2)}${lpar}<mn>${num(x[0])}</mn>${rpar}</mrow>`;
    case "sd":return `${sub(C,x[0])}<mo>⋊</mo>${sub(C,x[1])}`;
    case "semi":return `${low(x[0])}<mo>⋊</mo>${low(x[1])}`;
    case "wr":return `${low(x[0])}<mo>≀</mo>${x[1]===2?sub(C,2):sub(S,x[1])}`;
    case "pow":return ["S","A","C","D"].includes(x[0][0])?`<msubsup>${letterOf(x[0][0])}<mn>${num(x[0][1])}</mn><mn>${num(x[1])}</mn></msubsup>`:`<msup>${low(x[0])}<mn>${num(x[1])}</mn></msup>`;
    case "x":return x.map(X=>["wr","sd","semi"].includes(X[0])?low(X):groupName(X)).join(`<mo>×</mo>`);
  }
  throw new Error("not a name");
}
function letterOf(k){
  if(k==="S")return S;
  if(k==="A")return `<mi>A</mi>`;
  if(k==="C")return C;
  if(k==="D")return D;
  throw new Error("not a letter");
}

// ---- families: words, numbers to change, and the usual sign
const upTo=(a,b,step=1)=>Array.from({length:Math.max(0,Math.floor((b-a)/step)+1)},(_,i)=>a+i*step);
const choose=(n,k)=>{let c=1;for(let i=1;i<=k;i++)c=c*(n-i+1)/i;return Math.round(c);};
const FAMILY={
  solid:{word:"Platonic",p:[12],knobs:()=>[["f",[4,6,8,12,20]]],sign:([f])=>`<mtext>${f===4?"Tetrahedron":f===6?"Cube":f===8?"Octahedron":f===12?"Dodecahedron":"Icosahedron"}</mtext>`},
  petersen:{word:"Petersen",p:[5,2],knobs:([n])=>[["n",upTo(3,50)],["k",upTo(1,Math.floor((n-1)/2))]],sign:p=>`<mi>GP</mi>${lpar}${list(p)}${rpar}`},
  complete:{word:"Complete",p:[6],knobs:()=>[["n",upTo(1,44)]],sign:([n])=>sub(K,n)},
  bipartite:{word:"Bipartite",p:[3,3],knobs:()=>[["p",upTo(1,16)],["q",upTo(1,16)]],sign:([a,b])=>sub2(K,a,b)},
  parts:{word:"Multipartite",p:[3,2],knobs:()=>[["k",upTo(2,8)],["m",upTo(1,6)]],sign:([k,m])=>`<msub>${K}<mrow><mn>${num(k)}</mn><mo>×</mo><mn>${num(m)}</mn></mrow></msub>`},
  cycle:{word:"Cycle",p:[7],knobs:()=>[["n",upTo(3,100)]],sign:([n])=>sub(C,n)},
  path:{word:"Path",p:[6],knobs:()=>[["n",upTo(1,100)]],sign:([n])=>sub(P,n)},
  star:{word:"Star",p:[6],knobs:()=>[["n",upTo(1,63)]],sign:([n])=>sub2(K,1,n)},
  wheel:{word:"Wheel",p:[7],knobs:()=>[["n",upTo(3,99)]],sign:([n])=>`${sub(K,1)}<mo>+</mo>${sub(C,n)}`},
  cube:{word:"Hypercube",p:[4],knobs:()=>[["d",upTo(0,7)]],sign:([d])=>sub(`<mi>Q</mi>`,d)},
  circulant:{word:"Circulant",p:[13,1,5],knobs:()=>[["n",upTo(3,60)]],jumps:true,sign:([n,...s])=>`${sub(C,n)}${lpar}${list(s)}${rpar}`},
  kneser:{word:"Kneser",p:[6,2],knobs:([n])=>[["n",upTo(3,12)],["k",upTo(1,Math.floor(n/2)).filter(k=>choose(n,k)<=MOST&&choose(n,k)*choose(n-k,k)/2<=EDGES)]],sign:p=>`<mi>KG</mi>${lpar}${list(p)}${rpar}`},
  johnson:{word:"Johnson",p:[5,2],knobs:([n])=>[["n",upTo(3,12)],["k",upTo(1,Math.floor(n/2)).filter(k=>choose(n,k)<=MOST&&choose(n,k)*k*(n-k)/2<=EDGES)]],sign:p=>`<mi>J</mi>${lpar}${list(p)}${rpar}`},
  paley:{word:"Paley",p:[13],knobs:()=>[["q",[5,9,13,17,25,29,37,41,49,53,61,73]]],sign:([q])=>`<mtext>Paley</mtext>${lpar}<mn>${num(q)}</mn>${rpar}`},
  grid:{word:"Grid",p:[4,4],knobs:()=>[["a",upTo(1,10)],["b",upTo(1,10)]],sign:([a,b])=>`${sub(P,a)}<mo>□</mo>${sub(P,b)}`},
  torus:{word:"Torus",p:[4,8],knobs:()=>[["a",upTo(3,11)],["b",upTo(3,11)]],sign:([a,b])=>`${sub(C,a)}<mo>□</mo>${sub(C,b)}`},
  even:{word:"Even tree",p:[3,2],knobs:([r])=>[["r",upTo(1,7)],["h",upTo(1,6).filter(h=>upTo(0,h).reduce((s,i)=>s+r**i,0)<=MOST)]],sign:p=>`${sub2(`<mi>T</mi>`,p[0],p[1])}`},
  tree:{word:"Random tree",p:[14],random:true,knobs:()=>[["n",upTo(2,100)]],sign:([n])=>`<mtext>Random tree</mtext>`},
  regular:{word:"Random regular",p:[12,3],random:true,knobs:([n])=>[["n",upTo(4,100)],["k",upTo(1,8).filter(k=>k<n&&n*k%2===0)]],sign:([n,k])=>`<mtext>Random</mtext><mo>,</mo><mn>${num(k)}</mn><mtext>-regular</mtext>`},
  random:{word:"Random",p:[8,40],random:true,knobs:()=>[["n",upTo(1,44)],["%",upTo(0,100,5)]],sign:([n,q])=>`<mi>G</mi>${lpar}<mn>${num(n)}</mn><mo>,</mo><mn>${num(q)}</mn><mtext>%</mtext>${rpar}`},
  chvatal:{word:"Chvátal",p:[1],fixed:"special",knobs:()=>[],sign:()=>`<mtext>Chvátal</mtext>`},
  heawood:{word:"Heawood",p:[3],fixed:"special",knobs:()=>[],sign:()=>`<mtext>Heawood</mtext>`},
  pappus:{word:"Pappus",p:[4],fixed:"special",knobs:()=>[],sign:()=>`<mtext>Pappus</mtext>`},
  tutte:{word:"Tutte–Coxeter",p:[5],fixed:"special",knobs:()=>[],sign:()=>`<mtext>Tutte–Coxeter</mtext>`},
  gray:{word:"Gray",p:[6],fixed:"special",knobs:()=>[],sign:()=>`<mtext>Gray</mtext>`},
  frucht:{word:"Frucht",p:[7],fixed:"special",knobs:()=>[],sign:()=>`<mtext>Frucht</mtext>`},
  hoffman:{word:"Hoffman–Singleton",p:[2],fixed:"special",knobs:()=>[],sign:()=>`<mtext>Hoffman–Singleton</mtext>`}
};
const loose=l=>l.change&&["cone","twice"].includes(l.change)||l.change&&l.change.length>8||["grid","torus","wheel"].includes(l.kind)||/^(cartesian|tensor|strong)/.test(l.change??"");
const inside=l=>loose(l)?`<mrow>${lpar}${sign(l)}${rpar}</mrow>`:`<mrow>${sign(l)}</mrow>`;
function sign(l){ // the sign of a graph: a family with its numbers, or made from another one
  if(l.change)return CHANGE[l.change].sign(l.of);
  return FAMILY[l.kind]?FAMILY[l.kind].sign(l.p):`<mi>G</mi>`;
}
const degrees=G=>neighbours(G.n,G.edges).map(s=>s.size);
const with2=(kind,mark)=>({kind,m:2,more:[[0,1]],sign:l=>`${inside(l)}${mark}${sub(K,2)}`});
const withSelf=(kind,mark)=>({kind,twin:true,sign:l=>`${inside(l)}${mark}${inside(l)}`});
const box=`<mo>□</mo>`,cross=`<mo>×</mo>`,strong=`<mo>⊠</mo>`;
const CHANGE={
  complement:{kind:"complement",sign:l=>`<mover>${inside(l)}<mo stretchy="true">¯</mo></mover>`,size:G=>[G.n,choose(G.n,2)-G.edges.length],says:"Complement"},
  line:{kind:"line",sign:l=>`<mi>L</mi>${lpar}${sign(l)}${rpar}`,size:G=>[G.edges.length,degrees(G).reduce((s,d)=>s+d*(d-1)/2,0)],says:"Line graph"},
  subdivide:{kind:"subdivide",sign:l=>`<mi>S</mi>${lpar}${sign(l)}${rpar}`,size:G=>[G.n+G.edges.length,2*G.edges.length],says:"Subdivision"},
  cone:{kind:"cone",sign:l=>`${inside(l)}<mo>+</mo>${sub(K,1)}`,size:G=>[G.n+1,G.edges.length+G.n],says:"Join with one vertex"},
  twice:{kind:"twice",sign:l=>`<mn>2</mn>${inside(l)}`,size:G=>[2*G.n,2*G.edges.length],says:"Two copies"},
  cartesian2:{...with2("cartesian",box),says:"Cartesian product with an edge"},tensor2:{...with2("tensor",cross),says:"Tensor product with an edge"},strong2:{...with2("strong",strong),says:"Strong product with an edge"},
  cartesianSelf:{...withSelf("cartesian",box),says:"Cartesian square"},tensorSelf:{...withSelf("tensor",cross),says:"Tensor square"},strongSelf:{...withSelf("strong",strong),says:"Strong square"}
};
function sizeAfter(c,G){
  if(c.size)return c.size(G);
  const n=G.n,e=G.edges.length,m=c.twin?n:c.m,f=c.twin?e:c.more.length,flat=n*f+e*m,both=2*e*f;
  return [n*m,c.kind==="cartesian"?flat:c.kind==="tensor"?both:flat+both];
}

// ---- the state
const start={n:20,edges:upTo(0,9).flatMap(i=>[[i,(i+1)%10],[i,i+10],[10+i,10+(i+2)%10]]),label:{kind:"solid",p:[12]},seed:1};
let G=start,at=[],near=[],facts=null,few=null,usual,failed="",serial=0,sb=null,dead=false;
let forms=[],form=null,search=null,morph=null,move=null,who=[];
let newborn=1e9,appear=1;
let held=-1,target=-1,rubber=null,drawing=false,tinted=false,said=null,before=[],idle=true,dirty=true,waiting=null,pending=false,warm=false;
const now=()=>performance.now();

function remember(){before.push({G,at:morph?.to??at,forms,form});if(before.length>120)before.shift();$("undo").disabled=false;}
function enter(next,{place=null,arrange=true,keep=false}={}){ // another graph on the page
  const old=at;
  newborn=place?1e9:old.length;appear=arrange&&!place&&old.length?0:1;
  pending=false;G=next;near=neighbours(G.n,G.edges);
  move=morph=null;held=target=-1;rubber=null;said=null;facts=few=null;usual=undefined;failed="";serial++;
  if(!keep||who.length!==G.n)who=upTo(0,G.n-1);
  at=place??upTo(0,G.n-1).map(i=>old[i]??[(i%7-3)*.02,(i%5-2)*.02,(i%3-1)*.02]);
  forms=[];form=null;search=null;
  if(arrange)look();
  title();knobs();buttons();say();numbers();choices();ask();dirty=true;
}
function look(){ // search the good shapes; the frames below give it its time
  search={it:shapes(G.n,G.edges,facts?.gens??[]),of:serial,complete:Boolean(facts),shown:Boolean(form)};
}
function settle(list){ // the shape that is there stays if the best one is the same or hardly better
  const old=form&&!form.fixed?list.findIndex(f=>f.group.length===form.group.length&&Math.abs(f.value-form.value)<.12):-1;
  forms=list;
  if(old>=0&&list[0].value-list[old].value<.12)forms[old]=form;
  else show(0);
  if(search.complete&&form.group.length>1&&facts)generators();
}
function show(k){
  if(!forms[k])return;
  form=forms[k]=aligned(forms[k],at);
  const from=at,to=form.at;
  const far=from.some((p,i)=>Math.hypot(...p.map((x,j)=>x-to[i][j]))>.02);
  morph=far&&world?{from,to,start:now(),time:still.matches?1:850}:null;
  if(!morph){at=to;appear=1;}
  numbers();dirty=true;
}

// ---- the engine
const wrong=e=>{if(!sb)dead=true;failed=/longer than/.test(e?.message)?"late":"none";numbers();say();buttons();};
const by=(key,vars)=>({vars,onlyLatest:true,key}); // the newest question of a kind takes the place of one that waits
const plainEdges=()=>G.edges;
function ask(){
  if(!sb)return;
  const ticket=serial,mine=()=>ticket===serial;
  sb.compute("group(n,edges)",by("group",{n:G.n,edges:plainEdges()})).then(answer=>{
    if(!answer||!mine())return;
    facts=answer;facts.count=Math.max(-1,...facts.orbits)+1;facts.kinds=Math.max(-1,...facts.lines)+1;
    numbers();say();dirty=true;
    if(!drawing&&!form?.fixed)look();
    else if(at.length&&drawing)standing();
    generators();
    sb.compute("named(n,edges,order)",by("name",{n:G.n,edges:plainEdges(),order:facts.order})).then(x=>{
      if(x===undefined||!mine())return;
      usual=x;numbers();
      if(!warm){warm=true;setTimeout(()=>sb.compute("family(kind,p,seed)",by("warm",{kind:"cube",p:[1],seed:1})).catch(()=>{}),200);} // the first call loads a part
    }).catch(()=>{if(mine()){usual=null;numbers();}});
  }).catch(e=>{if(mine())wrong(e);});
}
function generators(){
  const ticket=serial,wish=[];
  if(form&&facts){ // turns and mirrors that can be seen come first, those of large order before
    const long=g=>{let o=1;const seen=new Set();for(let i=0;i<g.length;i++)if(!seen.has(i)){let k=0,j=i;do{seen.add(j);j=g[j];k++;}while(j!==i);let a=o,b=k;while(b)[a,b]=[b,a%b];o=o/a*k;}return o;};
    const all=form.group.filter(({g})=>g.some((x,i)=>x!==i)).map(({g,R})=>({g,rank:long(g)+(det(R)>0?100:0)})).sort((a,b)=>b.rank-a.rank);
    const seen=new Map();
    for(const x of all){const k=seen.get(x.rank)??0;if(k<2){seen.set(x.rank,k+1);wish.push(x.g);}if(wish.length>=8)break;}
  }
  sb.compute("few(n,order,gens,wish)",by("few",{n:G.n,order:facts.order,gens:facts.gens,wish})).then(answer=>{
    if(!answer||ticket!==serial)return;
    few=answer;buttons();
  }).catch(e=>{if(ticket===serial){few=facts?.gens.slice(0,40)??null;buttons();}});
}
function standing(){ // the symmetries of the picture as it stands
  if(!at.length||at.length>MOST)return;
  form={at,group:symmetries(at,near,260,1e-4),value:0,fixed:true};
}

// ---- what is said
function numbers(){
  const box=$("order"),order=facts?.order;
  const value=order?`<mn class="number">${commas(num(order))}</mn>`:failed||dead?`<mo>?</mo>`:`<mo class="wait">…</mo>`;
  const known=order&&usual&&order!=="1"?`<mspace width=".5em"></mspace>${aut}<mo>≅</mo>${groupName(usual)}`:"";
  html(box,`<math>${bar}${aut}${bar}<mo>=</mo>${value}${known}</math>`);
  fit(box);
  const n=G.n,m=G.edges.length;
  let a=`${many(n,"vertex","vertices")}, ${many(m,"edge","edges")}`,b="";
  if(pending)a="";
  if(dead)b="The engine did not start.";
  else if(failed==="late")b="Too much for the engine in this page.";
  else if(failed)b="The engine gives no answer for this graph.";
  else if(facts){
    const v=n>0&&facts.count===1,e=m>0&&facts.kinds===1;
    a=(v||!n?many(n,"vertex","vertices"):`${many(n,"vertex","vertices")} in ${many(facts.count,"orbit","orbits")}`)+", "+(e||!m?many(m,"edge","edges"):`${many(m,"edge","edges")} in ${many(facts.kinds,"orbit","orbits")}`);
    const words=v&&e?"vertex- and edge-transitive":v?"vertex-transitive":e?"edge-transitive":"",size=form&&!search&&!morph?form.group.length:0;
    if(words)a+=" · "+words;
    b=facts.order==="1"?"Only the identity":size>1&&size<=260?facts.order.length<13?`${commas(num(size))} of ${commas(num(facts.order))} are turns and mirrors here`:`${size} are turns and mirrors here`:"";
  }else if(!sb)b="The engine is starting";
  const rows=[a,b].map(text=>{const p=document.createElement("p");p.textContent=text;return p;});
  $("facts").replaceChildren(...rows);
}
function fit(box){ // a line too long for the screen is set smaller, not cut
  box.style.fontSize="";
  const inner=box.firstChild?.getBoundingClientRect().width??0,room=box.clientWidth;
  if(inner>room)box.style.fontSize=(parseFloat(getComputedStyle(box).fontSize)*Math.max(.45,room/inner*.985)).toFixed(1)+"px";
}
function title(){
  html($("name"),`<math>${sign(G.label)}</math>`);
  put(roll,Boolean(FAMILY[G.label.kind]?.random)&&!drawing,$("mode"));
}
function cycles(g){
  const seen=new Set();
  let s="";
  g.forEach((_,i)=>{
    if(seen.has(i)||g[i]===i)return;
    const c=[];
    for(let j=i;!seen.has(j);j=g[j]){seen.add(j);c.push(j+1);}
    s+="("+c.join("\u2009\u00a0")+")";
  });
  return s||"( )";
}
function say(){
  const el=$("say");
  if(drawing){el.textContent=held>=0?`${held+1}: tap another vertex for an edge`:said?.text??"Tap: a vertex. Drag from vertex to vertex: an edge.";return;}
  if(said?.g){
    const b=document.createElement("b"),i=document.createElement("i");
    b.textContent=cycles(said.g);i.textContent=said.what?` ${said.what}`:"";
    el.replaceChildren(i,said.what?"  ":"",b);
    return;
  }
  if(said){el.textContent=said.text;return;}
  if(held>=0&&facts){
    const size=facts.orbits.filter(o=>o===facts.orbits[held]).length,part=(what,k)=>`<math>${bar}<mtext>${what}&nbsp;</mtext><mn>${num(held+1)}</mn>${bar}<mo>=</mo><mn class="number">${commas(num(k))}</mn></math>`;
    if(said===null&&fixed.v===held&&fixed.of===serial)html(el,`${part("orbit of",size)}<br>${part("stabilizer of",fixed.order)}`);
    else html(el,part("orbit of",size));
    return;
  }
  el.textContent=facts&&facts.order!=="1"?"Tap two vertices of one orbit":"";
}
let fixed={v:-1,of:-1,order:"1"};
const any=document.createElement("button");
any.className="any";any.setAttribute("aria-label","A random automorphism");
html(any,`<svg viewBox="0 0 24 24"><path d="M3 7h3.500c5 0 6 10 11 10H21M3 17h3.500c5 0 6-10 11-10H21M18 4l3 3-3 3M18 14l3 3-3 3"/></svg>`);
any.onclick=()=>{
  if(move||!few)return;
  const ticket=serial;
  sb.compute("some(n,gens)",by("play",{n:G.n,gens:few})).then(g=>{if(g&&ticket===serial)play(g);}).catch(wrongPlay);
};
let chips=[],chipsOf=null;
function buttons(){
  if(chipsOf!==few){
    chipsOf=few;
    chips=(few??[]).map(g=>{
      const b=document.createElement("button");
      b.textContent=cycles(g);
      b.onclick=()=>play(g,b);
      return b;
    });
  }
  const none=!facts||facts.order==="1";
  $("gens").parentNode.hidden=drawing||!$("tray").hidden;
  moves.set(none||drawing||!$("tray").hidden?[]:[any,...chips]);
}
const wrongPlay=()=>{said={text:"The engine gives no answer here."};say();};

// ---- a row of buttons shows as many as fit; the arrow (or a swipe) brings the next ones
const broad=matchMedia("(min-width:900px) and (min-height:521px)"),flat=matchMedia("(orientation:landscape) and (max-height:520px)"),allRows=new Set();
function pager(box,says,lines,pinned=null){
  const frame=document.createElement("div"),next=document.createElement("button");
  frame.className="more";box.replaceWith(frame);frame.append(box);
  next.className="round next";next.setAttribute("aria-label",says);
  html(next,`<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>`);
  let items=[],start=0,end=0,shown=[],swiped=false,from=null;
  const wraps=()=>{let k=1,x=-1;for(const b of box.children){if(b.offsetLeft<=x)k++;x=b.offsetLeft;}return k;};
  const lay=()=>{
    box.replaceChildren(...items.includes(pinned)?[pinned]:[]);
    const rest=items.filter(b=>b!==pinned);
    for(end=start;end<rest.length;end++){
      box.append(rest[end]);
      if(end>start&&wraps()>lines()){rest[end].remove();break;}
    }
    return start>0||end<rest.length;
  };
  const fill=()=>{next.remove();if(lay()){frame.append(next);lay();}shown=[...box.children];};
  const turn=()=>{start=end<items.filter(b=>b!==pinned).length?end:0;fill();};
  next.onclick=turn;
  box.onpointerdown=e=>{swiped=false;from=e.clientX;};
  box.onpointermove=e=>{if(from!==null&&next.isConnected&&Math.abs(e.clientX-from)>36){from=null;swiped=true;turn();}};
  box.onpointerup=box.onpointercancel=()=>{from=null;};
  box.addEventListener("click",e=>{if(swiped){e.stopPropagation();e.preventDefault();swiped=false;}},true);
  const row={
    set(list){
      if(list.length===items.length&&list.every((b,i)=>b===items[i])&&shown.length)return;
      if(!list.length||pinned&&list[1]!==items[1]||start>=list.length)start=0;
      items=list;fill();
    },
    show(b){for(let k=items.length;b&&!b.isConnected&&k--;)turn();},
    fill(){if(items.length)fill();}
  };
  allRows.add(row);
  return row;
}
const moves=pager($("gens"),"More automorphisms",()=>broad.matches?4:1,any),kinds=pager($("families"),"More families",()=>broad.matches?5:flat.matches?1:2),news=pager($("changes"),"More changes",()=>broad.matches?2:1);

// ---- an automorphism as a movement
function play(g,button=null,hold=-1){
  if(move||!world||g.length!==G.n)return;
  if(!keeps(g,near))throw new Error("not an automorphism"); // (never shown)
  if(morph){at=morph.to;morph=null;}
  const seen=form&&form.at===at?form.group.find(x=>x.g.every((y,i)=>y===g[i])):null,path=way(at,g,seen?.R);
  const what=!seen?"":path.kind==="turn"?"Turn":Math.abs(path.angle)<1e-3?"Mirror":"Turn and mirror";
  move={g,path,start:now(),time:still.matches?900:path.kind==="turn"?1500+500*Math.abs(path.angle):2300,button,hold,trail:G.n<=64};
  button?.classList.add("on");
  held=-1;said={g,what};say();dirty=true;
}
function land(){
  const {g,button,hold}=move,next=[];
  g.forEach((to,i)=>{next[to]=who[i];});
  who=next;move=null;button?.classList.remove("on");
  held=hold;dirty=true;
}
function pick(v){ // turning: a vertex, then another one of its orbit
  if(move)return;
  if(v<0||v===held){held=-1;said=null;say();dirty=true;return;}
  if(held>=0&&facts&&facts.orbits[v]===facts.orbits[held]){
    const a=held,ticket=serial;
    if(form&&form.at===at){ // a turn that can be seen, or a mirror, if one does it
      const all=form.group.filter(({g})=>g[a]===v).map(x=>({...x,moved:x.g.filter((y,i)=>y!==i).length})).sort((x,y)=>(det(y.R)>0)-(det(x.R)>0)||x.moved-y.moved);
      if(all.length)return play(all[0].g,null,v);
    }
    sb.compute("taking(n,gens,edges,a,b)",by("play",{n:G.n,gens:facts.gens,edges:plainEdges(),a,b:v})).then(g=>{if(g&&ticket===serial&&!move)play(g,null,v);}).catch(wrongPlay);
    return;
  }
  held=v;said=null;say();dirty=true;
  if(!facts)return;
  const ticket=serial;
  sb.compute("fixing(n,edges,v)",by("fixing",{n:G.n,edges:plainEdges(),v})).then(x=>{if(x&&ticket===serial){fixed={v,of:ticket,order:x};if(held===v)say();}}).catch(()=>{});
}

// ---- changing the graph by hand
const own={kind:"own",p:[]};
function edited(n,edges,place,text=""){
  remember();
  enter({n,edges,label:own,seed:G.seed},{place,arrange:false,keep:true});
  if(text){said={text};say();}
}
function toggle(a,b){
  const k=G.edges.findIndex(([x,y])=>x===a&&y===b||x===b&&y===a);
  if(k<0&&G.edges.length>=EDGES)return full();
  edited(G.n,k<0?[...G.edges,[a,b]]:G.edges.filter((_,i)=>i!==k),at,`${a+1} – ${b+1} ${k<0?"joined":"parted"}`);
}
function full(){said={text:`At most ${MOST} vertices and ${EDGES} edges`};say();}
function plant(p,from=-1){
  if(G.n>=MOST)return full();
  edited(G.n+1,from<0?G.edges:[...G.edges,[from,G.n]],[...at,p]);
}
function uproot(v){
  const less=x=>x>v?x-1:x;
  who=upTo(0,G.n-2);
  edited(G.n-1,G.edges.filter(e=>!e.includes(v)).map(([a,b])=>[less(a),less(b)]),at.filter((_,i)=>i!==v));
}
function undo(){
  const last=before.pop();
  if(!last)return;
  $("undo").disabled=!before.length;
  enter(last.G,{place:last.at,arrange:false,keep:true});
  if(last.form&&!last.form.fixed){forms=last.forms;form=last.form;at=form.at;form.fixed=true;numbers();}
  else if(!drawing)look();
}
function mode(on,choosing=false){
  if(!choosing)$("tray").hidden=true;
  $("graph").setAttribute("aria-expanded",!$("tray").hidden);
  drawing=on;held=target=-1;rubber=null;said=null;
  if(morph){at=morph.to;morph=null;}
  if(on)search=null;
  document.body.classList.toggle("drawing",on);
  $("turn").setAttribute("aria-pressed",!on);$("draw").setAttribute("aria-pressed",on);
  $("shape").hidden=on;
  title();knobs();buttons();choices();say();
  if(!on&&(!form||form.fixed&&G.label.kind==="own"))look();
  dirty=true;
}

// ---- families
function clamp(kind,p){ // each number inside its range, from the left to the right
  const f=FAMILY[kind],q=p.slice();
  f.knobs(q).forEach((_,i)=>{
    const values=f.knobs(q)[i][1];
    if(!values.includes(q[i]))q[i]=values.reduce((a,b)=>Math.abs(b-q[i])<Math.abs(a-q[i])?b:a,values[0]);
  });
  if(f.jumps){
    const s=q.slice(1).filter(x=>x<=q[0]/2);
    return [q[0],...(s.length?s:[1])];
  }
  return q;
}
function family(kind,p,{seed=G.seed,step=true}={}){
  const f=FAMILY[kind];
  p=clamp(kind,p);
  if(!sb){if(!dead){waiting=[kind,p,{seed,step}];said={text:"The engine is starting"};say();}return;}
  if(step)remember();
  const label={kind,p};
  G={...G,label};pending=true;facts=few=null;usual=undefined;failed="";held=-1;said=null;search=null; // the knob follows at once, the graph
  title();knobs();numbers();buttons();say();choices();dirty=true; // as soon as it is there; until then nothing is said about it
  const ticket=++serial;
  sb.compute("family(kind,p,seed)",by("family",{kind:f.fixed??kind,p,seed})).then(x=>{
    if(x&&ticket===serial)enter({...x,label,seed});
  }).catch(e=>{if(ticket===serial)wrong(e);});
}
function change(key){
  const c=CHANGE[key],[n,m]=sizeAfter(c,G);
  if(!sb||n>MOST||m>EDGES)return;
  const label={change:key,of:G.label},ticket=serial;
  sb.compute("derived(n,edges,kind,m,more)",by("family",{n:G.n,edges:G.edges,kind:c.kind,m:c.twin?G.n:c.m??1,more:c.twin?G.edges:c.more??[]})).then(x=>{
    if(!x||ticket!==serial)return;
    remember();enter({...x,label,seed:G.seed});
  }).catch(wrongPlay);
}
let rails=[],jumps=null;
function knobs(){
  const box=$("knobs"),f=FAMILY[G.label.kind];
  box.hidden=drawing||!f;
  if(!f||drawing){box.replaceChildren();rails=[];return;}
  const mark=G.label.kind;
  if(box.dataset.kind!==mark||rails.length!==f.knobs(G.label.p).length||!box.firstChild){
    box.replaceChildren();box.dataset.kind=mark;
    rails=f.knobs(G.label.p).map((_,i)=>rail(box,i));
    if(f.jumps){const d=document.createElement("div");d.className="jumps";box.append(d);jumps=pager(d,"More jumps",()=>1);}
  }
  rails.forEach(r=>r());
  if(f.jumps)jumps.set(upTo(1,Math.floor(G.label.p[0]/2)).map(j=>{
    const b=document.createElement("button"),[n,...s]=G.label.p;
    b.textContent=j;b.setAttribute("aria-pressed",s.includes(j));
    b.onclick=()=>{
      const t=s.includes(j)?s.filter(x=>x!==j):[...s,j].sort((a,b)=>a-b);
      if(t.length&&t.length*n<=EDGES)family("circulant",[n,...t]);
    };
    return b;
  }));
}
function rail(box,i){
  const row=document.createElement("div"),letter=document.createElement("span"),less=document.createElement("button"),line=document.createElement("div"),dot=document.createElement("span"),more=document.createElement("button"),value=document.createElement("span");
  row.className="knob";line.className="rail";value.className="value";less.textContent="−";more.textContent="+";
  line.tabIndex=0;line.setAttribute("role","slider");line.append(dot);row.append(letter,less,line,more,value);box.append(row);
  const spec=()=>FAMILY[G.label.kind].knobs(G.label.p)[i];
  const to=(k,step)=>{
    const values=spec()[1],v=values[Math.max(0,Math.min(values.length-1,k))],p=G.label.p.slice();
    if(v===p[i])return false;
    p[i]=v;family(G.label.kind,p,{step});
    return true;
  };
  const here=()=>spec()[1].indexOf(G.label.p[i]);
  less.setAttribute("aria-label","less");more.setAttribute("aria-label","more");
  less.onclick=()=>to(here()-1,true);more.onclick=()=>to(here()+1,true);
  let on=null,fresh=true;
  const slide=e=>{const r=line.getBoundingClientRect(),n=spec()[1].length;if(to(Math.round((e.clientX-r.left)/r.width*(n-1)),fresh))fresh=false;};
  line.onpointerdown=e=>{line.setPointerCapture(e.pointerId);on=e.pointerId;fresh=true;slide(e);};
  line.onpointermove=e=>{if(on===e.pointerId)slide(e);};
  line.onpointerup=line.onpointercancel=()=>{on=null;};
  line.onkeydown=e=>{const s={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[e.key];if(s){e.preventDefault();to(here()+s,true);}};
  return ()=>{
    const [l,values]=spec(),k=values.indexOf(G.label.p[i]);
    letter.textContent=l;value.textContent=G.label.p[i];
    dot.style.left=(values.length>1?100*k/(values.length-1):50)+"%";
    less.disabled=k<=0;more.disabled=k>=values.length-1;
    line.setAttribute("aria-label",l);line.setAttribute("aria-valuemin",values[0]);line.setAttribute("aria-valuemax",values.at(-1));line.setAttribute("aria-valuenow",G.label.p[i]);
  };
}
function tray(on){ // families and changes, in the place of the automorphisms: the graph stays in sight
  $("tray").hidden=!on;
  $("graph").setAttribute("aria-expanded",on);
  buttons();choices();
  if(on)kinds.show(families.find(b=>b.dataset.kind===G.label.kind));
}
function choices(){ // only what can be chosen now
  const up=!$("tray").hidden;
  for(const b of families)b.setAttribute("aria-pressed",b.dataset.kind===G.label.kind);
  kinds.set(up?families:[]);
  news.set(up&&sb&&G.n?changes.filter(b=>{const [n,m]=sizeAfter(CHANGE[b.dataset.change],G);return n<=MOST&&m<=EDGES;}):[]);
}
const families=Object.entries(FAMILY).map(([kind,f])=>{
  const b=document.createElement("button");
  b.textContent=f.word;b.dataset.kind=kind;
  b.onclick=()=>{if(drawing)mode(false,true);family(kind,G.label.kind===kind?G.label.p:f.p,{seed:G.seed+1});};
  return b;
});
const changes=Object.entries(CHANGE).map(([key,c])=>{
  const b=document.createElement("button");
  html(b,`<math>${c.sign(own)}</math>`);b.dataset.change=key;b.setAttribute("aria-label",c.says);b.title=c.says;
  b.onclick=()=>{if(drawing)mode(false,true);change(key);};
  return b;
});
const bin=$("bin"),roll=$("roll"); // on the page only while they can do something
bin.remove();roll.remove();bin.hidden=roll.hidden=false;
const put=(b,on,before)=>{if(on&&!b.isConnected)before.before(b);else if(!on&&b.isConnected)b.remove();};
$("graph").onclick=()=>tray($("tray").hidden);
roll.onclick=()=>family(G.label.kind,G.label.p,{seed:G.seed+1});
$("undo").onclick=undo;
$("turn").onclick=()=>drawing&&mode(false);
$("draw").onclick=()=>drawing||mode(true);
bin.onclick=()=>{if(held>=0)uproot(held);};
$("tint").onclick=()=>{tinted=!tinted;$("tint").setAttribute("aria-pressed",tinted);dirty=true;};
$("shape").onclick=()=>{
  if(move)return;
  if(forms.length>1)show((forms.indexOf(form)+1)%forms.length);
  else look();
};

// ---- fingers and the mouse. One finger on empty space turns, two turn and zoom; when drawing, one finger on a vertex
// draws an edge, and a tap on empty space makes a vertex.
const fingers=new Map();
let press=null,two=null,spin=null;
const point=e=>[e.clientX,e.clientY];
const pair=()=>{const [p,q]=[...fingers.values()];return {d:Math.hypot(p[0]-q[0],p[1]-q[1])||1,m:[(p[0]+q[0])/2,(p[1]+q[1])/2],a:Math.atan2(q[1]-p[1],q[0]-p[0])};};
const reach=()=>Math.max(17,Math.min(34,120/Math.sqrt(G.n||1)));
stage.oncontextmenu=e=>e.preventDefault();
stage.onpointerdown=e=>{
  if(fingers.size>1)return;
  stage.setPointerCapture(e.pointerId);fingers.set(e.pointerId,point(e));
  idle=false;spin=null;
  if(fingers.size===2){press=null;rubber=null;target=-1;two=pair();dirty=true;return;}
  const [x,y]=point(e),v=world&&drawing&&e.button===0&&!e.shiftKey&&!move?world.nearest(at,x,y,reach()+6):-1;
  press={x,y,px:x,py:y,far:false,v,when:now(),speed:[0,0],last:now(),plain:e.button===0&&!e.shiftKey};
};
stage.onpointermove=e=>{
  const old=fingers.get(e.pointerId);
  if(!old||!world)return;
  const p=point(e),dx=p[0]-old[0],dy=p[1]-old[1];
  fingers.set(e.pointerId,p);
  if(two&&fingers.size===2){
    const q=pair();
    world.zoom(q.d/two.d);world.turn((q.m[0]-two.m[0])*.009,(q.m[1]-two.m[1])*.009,-Math.atan2(Math.sin(q.a-two.a),Math.cos(q.a-two.a)));
    two=q;dirty=true;return;
  }
  if(!press)return;
  if(!press.far&&Math.hypot(p[0]-press.x,p[1]-press.y)<7)return;
  press.far=true;
  if(press.v>=0){
    const w=world.nearest(at,p[0],p[1],reach());
    target=w===press.v?-1:w;rubber={from:press.v,to:target>=0?at[target]:world.unseen(p[0],p[1])};
  }else{
    world.turn((p[0]-press.px)*.009,(p[1]-press.py)*.009);
    const ms=Math.max(1,now()-press.last);
    press.speed=[.6*press.speed[0]+.4*(p[0]-press.px)/ms,.6*press.speed[1]+.4*(p[1]-press.py)/ms];press.last=now();
  }
  press.px=p[0];press.py=p[1];dirty=true;
};
function up(e){
  if(!fingers.delete(e.pointerId))return;
  if(two){two=null;press=null;return;}
  const p=press,[x,y]=point(e);
  press=null;
  if(!p||!world)return;
  const line=rubber,to=target;
  rubber=null;target=-1;dirty=true;
  if(e.type!=="pointerup")return;
  if(p.far){
    if(p.v<0){if(!still.matches&&now()-p.last<70&&Math.hypot(...p.speed)>.12)spin=p.speed;return;}
    if(!line)return;
    if(to>=0){toggle(p.v,to);return;}
    const [u,w]=world.spot(at[p.v]);
    if(Math.hypot(u-x,w-y)>1.6*reach())plant(line.to,p.v); // out into the empty space: a new vertex at the end of the edge
    return;
  }
  if(!p.plain)return;
  const v=world.nearest(at,x,y,reach()+4);
  if(!drawing)return pick(v);
  if(move)return;
  if(v<0){if(held>=0){held=-1;say();}else plant(world.unseen(x,y));return;}
  if(held>=0&&held!==v){const a=held;held=-1;toggle(a,v);return;}
  held=held===v?-1:v;said=null;say();
}
stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=up;
stage.addEventListener("wheel",e=>{e.preventDefault();idle=false;world?.zoom(Math.exp(-e.deltaY*.0015));dirty=true;},{passive:false});
for(const type of ["gesturestart","gesturechange"])stage.addEventListener(type,e=>e.preventDefault(),{passive:false});
stage.ondblclick=()=>{if(!drawing){world?.home();dirty=true;}};
addEventListener("keydown",e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"&&!e.shiftKey){e.preventDefault();return undo();}
  if(e.key==="Escape"){if(!$("tray").hidden)return tray(false);held=-1;said=null;say();dirty=true;}
  if(document.activeElement!==stage&&document.activeElement!==document.body)return;
  if((e.key==="Delete"||e.key==="Backspace")&&drawing&&held>=0){e.preventDefault();return uproot(held);}
  const s={ArrowRight:[.12,0],ArrowLeft:[-.12,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]}[e.key];
  if(s){e.preventDefault();idle=false;world?.turn(...s);dirty=true;}
  if(e.key==="+"||e.key==="="){world?.zoom(1.12);dirty=true;}
  if(e.key==="-"){world?.zoom(1/1.12);dirty=true;}
});

// ---- the picture
function resize(){
  const r=$("room").getBoundingClientRect();
  world?.size(innerWidth,innerHeight,r,still.matches);
  fit($("order"));dirty=true;
}
document.addEventListener("visibilitychange",()=>{if(document.hidden)world?.rest();else resize();});
new ResizeObserver(resize).observe($("room"));addEventListener("resize",()=>{allRows.forEach(r=>r.fill());resize();});
const white=[1.1,1.05,.95];
let last=0,drawn=0,slow=16,eased=3000;
function frame(t){
  requestAnimationFrame(frame);
  const dt=Math.min(60,t-last);
  last=t;
  if(search){
    const end=now()+(morph||move?Math.max(4,.25*dt):Math.max(10,.6*dt));
    let r;
    do r=search.it.next();while(!r.done&&now()<end);
    if(r.done){const s=search;search=null;if(s.of===serial){search=s;settle(r.value);search=null;numbers();}}
    else if(!search.shown&&r.value?.length){search.shown=true;forms=[r.value[0]];show(0);} // a first one at once
  }
  if(!world)return;
  if(idle&&!still.matches&&!move&&!drawing){world.turn(dt*.00016,0);dirty=true;}
  if(spin){
    world.turn(spin[0]*dt*.009,spin[1]*dt*.009);
    const k=Math.exp(-dt*.003);spin=[spin[0]*k,spin[1]*k];
    if(Math.hypot(...spin)<.01)spin=null;
    dirty=true;
  }
  if(morph){
    const s=Math.min(1,(now()-morph.start)/morph.time),q=s*s*(3-2*s);
    appear=Math.max(appear,q);
    if(s>=1){at=morph.to;morph=null;numbers();}else at=morph.to.map((p,i)=>p.map((x,k)=>morph.from[i][k]+q*(x-morph.from[i][k])));
    dirty=true;
  }
  const breath=still.matches?1:1+.07*Math.sin(t/1000*2*Math.PI/4.6);
  if(!dirty&&!move&&(still.matches||t-drawn<30))return;
  drawn=t;
  if(dirty||move)paint();
  dirty=false;
  const o=held>=0&&facts&&!drawing?facts.orbits[held]:-1;
  if(world.draw(breath,move?.home??at,o<0?null:i=>facts.orbits[i]===o,move?.55:1,still.matches?0:t/1000))dirty=true;
  if(dt<59){slow=.93*slow+.07*dt;if(slow>27&&t-eased>2500){eased=t;slow=16;world.ease();}} // a slower phone: fewer points
}
function paint(){
  let where=at,trail=null;
  if(move){
    const time=(now()-move.start)/move.time;
    if(time>=1){land();where=at;}
    else{
      const ease=x=>x<=0?0:x*x*x*(x*(6*x-15)+10),s=ease(time);
      move.home=at;where=at.map((p,i)=>move.path.at(p,s,i));
      trail=move.trail?at.map((p,i)=>move.g[i]===i?[p]:[6,5,4,3,2,1,0].map(j=>move.path.at(p,Math.max(0,ease(time-j*.018)),i))):[];
    }
  }
  const o=held>=0&&facts&&!drawing?facts.orbits[held]:-1,by=tinted&&facts;
  const hue=by?i=>jewel(3*facts.orbits[i]+1):i=>jewel(who[i]);
  world.set({at:where,home:at,lines:G.edges,hue,trail,appear,
    string:by?i=>jewel(3*facts.lines[i]+facts.count*3+2):null,
    look:i=>{
      const lit=o>=0&&facts.orbits[i]===o,me=i===held||i===target||rubber?.from===i;
      return {light:(me?1.25:lit?.85:move?.7:.42)*(i>=newborn?appear:1),dim:o>=0&&!lit?.3:1,ring:!move&&me?1:0,size:(me?1.12:1)*(i>=newborn?appear:1)};
    },
    extra:rubber?[[at[rubber.from],rubber.to,white]]:null});
  put(bin,drawing&&held>=0,$("tint"));
}

world?.pose(.42,.38);
$("undo").disabled=true;
enter(start);
for(let r=search.it.next();;r=search.it.next())if(r.value?.length){forms=[r.value[0]];form=forms[0];at=form.at;search.shown=true;break;}
resize();requestAnimationFrame(frame);
requestAnimationFrame(()=>{
  performance.mark("first picture");
  engine({sage:false,setup}).then(e=>{
    sb=e;
    if(waiting){const w=waiting;waiting=null;family(...w);}else ask();
    numbers();
  },()=>{dead=true;numbers();say();});
});
// (for the tests)
export const state=()=>({n:G.n,edges:G.edges,label:G.label,facts,few,name:usual,failed,held,at,who,drawing,moving:Boolean(move),searching:Boolean(search),morphing:Boolean(morph),visible:form?.group.length??0,forms:forms.length});
export const spot=v=>world.spot(at[v]);
export const visible=()=>form?.group.map(x=>x.g)??[];
