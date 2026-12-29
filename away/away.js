// Does a phone keep a page that holds about 670 MB while another tab is in front?  Twice: at least 30 seconds, then at least 2 minutes.
// Then, for who wants to, the same with about 1200 MB.
// The memory is taken only after a press on the button that says how much, and given back with the second one (a fresh load of the page).
// A phone may end the page meanwhile and load it again on the way back: that is the answer, so what goes on is written down before.
// It doesn't test a connection.  Nothing is fetched and nothing is sent (the policy in index.html: connect-src 'none').  The link opens claude.ai in a tab of its own.
"use strict";
const KEY = "sb-away-test", MIB = 1 << 20, MACHINE = 384, WEIGHTS = [640, 1152], ROUNDS = [30, 120];   // (MiB: a machine's memory, and all of it with what lies beside)
const $ = (id) => document.getElementById(id), nap = (ms) => new Promise((r) => setTimeout(r, ms));
const read = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && Array.isArray(s.results) ? s : null; } catch { return null; } };
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
// results: one per round that counts, first those of the first weight.  holding: "" | "taking" | "held".  left: when the page went out of sight, or 0.
let state = read() ?? { results: [], holding: "", left: 0, taken: 0 }, held = null, note = "";
const worker = new Worker("tick.js");   // (loaded with the page, so nothing is asked for later)
// (a mark in the tab's own storage: does it live through a load the phone makes?  The real page opens its sign-in again by one)
const mark = { set() { try { sessionStorage.setItem(KEY, "1"); } catch {} }, get() { try { return sessionStorage.getItem(KEY) === "1"; } catch { return false; } } };
const LAST = ROUNDS.length * WEIGHTS.length, weight = () => WEIGHTS[Math.floor(state.results.length / ROUNDS.length)], round = () => ROUNDS[state.results.length % ROUNDS.length];

const time = (s) => (s < 100 ? `${s} seconds` : `${Math.floor(s / 60)} minute${s < 120 ? "" : "s"}${s % 60 ? ` ${s % 60} seconds` : ""}`);
const mb = (mib) => Math.round((mib * MIB) / 1e6);

/** So many MiB written with noise: a phone that packs its memory can't make that small.  384 of them as a machine's memory, the rest beside it. */
async function take(mib) {
  const n = new Uint8Array(MIB); for (let i = 0; i < MIB; i += 65536) crypto.getRandomValues(n.subarray(i, i + 65536));
  const machine = new WebAssembly.Memory({ initial: MACHINE * 16, maximum: MACHINE * 16, shared: globalThis.crossOriginIsolated === true }), beside = [];
  const a = new Uint8Array(machine.buffer);
  for (let j = 0; j < mib; j++) {
    if (j < MACHINE) a.set(n, j * MIB); else beside.push(n.slice());
    if (j % 32 === 31) { state.taken = j + 1; keep(); $("say").textContent = `${mb(j + 1)} MB …`; await nap(20); }
  }
  held = { mib, n, a, beside };
}
/** Is all of it still what was written?  (One place in each MiB.) */
const whole = () => { for (let j = 0; j < held.mib; j++) { const at = (j * 7919) % MIB; if ((j < MACHINE ? held.a[j * MIB + at] : held.beside[j - MACHINE][at]) !== held.n[at]) return false; } return true; };
/** How long the worker stood still, in seconds; null if it doesn't answer within 5 s. */
const stood = () => new Promise((r) => { const t = setTimeout(() => r(null), 5000); worker.onmessage = (e) => { clearTimeout(t); r(Math.round(e.data / 1000)); }; worker.postMessage(0); });

