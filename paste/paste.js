// What the page saw, as lines on the page itself. Nothing is kept or sent.
const $ = (id) => document.getElementById(id), frame = document.querySelector("iframe"), vv = window.visualViewport;
const full = Math.max(innerHeight, vv?.height ?? 0), first = vv?.scale ?? 1, WANT = ["Enter", "Esc", "Tab", "Left", "Up", "Down", "Right"], got = new Set();
const mark = (id, good, text) => { const li = $(id); li.className = good ? "done" : "bad"; li.dataset.text ??= li.textContent; li.textContent = `${li.dataset.text}: ${text}`; };
addEventListener("message", (e) => {
  if (e.source !== frame.contentWindow || e.origin !== location.origin || !e.data?.seen) return;
  const { pasted, key } = e.data.seen;
  if (pasted !== undefined) mark("pasted", pasted === "abc#123", pasted === "abc#123" ? "yes" : `${pasted.length} other characters came`);
  if (WANT.includes(key)) { got.add(key); const left = WANT.filter((k) => !got.has(k)); mark("keys", !left.length, left.length ? `still ${left.join(", ")}` : "yes"); }
});
let worst = 1, still = 0, was = "";
setInterval(() => {
  const s = (vv?.scale ?? 1) / first; if (Math.abs(s - 1) > Math.abs(worst - 1)) worst = s;
  const d = frame.contentDocument, f = d?.querySelector("#paste textarea");
  if (!f || f.hidden || d.activeElement !== f) { still = 0; if (f && d.activeElement) mark("zoom", Math.abs(worst - 1) < 0.02, worst.toFixed(2)); return; }
  const covered = Math.round(full - (vv?.height ?? innerHeight) * (vv?.scale ?? 1));
  // (in the part of the page that can be seen, once nothing has moved for a second)
  const at = frame.getBoundingClientRect().top - (vv?.offsetTop ?? 0), r = f.getBoundingClientRect(), p = frame.contentWindow.promptAt(), h = vv?.height ?? innerHeight;
  const now = [at + r.top, at + r.bottom, at + p.top, at + p.bottom, h].map(Math.round), key = now.join();
  still = key === was ? still + 1 : 0; was = key;
  if (covered > 120) mark("field", true, `yes, the keyboard takes ${covered}`);
  else if (still >= 12) mark("field", false, "the field is there, no keyboard seen");
  if (still >= 4 && covered > 120) { const good = now[0] >= -1 && now[1] <= h + 1 && now[2] >= -1 && now[3] <= h + 1; mark("both", good, `${good ? "yes" : "NO"} (field ${now[0]} to ${now[1]}, prompt ${now[2]} to ${now[3]}, seen ${now[4]})`); }
  mark("zoom", Math.abs(worst - 1) < 0.02, worst.toFixed(2));
}, 250);
