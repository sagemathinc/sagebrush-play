// The two trays as a picture: beads as lit points, the marked bead's number written on the floor. Knows nothing about the mathematics.
import * as THREE from "../three/three.module.js";
import { COUNT, MARKED, start } from "./stir.js";

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const PAINT = Object.fromEntries(Object.entries({ heart: "#ffb21a", seed: "#7a2a1c", inner: "#ff6a3d", petal: "#f0386b", edge: "#ffc2cf", leaf: "#1f9d7a", sky: "#2a6fdb", rim: "#ffcf4d" }).map(([k, v]) => [k, hex(v)]));
const colors = new Float32Array(3 * COUNT);
for (let i = 0; i < COUNT; i++) {
  const x = start[2 * i] / 4096, y = start[2 * i + 1] / 4096, r = Math.hypot(x, y) / 0.455, a = Math.atan2(y, x);
  const petal = 0.46 + 0.36 * Math.abs(Math.cos(4 * a)) ** 0.7, s = r / petal;
  const c = r < 0.15 ? PAINT.heart : r < 0.21 ? PAINT.seed : r > 0.945 ? PAINT.rim : s < 0.62 ? PAINT.inner : s < 0.88 ? PAINT.petal : s < 1.0 ? PAINT.edge : s < 1.24 && r < 0.9 ? PAINT.leaf : PAINT.sky;
  colors.set(c, 3 * i);
}

const BEAD = `
  attribute vec2 at; attribute vec3 tint; attribute float lost;
  uniform vec3 tray; uniform vec2 finger; uniform float press, size, shade, ratio, big, wave;
  varying vec3 vTint; varying float vLost, vPx, vUp;
  void main() {
    vec2 d = at - finger; d = abs(d * 2. - floor(d * 2. + .5)) / 2.;
    float up = press * smoothstep(.09, .0, length(d)), g = (length(at) - wave) * 14.; if (wave > -.9) up = max(up, exp(-g * g) * .9);
    vec2 p = tray.xy + at * tray.z + shade * tray.z * vec2(.0035, .0055) * (1. + 2.2 * up);
    gl_Position = projectionMatrix * vec4(p, 0., 1.);
    vPx = tray.z * size * (1. + .22 * up + .35 * shade) * ratio; gl_PointSize = vPx + 1.5;
    vTint = tint; vLost = lost; vUp = up;
  }`;
const LIT = `
  precision highp float; varying vec3 vTint; varying float vLost, vPx, vUp; uniform float big;
  void main() {
    vec2 q = (gl_PointCoord - .5) * 2. * (vPx + 1.5) / vPx; float r = length(q), a = 1. - smoothstep(1. - 2.5 / vPx, 1., r);
    if (a <= 0.) discard;
    vec3 n = vec3(q, sqrt(max(0., 1. - r * r))), l = normalize(vec3(-.45, -.65, .75));
    float f = max(0., dot(n, l)), s = pow(max(0., dot(reflect(-l, n), vec3(0., 0., 1.))), 28.);
    vec3 c = mix(vTint, vec3(.075, .07, .085), vLost);
    c = c * (.56 + .56 * f) + c * .16 * max(0., dot(n, -l) + .55) + vec3(1., .98, .94) * s * (.62 - .25 * vLost) + .07 * vUp;
    if (big > .5) c = mix(c, vec3(.06, .13, .125), smoothstep(.62, .7, r));
    gl_FragColor = vec4(c, a);
  }`;
const SHADE = `
  precision highp float; varying float vPx;
  void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(.16, .1, .05, .34 * (1. - smoothstep(.35, 1., r))); }`;
const PIN = `
  precision highp float; uniform float press; varying float vPx, vUp;
  void main() { vec2 q = (gl_PointCoord - .5) * 2.; float r = length(q), e = 3. / vPx;
    float ring = smoothstep(1., 1. - e, r) * smoothstep(.62 - e, .62, r), s = pow(max(0., 1. - length(q + vec2(.3, .4))), 2.);
    gl_FragColor = vec4(vec3(.09, .2, .19) + s * .6, press * (ring * .85 + .1 * step(r, .8))); }`;
