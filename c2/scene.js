import * as THREE from '../three/three.module.js'
import {build,poses,PETAL} from './shape.js'
const {Vector3,Matrix4,Mesh,Color}=THREE
const {PI,sin,cos,tan,max,min,sqrt,atan}=Math
const LIGHT=new Vector3(-.42,.82,.40).normalize()

const HEAD=`
uniform vec3 light;
vec3 lit(vec3 c,vec3 n,vec3 toEye,float shine){
 float d=dot(n,light),wrap=max(0.,d*.62+.38);
 vec3 h=normalize(light+toEye);
 return c*(vec3(.60,.53,.50)+vec3(.50,.52,.50)*wrap)+shine*vec3(1.,.95,.8)*pow(max(dot(n,h),0.),38.);
}
float grain(vec3 p){return fract(sin(dot(floor(p),vec3(12.9898,78.233,37.719)))*43758.5453);}
`
const MOVE=`
uniform mat4 pose[20];uniform float spread;
attribute vec3 from,to,spin,corner;attribute float face,tone;
vec3 turned(vec3 p,vec3 w){
 float a=length(w);if(a<1e-6)return p;
 vec3 k=w/a;return p*cos(a)+cross(k,p)*sin(a)+k*dot(k,p)*(1.-cos(a));
}
vec4 place(){return pose[int(face+.5)]*vec4(mix(from,to,spread)+turned(position-from,spin*spread),1.);}
`
function peels(light){
 const uniforms={pose:{value:poses(0,1)},spread:{value:0},light:{value:light},fine:{value:1},dark:{value:.17}}
 const solid=new THREE.ShaderMaterial({uniforms,vertexShader:MOVE+`
varying vec3 vN,vP,vC;varying float vT,vSide;
void main(){
 vec4 p=place();vP=p.xyz;vC=corner;vSide=step(1.5,tone);vT=tone-2.*vSide;
 vN=mat3(pose[int(face+.5)])*turned(normal,spin*spread);
 gl_Position=projectionMatrix*viewMatrix*p;
}`,fragmentShader:HEAD+`
varying vec3 vN,vP,vC;varying float vT,vSide;uniform float spread,fine;
void main(){
 vec3 n=normalize(vN),e=normalize(cameraPosition-vP),c;
 float high=0.,shine;
 vec3 w=fwidth(vC)*1.25;
 bool side=vSide>.5;if(side)high=vC.z;
 if(side){
  c=mix(vec3(1.,.50,.07),vec3(1.,.76,.24),smoothstep(.1,1.,high));
  c=mix(c,vec3(1.,.36,.05),.32*vT*(1.-high));
  c=mix(vec3(1.,.93,.72),c,smoothstep(.02,.075,high));
  float ridge=min(vC.x/w.x,vC.y/w.y);
  c=mix(vec3(1.,.91,.62),c,mix(1.,smoothstep(.0,1.3,ridge),.75*fine));
  c*=mix(1.,.70+.30*smoothstep(0.,.75,high),spread);
  shine=.16;
 }else{
  c=mix(vec3(.98,.49,.03),vec3(1.,.60,.08),vT);
  float edge=min(vC.x/w.x,min(vC.y/w.y,vC.z/w.z));
  c=mix(vec3(1.,.90,.66),c,smoothstep(.2,1.5,edge));
  shine=.22;
 }
 gl_FragColor=vec4(lit(c,n,e,shine),1.);
}`})
 const shade=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,
  stencilWrite:true,stencilFunc:THREE.EqualStencilFunc,stencilRef:0,stencilZPass:THREE.IncrementStencilOp,
  vertexShader:MOVE+`void main(){vec4 p=place();p.xyz-=vec3(-.22,1.,-.12)*p.y;p.y=-.004;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:`uniform float dark;void main(){gl_FragColor=vec4(.42,.20,.02,dark*smoothstep(0.,70.,gl_FragCoord.y));}`})
 return {uniforms,solid,shade}
}

// Solids cut off at a height: the lower part is solid, the upper part is glass.
const CUT=`varying vec3 vN,vP;
void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}`
function cutter(color,z,light,shine,alpha=1,side=THREE.DoubleSide){
 return new THREE.ShaderMaterial({transparent:alpha<1,depthWrite:alpha===1,uniforms:{alpha:{value:alpha},color:{value:new Color(color)},z,light:{value:light},shine:{value:shine}},side,vertexShader:CUT,fragmentShader:HEAD+`
