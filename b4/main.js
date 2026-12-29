import {curve,place,times} from './curve.js';
import {views,base,live,rows,inside} from './draw.js';
import {exact} from './exact.js';
import {table} from './ranks.js';
import {move} from './move.js';
import {classes,twists} from './family.js';

const $=s=>document.querySelector(s);
const canvas=$('#base'),over=$('#live'),ink=canvas.getContext('2d'),glow=over.getContext('2d');
const still=matchMedia('(prefers-reduced-motion: reduce)');
let E,rk,gens=[],points=[],P=null,F=null,W=null,n=1,walking=!still.matches,since=0;
let box={},v,w,h,dpr,dirty=true,moved=true,engine=null,lost=false;

// The table: rank and generators of (A, B, d) in lowest terms.
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a),known=new Map();
for(const [d,list] of Object.entries(table).map(([d,s])=>[+d,s.split(' ')])){
  let i=0;
  for(let A=-4*d;A<=3*d;A++) for(let B=-4*d;B<=4*d;B++) if(gcd(gcd(A,B),d)===1) known.set(A+','+B+','+d,list[i++]);
}
const most=Math.max(...Object.keys(table).map(Number));
const entry=(A,B,d)=>{const g=gcd(gcd(A,B),d);return known.get(A/g+','+B/g+','+d/g)};
const rank=(A,B,d)=>entry(A,B,d)[0];

// ---- the other families: isogeny classes by conductor, and the quadratic twists of one curve
const LIM=[100,250,500];
const NL=classes.split(' ').map(s=>{const [lab,abd,e]=s.split(':'),[A,B,d]=abd.split(',').map(Number);return {lab,N:+/^\d+/.exec(lab)[0],A,B,d,e}});
const sqf=n=>{for(let p=2;p*p<=n;p++) if(n%(p*p)===0) return false;return true};
const DS=[];for(let k=1;k<=300;k++) if(sqf(k)) DS.push(k,-k);
const BASES=Object.keys(twists);
const TW=Object.fromEntries(BASES.map(l=>[l,twists[l].e.split(' ')]));
let fam='ab',lim=2,bi=Math.min(1,BASES.length-1),pick={N:NL.findIndex(c=>c.lab==='389a1'),tw:DS.indexOf(5)},box0=[-7,2,2];
const count=()=>fam==='N'?NL.filter(c=>c.N<=LIM[lim]).length:fam==='tw'?TW[BASES[bi]].length:0;
function twisted(lab,k){ // y^2 = x^3 + d^2 a x + d^3 b, a = A/e, b = B/e
  const [A,B,e]=twists[lab].abd,d=DS[k],a=d*d*A,b=d**3*B,g=gcd(gcd(a,b),e);
  return [a/g,b/g,e/g];
}
// the Kronecker symbol (D/n) of a fundamental discriminant D, n odd or not
function kron(D,n){
  if(n===0) return Math.abs(D)===1?1:0;
  let s=n<0&&D<0?-1:1;n=Math.abs(n);
  while(n%2===0){n/=2;const r=((D%8)+8)%8;if(r===3||r===5) s=-s;else if(r%2===0) return 0}
  // Jacobi (D/n) for odd n
  let a=((D%n)+n)%n,m=n;
  while(a){while(a%2===0){a/=2;const r=m%8;if(r===3||r===5) s=-s}[a,m]=[m,a];if(a%4===3&&m%4===3) s=-s;a%=m}
  return m===1?s:0;
}
const disc=d=>((d%4)+4)%4===1?d:4*d;
function family(){ // the layout of the dots of N or of the twists in box.ab: [x, y] of each and the nearest
  const b=box.ab,n=count(),chart=fam==='tw'?Math.round(b.h*.36):0,H=b.h-chart-(chart?10:0);
  let cols=Math.max(1,Math.round(Math.sqrt(n*b.w/H)));if(fam==='tw'&&cols%2) cols++;
  const rows=Math.ceil(n/cols),p=Math.min(b.w/cols,H/rows),x0=b.x+(b.w-p*cols)/2+p/2,y0=b.y+p/2;
  const to=i=>[x0+(i%cols)*p,y0+Math.floor(i/cols)*p];
  return {kind:fam,n,cols,p,to,chart:chart&&{x:b.x+4,y:b.y+b.h-chart,w:b.w-8,h:chart},
    at:(x,y)=>Math.max(0,Math.min(n-1,Math.min(rows-1,Math.max(0,Math.floor((y-y0+p/2)/p)))*cols+Math.max(0,Math.min(cols-1,Math.floor((x-x0+p/2)/p))))),
    r:i=>fam==='N'?NL[i].e[0]:TW[BASES[bi]][i][0],sel:pick[fam]};
}

