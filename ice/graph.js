// The two flat graphs under the scene.
import { ink } from "./look.js";
const paper = (canvas) => {
 const c = canvas.getContext("2d"), r = Math.min(devicePixelRatio, 3), W = canvas.clientWidth, H = canvas.clientHeight;
 if (canvas.width !== Math.round(W * r) || canvas.height !== Math.round(H * r)) { canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); }
 c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, W, H); c.font = '13px "STIX Two Text", "New York", Georgia, serif'; c.lineCap = c.lineJoin = "round";
 return { c, W, H, L: 4, B: H - 18, A: 20 };
};
const words = (c, s, x, y, color, align = "left") => { c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y); };
const axis = ({ c, W, L, B }) => { c.strokeStyle = ink("line"); c.lineWidth = 1; c.beginPath(); c.moveTo(L, B); c.lineTo(W - 2, B); c.stroke(); };
const dot = (c, x, y, r, color, light) => { c.fillStyle = color; c.shadowColor = color; c.shadowBlur = light; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.shadowBlur = 0; };

export function dome(canvas, { exact, n, last, year, height, past }) { // the dome's height follows its law
 const p = paper(canvas), { c, W, B, L, A } = p, X = (T) => L + (T / last) * (W - L - 8), low = 0, Y = (h) => B - ((h - low) / (3600 - low)) * (B - A);
 axis(p);
 c.strokeStyle = ink("exact"); c.lineWidth = 1.6; c.shadowColor = c.strokeStyle; c.shadowBlur = 6; c.beginPath(); for (let i = 0; i <= 200; i++) { const T = last * (i / 200) ** 2; c.lineTo(X(T), Y(exact.dome(T))); } c.stroke(); c.shadowBlur = 0;
 for (const [T, h] of past) dot(c, X(T), Y(h), 1.7, ink("rounded"), 0);
 dot(c, X(year), Y(height), 5, ink("moving"), 12);
 words(c, "3600 m", X(0) + 10, Y(3600) - 2, ink("soft")); words(c, `${exact.dome(last).toFixed(0)} m`, W - 4, Y(exact.dome(last)) + 17, ink("soft"), "right");
 words(c, "dome ∝ (t₀ + years)", W - 32, B - 14, ink("exact"), "right"); c.font = '10.5px "STIX Two Text", Georgia, serif'; words(c, `−2/${5 * n + 3}`.replace("2/18", "1/9").replace("2/8", "1/4"), W - 31, B - 19, ink("exact")); c.font = '13px "STIX Two Text", Georgia, serif';
 words(c, "0", L, B + 14, ink("soft")); words(c, "20 000 years", W - 4, B + 14, ink("soft"), "right");
}
export function errors(canvas, { points, far, margin }) { // each grid point: its radius, and |H - Halfar|
 const p = paper(canvas), { c, W, B, L, A } = p, most = Math.max(...points.map((q) => q[1])), tops = [500, 1000, 2000, 5000].find((x) => x >= most) ?? most, X = (r) => L + (r / far) * (W - L - 8), Y = (d) => B - (d / tops) * (B - A);
 axis(p);
 c.strokeStyle = ink("exact"); c.lineWidth = 1; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(X(margin), B); c.lineTo(X(margin), A); c.stroke(); c.setLineDash([]);
 c.fillStyle = ink("difference"); for (const [r, d] of points) { c.globalAlpha = 0.75; c.beginPath(); c.arc(X(r), Y(d), 1.5, 0, 7); c.fill(); } c.globalAlpha = 1;
 words(c, `|H − Halfar| ≤ ${Math.ceil(most)} m`, L, 13, ink("difference"));
 words(c, "0", L, B + 14, ink("soft")); words(c, `${(far / 1000).toFixed(0)} km`, W - 4, B + 14, ink("soft"), "right");
}
export function orders(canvas, { points, orders, expected, all }) { // errors against the grid, both logarithmic
 const p = paper(canvas), { c, W, B, L } = p, A = 6, right = Math.min(W * 0.52, 260), low = 0.2, high = 900, X = (dx) => L + 44 + (Math.log(dx / 12500) / Math.log(8)) * (right - L - 52), Y = (e) => B - (Math.log(Math.max(low, e) / low) / Math.log(high / low)) * (B - A);
 c.strokeStyle = ink("line"); c.lineWidth = 1; for (const e of [1, 10, 100]) { c.globalAlpha = 0.5; c.beginPath(); c.moveTo(L, Y(e)); c.lineTo(right, Y(e)); c.stroke(); c.globalAlpha = 1; words(c, `${e} m`, L, Y(e) - 3, ink("soft")); }
 axis({ c, W: right, L, B });
 words(c, "12.5", X(12500), B + 14, ink("soft"), "center"); words(c, "Δx 100 km", right, B + 14, ink("soft"), "right");
 if (!orders) words(c, `grid ${points.length} of ${all}`, right + 12, 95, ink("soft"));
 const names = ["largest", "mean", "dome"], colors = ["difference", "moving", "rounded"].map(ink), at = W - 62;
 words(c, "measured", at, 14, ink("soft"), "right"); words(c, "expected", W, 14, ink("soft"), "right");
 names.forEach((what, k) => {
  const [a, b = 1] = expected[k].split("/"), slope = a / b, mine = points.map((q) => [q[0], q[k + 1]]);
  if (mine.length) { // the line with the expected slope, through the middle of the points
   const x = mine.reduce((s, q) => s + Math.log(q[0]), 0) / mine.length, y = mine.reduce((s, q) => s + Math.log(q[1]), 0) / mine.length, f = (dx) => Math.exp(y + slope * (Math.log(dx) - x));
   c.strokeStyle = colors[k]; c.globalAlpha = 0.6; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(X(12500), Y(f(12500))); c.lineTo(X(100000), Y(f(100000))); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  }
  for (const [dx, e] of mine) dot(c, X(dx), Y(e), 2.2, colors[k], 0);
  words(c, what, right + 12, 34 + 19 * k, colors[k]); words(c, orders ? orders[k].toFixed(2) : "…", at, 34 + 19 * k, colors[k], "right"); words(c, expected[k], W, 34 + 19 * k, colors[k], "right");
 });
}
