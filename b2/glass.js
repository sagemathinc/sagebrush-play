// The surface F(X) = c in space, seen by an eye anywhere, outside or inside the solid, one ray for each pixel.
// All places are measured from the point the eye looks at, so that they stay sharp close by.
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
uniform vec4 frame; // half width and height of the picture, and its middle, in units of the focal length
uniform vec3 p[5]; // the points
uniform vec3 R,U,N,eye,to; // right, up, towards the eye; the eye; the point it looks at (from the origin)
uniform vec4 px,py,pz,on; // the first four again, by coordinates; on: 1 for those in use
uniform float px5,py5,pz5,on5,logc;
uniform int n,kind;
uniform float c,rho,high,pix,thick,glowing,time,flat_; // high: the eye's height over z = 0; pix: angle of a pixel; glowing: pixels for one CSS pixel
const float HALO=.5;

float sq(float x) {return x*x;}
vec4 sq4(vec4 x) {return x*x;}
float light(float x,float w) {return 1./(1.+sq(x/w));}
float noise(vec2 q) {
  vec3 r=fract(q.xyx*vec3(.133,.121,.109));
  r+=dot(r,r.yzx+33.33);
  return fract((r.x+r.y)*r.z);
}
vec3 spectrum(float t) {return .5+.5*cos(6.28318*(t+vec3(.32,.12,-.12)));}

