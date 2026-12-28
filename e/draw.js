// The picture: a soft background (sky and lake, small, in one shader), and over it the sharp things: threads and sprites.
import * as THREE from "../three/three.module.js";

const FULL = `varying vec2 p; uniform vec2 size; void main(){ p = vec2(position.x*.5+.5, .5-position.y*.5)*size; gl_Position = vec4(position.xy,0.,1.); }`;
// sky: the value q = (z-z1)...(z-zn) at each point; its argument and size make the curtains, each star lends its colour
const BACK = `precision highp float;
varying vec2 p; uniform vec2 size, skyC, lakeC, mistN; uniform float skyS, lakeS, tilt, persp, mistAt, mistW, time, mid, bloom, deep; uniform int n;
uniform vec2 root[6]; uniform vec3 hue[6]; uniform vec2 post[5]; uniform vec3 postHue[5]; uniform vec2 light; uniform float lightOn; uniform vec4 drop[6];
float hash(vec2 a){ return fract(sin(dot(a, vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 a){ vec2 i=floor(a), f=fract(a); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
vec2 mul(vec2 a, vec2 b){ return vec2(a.x*b.x-a.y*b.y, a.x*b.y+a.y*b.x); }
vec3 sky(vec2 s){
  vec2 z = vec2(s.x-skyC.x, skyC.y-s.y)/skyS; z.x += mid;
  vec2 e = vec2(1,0); float L = 0., W = 0., near = 0.; vec3 tint = vec3(0);
  for (int i=0;i<6;i++){ if(i>=n) break; vec2 d = z-root[i]; float r2 = dot(d,d)+1e-5; e = mul(e, d/sqrt(r2)); L += .5*log(r2); float w = 1./(r2*r2+.004); tint += w*hue[i]; W += w; near += exp(-r2*5.); }
  tint /= W;
  float g = .85*sin(L*1.05 - time*.33) + time*.05;
  vec2 t = vec2(cos(g), sin(g)), e2 = mul(e,e), a = mul(e2, t), b = mul(mul(e2,e), vec2(cos(-g*1.7+1.), sin(-g*1.7+1.)));
  float silk = pow(.5+.5*a.x, 3.), fine = pow(.5+.5*b.x, 7.);
  z.x -= mid;
  float far = exp(-pow(dot(z,z)/6.2, 2.));
  float h = clamp(s.y/size.y*1.9, 0., 1.);
  vec3 base = mix(vec3(.016,.022,.062), vec3(.075,.045,.120), h);
  vec3 c = base + tint*far*(.17*silk + .10*fine)*(1.+bloom*1.6) + tint*near*.13;
  return c;
}
vec3 lake(vec2 s, float side){
  vec2 d = vec2(s.x-lakeC.x, lakeC.y-s.y)/lakeS; float Y = d.y/(tilt-persp*d.y), X = d.x*(1.+persp*Y); vec2 u = vec2(X,Y);
  vec2 nrm = .020*vec2(cos(u.x*5.+u.y*3.+time*.7)+cos(u.x*2.1-u.y*7.+time*.9), 1.6*cos(u.y*11.+u.x*1.7-time*.8)+cos(u.y*17.-u.x*4.+time*1.3));
  float crest = 0.;
  for (int i=0;i<6;i++){ float age = time-drop[i].z; if (age<0.||age>5.) continue; vec2 q=u-drop[i].xy; float r=length(q)+1e-4, x=(r-age*.62)*9.; float w = drop[i].w*exp(-x*x*.22)*exp(-age*.9)*sin(x*2.2); nrm += q/r*w*.10; crest += abs(w)*exp(-age*.4); }
  vec2 m = s - 2.*side*mistN; m += vec2(nrm.x*340., nrm.y*520.);
  float reach = exp(-side/lakeS*.62);
  vec3 c = vec3(.010,.030,.050) + vec3(.004,.020,.030)*reach + sky(m)*vec3(.55,.72,.78)*(.16+.55*reach);
  // depth lines: where the product of the distances to the posts is the same
  float D = 0.; for (int k=0;k<5;k++){ if(k>=n-1) break; vec2 q=u-post[k]+nrm*.6; float r2=dot(q,q); D += .5*log(r2+1e-4); c += postHue[k]*(.014/(r2+.045) + .10*exp(-r2*26.)); }
  float line = pow(.5+.5*cos(7.*D + time*.35), 9.); c += vec3(.05,.11,.13)*line*exp(-dot(u,u)*.22)*.55;
  // the light on the water, and its broken reflection toward the eye
  vec2 q = u-light+nrm*1.2; float r2 = dot(q,q); vec3 warm = vec3(1.,.86,.62);
  c += lightOn*warm*(.050/(r2+.06) + .10*exp(-r2*1.1));
  float down = -(q.y); c += lightOn*warm*.50*exp(-pow((q.x+nrm.x*4.)/.075,2.))*smoothstep(0.,.12,down)*exp(-down*1.5)*(.35+.65*smoothstep(-.3,.9,sin(u.y*34.+nrm.x*50.-time*2.)));
  c += crest*vec3(.10,.16,.17);
  return c*(1.+bloom*.35);
}
void main(){
  float side = dot(p, mistN)-mistAt, f = (noise(p*.011+vec2(time*.05,0.))+.5*noise(p*.026-vec2(time*.07,3.)))/1.5;
  float s = smoothstep(-mistW, mistW, side+(f-.5)*mistW*1.3);
  vec3 c = vec3(0); if (s<1.) c += (1.-s)*sky(p); if (s>0.) c += s*lake(p, max(side,0.));
  float b = exp(-pow(side/(mistW*1.5),2.)); c += b*(.35+.9*f)*vec3(.150,.085,.110);
  gl_FragColor = vec4(c, 1.);
}`;
const SHOW = `precision highp float; varying vec2 p; uniform vec2 size; uniform sampler2D map; uniform float fade;
float h(vec2 a){ return fract(sin(dot(a, vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec2 u = vec2(p.x/size.x, 1.-p.y/size.y); vec3 c = texture2D(map,u).rgb; vec2 q = u-.5; c *= 1.-.55*dot(q,q); c = 1.-exp(-c*1.55); c = pow(c, vec3(.90)); c += (h(gl_FragCoord.xy)-.5)/200.; gl_FragColor = vec4(c*fade,1.); }`;
const SPRITE_V = `attribute vec4 a, b, d; varying vec2 q; varying vec4 col; varying vec4 par; uniform vec2 size;
void main(){ q = position.xy; col = b; par = d; vec2 s = a.xy + position.xy*a.z*vec2(1.,-1.); gl_Position = vec4(s.x/size.x*2.-1., 1.-s.y/size.y*2., 0., 1.); }`;
const SPRITE_F = `precision highp float; varying vec2 q; varying vec4 col, par;
float petals(float r){ float t = atan(q.y,q.x)+par.w; return r*(1.+(par.y<1.?0.:.15)*cos(par.y*t)); }
void main(){
  float r = length(q), w = fwidth(r)*1.2, cut = smoothstep(1.,.65,r); vec3 c = vec3(0); float a = 0.;
  if (par.x < .5) { c = col.rgb*(pow(max(1.-r,0.),3.) + .9*exp(-r*r*60.)); }                      // glow
  else if (par.x < 1.5) { float d = r-petals(.30), in_ = 1.-smoothstep(-w,w,d); vec3 core = mix(vec3(1.,.985,.95), col.rgb, smoothstep(.02,.27,r)); // star
    c = core*in_ + col.rgb*(1.-in_)*(.75*exp(-max(d,0.)*13.)+.28*exp(-max(d,0.)*3.6))*cut; a = in_; }
  else if (par.x < 2.5) { float d = r-petals(.42), t = .022+.012*par.z, l = smoothstep(t+w,t-w,abs(d)); // ring
    c = col.rgb*(l*(.85+.3*par.z) + (.16+.5*par.z)*exp(-abs(d)*11.)*cut); a = max(l, .38*(1.-smoothstep(-.02,.02,d))); }
  else if (par.x < 3.5) { float d = r-.55, l = smoothstep(.09+w,.09-w,abs(d)), f = (1.-smoothstep(-w,w,d))*par.z; // bead: full one way, hollow the other
    c = col.rgb*(max(l,f) + .35*exp(-abs(d)*7.)*cut); a = max(l, max(f, .5*(1.-smoothstep(-w,w,d)))); }
  else { float d = abs(r-par.y); c = col.rgb*(exp(-d*d*900.)+.25*exp(-d*14.))*cut; }                   // a wave
  gl_FragColor = vec4(c, a)*col.a;
}`;
const LINE_V = `attribute vec4 tint; varying float v; varying vec4 col; uniform vec2 size; void main(){ v = position.z; col = tint; gl_Position = vec4(position.x/size.x*2.-1., 1.-position.y/size.y*2., 0., 1.); }`;
const LINE_F = `precision highp float; varying float v; varying vec4 col; void main(){ float e = 1.-abs(v); gl_FragColor = vec4(col.rgb*col.a*(exp(-v*v*38.)+.24*e*e), 0.); }`;