const DISH = `
  precision highp float; varying vec2 vP; uniform float side, rimw, ratio; uniform sampler2D ink; uniform vec2 finger; uniform float press;
  float box(vec2 p, float h, float r) { vec2 q = abs(p) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  void main() {
    float h = side * .5, o = box(vP, h + rimw, rimw + 12.), i = box(vP, h + 1., 13.);
    float a = 1. - smoothstep(-.75 / ratio, .75 / ratio, o); if (a <= 0.) discard;
    vec3 c = vec3(.957, .937, .894); vec2 u = vP / side;
    c *= 1. - .07 * dot(u, u) * 2.; c += .02 * (-u.y - u.x);
    c *= 1. - .30 * smoothstep(-13., 0., box(vP - vec2(2.5, 4.), h + 1., 13.)) * step(i, 0.);
    if (abs(u.x) < .5 && abs(u.y) < .5) c = mix(c, vec3(.36, .33, .27), texture2D(ink, vec2(u.x + .5, .5 - u.y)).a * .5);
    vec2 g = u - finger; g -= floor(g + .5); c += press * .05 * exp(-dot(g, g) * 26.);
    float t = clamp(-o / rimw, 0., 1.); vec3 rim = mix(vec3(.80, .765, .70), vec3(1., .985, .955), smoothstep(0., .55, t) * (.75 - .5 * u.y));
    c = mix(c, rim, smoothstep(-.6 / ratio, .6 / ratio, i));
    gl_FragColor = vec4(c, a);
  }`;

function floor(side) { // the number on the tray's floor, all of it: the more digits, the smaller they are written
  const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = c.height = side;
  let said = "";
  return { canvas: c, write(text) {
    if (text === said) return false; said = text;
    g.clearRect(0, 0, side, side);
    const room = side * 0.93; let size = side / 17;
    while (size > 3 && Math.ceil(text.length / Math.floor(room / (size * 0.602))) * size * 1.26 > room) size *= 0.97;
    g.font = `500 ${size}px ui-monospace, Menlo, "DejaVu Sans Mono", monospace`; g.fillStyle = "#000"; g.textBaseline = "top";
    const wide = g.measureText("0000000000").width / 10, per = Math.floor(room / wide), at = (side - room) / 2;
    for (let i = 0, y = at; i < text.length; i += per, y += size * 1.26) g.fillText(text.slice(i, i + per), at, y);
    return true;
  } };
}