// Exact points: a coordinate is [numerator, denominator] as text.
const isqrt=m=>{if(m<2n) return m;let r=BigInt(Math.floor(Math.sqrt(Number(m)))),s;for(;;){s=(r+m/r)/2n;if(s===r||s===r+1n||s===r-1n) break;r=s}r=s+2n;while(r*r>m) r--;return r};
const value=([p,q])=>Number(p)/Number(q);
function lift(x){ // y > 0 with y^2 = x^3 + a x + b
  const p=BigInt(x[0]),q=BigInt(x[1]),D=BigInt(E.d);
  let u=(p**3n*D+(BigInt(E.A)*p+BigInt(E.B)*q)*q*q)*D*q,l=D*D*q**4n; // y^2 = u/l
  const r=isqrt(u),s=D*q*q;
  let a=r,b=s;while(b) [a,b]=[b,a%b];
  return [String(r/a),String(s/a)];
}
const make=(x,y,finite)=>{const at=[value(x),value(y)];return {x,y,at,z:place(E,...at),finite}};
const same=(p,q)=>p&&q&&String(p.x)===String(q.x)&&String(p.y)===String(q.y);

// ---- what is written: only numbers go into these texts
// every value goes in through num: digits, a sign, a point, nothing else
const num=v=>{const t=String(v);if(!/^-?\d+(\.\d+)?$/.test(t)) throw new Error('not a number');return t};
const mn=v=>`<mn>${num(v)}</mn>`;
const label=v=>{const t=String(v);if(!/^\d{2,5}[a-z]{1,3}\d{1,2}$/.test(t)) throw new Error('not a label');return t};
const html=(id,s)=>{const e=$(id);if(e.dataset.s!==s){e.innerHTML=s;e.dataset.s=s;return true}return false};
const minus='<mo form="prefix" lspace="0em" rspace="0em">−</mo>';
const whole=s=>s[0]==='-'?`${minus}${mn(s.slice(1))}`:mn(s);
// long numbers: the first and the last six digits
const brief=s=>{const t=s.replace('-','');return t.length<=16?whole(s):`${s[0]==='-'?minus:''}<mn>${num(t.slice(0,6))}…${num(t.slice(-6))}</mn>`};
const over1=([p,q])=>q==='1'?whole(p):p[0]==='-'?`${minus}<mfrac>${mn(p.slice(1))}${mn(q)}</mfrac>`:`<mfrac>${mn(p)}${mn(q)}</mfrac>`;
const line=([p,q],w=whole)=>q==='1'?w(p):`${w(p)}<mo lspace="0em" rspace="0em">/</mo>${w(q)}`;
const plus=neg=>neg?'<mo form="infix" lspace="0.22em" rspace="0.22em">−</mo>':'<mo form="infix" lspace="0.22em" rspace="0.22em">+</mo>';
const term=([p,q],x)=>p==='0'?'':`${plus(p[0]==='-')}${x&&p.replace('-','')==='1'&&q==='1'?'':over1([p.replace('-',''),q])}${x}`;
const X='<mi>x</mi>',Y='<mi>y</mi>',R=(x,k)=>`<msup><mi>${x}</mi>${mn(k)}</msup>`;
const power=([p,e])=>e===1?`${mn(p)}`:`<msup>${mn(p)}${mn(e)}</msup>`;
const product=list=>list.length?list.map(power).join('<mo lspace="0.1em" rspace="0.1em">·</mo>'):'<mn>1</mn>';
const frac=(A,d)=>{const g=gcd(A,d);return [String(A/g),String(d/g)]};
const Z='<mi mathvariant="normal">ℤ</mi>',EQ='<mi>E</mi><mo stretchy="false">(</mo><mi mathvariant="normal">ℚ</mi><mo stretchy="false">)</mo>';
const finitePart=t=>t.map(k=>`${Z}<mo lspace="0em" rspace="0em">/</mo>${mn(k)}${Z}`);
function group(){
  const r=+rk[0],parts=[];
  if(r) parts.push(r===1?Z:`<msup>${Z}${mn(r)}</msup>`);
  if(!F) parts.push('<msub><mi>E</mi><mn>…</mn></msub>');else parts.push(...finitePart(F.torsion));
  if(!F) return `<math>${EQ}<mo>≅</mo>${r?parts[0]:'<mo>…</mo>'}${r?'<mo>⊕</mo><mo>…</mo>':''}</math>`;
  return parts.length?`<math>${EQ}<mo>≅</mo>${parts.join('<mo>⊕</mo>')}</math>`:`<math>${EQ}<mo>=</mo><mo stretchy="false">{</mo><mi>O</mi><mo stretchy="false">}</mo></math>`;
}
function fit(id,size){ // smaller letters if a line is too long
  const e=$(id);e.style.fontSize='';
  const room=e.parentElement.getBoundingClientRect().right-e.getBoundingClientRect().left-8;
  const m=e.scrollWidth;
  if(m>room) e.style.fontSize=Math.max(9,Math.floor(size*room/m*10)/10)+'px';
}
const pt=p=>`<mrow><mo stretchy="false">(</mo>${line(p.x)}<mo>,</mo>${line(p.y)}<mo stretchy="false">)</mo></mrow>`;
const root3=r=>({3:'3','-3':'-3','1.5':'6','-1.5':'-6'})[r*3];