// on the ray eye + k dir: d_i^2 = (k - m_i)^2 + h_i; the first four points in a vector, the fifth beside it
vec4 mid,hh;float mid5,h5;
float sum(vec4 v,float w) {return dot(v,on)+w*on5;}
float most(vec4 v,float w) {v*=on;return max(max(max(v.x,v.y),max(v.z,v.w)),w*on5);} // (at least 0 if one is missing)
// the s > 0 with t = g s + q s^2, for t, q >= 0
float reach(float g,float q,float t) {float r=sqrt(g*g+4.*q*t);return g>0. ? 2.*t/(g+r) : (r-g)/max(2.*q,1e-12);}
// z: the function that is 0 on the surface (> 0 outside); w: its derivative along the ray;
// y: how far along the ray the point can go for certain without meeting the surface; x: the same in any direction (outside)
vec4 along(float k,float side) {
  vec4 u=k-mid,d2=max(u*u+hh,1e-12),r=inversesqrt(d2),l=u*r*r; // l: slope of log d_i, r: 1/d_i
  float u5=k-mid5,e2=max(u5*u5+h5,1e-12),r5=inversesqrt(e2),l5=u5*r5*r5;
  float b=sum(r,r5),z,g;
  if(kind==0) {z=.5*sum(log(d2),log(e2))-logc;g=sum(l,l5);}
  else if(kind==1) {z=c-b;g=sum(l*r,l5*r5);}
  else {z=sum(d2*r,e2*r5)-c;g=sum(u*r,u5*r5);}
  if(side<0.) { // inside: d_i^2 is a square function of k; log(1+x) <= x, (1+x)^(-1/2) >= 1-x/2, (1+x)^(1/2) <= 1+x/2
    float q=.5*(kind==0 ? sum(r*r,r5*r5) : kind==1 ? sum(r*r*r,r5*r5*r5) : b),t=max(-z,0.);
    return vec4(0.,reach(g,q,t),z,g);
  }
  if(kind==2) return vec4(z/float(n),z/max(-g,1e-9),z,g); // convex: the tangent stays below
  // d_i stays above its tangent. As far as no d_i can be halved: log(1+x) >= x-x^2, 1/(1+x) <= 1-x+2x^2
  float w=kind==0 ? sum(l*l,l5*l5) : 2.*sum(l*l*r,l5*l5*r5);
  float far=min(reach(-g,w,max(z,0.)),.5/max(most(-l,-l5),1e-9));
  return vec4(kind==0 ? (1.-exp(-z))/b : (1.-b/c)/most(r,r5),far,z,g);
}
vec3 gradient(vec3 X) { // of the function z above
  vec3 g=vec3(0.);
  for(int i=0;i<n;i++) {
    vec3 v=X-p[i];float d=max(length(v),1e-4);
    g+=kind==0 ? v/(d*d) : kind==1 ? v/(d*d*d) : v/d;
  }
  return g;
}
// on the plane z = 0: > 0 inside, the function itself, then divided by its slope; and the distance to the nearest point
vec3 inside(vec2 q) {
  float a=1.,b=0.,s=0.,m=1e9;vec2 g=vec2(0.);
  for(int i=0;i<n;i++) {
    vec2 v=q-p[i].xy;float d=max(length(v),1e-5);
    a*=d;b+=1./d;s+=d;m=min(m,d);
    g+=kind==0 ? v/(d*d) : kind==1 ? v/(d*d*d) : v/d;
  }
  float f=kind==0 ? log(c/a) : kind==1 ? b-c : c-s;
  return vec3(f,f/max(length(g),.5),m);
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
vec3 film(vec3 X,vec3 V,float side) { // V: towards the eye; side -1: seen from inside
  vec3 w=normalize(side*gradient(X)+V*1e-6),r1=normalize(R-V*dot(R,V)),u1=cross(V,r1);
  vec3 m=vec3(dot(w,r1),-dot(w,u1),max(dot(w,V),0.));
  vec3 r=reflect(vec3(0,0,-1),m);
  float z=.5+.5*dot(X+to,N),rim=1.-m.z;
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
  vec3 dir=normalize(q.x*R+q.y*U-N);
  float cosine=-dot(dir,N),foot=pix*cosine; // foot: width of a pixel at the distance 1
  vec2 Q=q*dot(eye,N);
  vec3 v=vec3(.021,.024,.060)+vec3(.025,.041,.090)/(1.+.4*dot(Q,Q));

  // the plane z = 0 with its grid of width 1/2 and the slice of the surface
  float k0=-high/dir.z;
  bool front=k0>0.&&k0<1e4;
  if(!front) k0=1e4;
  vec2 g=(eye+k0*dir).xy,G=g+to.xy;
  vec3 ins=inside(g);
  float in_=ins.x,wide=max(fwidth(in_),1e-7);
  float fade=front ? smoothstep(2.9,1.6,length(G)) : 0.;
  vec2 wg=max(fwidth(G),vec2(1e-6)),f=abs(fract(G*2.+.5)-.5)/(2.*wg*thick);
  vec2 ax=abs(G)/(wg*thick);
  float grid=(max(1.-f.x,0.)+max(1.-f.y,0.))*.10+(max(1.3-ax.x,0.)+max(1.3-ax.y,0.))*.26;
  grid=min(grid,.5)*fade;
  // the slice lies within rho of the points: elsewhere nothing is drawn, whatever a pixel near the horizon says
  bool here=front&&ins.z<rho*1.02+6.*k0*foot/max(abs(dir.z),.01);
  float cut=here ? 1.-smoothstep(1.1*thick,1.1*thick+1.3,abs(in_)/wide) : 0.;
  float area=here ? smoothstep(-wide,wide,in_) : 0.;
  vec3 lines=vec3(.55,.62,1.)*grid;
  // the axis z > 0: where the ray passes it nearest
  vec3 E=eye+to;
  vec2 dn=dir.xy;
  float kz=-dot(E.xy,dn)/max(dot(dn,dn),1e-9),up=E.z+kz*dir.z;
  float axis=kz>0. ? (1.-smoothstep(.5*thick,.5*thick+1.,length(E.xy+kz*dn)/(kz*foot)))*step(0.,up)*step(up,1.7)*smoothstep(.1,.4,length(N.xy))*.45 : 0.;

  v+=lines+vec3(1.,.72,.36)*cut*.55*(1.-flat_)+vec3(.55,.62,1.)*axis;
  vec3 disc=mix(v,vec3(.20,.13,.42)+lines*1.2+vec3(.10,.26,.44)*light(ins.y,.35),area*.8);
  disc=mix(disc,vec3(1.,.86,.62),cut);
  if(here) disc+=vec3(.5,.32,.15)*light(ins.y/(k0*foot*thick),7.)*.55;

  // the ray. Every point of the solid has distance <= rho from some p_i: only the balls of radius rho+HALO matter
  vec4 X=px-eye.x,Y=py-eye.y,Z=pz-eye.z;
  vec3 P5=vec3(px5,py5,pz5)-eye;
  mid=X*dir.x+Y*dir.y+Z*dir.z;mid5=dot(P5,dir);
  hh=sq4(X-mid*dir.x)+sq4(Y-mid*dir.y)+sq4(Z-mid*dir.z);P5-=mid5*dir;h5=dot(P5,P5);
  float k=1e9,last=-1e9,apart=1e9,glow=0.;
  for(int i=0;i<n;i++) {
    float m=i<4 ? mid[i] : mid5,a=i<4 ? hh[i] : h5,b=sq(rho+HALO)-a;
    if(m>0.) glow+=1./(1.+.0117*a/sq(m*foot*glowing));
    if(b>0.) {b=sqrt(b);if(m+b>0.) {k=min(k,max(m-b,0.));last=max(last,m+b);apart=min(apart,m>0. ? a : a+m*m);}}
  }
  if(k<last&&flat_<.999) {
    float cover=0.,least=1e9,side=1.,kh=k,edge=0.,ke=k;
    vec4 s=along(k,1.);
    if(s.z<0.) { // the eye is in the solid: the surface from inside
      side=-1.;cover=1.;
      for(int i=0;i<40;i++) {float t=along(k,-1.).y;k+=t;if(t<k*foot*.1+1e-7) break;}
      kh=k;
    } else {
      float miss=1e9,k1=k;vec4 s1=s;bool over=false;
      least=s.x;
      for(int i=0;i<60;i++) {
        if(s.y<k*foot*.1+1e-7) {cover=1.;kh=k;break;}
        if(s.w>0.&&s1.w<0.) { // the ray was nearest between k1 and k: find it, for a smooth outline
          float a=k1,b=k,ga=s1.w,gb=s.w,x=k;vec4 e=s;
          for(int j=0;j<4;j++) {x=mix(a,b,clamp(ga/(ga-gb),.05,.95));e=along(x,1.);if(e.w<0.) {a=x;ga=e.w;} else {b=x;gb=e.w;}}
          float near=e.z/(max(length(gradient(eye+x*dir)),1e-4)*x*foot);
          if(near<miss) {miss=near;ke=x;}
          least=min(least,e.x);
        }
        k1=k;s1=s;k+=s.y;
        if(k>last) {over=true;if(s1.w>=0.) break;k=last;s=along(k,1.);if(s.w<=0.) {least=min(least,s.x);break;}}
        else s=along(k,1.);
        least=min(least,s.x);
      }
      if(!over&&cover<1.) {cover=1.;kh=k;} // (steps used up close to the surface)
      edge=1.-smoothstep(0.,1.2,miss);
      if(cover<1.) {cover=edge;edge=0.;kh=ke;}
    }
    if(cover>0.) {
      vec3 w=film(eye+kh*dir,-dir,side);
      if(edge>0.) w=mix(w,film(eye+ke*dir,-dir,side),edge); // the outline of a nearer part
      // seen through the glass, dimmer; in front of it, bright
      float soft=2.*kh*foot,before=smoothstep(-soft,soft,kh-k0);
      w+=lines*mix(.35,1.,before)*(1.-area*.4)+vec3(1.,.72,.36)*cut*mix(.35,.95,before);
      w+=vec3(.55,.62,1.)*axis*mix(.35,1.,smoothstep(-soft,soft,kh-kz));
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
  for(const k of ['frame','p','px','py','pz','on','px5','py5','pz5','on5','logc','R','U','N','eye','to','n','kind','c','rho','high','pix','thick','glowing','time','flat_']) at[k]=gl.getUniformLocation(program,k);
  // cam: as move.js gives it; view: width and height of the picture; density: pixels for one CSS pixel
  return ({cam,view,density,points,kind,c,rho,time,flat})=>{
    gl.viewport(0,0,canvas.width,canvas.height);
    const F=cam.focus,{to,d,dist}=cam;
    gl.uniform4f(at.frame,view.W/2/F,view.H/2/F,(cam.x-view.W/2)/F,(view.H/2-cam.y)/F);
    const list=new Float32Array(15);points.forEach((q,i)=>list.set([q[0]-to[0],q[1]-to[1],-to[2]],3*i));
    gl.uniform3fv(at.p,list);
    const all=[0,1,2,3,4].map(i=>[...list.subarray(3*i,3*i+3),+(i<points.length)]);
    ['px','py','pz','on'].forEach((k,j)=>{gl.uniform4fv(at[k],all.slice(0,4).map(q=>q[j]));gl.uniform1f(at[k+'5'],all[4][j])});
    gl.uniform3fv(at.R,cam.r);gl.uniform3fv(at.U,cam.u);gl.uniform3fv(at.N,d);gl.uniform3fv(at.to,to);
    gl.uniform3fv(at.eye,d.map(x=>x*dist));
    gl.uniform1i(at.n,points.length);gl.uniform1i(at.kind,kind);
    for(const [k,x] of Object.entries({c,logc:Math.log(c),rho,high:cam.eye[2],pix:1/F/density,thick:Math.max(1,density/1.5),glowing:density,time,flat_:flat})) gl.uniform1f(at[k],x);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}
