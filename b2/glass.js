// The surface F(X) = c in space, orthographic view from any side, one ray for each pixel.
// kind 0: the product of the d_i, 1: the sum of the 1/d_i, 2: the sum of the d_i, with d_i = |X - p_i|.
const vs = `#version 300 es
out vec2 uv;
void main() {
  vec2 v = vec2(gl_VertexID==1 ? 3. : -1., gl_VertexID==2 ? 3. : -1.);
  gl_Position = vec4(v,0.,1.);
  uv = v;
}`;
const fs = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform vec4 frame; // half width and height of the picture, and its middle, in units of the space
uniform vec2 p[5];
uniform vec3 R,U,N;
uniform int n,kind;
uniform float c,rho,px,time,flat_,tilt;

const float HALO=.5;
float sq(float x) {return x*x;}
float light(float x,float w) {return 1./(1.+sq(x/w));}
float noise(vec2 q) {
  vec3 r=fract(q.xyx*vec3(.133,.121,.109));
  r+=dot(r,r.yzx+33.33);
  return fract((r.x+r.y)*r.z);
}
vec3 spectrum(float t) {return .5+.5*cos(6.28318*(t+vec3(.32,.12,-.12)));}

// How far a point outside can go in any direction without crossing the surface;
// every d_i falls by at most s along a way of length s.
float room(vec3 X) {
  float a=1.,b=0.,s=0.,m=1e9;
  for(int i=0;i<n;i++) {
    float d=max(length(X-vec3(p[i],0.)),1e-5);
    a*=d;b+=1./d;s+=d;m=min(m,d);
  }
  return kind==0 ? (1.-c/a)/b : kind==1 ? m*(1.-b/c) : (s-c)/float(n);
}
vec3 normal(vec3 X) {
  vec3 g=vec3(0.);
  for(int i=0;i<n;i++) {
    vec3 v=X-vec3(p[i],0.);float d=max(length(v),1e-4);
    g+=kind==0 ? v/(d*d) : kind==1 ? v/(d*d*d) : v/d;
  }
  return normalize(g+N*1e-6);
}
// on the plane z = 0, > 0 inside; first the function itself, then divided by its slope
vec2 inside(vec2 q) {
  float a=1.,b=0.,s=0.;vec2 g=vec2(0.);
  for(int i=0;i<n;i++) {
    vec2 v=q-p[i];float d=max(length(v),1e-4);
    a*=d;b+=1./d;s+=d;
    g+=kind==0 ? v/(d*d) : kind==1 ? v/(d*d*d) : v/d;
  }
  float f=kind==0 ? log(c/a) : kind==1 ? b-c : c-s;
  return vec2(f,f/max(length(g),.5));
}

vec3 studio(vec3 r,float phase,float t) {
  float x=r.x,y=r.y,z=r.z;
  float h=.66*y+.49*x-.32*z+.43*x*x+.07*sin(t);
  float j=.61*x-.31*y+.50*z-.21*y*y+.06*cos(1.4*t);
  float q=.74*y-.45*x+.42*z-.50*z*z;
  vec3 v=vec3(.03,.05,.14);
  v+=vec3(.09,.32,.88)*light(h+.52,.32);
  v+=vec3(.21,.86,.99)*light(h+.55,.075)*smoothstep(-.45,.25,z-x);
  v+=vec3(.73,.99,1.)*light(h+.62,.012)*smoothstep(-.34,.47,z-x);
  v+=vec3(.36,.18,.93)*light(j+.31,.17);
  v+=vec3(.96,.49,.28)*light(h-.54,.13)*(.7+.5*x);
  v+=vec3(1.,.87,.64)*light(h-.51,.025)*(.6+.6*x);
  v+=vec3(.92,.73,.98)*light(j-.60,.11);
  v+=vec3(1,.99,.98)*light(j-.68,.013);
  v+=spectrum(q*.6+phase)*light(q+.77,.24);
  v+=vec3(1.,.92,.9)*light(q+.7,.045)*smoothstep(-.4,.12,-x);
  return v;
}
vec3 film(vec3 X) {
  vec3 w=normal(X);
  vec3 m=vec3(dot(w,R),-dot(w,U),max(dot(w,N),0.));
  vec3 r=reflect(vec3(0,0,-1),m);
  float z=.5+.5*dot(X,N),rim=1.-m.z;
  float phase=.22*z-.15*m.x+.10*m.y+.035*sin(time);
  vec3 base=spectrum(phase+.21*rim);
  vec3 v=vec3(.005,.008,.042)+base*.075;
  v+=vec3(.32,.09,.68)*light(m.y+.7*m.x+.9,.29);
  v+=vec3(.01,.57,.74)*light(m.y+.7*m.x-.73,.28);
  v+=studio(r,phase,time)*(.13+1.06*rim*rim);
  v+=vec3(.6,.94,1.)*pow(max(0.,dot(r,normalize(vec3(-.56,-.58,.58)))),55.)*2.;
  v+=vec3(.94,.99,1.)*light(rim-.82,.049);
  v+=vec3(.54,.88,1.)*light(rim-.94,.15);
  return v/(.9+.42*v);
}