function write(){
  const {A,B,d,D}=E,a=frac(A,d),b=frac(B,d),size=innerWidth>=1000&&innerWidth>innerHeight?18:15.5;
  html('#title',`<math>${R('y',2)}<mo>=</mo>${R('x',3)}${term(a,X)}${term(b,'')}</math>`);
  document.body.classList.toggle('singular',!D);
  const Ed='<msub><mi>E</mi><mi>d</mi></msub>';
  if(fam==='ab'){
    html('#cap',`<span class="do">Drag</span> <math><mo stretchy="false">(</mo><mi>a</mi><mo>,</mo><mi>b</mi><mo stretchy="false">)</mo><mo>=</mo><mo stretchy="false">(</mo>${line(a)}<mo>,</mo>${line(b)}<mo stretchy="false">)</mo></math>`);
    html('#dd','<math><mi>a</mi><mo>,</mo><mi>b</mi><mo>∈</mo></math><br>'+(d===1?`<math>${Z}</math>`:`<math><mfrac><mn>1</mn>${mn(d)}</mfrac>${Z}</math>`));
    $('#up').disabled=d>=most;$('#down').disabled=d<=1;
  }else if(fam==='N'){
    const c=NL[pick.N];
    html('#cap',`<span class="do">Drag</span> <span class="lab">${label(c.lab)}</span>`);
    html('#dd',`<math><mi>N</mi><mo>≤</mo></math><br><math>${mn(LIM[lim])}</math>`);
    $('#up').disabled=lim>=LIM.length-1;$('#down').disabled=lim<=0;
  }else{
    html('#cap',`<span class="do">Drag</span> <math>${Ed}<mo>,</mo><mspace width="0.3em"></mspace><mi>d</mi><mo>=</mo>${whole(String(DS[pick.tw]))}</math>`);
    html('#dd',`<math><mi>E</mi><mo>=</mo></math><br><span class="lab">${label(BASES[bi])}</span>`);
    $('#up').disabled=bi>=BASES.length-1;$('#down').disabled=bi<=0;
  }
  sheet();
  if(D) html('#bad','');
  if(!D){
    html('#group','not an elliptic curve');html('#rank',`<math><mi mathvariant="normal">Δ</mi><mo>=</mo><mn>0</mn></math>`);
    const r=E.r;
    html('#bad',r===0?'Cusp at (0, 0). <br>Its smooth rational points form the additive group of <math><mi mathvariant="normal">ℚ</mi></math>.':
      `Node at (${r<0?'−':''}${Math.abs(r)===.5?'1/2':1}, 0), its tangents defined over <math><mi mathvariant="normal">ℚ</mi><mo stretchy="false">(</mo><msqrt><mrow>${whole(root3(r))}</mrow></msqrt><mo stretchy="false">)</mo></math>.<br>Its smooth rational points: the elements of norm 1 of this field.`);
    for(const id of ['#min','#con','#jay','#rcap']) html(id,'');
    return;
  }
  html('#group',group());
  html('#key',(F?.torsion.length?'<span class="fin">◆</span> torsion ':'')+(F&&!F.points.length?'no':'●')+' rational points <math><mi>x</mi><mo>=</mo><mi>p</mi><mo lspace="0em" rspace="0em">/</mo><mi>q</mi></math>, <math><mo stretchy="false" lspace="0em" rspace="0em">|</mo><mi>p</mi><mo stretchy="false" lspace="0em" rspace="0em">|</mo><mo>,</mo><mi>q</mi><mo>≤</mo><mn>1000</mn></math>');
  html('#rank',rk[0]==='?'?`rank not known here: only ${rk.slice(1).split('-').map(num).join(' ≤ r ≤ ')}`:`rank ${num(rk[0])}, proved`);
  html('#gens',gens.length?`<span class="gold">●</span> generator${gens.length>1?'s':''} <math>${gens.map(pt).join('<mo>,</mo>')}</math>`:rk[0]>'0'?'no generator found by the engine':'');fit('#gens',15);
  html('#rcap',E.kind==='two'?`<math><mi>E</mi><mo stretchy="false">(</mo><mi mathvariant="normal">ℝ</mi><mo stretchy="false">)</mo><mo>≅</mo><mi mathvariant="normal">ℝ</mi><mo lspace="0em" rspace="0em">/</mo>${Z}<mo>×</mo>${Z}<mo lspace="0em" rspace="0em">/</mo><mn>2</mn>${Z}</math>`:
    `<math><mi>E</mi><mo stretchy="false">(</mo><mi mathvariant="normal">ℝ</mi><mo stretchy="false">)</mo><mo>≅</mo><mi mathvariant="normal">ℝ</mi><mo lspace="0em" rspace="0em">/</mo>${Z}</math>`);
  if(F){
    const [a1,a2,a3,a4,a6]=F.model,t=(k,x)=>term([String(k),'1'],x);
    html('#min',`${F.model.join()===[0,0,0,A/d,B/d].join()?'minimal model: this one':`minimal model <math>${R('y',2)}${t(a1,X+Y)}${t(a3,Y)}<mo>=</mo>${R('x',3)}${t(a2,R('x',2))}${t(a4,X)}${t(a6,'')}</math>`}`);
    const long=F.N[0].length>1||F.N[0][0]?.[1]>1;
    html('#con',`<math><mi>N</mi><mo>=</mo>${long?`${product(F.N[0])}<mo>=</mo>`:''}${mn(F.N[1])}<mo>,</mo><mspace width="0.8em"></mspace><msub><mi mathvariant="normal">Δ</mi><mi>min</mi></msub><mo>=</mo>${F.delta[0]<0?minus:''}${product(F.delta[1])}</math>`);
    html('#jay',`<math><mi>j</mi><mo>=</mo>${line(F.j)}</math>`);
  }else{
    html('#min',lost?'The engine could not load.':'minimal model …');html('#con','<math><mi>N</mi><mo>=</mo><mo>…</mo></math>');html('#jay','<math><mi>j</mi><mo>=</mo><mo>…</mo></math>');
  }
  for(const id of ['#min','#con','#jay']) fit(id,size);
  if(P){
    named();
    const [t,c]=P.z,o=P.finite,w1='<msub><mi>ω</mi><mn>1</mn></msub>',w2='<msub><mi>ω</mi><mn>2</mn></msub><mo lspace="0em" rspace="0em">/</mo><mn>2</mn>';
    const [k,m]=o?frac(Math.round(t*o)%o,o):[]; // (a point of order o has z in (1/o)Λ)
    const first=o?k==='0'?'':`${k==='1'?'':`${mn(k)}`}${w1}<mo lspace="0em" rspace="0em">/</mo>${mn(m)}`:`${mn(t.toFixed(3))}${w1}`;
    html('#zcap',`<math><mi>z</mi><mo stretchy="false">(</mo><mi>P</mi><mo stretchy="false">)</mo><mo>${o?'=':'≈'}</mo>${first}${first&&c?'<mo>+</mo>':''}${c?w2:''}</math>`);
  }else{
    html('#P',F&&!F.points.length&&rk[0]==='0'?`<math><mi>O</mi></math> is the only rational point.`:'');
    html('#zcap','');
  }
  fit('#P',16);
  number();
}
function kodaira(k){ // I3* -> I with 3 below and * above
  const [,type,low,star]=/^(I|II|III|IV)(\d*)(\*?)$/.exec(k),i=`<mi mathvariant="normal">${type}</mi>`;
  return `<math>${low&&star?`<msubsup>${i}${mn(low)}<mo>*</mo></msubsup>`:low?`<msub>${i}${mn(low)}</msub>`:star?`<msup>${i}<mo>*</mo></msup>`:i}</math>`;
}
function sheet(){ // "This curve", behind the button i
  const D='<mi mathvariant="normal">Δ</mi>',t=(m,s='')=>`<math>${m}</math>${s}`,list=a=>a.join(', ');
  if(!E.D||!F){for(const i of [0,1,2,3,4,5,6]) html('#x'+i,i===1?E.D?'…':'4a³ + 27b² = 0: not an elliptic curve.':'');return}
  html('#x1',`<math><mi>a</mi><mo>=</mo>${line(frac(E.A,E.d))}<mo>,</mo><mspace width="0.5em"></mspace><mi>b</mi><mo>=</mo>${line(frac(E.B,E.d))}<mo>,</mo></math> <math>${D}<mo>=</mo>${line(F.disc)}</math>`);
  html('#x2',`Torsion: ${F.torsion.length?t(finitePart(F.torsion).join('<mo>×</mo>')):'trivial'}. Integral model: ${t(`<mo stretchy="false">(</mo><msup><mi>u</mi><mn>4</mn></msup><mi>a</mi><mo>,</mo><msup><mi>u</mi><mn>6</mn></msup><mi>b</mi><mo stretchy="false">)</mo>`)} with ${t(`<mi>u</mi><mo>=</mo>${mn(F.u)}`)}.`);
  html('#x3',rk[0]==='?'?`Rank: only ${rk.slice(1).split('-').map(num).join(' ≤ r ≤ ')} is proved.`:rk[0]==='0'?'Rank 0.':gens.length?`Rank ${num(rk[0])}, generator${gens.length>1?'s':''} ${list(gens.map(p=>t(`<mo stretchy="false">(</mo>${line(p.x)}<mo>,</mo>${line(p.y)}<mo stretchy="false">)</mo>`)))}.`:`Rank ${num(rk[0])}; no generator found by the engine.`);
  html('#x4','Bad primes, Kodaira symbol, Tamagawa number: '+list(F.bad.map(([p,k,c])=>`<span class="n">${num(p)}: ${kodaira(k)}, ${num(c)}</span>`)).replaceAll('</span>, ','</span>; ')+'.');
  html('#x5',`Sign of the functional equation of the L-function: ${F.sign<0?'−1':'+1'}.`);
  const sign=k=>k<0?'−1':'+1';
  if(fam==='N') html('#x0',`Isogeny class ${label(NL[pick.N].lab).replace(/\d+$/,'')}, its curve ${label(NL[pick.N].lab)}.`);
  else if(fam==='tw'){
    const T=twists[BASES[bi]],dd=DS[pick.tw],D=disc(dd),c=kron(D,-T.N),w=t('<mi>w</mi>'),Ed=t('<msub><mi>E</mi><mi>d</mi></msub>');
    html('#x0',`${Ed} with ${t(`<mi>d</mi><mo>=</mo>${whole(String(dd))}`)}: the quadratic twist of ${label(BASES[bi])} by ${t(`<mi mathvariant="normal">ℚ</mi><mo stretchy="false">(</mo><msqrt><mi>d</mi></msqrt><mo stretchy="false">)</mo>`)}.`);
    html('#x6',c?`${t(`<mi>w</mi><mo stretchy="false">(</mo><msub><mi>E</mi><mi>d</mi></msub><mo stretchy="false">)</mo><mo>=</mo><mi>w</mi><mo stretchy="false">(</mo><mi>E</mi><mo stretchy="false">)</mo><mspace width="0.17em"></mspace><msub><mi>χ</mi><mi>D</mi></msub><mo stretchy="false">(</mo><mo form="prefix">−</mo><mi>N</mi><mo stretchy="false">)</mo><mo>=</mo>${whole(String(T.w))}<mo>·</mo>${whole(String(c))}<mo>=</mo>${whole(String(T.w*c))}`)}, with ${t(`<mi>D</mi><mo>=</mo>${whole(String(D))}`)} and ${t(`<mi>N</mi><mo>=</mo>${mn(T.N)}`)} prime to each other.`:
      `${t(`<mi>D</mi><mo>=</mo>${whole(String(D))}`)} and ${t(`<mi>N</mi><mo>=</mo>${mn(T.N)}`)} have a common factor: the sign above is the engine's.`);
  }
  for(const [id,on] of [['#x0',fam!=='ab'],['#x6',fam==='tw']]) if(!on) html(id,'');
}
const hat='<mover><mi>h</mi><mo>^</mo></mover><mo stretchy="false">(</mo><mi>P</mi><mo stretchy="false">)</mo>';
function named(){
  html('#P',`<span class="do">Tap a point:</span> <math><mi>P</mi><mo>=</mo><mo stretchy="false">(</mo>${line(P.x,brief)}<mo>,</mo>${line(P.y,brief)}<mo stretchy="false">)</mo></math>${W?`, <math>${hat}<mo>${W.order?'=':'≈'}</mo>${mn(W.order?0:W.h[0])}</math>`:''}`);
  fit('#P',16);
}
function number(){
  const show=P&&E.D&&W;
  $('#play').classList.toggle('off',!show);
  if(!show){html('#line',P&&E.D&&!lost?'<math><mi>x</mi><mo stretchy="false">(</mo><mi>n</mi><mi>P</mi><mo stretchy="false">)</mo><mo>=</mo><mo>…</mo></math>':'');html('#xn','');return}
  const x=W.x[n-1],nP=n===1?'<mi>P</mi>':`${mn(n)}<mi>P</mi>`;
  html('#line',x?`<math><mi>x</mi><mo stretchy="false">(</mo>${nP}<mo stretchy="false">)</mo><mo>=</mo>${line(x,brief)}</math>`:`<math>${nP}<mo>=</mo><mi>O</mi></math>`);
  html('#xn',W.order?`<math><mi>P</mi></math> has order ${num(W.order)}`:
    `<math><mi>x</mi><mo stretchy="false">(</mo><mi>n</mi><mi>P</mi><mo stretchy="false">)</mo></math>: numerator | denominator, <span class="gold">- -</span> <math>${hat}<mspace width="0.17em"></mspace><msup><mi>n</mi><mn>2</mn></msup><mo lspace="0em" rspace="0em">/</mo><mi>log</mi><mspace width="0.17em"></mspace><mn>10</mn></math>`);
  named();
}
let quiet;
function say(){
  clearTimeout(quiet);
  quiet=setTimeout(()=>{
    const t=`a = ${frac(E.A,E.d).join('/')}, b = ${frac(E.B,E.d).join('/')}. `+(E.D?`Rank ${rk[0]==='?'?'not known':rk[0]}. `+(F?`Torsion ${F.torsion.join(' times ')||'trivial'}. Conductor ${F.N[1]}. ${F.points.length} rational points shown.`:''):'Singular.');
    if($('#say').textContent!==t) $('#say').textContent=t;
  },700);
}

