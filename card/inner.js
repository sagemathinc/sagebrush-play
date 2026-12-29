// Tells the page around it the card's own log (lengths and steps, never the text pasted) and where the field is.
setInterval(() => {
  const f = document.querySelector("#signin textarea"), r = f?.getBoundingClientRect();
  parent.postMessage({ log: document.getElementById("log").textContent, active: !!f && document.activeElement === f, top: r?.top ?? 0, bottom: r?.bottom ?? 0 }, "*");
}, 200);