export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const SPRITES = 420, POINTS = 5000;

export function painter() {
  const gl = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "high-performance", stencil: false, depth: false });
  gl.autoClear = false;
  const canvas = gl.domElement, eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), size = new THREE.Vector2(1, 1);
  const soft = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const V = (k, m) => Array.from({ length: k }, m), v2 = () => new THREE.Vector2(9, 9), v3 = () => new THREE.Vector3();
  const u = { size: { value: size }, skyC: { value: v2() }, lakeC: { value: v2() }, mistN: { value: v2() }, light: { value: v2() }, root: { value: V(6, v2) }, post: { value: V(5, v2) }, hue: { value: V(6, v3) }, postHue: { value: V(5, v3) }, drop: { value: V(6, () => new THREE.Vector4(0, 0, -99, 0)) }, n: { value: 2 } };
  for (const k of ["skyS", "lakeS", "tilt", "persp", "mistAt", "mistW", "time", "mid", "bloom", "deep", "lightOn"]) u[k] = { value: 0 };
  const flat = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = (vertexShader, fragmentShader, uniforms, geometry = flat, more = {}) => {
    const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...more }));
    m.frustumCulled = false;
    const s = new THREE.Scene(); s.add(m);
    return s;
  };
  const over = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  const back = quad(FULL, BACK, u), show = quad(FULL, SHOW, { size: u.size, map: { value: soft.texture }, fade: { value: 0.3 } }), fade = show.children[0].material.uniforms.fade;

  const g = new THREE.InstancedBufferGeometry(), data = {};
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)).setIndex([0, 1, 2, 0, 2, 3]);
  for (const k of ["a", "b", "d"]) g.setAttribute(k, data[k] = new THREE.InstancedBufferAttribute(new Float32Array(4 * SPRITES), 4).setUsage(THREE.DynamicDrawUsage));
  const lines = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(6 * POINTS), 3).setUsage(THREE.DynamicDrawUsage), tint = new THREE.BufferAttribute(new Float32Array(8 * POINTS), 4).setUsage(THREE.DynamicDrawUsage), index = [];
  for (let i = 0; i < POINTS - 1; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  lines.setAttribute("position", at).setAttribute("tint", tint).setIndex(index);
  const threads = quad(LINE_V, LINE_F, { size: u.size }, lines, { ...over, side: THREE.DoubleSide }), things = quad(SPRITE_V, SPRITE_F, { size: u.size }, g, over);
  let ns = 0, np = 0, W = 1, H = 1, ratio = 2.5, coarse = 0.6;

  function resize(w, h) {
    W = w; H = h; size.set(w, h);
    ratio = Math.min(ratio, devicePixelRatio || 1); gl.setSize(w, h); fit();
  }
  function fit() { gl.setPixelRatio(ratio); soft.setSize(Math.max(2, Math.round(W * coarse)), Math.max(2, Math.round(H * coarse))); }
  const api = {
    canvas, u, fade,
    resize,
    coarser() { if (coarse <= 0.3 && ratio <= 1.5) return false; api.before = [coarse, ratio]; if (coarse > 0.3) coarse *= 0.8; else ratio = 1.5; fit(); return true; },
    finer() { if (api.before) { [coarse, ratio] = api.before; fit(); } },
    begin() { ns = 0; np = 0; },
    sprite(kind, x, y, half, c, alpha = 1, m = 0, extra = 0, turn = 0) {
      if (ns >= SPRITES || alpha <= 0.002) return;
      const i = 4 * ns++;
      data.a.array.set([x, y, half, 0], i); data.b.array.set([c[0], c[1], c[2], alpha], i); data.d.array.set([kind, m, extra, turn], i);
    },
    // a line through the points; alpha is a number or a function of the place along it, 0..1
    line(pts, width, c, alpha = 1) {
      const k = pts.length;
      if (k < 2 || np + k + 2 > POINTS) return;
      const put = (x, y, v, a) => { at.array.set([x, y, v], 3 * put.i); tint.array.set([c[0], c[1], c[2], a], 4 * put.i++); };
      put.i = 2 * np;
      for (let i = 0; i < k; i++) {
        const p = pts[Math.max(0, i - 1)], q = pts[Math.min(k - 1, i + 1)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, x = -dy / l * width, y = dx / l * width, a = typeof alpha === "function" ? alpha(i / (k - 1)) : alpha;
        if (i === 0) { put(pts[0][0] + x, pts[0][1] + y, 1, 0); put(pts[0][0] - x, pts[0][1] - y, -1, 0); np++; }
        put(pts[i][0] + x, pts[i][1] + y, 1, a); put(pts[i][0] - x, pts[i][1] - y, -1, a); np++;
        if (i === k - 1) { put(pts[i][0] + x, pts[i][1] + y, 1, 0); put(pts[i][0] - x, pts[i][1] - y, -1, 0); np++; }
      }
    },
    end() {
      g.instanceCount = ns; for (const k in data) data[k].needsUpdate = true;
      lines.setDrawRange(0, Math.max(0, 6 * (np - 1))); at.needsUpdate = tint.needsUpdate = true;
      gl.setRenderTarget(soft); gl.render(back, eye);
      gl.setRenderTarget(null); gl.render(show, eye); if (np) gl.render(threads, eye); if (ns) gl.render(things, eye);
    },
  };
  return api;
}
