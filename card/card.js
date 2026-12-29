// ---- made up for the test: what stands behind the card
const MADE_UP = "madeupcode-0123456789abcdef#madeupstate-0123456789abcdef", $ = (id) => document.getElementById(id), at = Date.now(), said = [];
const log = (t) => { said.push(((Date.now() - at) / 1000).toFixed(1) + " s  " + t); $("log").textContent = said.join("\n"); };
let beats = 0, connected = true, signedIn = false, tries = 0;
setInterval(() => { beats++; $("beat").textContent = "awake " + beats + " of " + Math.round((Date.now() - at) / 1000) + " s"; }, 1000);
// (coming back, every connection counts as cut: a new one is there 1.5 s after it was asked for)
document.addEventListener("visibilitychange", () => { log(document.visibilityState); if (document.visibilityState === "visible") { connected = false; log("the connection counts as cut"); } }, true);
addEventListener("pageshow", (e) => log("page shown" + (e.persisted ? ", kept" : ", loaded")));
const redial = () => { log("asks for a new connection"); setTimeout(() => { if (!connected) log("connected again"); connected = true; }, 1500); };
const soon = (p) => p, wakeSignIns = () => log("told: signed in"), AGENTS = { claude: { product: "Claude Code", env: {}, card: { command: "", site: "claude.ai", reach: "", hosts: /^claude\.ai$/ } } };
const vm = { exec: async () => ({ exitCode: connected ? 0 : 7 }) };
const terminal = async (_vm, _cmd, _env, to) => {
  let over = false; const enc = new TextEncoder(), says = (t) => { if (!over) to.data(enc.encode(t)); }, end = () => { if (!over) { over = true; void to.end(); } }, no = ++tries;
  setTimeout(() => says("\x1b]8;;https://claude.ai/#made-up-" + no + "\x07link\x1b]8;;\x07 Paste code here if prompted > "), 400);
  return { kill() { over = true; }, write(t) { const right = t.trim() === MADE_UP; log("the program got " + (right ? "the right code" : "another code, " + t.trim().length + " characters") + (connected ? "" : ", with NO connection")); setTimeout(() => { if (!connected) says("Check your internet connection"); else if (right) signedIn = true; else says("That code wasn't accepted"); end(); }, 700); } };
};
// ==== the real lines begin ====
const make = (tag, props) => Object.assign(document.createElement(tag), props);
const button = (textContent, className = "") => make("button", { type: "button", textContent, className });
function pasteField(placeholder, label) {
  const field = make("textarea", { rows: 1, placeholder, autocomplete: "off", autocapitalize: "none", spellcheck: false });
  field.setAttribute("autocorrect", "off"); field.setAttribute("aria-label", label);
  return field;
}
/** Signing in on a touch screen: no terminal, but a card with the agent's link and a field for its code. The agent's own command runs
 *  behind it and does all of it; what that prints isn't put in the terminal, for the code is in it. The code goes to that command
 *  only: not kept, not logged, not told to the page. */