void main() {
  vec2 q=uv*frame.xy-frame.zw;
  vec3 o=q.x*R+q.y*U;
  vec3 v=vec3(.021,.024,.060)+vec3(.025,.041,.090)/(1.+.4*dot(q,q));

  // the plane z = 0 with its grid of width 1/2 and the slice of the surface
  float k0=-q.y*tan(min(tilt,1.4));
  vec2 g=(o+k0*N).xy;
  vec2 ins=inside(g);
  float in_=ins.x,wide=max(fwidth(in_),1e-6);
  float fade=smoothstep(2.9,1.6,length(g));
  vec2 f=abs(fract(g*2.+.5)-.5)/max(fwidth(g*2.),vec2(1e-5));
  vec2 ax=abs(g)/max(fwidth(g),vec2(1e-5));
  float grid=(max(1.-f.x,0.)+max(1.-f.y,0.))*.10+(max(1.3-ax.x,0.)+max(1.3-ax.y,0.))*.26;
  grid=min(grid,.5)*fade;
  float cut=1.-smoothstep(1.1,2.4,abs(in_)/wide);
  float area=smoothstep(-wide,wide,in_);
  vec3 lines=vec3(.55,.62,1.)*grid;
  // the axis z > 0
  float up=q.y/max(sin(tilt),.02),kz=cos(tilt)*up;
  float axis=(1.-smoothstep(.5,1.5,abs(q.x)/px))*step(0.,up)*step(up,1.7)*smoothstep(.1,.4,tilt)*.45;

  v+=lines+vec3(1.,.72,.36)*cut*.55*(1.-flat_)+vec3(.55,.62,1.)*axis;
  vec3 disc=mix(v,vec3(.20,.13,.42)+lines*1.2+vec3(.10,.26,.44)*light(ins.y,.35),area*.8);
  disc=mix(disc,vec3(1.,.86,.62),cut);
  disc+=vec3(.5,.32,.15)*light(ins.y/px,7.)*.55;

  // the ray, from the front
  // every point of the solid has distance <= rho from some p_i: only the balls of radius rho+HALO matter
  float k=-1e9,last=1e9,apart=1e9,glow=0.;
  for(int i=0;i<n;i++) {
    vec3 P=vec3(p[i],0.);vec2 e=q-vec2(dot(P,R),dot(P,U));
    float a=dot(e,e),h=sq(rho+HALO)-a,m=dot(P,N);
    glow+=1./(1.+95.*a);apart=min(apart,a);
    if(h>0.) {h=sqrt(h);k=max(k,m+h);last=min(last,m-h);}
  }
  if(k>last&&flat_<.999) {
    float least=1e9,s=0.;
    vec3 X=o+k*N,best=X;bool hit=false;
    for(int i=0;i<72;i++) {
      X=o+k*N;s=room(X);
      if(s<least) {least=s;best=X;}
      if(s<px*.12) {hit=true;break;}
      k-=s;
      if(k<last) break;
    }
    float cover=hit ? 1. : 1.-smoothstep(px*.12,px*.8,least);
    if(cover>0.) {
      vec3 w=film(best);
      float kh=dot(best,N);
      // seen through the glass, dimmer; in front of it, bright
      float before=smoothstep(-px,px,k0-kh);
      w+=lines*mix(.35,1.,before)*(1.-area*.4)+vec3(1.,.72,.36)*cut*mix(.35,.95,before);
      w+=vec3(.55,.62,1.)*axis*mix(.35,1.,smoothstep(-px,px,kz-kh));
      w+=vec3(1.,.38,.12)*glow*.42;
      v=mix(v,w,cover);
    }
    v+=vec3(.05,.10,.20)*light(max(least,0.),.10)*(1.-cover)*smoothstep(0.,HALO,rho+HALO-sqrt(apart));
  }
  v=mix(v,disc,flat_);
  color=vec4(v+(noise(gl_FragCoord.xy)-.5)/65.,1.);
}`;

export function glass(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,depth:false,antialias:false,stencil:false});
  if(!gl) return null;
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const at={};
  for(const k of ['frame','p','R','U','N','n','kind','c','rho','px','time','flat_','tilt']) at[k]=gl.getUniformLocation(program,k);
  return ({frame,points,cam,kind,c,px,time,flat})=>{
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform4fv(at.frame,frame);
    const list=new Float32Array(10);points.forEach((q,i)=>list.set(q,2*i));
    gl.uniform2fv(at.p,list);
    for(const k of ['R','U','N']) gl.uniform3fv(at[k],cam[k]);
    gl.uniform1i(at.n,points.length);gl.uniform1i(at.kind,kind);
    for(const [k,x] of Object.entries({c,rho:kind===0?c**(1/points.length):kind===1?points.length/c:c/points.length,px,time,tilt:cam.tilt,flat_:flat})) gl.uniform1f(at[k],x);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}
