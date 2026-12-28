// The sound: each star sings; its note is its place, so two stars that meet sing the same note. Nothing sounds before a touch.
const LENGTH = 48000 * 2.6;
// the room's echo, made before the first touch so that the touch isn't late
const echo = [0, 1].map(() => { const d = new Float32Array(LENGTH); let s = 0; for (let i = 0; i < LENGTH; i++) { const t = i / LENGTH; s += (Math.random() * 2 - 1 - s) * (0.6 - 0.5 * t); d[i] = s * (1 - t) ** 3.2; } return d; });
export function sounds() {
  let ctx = null, out, wet, voices = [], on = true, wind;
  const semis = (x, y) => 4.68 * x + 8.03 * y; // (places 1.495 to the right: a fifth; 1.495 up: an octave)
  const pitch = (x, y) => 220 * 2 ** (semis(x, y) / 12);
  function start() {
    const Kind = window.AudioContext || window.webkitAudioContext;
    if (ctx || !Kind) return ctx?.resume?.();
    ctx = new Kind();
    out = ctx.createGain(); out.gain.value = on ? 0.8 : 0;
    const squeeze = ctx.createDynamicsCompressor(); squeeze.threshold.value = -16; squeeze.ratio.value = 5;
    out.connect(squeeze).connect(ctx.destination);
    const room = ctx.createBuffer(2, LENGTH, ctx.sampleRate); echo.forEach((d, c) => room.getChannelData(c).set(d));
    wet = ctx.createConvolver(); wet.buffer = room; const back = ctx.createGain(); back.gain.value = 0.9; wet.connect(back).connect(out);
    const noise = ctx.createBufferSource(), nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noise.buffer = nb; noise.loop = true;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 420; f.Q.value = 0.8; wind = ctx.createGain(); wind.gain.value = 0;
    noise.connect(f).connect(wind).connect(out); noise.start(); wind.f = f;
    ctx.resume();
  }
  function voice() {
    const g = ctx.createGain(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(), a = ctx.createOscillator(), b = ctx.createOscillator(), h = ctx.createGain(), low = ctx.createBiquadFilter();
    a.type = "sine"; b.type = "triangle"; h.gain.value = 0.35; g.gain.value = 0; low.type = "lowpass"; low.frequency.value = 1400;
    a.connect(low); b.connect(h).connect(low); low.connect(g).connect(pan); pan.connect(out); pan.connect(wet);
    a.start(); b.start();
    return { g, a, b, pan };
  }
  const near = (p, v, t = 0.06) => p.setTargetAtTime(v, ctx.currentTime, t);
  return {
    start, get running() { return ctx?.state === "running"; },
    toggle() { on = !on; if (ctx) near(out.gain, on ? 0.8 : 0); return on; },
    rest() { ctx?.suspend?.(); }, wake() { ctx?.resume?.(); },
    // stars: their places; stir: how fast the light moves, 0..1
    sing(stars, stir) {
      if (!ctx) return;
      while (voices.length < stars.length) voices.push(voice());
      voices.forEach((v, i) => {
        const s = stars[i];
        if (!s) return near(v.g.gain, 0, 0.3);
        const f = pitch(s[0], s[1]);
        near(v.a.frequency, f, 0.03); near(v.b.frequency, f * 2, 0.03); if (v.pan.pan) near(v.pan.pan, Math.max(-0.8, Math.min(0.8, s[0] * 0.4)));
        near(v.g.gain, (0.010 + 0.075 * stir) / Math.sqrt(stars.length / 2), stir > 0.05 ? 0.08 : 0.5);
      });
      near(wind.gain, 0.012 + 0.05 * stir, 0.15); near(wind.f.frequency, 320 + 700 * stir, 0.2);
    },
    pluck(x, y, loud = 0.2, when = 0, up = 1) {
      if (!ctx) return;
      const t = ctx.currentTime + when, f = pitch(x, y) * up, g = ctx.createGain(); g.connect(out); g.connect(wet);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, t + 1.7);
      for (const [m, a] of [[1, 1], [2.001, 0.4], [3.01, 0.16], [5.4, 0.05]]) { const o = ctx.createOscillator(), h = ctx.createGain(); o.frequency.value = f * m; h.gain.value = a; o.connect(h).connect(g); o.start(t); o.stop(t + 1.8); }
    },
    // two stars became one: a low fall
    fall() {
      if (!ctx) return;
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.9);
      g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 1.2); o.connect(g); g.connect(out); g.connect(wet); o.start(t); o.stop(t + 1.3);
    },
  };
}
