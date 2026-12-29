// The picture. Behind: a tint round each root and each branch point, and level curves of |p(z)| in the plane of z (one shader; without
// WebGL 2 the page goes on without them). In front: axes, branch points, paths, roots, on a plain canvas.
const VERTEX = `#version 300 es
in vec2 at; void main(){ gl_Position = vec4(at, 0., 1.); }`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 mid; uniform float unit, high, clear, lines; uniform int count; uniform vec2 zero[5]; uniform vec3 hue[5]; uniform float tint[5];
out vec4 color;
void main(){
  vec2 z = (vec2(gl_FragCoord.x, high - gl_FragCoord.y) - mid)*vec2(1., -1.)/unit, grad = vec2(0.);
  float size = 0., W = 0., close = 0.; vec3 mixed = vec3(0.);
  for (int i = 0; i < count; i++) {
    vec2 d = z - zero[i]; float r = dot(d, d) + 1e-7, w = 1./(r*r + .003);
    size += .5*log2(r); grad += d/r; mixed += w*hue[i]; W += w; close += tint[i]*(exp(-r*9.) + .42*exp(-r*1.5));
  }
  mixed /= W;
  float wide = length(grad)/log(2.)/unit, off = abs(fract(size - .5) - .5)/(wide + 1e-6);
  float line = (1. - smoothstep(clear*.35, clear*1.05, off))*(1. - smoothstep(.05, .22, wide))*lines;
  vec3 paper = vec3(1., .996, .985);
  vec3 c = mix(paper, mix(paper, mixed, .55), min(close, 1.)*.62);
  c = mix(c, mix(vec3(.36, .38, .46), mixed, .55), line*.22);
  color = vec4(c, 1.);
}`;

export function backdrop(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s); }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, "at"), u = {};
  gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  for (const k of ["mid", "unit", "high", "clear", "lines", "count", "zero", "hue", "tint"]) u[k] = gl.getUniformLocation(program, k);
  gl.enable(gl.SCISSOR_TEST);
  return {
    // panes: [{ box: [x, y, w, h], mid: [x, y], unit, zeros: [[x, y]], hues: [[r, g, b]], tints }], all in CSS pixels
    paint(panes, ratio) {
      const W = canvas.width, H = canvas.height;
      gl.viewport(0, 0, W, H); gl.scissor(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(u.high, H); gl.uniform1f(u.clear, ratio);
      for (const p of panes) {
        const [x, y, w, h] = p.box.map((v) => Math.round(v * ratio));
        gl.scissor(x, H - y - h, w, h);
        gl.uniform2f(u.mid, p.mid[0] * ratio, p.mid[1] * ratio); gl.uniform1f(u.unit, p.unit * ratio); gl.uniform1f(u.lines, p.lines); gl.uniform1i(u.count, p.zeros.length);
        gl.uniform2fv(u.zero, p.zeros.flat()); gl.uniform3fv(u.hue, p.hues.flat()); gl.uniform1fv(u.tint, p.tints);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    },
  };
}

export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const SERIF = `ui-serif, "New York", "Iowan Old Style", Palatino, Georgia, serif`;
export function pen(canvas) {
  const g = canvas.getContext("2d");
  const api = {
    g,
    begin(ratio) { g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.lineCap = g.lineJoin = "round"; },
    inside([x, y, w, h], draw) { g.save(); g.beginPath(); g.roundRect(x, y, w, h, 14); g.clip(); draw(); g.restore(); },
    line(pts, width, color, alpha = 1, dash = []) {
      if (pts.length < 2) return;
      g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash);
      g.beginPath(); g.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) g.lineTo(...pts[i]); g.stroke();
      g.setLineDash([]); g.globalAlpha = 1;
    },
    disc([x, y], r, fill, edge, width = 2) { g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); if (fill) { g.fillStyle = fill; g.fill(); } if (edge) { g.strokeStyle = edge; g.lineWidth = width; g.stroke(); } },
    cross([x, y], r, color, width) { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); },
    // a text with a pale edge, so that it can be read on a line; sub: a small index after it, tail: an italic letter after it
    write(text, x, y, { size = 15, color = "#1d1c24", align = "center", italic = false, bold = false, sub = "", tail = "" } = {}) {
      const font = (s) => `${italic ? "italic " : ""}${bold ? "600 " : ""}${s}px ${SERIF}`;
      g.textBaseline = "middle"; g.textAlign = "left"; g.lineWidth = 4; g.strokeStyle = "#fffefbd8"; g.fillStyle = color;
      g.font = font(size); const w = g.measureText(text).width;
      const small = `600 ${Math.round(size * 0.74)}px ${SERIF}`; g.font = small; const w2 = sub ? g.measureText(sub).width + 1 : 0;
      const x0 = align === "center" ? x - (w + w2) / 2 : align === "right" ? x - w - w2 : x;
      g.font = font(size); g.strokeText(text, x0, y); g.fillText(text, x0, y);
      if (tail) { g.font = "italic " + font(size); g.strokeText(tail, x0 + w + 1, y); g.fillText(tail, x0 + w + 1, y); }
      if (sub) { g.font = small; g.strokeText(sub, x0 + w + 1, y + size * 0.3); g.fillText(sub, x0 + w + 1, y + size * 0.3); }
    },
  };
  return api;
}