export function drawing(stage) {
  let gl; try { gl = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "high-performance" }); } catch { return flat(stage); }
  gl.setClearColor("#10201f"); gl.autoClear = true; stage.append(gl.domElement);
  const scene = new THREE.Scene(), eye = new THREE.OrthographicCamera(0, 1, 0, 1, -1, 1);
  const material = (vertexShader, fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const ratio = { value: 1 }, finger = { value: new THREE.Vector2(9, 9) }, press = { value: 0 };
  const trays = [0, 1].map((k) => {
    const tray = { value: new THREE.Vector3() }, wave = { value: -1 }, u = (size, shade = 0, big = 0) => ({ tray, wave, finger, press, ratio, size: { value: size }, shade: { value: shade }, big: { value: big } });
    const at = new THREE.BufferAttribute(new Float32Array(2 * COUNT), 2).setUsage(THREE.DynamicDrawUsage), lost = new THREE.BufferAttribute(new Float32Array(COUNT), 1).setUsage(THREE.DynamicDrawUsage);
    const shape = new THREE.BufferGeometry().setAttribute("at", at).setAttribute("tint", new THREE.BufferAttribute(colors, 3)).setAttribute("lost", lost); shape.setDrawRange(0, COUNT);
    const one = new THREE.BufferGeometry().setAttribute("at", new THREE.BufferAttribute(new Float32Array(2), 2)).setAttribute("tint", new THREE.BufferAttribute(new Float32Array([1, 1, 1]), 3)).setAttribute("lost", new THREE.BufferAttribute(new Float32Array(1), 1));
    const pins = new THREE.BufferGeometry().setAttribute("at", new THREE.BufferAttribute(new Float32Array(8), 2)).setAttribute("tint", new THREE.BufferAttribute(new Float32Array(12), 3)).setAttribute("lost", new THREE.BufferAttribute(new Float32Array(4), 1));
    one.setDrawRange(0, 1); pins.setDrawRange(0, 4); // (three.js counts by an attribute called position; there is none here)
    const text = floor(1024), ink = new THREE.CanvasTexture(text.canvas); ink.generateMipmaps = false; ink.minFilter = THREE.LinearFilter;
    const side = { value: 1 }, rimw = { value: 7 };
    const dish = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material("varying vec2 vP; void main() { vec4 p = modelMatrix * vec4(position, 1.); vP = p.xy - modelMatrix[3].xy; gl_Position = projectionMatrix * p; }", DISH, { side, rimw, ratio, ink: { value: ink }, finger, press }));
    [dish, new THREE.Points(shape, material(BEAD, SHADE, u(0.0168, 1))), new THREE.Points(shape, material(BEAD, LIT, u(0.0168))), new THREE.Points(one, material(BEAD, SHADE, u(0.045, 1))), new THREE.Points(one, material(BEAD, LIT, u(0.040, 0, 1))), new THREE.Points(pins, material(BEAD, PIN, u(0.05)))]
      .forEach((o, i) => { o.frustumCulled = false; o.renderOrder = 10 * k + i; o.matrixAutoUpdate = i === 0; scene.add(o); });
    return { tray, wave, at, lost, one, pins, text, ink, side, dish };
  });
  let fine = 1, laid = null;
  return {
    webgl: true,
    fine(by) { if (by < 1 && fine < 0.6) return false; fine = Math.min(1, fine * by); this.lay(...laid); return true; },
    lay(w, h, boxes) {
      laid = [w, h, boxes];
      ratio.value = Math.min(devicePixelRatio || 1, 3) * fine; gl.setPixelRatio(ratio.value); gl.setSize(w, h);
      eye.right = w; eye.bottom = h; eye.updateProjectionMatrix();
      trays.forEach((t, k) => { const b = boxes[k]; t.tray.value.set(b.x + b.side / 2, b.y + b.side / 2, b.side); t.side.value = b.side; t.dish.position.set(b.x + b.side / 2, b.y + b.side / 2, 0); t.dish.scale.setScalar(b.side + 18); });
    },
    // at, lost: one array for each tray; f: { x, y, press } in tray coordinates
    show(at, lost, f, numbers, ripple) {
      finger.value.set(f.x, f.y); press.value = f.press;
      trays.forEach((t, k) => {
        t.wave.value = ripple[k]; t.at.array.set(at[k]); t.at.needsUpdate = true;
        t.lost.array.set(lost[k]); t.lost.needsUpdate = true;
        const o = t.one.attributes; o.at.array[0] = at[k][2 * MARKED]; o.at.array[1] = at[k][2 * MARKED + 1]; o.at.needsUpdate = true;
        const p = t.pins.attributes.at; for (let i = 0; i < 4; i++) for (let c = 0; c < 2; c++) { const v = (c ? f.y : f.x) + (c ? i >> 1 : i & 1) / 2; p.array[2 * i + c] = v - Math.floor(v + 0.5); } p.needsUpdate = true;
        if (numbers[k] && t.text.write(numbers[k])) t.ink.needsUpdate = true;
      });
      gl.render(scene, eye);
    },
  };
}

// without WebGL: the same beads, flat
function flat(stage) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), text = [floor(512), floor(512)]; stage.append(c);
  let boxes = [], ratio = 1;
  const css = Array.from({ length: COUNT }, (_, i) => `rgb(${[0, 1, 2].map((k) => Math.round(255 * colors[3 * i + k]))})`);
  return {
    webgl: false, fine() { return false; },
    lay(w, h, b) { boxes = b; ratio = Math.min(devicePixelRatio || 1, 2); c.width = w * ratio; c.height = h * ratio; c.style.width = w + "px"; c.style.height = h + "px"; },
    show(at, lost, f, numbers) {
      g.setTransform(ratio, 0, 0, ratio, 0, 0); g.fillStyle = "#10201f"; g.fillRect(0, 0, c.width, c.height);
      boxes.forEach((b, k) => {
        g.fillStyle = "#f4efe4"; g.fillRect(b.x - 6, b.y - 6, b.side + 12, b.side + 12);
        if (numbers[k]) text[k].write(numbers[k]);
        g.globalAlpha = 0.35; g.drawImage(text[k].canvas, b.x, b.y, b.side, b.side); g.globalAlpha = 1;
        const s = b.side * 0.014;
        for (let i = 0; i < COUNT; i++) { g.fillStyle = lost[k][i] > 0.5 ? "#15131a" : css[i]; g.fillRect(b.x + b.side * (at[k][2 * i] + 0.5) - s / 2, b.y + b.side * (at[k][2 * i + 1] + 0.5) - s / 2, s, s); }
        g.beginPath(); g.arc(b.x + b.side * (at[k][2 * MARKED] + 0.5), b.y + b.side * (at[k][2 * MARKED + 1] + 0.5), b.side * 0.018, 0, 7); g.fillStyle = "#fff"; g.fill(); g.lineWidth = 2; g.strokeStyle = "#10201f"; g.stroke();
      });
    },
  };
}
