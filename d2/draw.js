// The picture: two trays, a few large beads, the ring with its line to the number, the last steps of the ringed bead as legs (first sideways, then up or down). Knows nothing of the arithmetic.
import { wrap } from "./map.js";
const COLORS = ["#f0386b", "#2a6fdb", "#1f9d7a", "#ff8a2a", "#8a52d6", "#d1a100", "#12a5c4", "#c2417f", "#5f8f1f", "#e0533a", "#3f55c9", "#0f8f6a", "#b06a20", "#a13cc0", "#4a90b8", "#c9304a"];
const LEGS = ["#2f7fe0", "#a050d8"], RIM = 8;

export function drawing(stage) {
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d"); stage.append(canvas);
  let w = 0, h = 0, ratio = 1, boxes = [], floors = [], digits = 2;

  // everything in a tray that stands still; the lower one with the points a rounded number can have
  function floor(side, grid) {
    const c = document.createElement("canvas"), f = c.getContext("2d"), all = side + 2 * RIM + 16; c.width = c.height = Math.round(all * ratio); f.setTransform(ratio, 0, 0, ratio, 8 * ratio, 8 * ratio);
    const box = (o, r) => { f.beginPath(); f.roundRect(RIM - o, RIM - o, side + 2 * o, side + 2 * o, r); };
    const rim = f.createLinearGradient(0, 0, 0, side + 2 * RIM); rim.addColorStop(0, "#fffaf0"); rim.addColorStop(1, "#d9d1c0"); f.shadowColor = "#0008"; f.shadowBlur = 7; f.shadowOffsetY = 2; f.fillStyle = rim; box(RIM, 16); f.fill(); f.shadowColor = "transparent";
    f.fillStyle = "#f4efe4"; box(0, 8); f.fill(); f.save(); box(0, 8); f.clip();
    f.shadowColor = "#6b5a3a"; f.shadowBlur = 9; f.shadowOffsetX = 1; f.shadowOffsetY = 3; f.lineWidth = 4; f.strokeStyle = "#cfc5b0"; box(2, 10); f.stroke(); f.shadowColor = "transparent";
    const at = (v) => RIM + (v + 0.5) * side, both = (v, from, to) => { f.moveTo(at(v), at(from)); f.lineTo(at(v), at(to)); f.moveTo(at(from), at(v)); f.lineTo(at(to), at(v)); };
    if (grid && digits < 3) {
      const coarse = 10 ** -digits, n = Math.round(0.5 / coarse);
      f.beginPath(); for (let i = -n; i <= n; i++) if (Math.abs(i * coarse) > 0.0999) both(i * coarse, -0.5, 0.5); f.lineWidth = digits === 1 ? 1 : 1 / ratio; f.strokeStyle = digits === 1 ? "#b9542f66" : "#b9542f55"; f.stroke();
      if (digits === 1) { f.beginPath(); for (let i = -9; i <= 9; i++) both(i / 100, -0.5, 0.5); f.lineWidth = 1 / ratio; f.strokeStyle = "#b9542f55"; f.stroke(); } else { f.fillStyle = "#b9542f24"; f.fillRect(at(-0.1), at(-0.5), 0.2 * side, side); f.fillRect(at(-0.5), at(-0.1), side, 0.2 * side); }
    }
    f.beginPath(); both(0, -0.5, 0.5); f.lineWidth = 1; f.strokeStyle = "#10201f55"; f.stroke();
    f.restore(); return c;
  }
  function bead(x, y, r, color) {
    g.fillStyle = "#3a2a1433"; g.beginPath(); g.ellipse(x + r * 0.16, y + r * 0.34, r * 1.04, r, 0, 0, 7); g.fill();
    const s = g.createRadialGradient(x - r * 0.35, y - r * 0.42, r * 0.08, x, y, r); s.addColorStop(0, "#fff"); s.addColorStop(0.22, color); s.addColorStop(0.75, color); s.addColorStop(1, "#1a1020");
    g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.globalAlpha = 0.62; g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.globalAlpha = 1;
  }
  return {
    lay(width, height, b) { w = Math.min(width, Math.ceil(b[1].x + b[1].side + 60)); h = Math.min(height, Math.ceil(b[1].y + b[1].side + 2 * RIM + 8)); boxes = b; ratio = Math.min(devicePixelRatio || 1, 3); canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); canvas.style.width = w + "px"; canvas.style.height = h + "px"; floors = b.map((q, k) => floor(q.side, k === 1)); },
    grid(d) { digits = d; if (boxes.length) floors[1] = floor(boxes[1].side, true); },
    // at: the beads of both trays; trail: legs of the ringed bead, oldest first; ends: where the lines to the numbers end
    show({ at, ring, trail, ends }) {
      g.setTransform(ratio, 0, 0, ratio, 0, 0); g.fillStyle = "#10201f"; g.fillRect(0, 0, w, h);
      boxes.forEach((b, k) => {
        const S = b.side, X = (v) => b.x + (v + 0.5) * S, Y = (v) => b.y + (v + 0.5) * S, r = S * (at[k].length > 4 ? 0.034 : 0.038);
        g.drawImage(floors[k], b.x - RIM - 8, b.y - RIM - 8, S + 2 * RIM + 16, S + 2 * RIM + 16);
        g.save(); g.beginPath(); g.rect(b.x, b.y, S, S); g.clip(); g.lineCap = "round";
        trail[k].forEach((t, i) => {
          const age = trail[k].length - 1 - i, now = age === 0; g.lineWidth = now ? 4.5 : 2.2; g.globalAlpha = now ? 1 : Math.max(0, 0.6 - age * 0.03); if (g.globalAlpha === 0) return;
          for (const leg of [0, 1]) { // (over the edge it goes on at the other side)
            const [p, q] = leg === 0 ? [t.from, t.via] : [t.via, t.to], dx = wrap(q[0] - p[0]), dy = wrap(q[1] - p[1]); g.strokeStyle = LEGS[t.way > 0 ? leg : 1 - leg];
            g.beginPath(); g.moveTo(X(p[0]), Y(p[1])); g.lineTo(X(p[0] + dx), Y(p[1] + dy)); if (Math.hypot(p[0] + dx - q[0], p[1] + dy - q[1]) > 0.01) { g.moveTo(X(q[0] - dx), Y(q[1] - dy)); g.lineTo(X(q[0]), Y(q[1])); } g.stroke();
          }
        });
        g.globalAlpha = 1;
        g.globalAlpha = 1;
        at[k].forEach(([x, y], i) => { for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) if (Math.abs(x + u) < 0.56 && Math.abs(y + v) < 0.56) bead(X(x + u), Y(y + v), r, COLORS[i]); });
        g.restore();
        // x: from the middle line to the bead, and on to where it is written
        const [x, y] = at[k][ring], px = X(x), py = Y(y), e = ends[k]; g.lineWidth = 3.5; g.strokeStyle = "#10201f"; g.setLineDash([]);
        const path = () => { g.beginPath(); g.arc(px, py, r + 3.5, 0, 7); const a = Math.atan2(e.y - py, e.x - px); g.moveTo(px + (r + 3.5) * Math.cos(a), py + (r + 3.5) * Math.sin(a)); g.lineTo(e.x, e.y); };
        path(); g.stroke(); path(); g.lineWidth = 1.8; g.strokeStyle = "#ffc45c"; g.stroke();
        if (Math.abs(px - X(0)) > r + 6) { const s = Math.sign(px - X(0)), end = px - s * (r + 3.5); g.lineWidth = 2; g.strokeStyle = "#10201f"; g.beginPath(); g.moveTo(X(0), py); g.lineTo(end, py); g.moveTo(X(0), py - 5); g.lineTo(X(0), py + 5); g.stroke(); g.fillStyle = "#10201f"; g.font = "italic 600 17px Georgia, serif"; g.textAlign = "center"; if (Math.abs(end - X(0)) > 22) g.fillText(k ? "x\u0303" : "x", (X(0) + end) / 2, py - boxes[k].y < 24 ? py + 18 : py - 6); }
      });
    },
  };
}