// ---- the engine's answers come when they are there; the picture never waits
const now=o=>o&&o.A===E.A&&o.B===E.B&&o.d===E.d;
function ask(){
  if(!engine||!E.D) return;
  if(!now(F)) engine.facts(E.A,E.B,E.d).then(o=>{
    if(!now(o)) return;
    F=o;points=o.points.map(([x,y,k])=>make(x,y,k));
    if(!P){
      const free=points.filter(p=>!p.finite);
      choose(free[0]||points.reduce((p,q)=>!p||q.finite>p.finite||q.finite===p.finite&&p.at[1]<0?q:p,null));
    }
    write();say();dirty=true;moved=true;
  }).catch(e=>console.error(e));
}
function multiples(){
  if(!engine||!P||!E.D) return;
  const p=P;
  engine.walk(E.A,E.B,E.d,p.x,p.y).then(o=>{
    if(!now(o)||P!==p) return;
    W=o;n=Math.min(n,o.x.length);since=0;number();moved=true;
  }).catch(e=>console.error(e));
}
function choose(p){
  if(!p) return;
  P=p;W=null;n=1;multiples();write();moved=true;
}
function setAB(A,B,d){
  A=Math.max(-4*d,Math.min(3*d,A));B=Math.max(-4*d,Math.min(4*d,B));
  box0=[A,B,d];setCurve(A,B,d,entry(A,B,d));
}
function choice(){ // the curve chosen in the family
  if(fam==='ab') return setAB(...box0);
  pick[fam]=Math.max(0,Math.min(count()-1,pick[fam]));
  if(fam==='N'){const c=NL[pick.N];setCurve(c.A,c.B,c.d,c.e)}
  else setCurve(...twisted(BASES[bi],pick.tw),TW[BASES[bi]][pick.tw]);
}
function setCurve(A,B,d,e){
  if(E&&A===E.A&&B===E.B&&d===E.d&&e===rk){if(w){put();write();dirty=true}return}
  E=curve(A,B,d);rk=e;F=null;W=null;P=null;points=[];gens=[];n=1;
  if(E.D){
    const list=rk[0]==='?'||rk[1]==='?'?'':rk.slice(1);
    gens=list?list.split(',').map(s=>{const x=[...s.split('/'),'1'].slice(0,2);return make(x,lift(x),0)}):[];
    P=gens[0]||null;
  }
  if(w){v=views(E,box);v.fam=family();zoom();aim();put();write();say();dirty=true;moved=true;ask();multiples()}
}
function zoom(){ // the box as before; otherwise the first view holds the real roots
  m.fit(fam==='ab'||!E.D?1:Math.max(3,...E.roots.filter(r=>!r[1]).map(r=>Math.abs(r[0])*1.25))/3);
}
const put=()=>{const [x,y]=fam==='ab'?v.ab.to([E.a,E.b]):v.fam.to(pick[fam]);$('#kab').style.transform=`translate(${x}px,${y}px)`};

