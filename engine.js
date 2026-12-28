// Sagebrush's engine for a play page: Python and Sage code in, plain data out. It runs in a worker, beside the page.
//   const sb = await engine({ setup: "def area(a, b): return a*b" });
//   const data = await sb.compute("area(x, 1/3)", { vars: { x: 2 }, onlyLatest: true });
// The code is one expression, or lines that set `out`. See README.md for what comes back.
const HERE = new URL("engine/sagebrush-worker.js", import.meta.url).href;

// (Python's side: one value -> JSON. Numbers JavaScript can hold stay numbers; everything exact becomes text.)
const PYTHON = String.raw`
def __kit_out(v):
    import json, re
    def plain(v):
        if v is None or isinstance(v, (bool, str)): return v
        if isinstance(v, int): return int(v) if -2**53 <= v <= 2**53 else str(int(v))
        if isinstance(v, float):
            v = float(v)
            return v if v - v == 0 else {"$": "number", "v": "NaN" if v != v else "Infinity" if v > 0 else "-Infinity"}
        if isinstance(v, complex): return [plain(v.real), plain(v.imag)]
        if isinstance(v, dict): return {str(k): plain(w) for k, w in v.items()}
        if isinstance(v, (list, tuple, set, frozenset, range)): return [plain(w) for w in v]
        kind = type(v).__module__.split(".")[0]
        if kind == "numpy":
            if not getattr(v, "shape", ()): return plain(v.item())
            t = str(v.dtype)
            if t not in ("float64", "float32", "int32", "uint32", "int16", "uint16", "int8", "uint8"):
                if t == "bool": v, t = v.astype("uint8"), "uint8"
                else: return plain(v.tolist())
            import base64
            return {"$": "array", "t": t, "s": [int(n) for n in v.shape], "b": base64.b64encode(v.tobytes()).decode()}
        if hasattr(v, "rows") and hasattr(v, "ncols"): return [plain(r) for r in v.rows()]
        if hasattr(v, "dot_product") or hasattr(v, "send"): return [plain(w) for w in v]
        name = type(v).__name__
        if name in ("Integer", "IntegerMod_int"): return plain(int(v))
        if "RealDouble" in name: return plain(float(v))
        if hasattr(v, "__next__"): return [plain(w) for w in v]
        return str(v)
    try:
        s = json.dumps(v, allow_nan=False, separators=(",", ":"))
        if re.search(r"(?<![\d.])\d{16}", s): raise ValueError
    except (TypeError, ValueError):
        s = json.dumps(plain(v), separators=(",", ":"))
    print("\x01kit" + s)
`;
const TYPES = { float64: Float64Array, float32: Float32Array, int32: Int32Array, uint32: Uint32Array, int16: Int16Array, uint16: Uint16Array, int8: Int8Array, uint8: Uint8Array };
// (one line that is no expression: x = 1, a, b = f(), R.<x> = QQ[], import ..., for ...)
const STATEMENT = /^\s*((import|from|def|class|for|while|if|with|try|raise|assert|del|pass|global)\b|[\w.,<>\s[\]]*[\w>\]]\s*[-+*/%^]?=(?!=))/;
const read = (text) => JSON.parse(text, (k, v) => {
  if (v?.$ === "number") return Number(v.v);
  if (v?.$ !== "array") return v;
  const b = atob(v.b), u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return Object.assign(new TYPES[v.t](u.buffer), { shape: v.s });
});
const encode = (v) => JSON.stringify(v, (k, x) => (typeof x === "bigint" ? { $int: String(x) } : ArrayBuffer.isView(x) ? [...x] : x));

