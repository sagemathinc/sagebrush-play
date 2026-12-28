// How much memory a browser gives one page, in three tests, each on a fresh load of the page:
//   pieces    512 MiB for a machine (364 of it written), and a made-up file of 166 MB unpacked to 351 MB in pieces of 4 MiB, none kept
//   most      64 MiB more at a time, held, up to 4 GiB
//   whole     2048 MiB for a machine (364 of it written), and the same file held packed, unpacked whole, then in one piece
// A phone may end the page in a test and load it again: that is the answer, so each step is written down before the next begins.
// Nothing is fetched and nothing is sent (the policy in index.html: connect-src 'none').
"use strict";
const KEY = "sb-memory-test", MIB = 1 << 20, UNPACKED = 350545480, NOISE_IN_BLOCK = 495100;
const TESTS = [["pieces", "Small steps (512 MiB, nothing kept)"], ["most", "The most this page could hold"], ["whole", "All at once (2048 MiB, file held whole)"]];
const $ = (id) => document.getElementById(id), nap = (ms) => new Promise((r) => setTimeout(r, ms));
const read = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && Array.isArray(s.results) ? s : null; } catch { return null; } };
const keep = (s) => localStorage.setItem(KEY, JSON.stringify(s));
let state = read() ?? { results: [], running: null };
const kept = [];   // (what a test holds, till the page goes)

function noise(bytes, size = MIB) { const a = new Uint8Array(size); for (let i = 0; i < bytes; i += 65536) crypto.getRandomValues(a.subarray(i, Math.min(bytes, i + 65536))); return a; }
/** 364 MiB of a machine's memory written, with noise: a phone that packs its memory can't make that small. */
function machine(mib, step) {
  const m = new WebAssembly.Memory({ initial: 1024, maximum: mib * 16, shared: globalThis.crossOriginIsolated === true }), n = noise(MIB);
  m.grow(300 * 16); const a = new Uint8Array(m.buffer); for (let j = 0; j < 364; j++) a.set(n, j * MIB);
  kept.push(m); step(`${mib} MiB reserved, 364 of them written`);
}
/** The packed file, made as it is read: noise and zeros, so that it packs as a program does. */
function packed() {
  const block = noise(NOISE_IN_BLOCK); let made = 0;
  return new ReadableStream({ pull(c) { const n = Math.min(MIB, UNPACKED - made); if (!n) return c.close(); made += n; c.enqueue(block.slice(0, n)); } }).pipeThrough(new CompressionStream("gzip"));
}
const RUN = {
  async pieces(step) {
    machine(512, step);
    const rd = packed().pipeThrough(new DecompressionStream("gzip")).getReader(); let out = 0, piece = new Uint8Array(4 * MIB), at = 0, n = 0;
    for (;;) {
      const { value, done } = await rd.read(); if (done) break; out += value.length;
      for (let i = 0; i < value.length;) { const k = Math.min(value.length - i, piece.length - at); piece.set(value.subarray(i, i + k), at); at += k; i += k; if (at === piece.length) { piece = new Uint8Array(4 * MIB); at = 0; if (++n % 10 === 0) step(`${n * 4} MiB unpacked`); } }
    }
    if (out !== UNPACKED) throw new Error(`${out} bytes came out, not ${UNPACKED}`);
    step("all unpacked"); await nap(4000); step("still there 4 s later");
  },
  async whole(step) {
    machine(2048, step);
    const parts = [], rd = packed().getReader(); let n = 0;
    for (;;) { const { value, done } = await rd.read(); if (done) break; parts.push(value); n += value.length; }
    step(`the packed file held, ${Math.round(n / 1e6)} MB`);
    const blob = await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream("gzip"))).blob(); step(`unpacked, ${Math.round(blob.size / 1e6)} MB`);
    const all = new Uint8Array(await blob.arrayBuffer()); if (all.length !== UNPACKED) throw new Error(`${all.length} bytes came out, not ${UNPACKED}`);
    kept.push(parts, all); step("in one piece"); await nap(4000); step("still there 4 s later");
  },
  async most(step) {
    const n = noise(MIB);
    for (let i = 1; i <= 64; i++) { const a = new Uint8Array(64 * MIB); for (let j = 0; j < 64; j++) a.set(n, j * MIB); kept.push(a); step(`${i * 64} MiB held`); await nap(150); }
  },
};