/** Back after so many seconds: a result if that was long enough for this round, else a word about it. */
function back(seconds, r) {
  state.left = 0; if (state.results.length >= LAST) return;
  const want = round();
  if (seconds < want) note = r.lived ? `That was ${time(seconds)}: please stay away for at least ${time(want)}.` : `The page was loaded again after ${time(seconds)}, too soon to count. If you didn't do that yourself, please tell us.`;
  else { state.results.push({ mb: mb(weight()), seconds, ...r }); note = ""; }
}
function words(r) {
  const short = (n) => (n < 60 ? `${n} s` : `${Math.floor(n / 60)} min${n % 60 ? ` ${n % 60} s` : ""}`), head = `${r.mb} MB, ${short(r.seconds)}: `;
  if (!r.lived) return [head + "page gone", `The phone ended it and loaded it again. The tab's own note was ${r.mark ? "still there" : "gone too"}.`];
  if (!r.whole || r.stood === null) return [head + "page damaged", !r.whole ? "Still there, but its memory had changed." : "Still there, but its worker didn't answer."];
  return [head + "page lived", r.stood > 2 ? `Memory whole. It stood still for ${short(r.stood)}.` : "Memory whole. It kept working."];
}
function draw() {
  const n = state.results.length, half = n === ROUNDS.length, done = n >= LAST, on = state.holding === "held", taking = state.holding === "taking";
  // (what is held is of the weight before: it goes first)
  const heavy = on && !done && held.mib !== weight(), send = "Please send a picture of this screen, or read the lines above out.";
  $("lines").replaceChildren(...state.results.map((r) => { const li = document.createElement("li"), b = document.createElement("b"), [head, rest] = words(r); b.textContent = head; li.className = head.endsWith("page lived") ? "" : "bad"; li.append(b, rest); return li; }));
  $("say").textContent = taking ? "Taking the memory …" : (note ? note + " " : "") + (done ? "All done. " + send + (on ? " Then free the memory." : "")
    : heavy ? `Done. ${send} Then free the memory.`
    : on ? `${n % ROUNDS.length ? "Now once more, longer" : "The memory is in use"}. Open claude.ai, don't sign in there, wait at least ${time(round())}, then come back to this tab.`
    : half ? `Done. ${send} If you have four more minutes: the same with ${mb(weight())} MB.`
    : n ? "Now once more, longer. It needs its memory again first." : "It takes about four minutes. The page may be loaded again by itself: that is the test, nothing is broken.");
  $("what").hidden = n > ROUNDS.length;   // (its place is needed for the lines)
  $("take").textContent = done ? "" : `Use ${mb(weight())} MB of memory`;
  $("take").hidden = done || on || taking; $("away").hidden = done || !on || heavy; $("free").hidden = !on; $("anew").hidden = on || taking || (!n && !note);
}
$("take").onclick = async () => {
  note = ""; state.holding = "taking"; state.left = 0; state.taken = 0; keep(); draw();
  try { await take(weight()); mark.set(); await stood(); state.holding = "held"; } catch (e) { held = null; state.holding = ""; note = `This browser refused the memory after ${mb(state.taken)} MB (${String(e).slice(0, 100)}).`; }
  if (state.holding && document.hidden) state.left = Date.now();
  keep(); draw();
};
$("free").onclick = () => { state.holding = ""; state.left = 0; keep(); location.reload(); };
$("anew").onclick = () => { try { localStorage.removeItem(KEY); } catch {} state = null; location.reload(); };
let asking = false;
document.addEventListener("visibilitychange", async () => {
  if (!state || state.holding !== "held" || asking) return;
  if (document.hidden) { state.left ||= Date.now(); keep(); return; }
  if (!state.left) return;
  const seconds = Math.round((Date.now() - state.left) / 1000); asking = true;
  try { back(seconds, { lived: true, mark: mark.get(), whole: whole(), stood: await stood() }); } finally { asking = false; }
  if (document.hidden) state.left = Date.now();   // (away again while the worker was asked)
  keep(); draw();
});
$("agent").textContent = navigator.userAgent;
// (this load came while the memory was in use: the page before it was ended, by the phone or by the person)
if (state.holding) {
  const was = state.holding; state.holding = "";
  if (was === "taking") note = `The page ended while it took the memory, after ${mb(state.taken)} MB.`;
  else if (state.left) back(Math.round((Date.now() - state.left) / 1000), { lived: false, mark: mark.get() });
  else note = "The page ended while it was in front, with the memory in use.";
  state.left = 0; keep();
}
draw();