export async function engine({ setup = "", sage = true, limit = 8000, onText = (t) => console.log(t) } = {}) {
  let worker, id = 0, now = null, up = null, closed = false;
  const waiting = [], sb = { starts: 0, compute, close() { closed = true; worker?.terminate(); clearTimeout(now?.timer); for (const j of [now, ...waiting.splice(0)]) j?.no(new Error("the engine was closed")); now = null; } };

  function start() {
    // (from a blob:, so that the page's Content-Security-Policy holds for the worker too)
    const url = URL.createObjectURL(new Blob([`self.__SB_BASE__=${JSON.stringify(HERE)};importScripts(${JSON.stringify(HERE)})`], { type: "text/javascript" }));
    const w = worker = new Worker(url);
    sb.starts++;
    up = new Promise((ok, no) => {
      w.onerror = (e) => no(new Error("the engine didn't start: " + (e.message || "its file didn't load")));
      w.onmessage = ({ data: m }) => {
        if (w !== worker) return;
        if (m.ready) { URL.revokeObjectURL(url); ok(); } else if (m.initFailed) no(new Error(m.initFailed));
        else if (now && m.id === now.id) hear(now, m);
      };
      w.postMessage({ init: { limits: null } });
    }).then(() => run(PYTHON + "\n" + setup + (sage ? "\n__kit_out(factor(6))" : "")));
    up.catch(() => {});
    return up;
  }
  function hear(job, m) {
    if (m.stream === "stdout") job.text += m.text;
    else if (m.exception) { job.error = `${m.exception.ename}: ${m.exception.evalue}`; job.trace = m.text; } else if (m.stream) job.err += m.text;
    if (!m.done && !m.skipped) return;
    clearTimeout(job.timer); now = null;
    const at = job.text.lastIndexOf("\x01kit"), said = at < 0 ? job.text : job.text.slice(0, at);
    if (said.trim()) onText(said);
    if (m.error || m.skipped) job.no(Object.assign(new Error(job.error ?? (job.err.trim().split("\n").pop() || "it didn't run")), { trace: job.trace ?? job.err }));
    else try { job.ok(at < 0 ? null : read(job.text.slice(at + 4))); } catch (e) { job.no(e); }
  }
  const run = (code) => new Promise((ok, no) => { now = { id: ++id, ok, no, text: "", err: "" }; worker.postMessage({ id, code, sage }); });

  function next() {
    if (now || closed || !waiting.length) return;
    const job = waiting.shift();
    now = Object.assign(job, { id: ++id, text: "", err: "" });
    // (without shared memory a run can't be interrupted: one that takes too long ends the worker, and a new one starts)
    job.timer = setTimeout(async () => {
      worker.terminate(); now = { id: -1 };
      job.no(new Error(`stopped: it took longer than ${job.limit / 1000} s; the engine starts again`));
      try { await start(); now = null; next(); } catch (e) { now = null; for (const j of waiting.splice(0)) j.no(e); }
    }, job.limit);
    worker.postMessage({ id, code: job.code, sage });
    job.promise.then(next, next);
  }
  // -> the data; undefined if a newer call with onlyLatest (and the same key) took its place before it began
  function compute(code, { vars, onlyLatest = false, key = "", limit: most = limit } = {}) {
    if (closed) return Promise.reject(new Error("the engine was closed"));
    if (onlyLatest) for (let i = waiting.length; i--;) if (waiting[i].key === key && waiting[i].onlyLatest) waiting.splice(i, 1)[0].ok(undefined);
    const given = vars ? `globals().update(__import__("json").loads(${JSON.stringify(encode(vars))}, object_hook=lambda d: int(d["$int"]) if "$int" in d else d))\n` : "";
    const one = !/\n/.test(code.trim()) && !STATEMENT.test(code);
    const job = { code: given + (one ? `__kit_out(${code.trim()}\n)` : `out = None\n${code}\n__kit_out(out)`), key, onlyLatest, limit: most };
    job.promise = new Promise((ok, no) => Object.assign(job, { ok, no }));
    waiting.push(job); next();
    return job.promise;
  }
  await start(); now = null;
  performance.mark("engine ready");
  return sb;
}