/** What a test's end says, in one line. */
function words(r) {
  const last = r.steps.at(-1) ?? "the start", aside = r.hidden ? " (The page was out of sight meanwhile: better once more.)" : "";
  if (r.test === "most") {
    const held = Number(/^(\d+) MiB held/.exec(last)?.[1] ?? 0);
    return (r.end === "ok" ? `${held} MiB, and more wasn't tried` : held ? `${held} MiB; ${r.end === "gone" ? "the page ended before" : "refused at"} ${held + 64}` : "less than 64 MiB") + "." + aside;
  }
  return (r.end === "ok" ? "fits." : r.end === "gone" ? `the page ended. Last step: ${last}.` : `an error after "${last}": ${r.end}`) + aside;
}
/** After an end by the browser the next test starts by itself too, once: after two in a row a browser may show only its own message. */
const goesOn = () => state.results.length > 0 && state.results.length < TESTS.length && !(state.results.at(-1).end === "gone" && state.results.at(-2)?.end === "gone");
function draw() {
  const n = state.results.length, done = n >= TESTS.length;
  $("lines").replaceChildren(...state.results.map((r) => { const li = document.createElement("li"), b = document.createElement("b"); b.textContent = (r.end === "ok" || r.test === "most" ? "" : "✗ ") + TESTS.find(([t]) => t === r.test)[1] + ": "; li.append(b, words(r)); return li; }));
  const most = state.results.find((r) => r.test === "most"), held = /^\d+ MiB/.exec(most ? words(most) : "")?.[0];
  $("number").textContent = held ?? ""; $("number").hidden = !held;
  $("say").textContent = done ? "Done." : n === 0
    ? "Three tests, about a minute together. The page takes more and more memory until this browser stops it. So it will load again by itself, perhaps with a message that a problem occurred: that is the test, nothing is broken. If it only shows a message in the end, open this address once more: the results are kept. Close other work in this browser first, and keep this page in sight."
    : goesOn() ? "The next test starts by itself." : "The browser stopped the page twice in a row: that was the test. Press the button for the next one.";
  $("go").textContent = n === 0 ? "Start" : "Next test"; $("go").hidden = done || !!state.running || goesOn();
  $("anew").hidden = n === 0 || !!state.running; $("send").hidden = !done;
}
async function run() {
  const [test, title] = TESTS[state.results.length], r = state.running = { test, steps: [], hidden: document.hidden }; keep(state); draw();
  $("say").textContent = `Test ${state.results.length + 1} of ${TESTS.length}: ${title}. The page may load again by itself.`;
  const seen = () => { if (document.hidden) { r.hidden = true; keep(state); } }; document.addEventListener("visibilitychange", seen);
  let end = "ok";
  try { await RUN[test]((s) => { r.steps.push(s); keep(state); $("now").textContent = s; }); } catch (e) { end = String(e).slice(0, 160); }
  document.removeEventListener("visibilitychange", seen);
  state.results.push({ ...r, end }); state.running = null; keep(state);
  // (a fresh page for the next, so nothing of this one is still held; after the last, to give the memory back)
  location.reload();
}
$("agent").textContent = navigator.userAgent;
$("go").onclick = () => void run();
$("anew").onclick = () => { localStorage.removeItem(KEY); location.reload(); };
// (a test was under way as the page went: by the browser, or by the person)
if (state.running) { state.results.push({ ...state.running, end: "gone" }); state.running = null; keep(state); }
draw();
if (goesOn()) setTimeout(() => void run(), state.results.at(-1).end === "gone" ? 4000 : 800);
