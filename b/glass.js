// Orthographic view along z. All foci are in z=0, so each pixel only
// needs the positive root of a monotone cubic in z².
const vs = `#version 300 es
out vec2 uv;
void main() {
  vec2 v = vec2(gl_VertexID==1 ? 3. : -1., gl_VertexID==2 ? 3. : -1.);
  gl_Position = vec4(v,0.,1.);
  uv = vec2(v.x,-v.y);
}`;
const fs = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform vec2 frame, a,b,c;
uniform float time;
uniform vec3 spark;

float sq(float x) {return x*x;}
float light(float x,float w) {return 1./(1.+sq(x/w));}
float noise(vec2 p) {
  vec3 r=fract(p.xyx*vec3(.133,.121,.109));
  r+=dot(r,r.yzx+33.33);
  return fract((r.x+r.y)*r.z);
}
vec3 spectrum(float t) {
  return .5+.5*cos(6.28318*(t+vec3(.32,.12,-.12)));
}

vec3 studio(vec3 r,float phase, float t) {
  // Curved softboxes and the edge of the dark studio reflected in the film.
  float x=r.x, y=r.y, z=r.z;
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
void main(){
  vec2 p=uv*frame;
  vec2 A=p-a,B=p-b,C=p-c;
  vec3 d=vec3(dot(A,A),dot(B,B),dot(C,C));
  float f=d.x*d.y*d.z;
  float edge=1.-f;
  float aa=max(fwidth(edge),.0001)*.65;
  float grain=(noise(gl_FragCoord.xy)-.5)/65.;
  vec3 v=vec3(.021,.024,.060)+vec3(.025,.041,.090)/(1.+.63*dot(p,p));
  v+=vec3(.050,.067,.156)/(1.+.55*f);
  v+=vec3(.045,.097,.16)*light(edge,.43);
  if(edge > -aa) {
    float s=min(1.-min(d.x,min(d.y,d.z)),max(edge,0.)/max(.0001,dot(d,d.yzx)));
    for(int i=0;i<6;i++) {
      vec3 t=d+s;
      s-=(t.x*t.y*t.z-1.)/max(.0001,dot(t,t.yzx));
    }
    float z=sqrt(max(0.,s));
    vec3 inv=1./max(d+max(s,0.),vec3(.0001));
    vec3 n=normalize(vec3(A*inv.x+B*inv.y+C*inv.z,z*dot(inv,vec3(1.)))+vec3(0,0,.00001));
    vec3 r=reflect(vec3(0,0,-1),n);
    float rim=1.-n.z;
    float phase=.22*z-.15*n.x+.10*n.y+.035*sin(time);
    vec3 pearl=studio(r,phase,time);
    vec3 base=spectrum(phase+.21*rim);
    vec3 inner=vec3(.005,.008,.042)+base*.075;
    inner+=vec3(.32,.09,.68)*light(n.y+.7*n.x+.9,.29);
    inner+=vec3(.01,.57,.74)*light(n.y+.7*n.x-.73,.28);
    vec3 film=inner+pearl*(.11+1.06*rim*rim+.30*(1.-z));
    film+=vec3(.29,.12,.75)*light(.53*r.x-.71*r.y-.42*r.z-.37,.048);
    film+=vec3(.6,.94,1.)*pow(max(0.,dot(r,normalize(vec3(-.56,-.58,.58)))),55.)*2.;
    film+=vec3(.94,.99,1.)*light(rim-.82,.049);
    film+=vec3(.54,.88,1.)*light(rim-.94,.15);
    film+=vec3(1.,.38,.12)*dot(1./(1.+95.*d),vec3(.48)+.35*spark);
    film=film/(.9+.42*film);
    v=mix(v,film,smoothstep(-aa,aa,edge));
  }
  color=vec4(v+grain,1.);
}`;

export function glass(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,depth:false,antialias:false,stencil:false});
  if (!gl) return null;
  const program=gl.createProgram();
  for (const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const uniform=name=>gl.getUniformLocation(program,name);
  const f=uniform('frame'), t=uniform('time'), sparks=uniform('spark'), loc=['a','b','c'].map(uniform);
  return (focus,frame,time,active) => {
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2fv(f,frame);
    for(let i=0;i<3;i++) gl.uniform2fv(loc[i],focus[i]);
    gl.uniform1f(t,time);
    gl.uniform3f(sparks,+(active===0),+(active===1),+(active===2));
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}
