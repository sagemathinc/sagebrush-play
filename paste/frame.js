// Between the two marks: web/cloud/linux/src/frame-client.js of github.com/sagemathinc/sagebrush at 70c8e43954cd, unchanged.
// Around it: a stand-in for the shell. It repeats what it's given and runs nothing.
import { Terminal } from "./xterm.js";
const $ = (id) => document.getElementById(id);
const seen = (what) => parent.postMessage({ seen: what }, location.origin);
let xt = null, pty = null;
const OWN_COLORS = { background: "#0e1116", foreground: "#e6edf3", cursor: "#e6edf3", selectionBackground: "#3b4a5f" };
// ---- mark: the real lines begin
/** On a touch screen, the keys its keyboard lacks (as web/term/xterm-view.ts has them). */
const KEYS = [["Enter", "Enter", "\r"], ["Esc", "Escape", "\x1b"], ["Tab", "Tab", "\t"], ["^C", "Control+C", "\x03"], ["`", "Backtick", "`"], ["←", "Left arrow", "\x1b[D"], ["↑", "Up arrow", "\x1b[A"], ["↓", "Down arrow", "\x1b[B"], ["→", "Right arrow", "\x1b[C"]];
function extraKeys() {
  if ($("keys") || !matchMedia("(pointer: coarse)").matches) return;
  const row = Object.assign(document.createElement("div"), { id: "keys" });
  row.setAttribute("role", "toolbar"); row.setAttribute("aria-label", "Extra keys");
  for (const [label, title, data] of KEYS) {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: label, title });
    b.setAttribute("aria-label", title);
    // (never the focus from the terminal, so the phone's keyboard stays up. Not at pointerdown: WebKit then gives a tap no click)
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.addEventListener("click", () => { void pty?.write(data); xt?.focus(); });
    row.append(b);
  }
  $("term").after(row);
  pasteBar();
}
/** Pasting on a touch screen, where a long press on the terminal offers no Paste (xterm.js issue 3727): a real text field, where it
 *  does. Above the terminal, so that the phone's keyboard never covers it. What is pasted (a sign-in code) goes to the terminal
 *  only, at once: not kept here, not logged, not told to the page. */
let closePaste = () => {};
function pasteBar() {
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  const bar = make("div", { id: "paste" });
  const open = make("button", { type: "button", textContent: "Paste" }), send = make("button", { type: "button", textContent: "Send" }), cancel = make("button", { type: "button", textContent: "Cancel", className: "plain" });
  const field = make("textarea", { rows: 1, placeholder: "Hold here to paste", autocomplete: "off", autocapitalize: "none", spellcheck: false });
  field.setAttribute("autocorrect", "off"); field.setAttribute("aria-label", "Text for the terminal");
  const show = (on) => { field.value = ""; open.hidden = on; field.hidden = send.hidden = cancel.hidden = !on; };
  closePaste = () => show(false);
  // (as a paste: a program that asks for it is told that this is one. No control characters but tab and new line, so nothing in it
  //  can pass for keys; and no new line at its end: a command is run by the person's own Enter)
  const give = (text) => {
    if (!xt || !pty) return false;
    text = text.replace(/\r\n?/g, "\n").replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, "").replace(/\n+$/, "");
    if (!text) return false;
    closePaste();
    xt.paste(text); xt.focus();
    return true;
  };
  open.addEventListener("click", () => { show(true); field.focus(); });
  cancel.addEventListener("click", () => { closePaste(); xt?.focus(); });
  send.addEventListener("click", () => { if (!give(field.value)) field.focus(); });
  field.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); give(field.value); } else if (e.key === "Escape") cancel.click(); });
  // (pasted into the empty field: on its way with no Send. Where there is no terminal to take it, it stays in the field)
  field.addEventListener("paste", (e) => { if (!field.value && give(e.clipboardData?.getData("text/plain") ?? "")) e.preventDefault(); });
  closePaste();
  bar.append(open, field, send, cancel);
  $("term").before(bar);
}
// ---- mark: the real lines end
xt = new Terminal({ cursorBlink: true, fontSize: 14, fontFamily: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace', scrollback: 5000, theme: OWN_COLORS, minimumContrastRatio: 4.5 });
xt.open($("term"));
extraKeys();
    const fit = () => {
      const r = $("term").getBoundingClientRect(), p = getComputedStyle($("term")), cell = xt._core?._renderService?.dimensions?.css?.cell;
      const w = cell?.width || 7.8, h = cell?.height || 17;
      // (14: its scrollbar's)
      xt.resize(Math.max(20, Math.floor((r.width - parseFloat(p.paddingLeft) - parseFloat(p.paddingRight) - 14) / w)), Math.max(5, Math.floor((r.height - parseFloat(p.paddingTop) - parseFloat(p.paddingBottom)) / h)));
    };
fit();
new ResizeObserver(fit).observe($("term"));
let line = "";
const NAMES = { "\r": "Enter", "\x1b": "Esc", "\t": "Tab", "\x03": "^C", "\x1b[A": "Up", "\x1b[B": "Down", "\x1b[C": "Right", "\x1b[D": "Left" };
const prompt = () => { line = ""; xt.write("\x1b[32mtest$\x1b[0m "); };
pty = { write(d) {
  const p = /^\x1b\[200~([\s\S]*)\x1b\[201~$/.exec(d);
  if (p) { line += p[1]; xt.write(p[1].replace(/\n/g, "\r\n")); seen({ pasted: p[1] }); return; }
  const n = NAMES[d];
  if (n) seen({ key: n });
  if (n === "Enter") { xt.write(`\r\n${line ? `You entered ${line.length} characters. ` : ""}Nothing is run here.\r\n`); prompt(); }
  else if (n) xt.write(`\x1b[33m[${n}]\x1b[0m`);
  else if (d === "\x7f") { if (line) { line = line.slice(0, -1); xt.write("\b \b"); } }
  else if (!/[\x00-\x1f]/.test(d)) { line += d; xt.write(d); }
} };
xt.onData((d) => pty.write(d));
xt.write("\x1b[?2004h"); prompt();
// (for the page around this one: where the prompt is, from this frame's top)
globalThis.promptAt = () => { const r = $("term").querySelector(".xterm-screen").getBoundingClientRect(), h = r.height / xt.rows; return { top: r.top + xt.buffer.active.cursorY * h, bottom: r.top + (xt.buffer.active.cursorY + 1) * h }; };
