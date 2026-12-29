// Shallow ice on a flat bed: H_t = div(G H^(n+2) |grad H|^(n-1) grad H). Lengths and heights in metres, time in years.
export const DENSITY = 910, GRAVITY = 9.81, FIRST = { height: 3600, radius: 750000 };
// The softness A of Glen's law has units Pa^-n/a, so another n needs another A: here all n flow equally fast at a stress of 100 kPa.
export const softness = (n, times = 1) => times * 1e-16 * 1e5 ** (3 - n);
export const strength = (n, times) => (2 * softness(n, times) * (DENSITY * GRAVITY) ** n) / (n + 2);

const lg = (z) => { let s = 0; while (z < 12) s -= Math.log(z++); return s + (z - 0.5) * Math.log(z) - z + 0.9189385332046727 + 1 / (12 * z) - 1 / (360 * z ** 3) + 1 / (1260 * z ** 5); }; // log Gamma: Stirling
const volumeOf = (p, q) => 2 * Math.PI * FIRST.height * FIRST.radius ** 2 * Math.exp(lg(2 / p) + lg(q + 1) - lg(2 / p + q + 1)) / p; // 2 pi times the integral of r H, a Beta function
// Halfar's similarity solution, for each n (radial, no snow, no melting). Its own age at the start is t0.
export function halfar(n, times) {
 const { height: H0, radius: R0 } = FIRST, beta = 1 / (5 * n + 3), alpha = 2 * beta, p = (n + 1) / n, q = n / (2 * n + 1);
 const t0 = (beta / strength(n, times)) * ((2 * n + 1) / (n + 1)) ** n * (R0 ** (n + 1) / H0 ** (2 * n + 1));
 const dome = (T) => H0 * (1 + T / t0) ** -alpha, margin = (T) => R0 * (1 + T / t0) ** beta;
 return { t0, alpha, beta, p, q, dome, margin, volume: volumeOf(p, q), at: (r, T) => { const s = r / margin(T); return s < 1 ? dome(T) * (1 - s ** p) ** q : 0; } };
}

// Explicit steps on a grid of nodes i, j = 0..m over a quarter of the ice (the rest by mirrors). courant = 1 is the stability bound
// dt = dx^2 / (2 (n+1) max D): a sawtooth from node to node then changes its sign in each step and keeps its size. `fixed`: the first dt for ever.
export function start({ n, times, dx, courant, fixed = false, reach }) {
 const m = Math.ceil(reach / dx), w = m + 2, exact = halfar(n, times), H = new Float64Array(w * w), change = new Float64Array(w * w);
 for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) H[j * w + i] = exact.at(Math.hypot(i, j) * dx, 0);
 return { n, dx, courant, fixed, dt: 0, m, w, H, change, time: 0, steps: 0, clipped: 0, G: strength(n, times), widest: 0 };
}
const power = (x, k) => { let y = x; while (--k) y *= x; return y; };
export function step(s, until) { // one step, not beyond `until`
 const { n, dx, m, w, H, change, G } = s, last = Math.min(m - 1, s.widest || m - 1), odd = n % 2 === 1, half = odd ? (n - 1) / 2 : n - 1;
 const factor = (h, u, v) => { const g = u * u + v * v; return h === 0 || (g === 0 && n > 1) ? 0 : G * power(h, n + 2) * (half === 0 ? 1 : power(odd ? g : Math.sqrt(g), half)); };
 change.fill(0);
 let most = 0, wide = 0;
 for (let j = 0; j <= last; j++) for (let i = 0; i <= last; i++) {
  const k = j * w + i, h = H[k], r = H[k + 1], u = H[k + w];
  if (h === 0 && r === 0 && u === 0) continue;
  wide = Math.max(wide, i + 2, j + 2);
  const down = j ? k - w : k + w, left = i ? k - 1 : k + 1; // (mirrors)
  const a = factor((h + r) / 2, (r - h) / dx, (H[k + w] + H[k + w + 1] - H[down] - H[down + 1]) / (4 * dx));
  const b = factor((h + u) / 2, (u - h) / dx, (H[k + 1] + H[k + w + 1] - H[left] - H[left + w]) / (4 * dx));
  const x = a * (r - h), y = b * (u - h);
  if (a > most) most = a; if (b > most) most = b;
  change[k] += (i ? x : 2 * x) + (j ? y : 2 * y); change[k + 1] -= x; change[k + w] -= y;
 }
 const bound = (dx * dx) / (2 * (n + 1) * most), full = s.fixed && s.dt ? s.dt : (s.dt = s.courant * bound), rest = until - s.time, dt = Math.min(full, rest), c = dt / (dx * dx);
 let high = 0;
 for (let j = 0; j <= last + 1; j++) for (let i = 0; i <= last + 1; i++) { const k = j * w + i, h = H[k] + c * change[k]; if (h < 0) { s.clipped -= h * weight(i, j) * dx * dx; H[k] = 0; } else H[k] = h; if (!(h <= high)) high = h; }
 s.widest = wide; s.time = rest <= full ? until : s.time + dt; s.steps++; s.bound = bound; s.high = high;
 return s;
}
const weight = (i, j) => (i ? 2 : 1) * (j ? 2 : 1);
export function volume({ H, m, w, dx }) { let v = 0; for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) v += weight(i, j) * H[j * w + i]; return v * dx * dx; }

// The flow inside the ice, for Halfar's solution: the velocity's mean over the depth is beta r / t, and at the relative height c it is
// (n+2)/(n+1) (1 - (1-c)^(n+1)) times as much. With s = r/margin and the logarithm of the ice's age, a grain's way is the same for each A.
export function way(n, s, c, long, parts) { // from s, c on: [s, c] at parts+1 ages between 0 and long
 const beta = 1 / (5 * n + 3), p = (n + 1) / n, q = n / (2 * n + 1), out = [[s, c]];
 const rate = (s, c) => { const y = (1 - c) ** (n + 1), rise = -2 * beta + (beta * q * p * s ** p) / (1 - s ** p); return [beta * s * (((n + 2) / (n + 1)) * (1 - y) - 1), rise * (((n + 2) * c - 1 + y * (1 - c)) / (n + 1) - c)]; };
 for (let i = 0; i < parts; i++) {
  const some = 20, h = long / parts / some;
  for (let k = 0; k < some; k++) { const a = rate(s, c), b = rate(Math.min(0.9995, s + (h / 2) * a[0]), Math.max(0, Math.min(1, c + (h / 2) * a[1]))); s = Math.min(0.9995, s + h * b[0]); c = Math.max(0, Math.min(1, c + h * b[1])); }
  out.push([s, c]);
 }
 return out;
}