const CODE = /^[\w.~-]{10,}#[\w.~-]{10,}$/;
/** (…and what may be one, given by the person's own hand: whether it is, the agent's program says) */
const MAY_BE_CODE = /^[\w.~#%+=/-]{10,}$/;
/** That a sign-in is open in this tab, and nothing else of it: a phone may drop the page while the agent's site is in front, and a
 *  code from there fits only the sign-in that asked for it. */
const OPEN_KEY = "lf-signing-in";
const marked = (id) => { try { const [its, times] = (sessionStorage.getItem(OPEN_KEY) ?? "").split(" "); return its === id ? +times || 1 : 0; } catch { return 0; } };
const markOpen = (id, times = 1) => { try { if (id) sessionStorage.setItem(OPEN_KEY, `${id} ${times}`); else sessionStorage.removeItem(OPEN_KEY); } catch {} };
let closeCard = () => {};
function signInCard(vm, id, again, isIn, toTerminal) {
  const agent = AGENTS[id], { command, site, hosts, reach } = agent.card;
  closeCard();
  const card = make("div", { id: "signin" }), words = make("p"), link = make("a", { className: "main", textContent: `1. Open ${site}`, target: "_blank", rel: "noopener noreferrer" });
  const field = pasteField("2. Paste the code here", "The code from " + site), send = button("Send", "main"), other = button("Use the terminal instead");
  words.setAttribute("role", "status");
  let mine = null, given = false, open = true, out = "";
  const tell = (t) => { words.textContent = t; };
  const ready = (url) => { if (url) link.href = url; else link.removeAttribute("href"); link.setAttribute("aria-disabled", String(!url)); field.disabled = !url; send.hidden = true; field.value = ""; its.textContent = url ?? ""; copy.disabled = !url; copy.textContent = "Copy the link"; };
  // (whether the agent's site answers Linux: a phone cuts the connection while another tab is in front, and a code given to the
  //  agent's program then is used up for nothing. Asked again for a minute, each time on a new connection)
  let asking = null;
  const reached = () => (asking ??= (async () => {
    for (let i = 0; open && i < 10; i++) {
      if ((await soon(vm.exec("curl", ["-s", "-o", "/dev/null", "--max-time", "5", reach])).catch(() => null))?.exitCode === 0) return true;
      redial();
      if (given && i) tell("No connection yet: trying again…");
      await new Promise((r) => setTimeout(r, 1000));
    }
    return false;
  })().finally(() => { asking = null; }));
  const back = () => { if (document.visibilityState === "visible" && link.href) void reached(); };
  document.addEventListener("visibilitychange", back);
  closeCard = () => { if (!open) return; open = false; document.removeEventListener("visibilitychange", back); field.value = ""; card.remove(); closeCard = () => {}; };
  const begin = async (why) => {
    given = false; ready(null);
    tell(`${why ? `${why} ` : ""}Getting the link…`);
    const run = (mine = {}), dec = new TextDecoder();
    let url;
    out = "";
    run.pty = await terminal(vm, command, agent.env, {
      data(b) {
        if (!open || mine !== run) return;
        out = (out + dec.decode(b, { stream: true })).slice(-20000);
        if (url || !/prompted/.test(out)) return;
        // (its link, as the program marks it: whole, however narrow the terminal is)
        for (const [, u] of out.matchAll(/\x1b\]8;[^;]*;(https:[^\x07\x1b]+)(?:\x07|\x1b\\)/g)) { try { const x = new URL(u); if (x.protocol === "https:" && hosts.test(x.hostname)) url = x.href; } catch {} }
        if (!url) return toTerminal();
        ready(url);
        tell(why || `Sign in there and copy the code it shows. Then come back here.`);
      },
      // (the command has ended: it's signed in, or the code didn't fit, and the next one is for a link of its own)
      async end() {
        if (!open || mine !== run) return;
        if (await isIn().catch(() => false)) { tell("Signed in."); wakeSignIns(); return; }
        if (!open || mine !== run) return;
        // (in the program's own words, after the code)
        const why = /wasn't accepted/.test(out) ? "That code didn't fit: it may be incomplete, or from an earlier try."
          : /internet connection|answer from|\bE[A-Z]{5,}\b/.test(out) ? `The connection to ${site} broke off, and a code works only once.` : "That didn't work.";
        if (given) return void begin(why).catch(toTerminal);
        toTerminal();
      },
    });
  };
  const give = (text, like = CODE) => {
    const code = text.trim();
    if (!like.test(code)) return false;
    if (!open || given || !link.href || !mine?.pty) return true;
    // (to the login that asked for it, and to nothing that came after it)
    const run = mine, url = link.href;
    given = true; ready(null);
    tell("Connecting…");
    void reached().then((there) => {
      if (!open || mine !== run) return;
      if (!there) { given = false; ready(url); return tell(`No connection to ${site}. The code is still good: look at your connection, then paste it here again.`); }
      tell("Signing in…");
      out = "";
      return run.pty.write(code + "\r");
    }).catch(() => {});
    return true;
  };
  const NOT_IT = `That doesn't look like ${site}'s code. Copy all of it there.`;
  link.addEventListener("click", (e) => { if (!link.href) e.preventDefault(); });
  // (one tap where the browser gives this frame the clipboard, after a question of its own; elsewhere the field's own Paste. What
  //  was read this way is let go of unless it is such a code: that it's something else is said, not what)
  field.addEventListener("click", () => { if (!field.value) void navigator.clipboard?.readText?.().then((t) => { if (open && !given && !field.value && t.trim() && !give(t)) tell(`What you copied last doesn't look like ${site}'s code. Copy all of it there, or type it here.`); }, () => {}); });
  field.addEventListener("paste", (e) => { e.preventDefault(); const t = e.clipboardData?.getData("text/plain") ?? ""; if (!give(t, MAY_BE_CODE)) tell(NOT_IT); });
  // (typed, it goes with Send or Enter: only the person knows when all of it is there)
  field.addEventListener("input", () => { send.hidden = !field.value; });
  send.addEventListener("click", () => { if (!give(field.value, MAY_BE_CODE)) tell(NOT_IT); });
  field.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); send.click(); } });
  other.addEventListener("click", () => toTerminal());
  // (dropped each time the person leaves this page: a way to stay on it)
  const away = make("p", { className: "away", hidden: again < 2, textContent: "Or open this link on another device, and type its code here: " }), its = make("code"), copy = button("Copy the link");
  copy.addEventListener("click", () => {
    const t = make("textarea", { value: its.textContent, readOnly: true });
    card.append(t); t.select();
    copy.textContent = document.execCommand("copy") ? "Copied" : "Copy the link";
    t.remove();
  });
  away.append(its, " ", copy);
  card.append(make("b", { textContent: `Sign in to ${agent.product}` }), words, link, field, send, away, other);
  $("term").after(card);
  return begin(again ? "This page was loaded again meanwhile, so an earlier code doesn't fit any more. Open the link once more." : "");
}
// ==== the real lines end ====
$("copy").onclick = async () => { try { await navigator.clipboard.writeText(MADE_UP); log("made-up code copied"); } catch (e) { log("not copied: " + e.message); } };
signInCard(vm, "claude", 0, async () => signedIn, () => log("would go to the terminal")).then(() => log("the card is there"));
new MutationObserver(() => { const t = document.querySelector("#signin p")?.textContent; if (t && t !== last) { last = t; log("says: " + t); } }).observe(document.body, { subtree: true, childList: true, characterData: true }); let last = "";
