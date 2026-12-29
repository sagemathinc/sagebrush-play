import * as T from "../three/three.module.js";

// The picture: vertices are pearls that glow, edges thin lines of light. All positions come in the coordinates of the graph.
const MOST=132,LINES=1600,TRAIL=7;
const oklch=(L,C,h)=>{ // -> linear sRGB
  const a=C*Math.cos(h),b=C*Math.sin(h),l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;
  return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s].map(x=>Math.max(0,x));
};
const turned=i=>(i*.618034+.09)%1*2*Math.PI;
export const jewel=i=>oklch(.76,i%2?.15:.17,turned(i)+.6);
export const css=c=>"rgb("+c.map(x=>Math.round(255*Math.min(1,x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055))).join()+")";

const common=`
uniform vec2 screen;uniform float px;
vec4 place(vec3 p){return projectionMatrix*modelViewMatrix*vec4(p,1.);}
`;
const pearls={
  vertexShader:common+`
attribute vec3 at;attribute vec3 tint;attribute vec4 look; // look: size, light, dim, ring
uniform float halo;varying vec2 q;varying vec3 c;varying vec4 l;varying float far;
void main(){
  vec4 v=modelViewMatrix*vec4(at,1.);
  far=clamp((-v.z-3.6)/2.8,0.,1.);
  float r=look.x*(halo>0.?4.6+1.6*look.y:1.35);
  v.xy+=position.xy*r;q=position.xy*(halo>0.?4.6+1.6*look.y:1.35);c=tint;l=look;
  gl_Position=projectionMatrix*v;
}`,
  fragmentShader:`
uniform float halo,breath;varying vec2 q;varying vec3 c;varying vec4 l;varying float far;
void main(){
  float d=length(q),w=fwidth(d);
  if(halo>0.){
    float reach=4.6+1.6*l.y,g=exp(-1.15*(max(d,1.)-.6))*smoothstep(reach,reach*.35,d)*mix(.22,1.,smoothstep(.8,1.05,d));
    float ring=l.w*(smoothstep(w*1.2,0.,abs(d-1.75)-w*.6)+.35*exp(-9.*abs(d-1.75)));
    gl_FragColor=vec4(c*g*(.34+.75*l.y)*breath*(1.-.45*far)*l.z+ring*vec3(1.,.8,.42),1.);
  }else{
    float edge=1.-smoothstep(1.-w,1.+w,d);
    if(edge<.02)discard;
    vec2 p=q-vec2(-.33,.36);
    float z=sqrt(max(0.,1.-min(d*d,1.))),rim=pow(1.-z,2.4);
    vec3 glass=c*(.30+.75*pow(z,1.4))+c*rim*1.15+vec3(1.)*.8*exp(-17.*dot(p,p))+mix(c,vec3(1.),.4)*.42*exp(-3.4*dot(q,q))+c*.55*exp(-7.*dot(q-vec2(.3,-.42),q-vec2(.3,-.42)));
    glass=mix(glass,glass*.62,far)*mix(.22,1.,l.z)*(1.+.25*l.y);
    gl_FragColor=vec4(glass*edge,edge);
  }
  #include <colorspace_fragment>
}`};
const strings={
  vertexShader:common+`
attribute vec3 a;attribute vec3 b;attribute vec3 ca;attribute vec3 cb;attribute vec4 how; // how: light, width, cut at a, cut at b
varying float s;varying vec3 c;varying float light;varying float wide;varying float along;varying float own;
void main(){
  vec3 e=b-a;float l=max(length(e),1e-5);
  vec3 A=a+e*min(.45,how.z/l),B=b-e*min(.45,how.w/l);
  vec4 u=place(A),v=place(B);
  vec2 d=(v.xy/v.w-u.xy/u.w)*screen;float n=length(d);
  d=n>1e-4?d/n:vec2(1.,0.);
  vec4 p=mix(u,v,position.x);
  wide=(1.6+9.*how.y)*px;s=position.y*wide;
  p.xy+=vec2(-d.y,d.x)*s/screen*2.*p.w;
  float z=p.w;
  c=mix(ca,cb,position.x);light=how.x*mix(1.15,.42,clamp((z-3.7)/2.7,0.,1.));
  along=position.x;own=fract(sin(dot(ca+2.*cb,vec3(12.9,78.2,37.7)))*437.5);
  gl_Position=p;
}`,
  fragmentShader:`
uniform float px,breath,time;varying float s;varying vec3 c;varying float light;varying float wide;varying float along;varying float own;
void main(){
  float d=abs(s)/px,core=smoothstep(1.25,.25,d),g=exp(-.62*d)*smoothstep(wide/px,wide/px*.4,d);
  float t=fract(time*(.07+.05*own)+own*7.),h=(along-t*1.4+.2)*9.,spark=time>0.?exp(-h*h):0.; // a light that runs along the edge
  gl_FragColor=vec4((mix(c,vec3(1.),.22+.5*spark)*core*(.72+.7*spark)+c*g*(.40*breath+.35*spark))*light,1.);
  #include <colorspace_fragment>
}`};

