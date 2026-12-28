// Can this browser draw with WebGL in a worker? Used by index.html and, inside the sealed frame, by frame.html.
// (one triangle over the middle, and the middle's pixel read back: only that counts as a yes)
function triangle(canvas, kinds) {
  for (const kind of kinds) {
    const gl = canvas.getContext(kind);
    if (!gl) continue;
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, "attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }"], [gl.FRAGMENT_SHADER, "precision mediump float; void main() { gl_FragColor = vec4(0.0, 0.6, 0.2, 1.0); }"]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text); gl.compileShader(shader); gl.attachShader(program, shader);
    }
    gl.linkProgram(program); gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.8, -0.7, 0.8, -0.7, 0, 0.8]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const pixel = new Uint8Array(4);
    gl.readPixels(canvas.width >> 1, canvas.height >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    return { kind, drawn: pixel[0] < 20 && pixel[1] > 130 && pixel[2] > 30 && pixel[2] < 80 };
  }
  return { kind: null, drawn: false };
}
const WORKER = `${triangle}
onmessage = ({ data }) => { let r; try { r = triangle(data, ["webgl2", "webgl"]); } catch (e) { r = { drawn: false, why: String(e) }; } postMessage(r); if (r.drawn) requestAnimationFrame(() => triangle(data, [r.kind])); };`; // (drawn once more in a frame: Firefox shows only that)

const canvasIn = (place) => { const c = document.createElement("canvas"); c.width = c.height = 208; place.append(c); return c; };
const onPage = (canvas) => { try { return triangle(canvas, ["webgl2", "webgl"]); } catch (e) { return { drawn: false, why: String(e) }; } };
// -> { handed, kind, drawn, why }
function inWorker(canvas, address) {
  let off;
  try { off = canvas.transferControlToOffscreen(); } catch (e) { return Promise.resolve({ handed: false, drawn: false, why: String(e) }); }
  return new Promise((done) => {
    const end = (r) => done({ handed: true, ...r });
    setTimeout(() => end({ handed: false, drawn: false, why: "the worker didn't answer" }), 6000);
    try {
      const w = new Worker(address);
      w.onmessage = (e) => end(e.data);
      w.onerror = (e) => end({ handed: false, drawn: false, why: "the worker didn't start" });
      w.postMessage(off, [off]);
    } catch (e) { end({ handed: false, drawn: false, why: String(e) }); }
  });
}
const blob = () => URL.createObjectURL(new Blob([WORKER], { type: "text/javascript" }));

async function frame() {
  // (as the plan has it: from a blob:, and from a data: where that doesn't start)
  let worker = await inWorker(canvasIn(document.body), blob());
  if (!worker.handed) { document.querySelector("canvas").remove(); worker = await inWorker(canvasIn(document.body), "data:text/javascript," + encodeURIComponent(WORKER)); }
  if (!worker.drawn) document.querySelectorAll("canvas").forEach((c) => c.remove());
  const main = worker.drawn ? null : onPage(canvasIn(document.body));
  parent.postMessage({ worker, main }, "*");
}

async function page() {
  const $ = (id) => document.getElementById(id), u = navigator.userAgent;
  const show = (label) => { const f = document.createElement("figure"), t = document.createElement("figcaption"); t.textContent = label; f.append(t); $("shown").append(f); return f; };
  const line = (text, r) => { const li = document.createElement("li"); li.textContent = `${text}: ${r.drawn ? "yes" : "no"}${r.why ? ` (${r.why.slice(0, 90)})` : ""}`; $("lines").append(li); };
  const [, name, version] = /(Firefox|FxiOS|CriOS|EdgiOS|Edg|Chrome)\/([\d.]+)/.exec(u) ?? [null, "Safari or another WebKit", /Version\/([\d.]+)/.exec(u)?.[1] ?? "version not said"];
  $("browser").textContent = `${{ FxiOS: "Firefox on iOS", CriOS: "Chrome on iOS", EdgiOS: "Edge on iOS", Edg: "Edge" }[name] ?? name} ${version}`;
  $("agent").textContent = u;

  const worker = await inWorker(canvasIn(show("Worker")), blob()), main = onPage(canvasIn(show("Page")));
  const sealed = await new Promise((done) => {
    const f = document.createElement("iframe");
    f.setAttribute("sandbox", "allow-scripts");
    addEventListener("message", (e) => { if (e.source === f.contentWindow) done(e.data); });
    setTimeout(() => done({ worker: { drawn: false, why: "the frame didn't answer" }, main: { drawn: false } }), 15000);
    f.src = "frame.html";
    show("Sealed frame").append(f);
  });
  $("answer").textContent = `WebGL in a worker: ${worker.drawn ? "yes" : "no"}`;
  $("answer").className = worker.drawn ? "yes" : "no";
  line("A canvas handed to a worker", { drawn: worker.handed, why: worker.handed ? "" : worker.why });
  line("WebGL 2 in the worker", { drawn: worker.drawn && worker.kind === "webgl2", why: worker.drawn && worker.kind === "webgl" ? "only WebGL 1" : "" });
  line("WebGL on the page itself", main);
  line("WebGL in a worker of a sealed frame", sealed.worker);
  if (sealed.main) line("WebGL in the sealed frame, without a worker", sealed.main);
  document.body.dataset.done = "1";
}
if (parent === window) page(); else frame();