varying vec3 vN,vP;uniform vec3 color;uniform float z,shine,alpha;
void main(){
 if(vP.y>z)discard;
 vec3 n=normalize(vN),e=normalize(cameraPosition-vP);if(dot(n,e)<0.)n=-n;
 gl_FragColor=vec4(lit(color,n,e,shine),alpha);
}`})
}
function glass(color,z){
 return new THREE.ShaderMaterial({uniforms:{color:{value:new Color(color)},z},side:THREE.DoubleSide,transparent:true,depthWrite:false,vertexShader:CUT,fragmentShader:`
varying vec3 vN,vP;uniform vec3 color;uniform float z;
void main(){
 if(vP.y<=z)discard;
 float f=1.-abs(dot(normalize(vN),normalize(cameraPosition-vP)));
 gl_FragColor=vec4(color,.10+.42*f*f*f);
}`})
}
const FLAT=`varying vec2 vQ;void main(){vQ=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
function section(hole,rim){
 return new THREE.ShaderMaterial({uniforms:{hole,rim},side:THREE.DoubleSide,vertexShader:FLAT,fragmentShader:`
varying vec2 vQ;uniform float hole,rim;
void main(){
 float r=length(vQ),w=fwidth(r);
 if(r>rim||r<hole)discard;
 float edge=min(rim-r,hole>0.?r-hole:9.)/w;
 vec3 c=mix(vec3(1.,.80,.30),vec3(1.,.72,.16),r);
 gl_FragColor=vec4(mix(vec3(.55,.18,.02),c,smoothstep(1.,2.4,edge)),1.);
}`})
}

export function theatre(canvas){
 let renderer
 try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,stencil:true})}catch{return null}
 renderer.outputColorSpace=THREE.LinearSRGBColorSpace
 THREE.ColorManagement.enabled=false
 const eye=new THREE.PerspectiveCamera(26,1,.1,80)
 let width=1,height=1
 // first scene: the pyramids
 const one=new THREE.Scene(),{uniforms,solid,shade}=peels(LIGHT.clone())
 const shadow=new Mesh(undefined,shade),fruit=new Mesh(undefined,solid)
 shadow.frustumCulled=fruit.frustumCulled=false
 one.add(shadow,fruit)
 const built=[];let now
 function cut(k){
  now=built[k]??=build(k)
  fruit.geometry=shadow.geometry=now.geometry
  uniforms.fine.value=k<3?1:k===3?.5:.15
 }
 function aim(target,distance,yaw,pitch){
  eye.aspect=width/height;eye.near=max(.1,distance-9);eye.far=distance+9;eye.updateProjectionMatrix()
  eye.position.set(target.x+distance*sin(yaw)*cos(pitch),target.y+distance*sin(pitch),target.z+distance*cos(yaw)*cos(pitch))
  eye.lookAt(target)
 }
 function drawPyramids(spread,yaw,pitch){
  const size=1+(now.stretch-1)*spread
  const list=poses(spread,size)
  uniforms.pose.value=list;uniforms.spread.value=spread
  // the outline of all turned pictures: so turning doesn't change the distance
  const outline=[]
  for(let i=0;i<4;i++)for(const corner of PETAL[i])for(const y of [.2*(spread-1),1]){
   const p=corner.clone().multiplyScalar(size).setY(y).applyMatrix4(list[i]),r=Math.hypot(p.x,p.z)
   for(let j=0;j<12;j++)outline.push(new Vector3(r*cos(j*PI/6),p.y,r*sin(j*PI/6)))
  }
  const target=new Vector3(0,1-spread*.6,0),half=tan(13*PI/180)
  eye.fov=26
  let far=9
  for(let round=0;round<5;round++){
   aim(target,far,0,pitch)
   let x=0,low=9,high=-9
   for(const q of outline){const p=q.clone().project(eye);x=max(x,Math.abs(p.x));low=min(low,p.y);high=max(high,p.y)}
   const lift=(low+high)/2*far*half
   target.y+=lift*cos(pitch);target.z-=lift*sin(pitch)
   far*=max(x/.97,(high-low)/1.9)
  }
  // the target lies on the axis's side that is turned away; it turns with the eye
  const back=target.z;target.x=back*sin(yaw);target.z=back*cos(yaw)
  aim(target,far,yaw,pitch)
  // the light comes from above the eye, on the left; the shadow fades when the eye goes below the net
  uniforms.light.value.set(-.40,.62,.68).normalize().applyQuaternion(eye.quaternion)
  uniforms.dark.value=.17*min(1,max(0,(pitch-.05)/.3));shadow.visible=pitch>.05
  renderer.render(one,eye)
 }
 // second scene: ball, and cylinder without two cones
 const two=new THREE.Scene(),z={value:0},rim={value:1},hole={value:0},zero={value:0},full={value:1}
 const X=1.16,turn=m=>{m.rotation.x=-PI/2;return m}
 const ball=new THREE.SphereGeometry(1,96,64),tube=new THREE.CylinderGeometry(1,1,2,96,1,true)
 const cone=new THREE.CylinderGeometry(1,0,1,96,24,true),disc=new THREE.CircleGeometry(1,96)
 const put=(geometry,material,x,y=0,flip=false)=>{const m=new Mesh(geometry,material);m.position.set(x,y,0);if(flip)m.rotation.x=PI;two.add(m);return m}
 const {BackSide,FrontSide}=THREE
 put(ball,cutter('#ff930f',z,LIGHT,.25,.8,FrontSide),-X).renderOrder=2
 put(tube,cutter('#3f8f5b',z,LIGHT,0,.5,BackSide),X).renderOrder=1
 put(tube,cutter('#3f8f5b',z,LIGHT,.12,.36,FrontSide),X).renderOrder=2
 const inner=cutter('#f7e9b9',z,LIGHT,0)
 put(cone,inner,X,.5);put(cone,inner,X,-.5,true)
 const top1=turn(put(disc,section(zero,rim),-X)),top2=turn(put(disc,section(hole,full),X))
 const ghosts=[put(ball,glass('#e8790a',z),-X),put(tube,glass('#1f6b41',z),X),put(cone,glass('#1f6b41',z),X,.5),put(cone,glass('#1f6b41',z),X,-.5,true)]
 ghosts.forEach((g,i)=>g.renderOrder=4+i)
 const sheet=turn(put(new THREE.PlaneGeometry(4.75,2.35),new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:FLAT,fragmentShader:`
varying vec2 vQ;void main(){vec2 d=(vec2(2.375,1.175)-abs(vQ))/fwidth(vQ);float e=min(d.x,d.y);
gl_FragColor=mix(vec4(.07,.31,.22,.85),vec4(.10,.45,.36,.12),smoothstep(.8,2.,e));}`}),0))
 sheet.renderOrder=3
 const pool=turn(put(new THREE.PlaneGeometry(8,5),new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{x:{value:X}},vertexShader:FLAT,fragmentShader:`
varying vec2 vQ;uniform float x;void main(){
float a=length(vec2(abs(vQ.x-.12)-x,vQ.y+.12)*vec2(1.,1.));float s=vQ.x<0.12?smoothstep(1.05,.0,a)*.55:smoothstep(1.32,.92,a)*.30;
gl_FragColor=vec4(.42,.20,.02,s);}`}),0,-1.003))
 pool.renderOrder=-1
 // the right triangle in the ball: height z, radius of the section, radius of the ball
 const ink=new THREE.MeshBasicMaterial({color:'#5a1f02',depthTest:false,transparent:true})
 const rods=[0,1,2].map(()=>{const m=put(new THREE.CylinderGeometry(.013,.013,1,8),ink,0);m.renderOrder=9;return m})
 function rod(m,x0,y0,x1,y1){
  const length=Math.hypot(x1-x0,y1-y0);m.visible=length>.01
  m.position.set((x0+x1)/2-X,(y0+y1)/2,0);m.scale.y=max(length,.01);m.rotation.z=-Math.atan2(x1-x0,y1-y0)
 }
 function drawSlices(h,raise){
  z.value=h>=1?1.01:h
  rim.value=sqrt(max(0,1-h*h));hole.value=Math.abs(h)
  top1.position.y=top2.position.y=h+.0015;sheet.position.y=h
  top1.visible=rim.value>0;top2.visible=hole.value<1
  rod(rods[0],0,0,0,h);rod(rods[1],0,h,rim.value,h);rod(rods[2],0,0,rim.value,h)
  eye.fov=9
  const half=tan(eye.fov*PI/360),wide=half*width/height
  // on an upright screen the bodies stand near the upper edge
  const far=max(2.5/wide,1.55/half)
  aim(new Vector3(0,raise?min(-.1,(1.4-far*half)/cos(.36)):-.1,0),far,0,.36)
  renderer.render(two,eye)
 }
 // where a point of the second scene is on the canvas
 function spot(x,y,z){
  const p=new Vector3(x,y,z).project(eye)
  return [(p.x+1)*width/2,(1-p.y)*height/2]
 }
 return {cut,drawPyramids,drawSlices,spot,X,
  resize(w,h){width=w;height=h;renderer.setPixelRatio(min(devicePixelRatio,2));renderer.setSize(w,h,false)}}
}