export function scene(canvas,labels){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"high-performance"});
  let ratio=Math.min(devicePixelRatio,2.5);
  renderer.setPixelRatio(ratio);
  const world=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.1,60),spin=new T.Group(),ink=labels.getContext("2d");
  world.add(spin);
  let far=5,W=1,H=1,cx=0,cy=0,f=1,room=100,zoom=1,goal=null,when=0,count=0,edges=[],moving=false;
  const wide={screen:{value:new T.Vector2(1,1)},px:{value:ratio},breath:{value:1},time:{value:0}};

  const quad=new T.BufferGeometry();
  quad.setAttribute("position",new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));quad.setIndex([0,1,2,0,2,3]);
  const ribbon=new T.BufferGeometry();
  ribbon.setAttribute("position",new T.Float32BufferAttribute([0,-1,0,1,-1,0,1,1,0,0,1,0],3));ribbon.setIndex([0,1,2,0,2,3]);
  const many=(shape,sizes,most)=>{
    const g=new T.InstancedBufferGeometry();
    g.index=shape.index;g.setAttribute("position",shape.getAttribute("position"));g.instanceCount=0;
    const data={};
    for(const [k,s] of Object.entries(sizes)){data[k]=new Float32Array(s*most);g.attributes[k]=new T.InstancedBufferAttribute(data[k],s).setUsage(T.DynamicDrawUsage);}
    return {g,data,told(n){g.instanceCount=n;for(const k in sizes)g.attributes[k].needsUpdate=true;}};
  };
  const V=many(quad,{at:3,tint:3,look:4},MOST),E=many(ribbon,{a:3,b:3,ca:3,cb:3,how:4},2*LINES+MOST*TRAIL+4);
  const paint=(shader,more,options)=>new T.ShaderMaterial({...shader,uniforms:{...wide,...more},transparent:true,side:T.DoubleSide,...options});
  const add={blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcColorFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,depthWrite:false};
  const body=new T.Mesh(V.g,paint(pearls,{halo:{value:0}},{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,depthWrite:true}));
  const lines=new T.Mesh(E.g,paint(strings,{},add)),glow=new T.Mesh(V.g,paint(pearls,{halo:{value:1}},{...add,depthTest:false}));
  [body,lines,glow].forEach((m,i)=>{m.frustumCulled=false;m.renderOrder=i;spin.add(m);});

  const put=(array,i,p)=>{array[3*i]=p[0];array[3*i+1]=p[1];array[3*i+2]=p[2];};
  const v=new T.Vector3();
  const seen=p=>{ // -> [x, y, nearness] on the page
    v.set(p[0],p[1],p[2]).applyQuaternion(spin.quaternion);
    const k=f/(far-v.z);
    return [cx+k*v.x,cy-k*v.y,1/(far-v.z)];
  };
  const radius=()=>Math.min(.075,.15/Math.sqrt(Math.max(count,3)))*(count>30?1.15:1);
  function aim(){
    f=zoom*room*Math.sqrt(far*far-1)*.98;
    camera.position.z=far;camera.near=far-3.5>.1?.1:.1;
    camera.fov=2*Math.atan(H/2/f)*180/Math.PI;camera.aspect=W/H;
    camera.setViewOffset(W,H,W/2-cx,H/2-cy,W,H);
    camera.updateProjectionMatrix();
  }
  return {
    size(w,h,box,atOnce){ // the whole canvas, and the part of it that is free for the graph
      const next=[box.left+box.width/2,box.top+box.height/2,Math.max(40,Math.min(box.width/2-30,box.height/2-28))];
      if(!goal||atOnce||w!==W)[cx,cy,room]=next;
      goal=next;W=w;H=h;
      renderer.setPixelRatio(ratio);wide.px.value=ratio;
      renderer.setSize(w,h,false);labels.width=w*ratio;labels.height=h*ratio;
      wide.screen.value.set(w*ratio,h*ratio);
      aim();
    },
    ease(){if(ratio>1){ratio=Math.max(1,ratio*.75);renderer.setPixelRatio(ratio);wide.px.value=ratio;labels.width=W*ratio;labels.height=H*ratio;wide.screen.value.set(W*ratio,H*ratio);aim();}},
    rest(){renderer.setSize(1,1,false);labels.width=labels.height=1;}, // nobody looks
    zoom(k){zoom=Math.max(.45,Math.min(5,zoom*k));aim();},
    home(){zoom=1;aim();},
    turn(x,y,z=0){spin.quaternion.premultiply(new T.Quaternion().setFromEuler(new T.Euler(y,x,z)));spin.quaternion.normalize();},
    pose(x,y){spin.quaternion.setFromEuler(new T.Euler(x,y,0));},
    unseen(x,y){ // the point of the plane through the middle, facing the eye, that is seen at (x, y)
      v.set((x-cx)*far/f,-(y-cy)*far/f,0).applyQuaternion(spin.quaternion.clone().invert());
      return [v.x,v.y,v.z];
    },
    spot:seen,
    nearest(at,x,y,most){
      let best=most,found=-1;
      at.forEach((p,i)=>{const [u,w,k]=seen(p),d=Math.hypot(u-x,w-y)-18*(k*far-1);if(d<best){best=d;found=i;}});
      return found;
    },
    // at: where the vertices are now; home: their places; look(i): {light, dim, ring, size}; hue(i), string(k): colours
    set({at,home,lines:joined,hue,look,string,trail,extra,appear=1}){
      count=at.length;edges=joined;moving=Boolean(trail);
      const r=radius();
      at.forEach((p,i)=>{
        const l=look(i);
        put(V.data.at,i,p);put(V.data.tint,i,hue(i));
        V.data.look.set([r*(l.size??1),l.light,l.dim,l.ring],4*i);
      });
      V.told(count);
      let k=0;
      const light=appear*Math.min(1,Math.max(.2,Math.sqrt(36/Math.max(joined.length,1)))),thick=Math.min(1,Math.max(.25,Math.sqrt(40/Math.max(joined.length,1))));
      const one=(a,b,ca,cb,l,w,ra,rb)=>{put(E.data.a,k,a);put(E.data.b,k,b);put(E.data.ca,k,ca);put(E.data.cb,k,cb);E.data.how.set([l,w,ra,rb],4*k);k++;};
      joined.forEach(([a,b],i)=>{
        const dim=Math.min(look(a).dim,look(b).dim),c=string?.(i);
        if(moving)one(home[a],home[b],[.35,.42,.7],[.35,.42,.7],.4*light,.1,r,r);
        one(at[a],at[b],c??hue(a),c??hue(b),light*(dim<1?.3:1),thick,.9*r,.9*r);
      });
      if(moving)trail.forEach((path,i)=>{for(let j=1;j<path.length;j++){const l=j/path.length;one(path[j-1],path[j],hue(i),hue(i),.9*l*l*Math.min(1,20/count+.3),.5*l,0,0);}});
      for(const [a,b,c] of extra??[])one(a,b,c,c,1.1,1,0,0);
      E.told(k);
    },
    draw(breath,home,which,dim,time){ // true: the picture is still on its way to its place
      const now=performance.now(),part=1-Math.exp(-Math.min(60,now-when)/90),gap=Math.hypot(goal[0]-cx,goal[1]-cy,goal[2]-room);
      when=now;
      if(gap>.3){cx+=part*(goal[0]-cx);cy+=part*(goal[1]-cy);room+=part*(goal[2]-room);aim();}
      wide.breath.value=breath;wide.time.value=time;
      renderer.render(world,camera);
      // the numbers belong to the places: they stay while the vertices move
      ink.setTransform(ratio,0,0,ratio,0,0);ink.clearRect(0,0,W,H);
      const px=Math.max(10,Math.min(19,24-count*.24)),r=radius(),crowd=count>70&&Math.min(W,H)<700;
      ink.textAlign="center";ink.textBaseline="middle";ink.lineJoin="round";
      home.map((p,i)=>[i,...seen(p)]).sort((a,b)=>a[3]-b[3]).forEach(([i,x,y,k])=>{
        if(crowd&&!(which&&which(i)))return; // too many numbers for a small screen
        const dx=x-cx,dy=y-cy,l=Math.hypot(dx,dy),out=r*f*k+px*.62+1,near=(k*far-.83)/.4,a=l>4?dx/l:.7,b=l>4?dy/l:-.7;
        ink.globalAlpha=Math.max(.28,Math.min(1,.42+.58*near))*(which&&!which(i)?.35:1)*dim;
        ink.font=`${(px*(.86+.14*Math.min(1.3,Math.max(0,near)))).toFixed(1)}px "STIX Two Text","Times New Roman",Times,serif`;
        const side=px*(i<9?.4:i<99?.65:.9)+3,u=Math.max(side,Math.min(W-side,x+a*out)); // never cut off by the edge of the screen
        ink.lineWidth=4;ink.strokeStyle="#070813cc";ink.strokeText(i+1,u,y+b*out);
        ink.fillStyle="#f6f4ff";ink.fillText(i+1,u,y+b*out);
      });
      return gap>.3;
    }
  };
}