// ---- the picture of the curve moves as a plane (move.js): distance 1 is the first view
const m=move($('#curve'),{
  start:{az:-90,el:90,dist:1,to:[0,0,0]},near:.1,far:4000,reach:1e5,
  lens:()=>({x:v.first.x-box.curve.x,y:v.first.y-box.curve.y,focus:v.first.s}),
  moved:()=>{aim();dirty=moved=true},
  deaf:()=>$('dialog').open,
  pick:(x,y)=>{const p=closest(x+box.curve.x,y+box.curve.y);return p&&[...p.at,0]}
});
m.flat=true;
function aim(){
  const c=m.camera(),s=c.focus/c.dist;
  Object.assign(v.curve,{s,x:box.curve.x+c.x-c.to[0]*s,y:box.curve.y+c.y+c.to[1]*s,moved:!m.fitted});
  document.body.classList.toggle('moved',!m.fitted);
}

// ---- touch
let hold=null,down=null;
const at=e=>[e.clientX,e.clientY];
function drag(x,y){
  if(hold.what==='ab'&&fam==='ab'){const [a,b]=v.ab.from(x+hold.dx,y+hold.dy);setAB(Math.round(a*E.d),Math.round(b*E.d),E.d)}
  else if(hold.what==='ab'){const k=v.fam.at(x+hold.dx,y+hold.dy);if(k!==pick[fam]){pick[fam]=k;choice()}}
  else if(W){n=rows(box,W.x,W.h[1]).at(y);walk(false);number();moved=true}
}
function closest(x,y){ // the nearest rational point, on the curve or on the circles
  let best=null,d=30*30;
  const ring=inside([x,y],box.ring);
  for(const p of [...gens,...points]){
    const [X,Y]=ring?v.ring.to(p.z):v.curve.to(p.at),e=(X-x)**2+(Y-y)**2;
    if(e<d-1e-6&&(ring||inside([X,Y],box.curve))){d=e;best=p}
  }
  return best;
}
function tap(x,y){const p=closest(x,y);if(p&&!same(p,P)) choose(p)}
$('#stage').addEventListener('pointerdown',e=>{
  if(hold||e.button!==0) return;
  const [x,y]=at(e),knob=e.target.closest('.knob');
  if(!knob&&e.target.closest('button')) return;
  const what=knob||inside([x,y],box.ab)?'ab':!E.D?null:inside([x,y],box.digits)?'digits':null;
  if(!what){ // (on the curve a finger may also move the picture: a tap counts when it ends)
    if(inside([x,y],box.curve)) down=down?{}:{x,y,id:e.pointerId};
    else if(E.D) tap(x,y);
    return;
  }
  const q=fam==='ab'?v.ab.to([E.a,E.b]):v.fam.to(pick[fam]),near=what==='ab'&&Math.hypot(q[0]-x,q[1]-y)<20;
  hold={what,id:e.pointerId,dx:near?q[0]-x:0,dy:near?q[1]-y:0};
  $('#stage').setPointerCapture(e.pointerId);
  drag(x,y);
});
$('#stage').addEventListener('pointermove',e=>{if(hold&&hold.id===e.pointerId) drag(...at(e))});
$('#stage').addEventListener('pointerup',e=>{
  if(down&&down.id===e.pointerId&&E.D&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<6) tap(down.x,down.y);
  if(e.isPrimary) down=null;
});
$('#stage').addEventListener('pointercancel',()=>{down=null});
$('#stage').addEventListener('pointerup',e=>{if(hold&&hold.id===e.pointerId) drag(...at(e))});
for(const ev of ['pointerup','pointercancel','lostpointercapture']) $('#stage').addEventListener(ev,e=>{if(hold&&hold.id===e.pointerId) hold=null});
$('#kab').addEventListener('keydown',e=>{
  const d={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(!d) return;
  e.preventDefault();
  if(fam==='ab') setAB(E.A+d[0],E.B+d[1],E.d);
  else{pick[fam]=Math.max(0,Math.min(count()-1,pick[fam]+d[0]-d[1]*v.fam.cols));choice()}
});
function walk(on){
  if(walking===on) return;
  walking=on;since=0;$('#play').ariaPressed=String(on);$('#sign').setAttribute('d',on?'M8 6v12M16 6v12':'M8 5l11 7-11 7z');
}
$('#play').onclick=()=>walk(!walking);
$('#play').addEventListener('keydown',e=>{
  const k={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];
  if(k&&W){e.preventDefault();walk(false);n=Math.max(1,Math.min(W.x.length,n+k));number();moved=true}
});
const finer=k=>{
  if(fam==='ab'){const d=E.d+k;if(d>=1&&d<=most) setAB(Math.round(E.a*d),Math.round(E.b*d),d);return}
  if(fam==='N') lim=Math.max(0,Math.min(LIM.length-1,lim+k));else{bi=Math.max(0,Math.min(BASES.length-1,bi+k))}
  v.fam=family();choice();dirty=true;
};
$('#up').onclick=()=>finer(1);
$('#down').onclick=()=>finer(-1);
for(const b of document.querySelectorAll('#fams button')) b.onclick=()=>{
  const f=b.id.slice(2);
  if(fam===f) return;
  fam=f;for(const o of document.querySelectorAll('#fams button')) o.ariaPressed=String(o===b);
  document.body.classList.toggle('ab',fam==='ab');v.fam=family();choice();dirty=true;
};
$('#info').onclick=()=>$('dialog').showModal();
$('#close').onclick=()=>$('dialog').close();

function fitAll(){ // (also measures the places of the pictures)
  w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,3,Math.sqrt(5e6/(w*h)));
  for(const c of [canvas,over]){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}
  for(const k of ['curve','digits','ring','ab']){
    const r=$('#'+k).getBoundingClientRect();
    box[k]={x:r.left,y:r.top,w:r.width,h:r.height};
  }
  v=views(E,box);v.fam=family();aim();put();write();dirty=moved=true;
}
function scene(){
  return {w,h,dpr,E,box,v,points,gens,d:E.d,rank,fam:v.fam,z:P?.z,n,list:W?.x,height:W?W.h[1]:0,exact:k=>W?W.x[k-1]:1};
}
let last=0;
function frame(t){
  const dt=Math.min(.25,(t-last)/1000);last=t;
  if(dirty){dirty=false;base(ink,scene())}
  if(walking&&W&&!hold&&!$('dialog').open){since+=dt;if(since>(n===W.x.length?2.2:.85)){since=0;n=n%W.x.length+1;number();moved=true}}
  if(moved){moved=false;live(glow,scene())}
  requestAnimationFrame(frame);
}
addEventListener('resize',fitAll);
setAB(-7,2,2);
if(still.matches){walking=true;walk(false)}
fitAll();
requestAnimationFrame(t=>{
  last=t;frame(t);
  performance.mark('first picture');
  exact().then(f=>{engine=f;ask();multiples()}).catch(()=>{lost=true;write()});
});
