// The page around the card: it copies the made-up code (so the card, of another origin, didn't) and shows what the card's page tells. Nothing is kept or sent.
const $ = (id) => document.getElementById(id), frame = document.querySelector("iframe"), vv = window.visualViewport, full = vv.height;
let mine = "", inner = "", sight = "";
const show = () => { $("log").textContent = [mine, sight, inner].filter(Boolean).join("\n"); };
$("copy").onclick = async () => { try { await navigator.clipboard.writeText("madeupcode-0123456789abcdef#madeupstate-0123456789abcdef"); mine = "made-up code copied by the outer page"; } catch (e) { mine = "not copied: " + e.message; } show(); };
addEventListener("message", (e) => {
  if (e.source !== frame.contentWindow || typeof e.data?.log !== "string") return;
  inner = e.data.log;
  if (e.data.active) {
    const at = frame.getBoundingClientRect().top - vv.offsetTop, top = Math.round(at + e.data.top), bottom = Math.round(at + e.data.bottom), high = Math.round(vv.height), up = full - vv.height > 120;
    sight = `the field is active, keyboard ${up ? "up" : "not up"}, field ${top} to ${bottom} of ${high}: ${top >= -1 && bottom <= high + 1 ? "in sight" : "NOT in sight"}`;
  }
  show();
});
