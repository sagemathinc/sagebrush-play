// Two voices, one for each tray, on the same notes. The rounded tray's voice goes out of tune by the share of beads that are lost.
export function sound() {
  let ctx = null, on = true, out, voices, hiss, hissGain;
  const NOTES = [146.83, 220, 293.66];
  function begin() {
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!Audio) return;
    ctx = new Audio();
    out = ctx.createGain(); out.gain.value = on ? 0.9 : 0;
    const press = ctx.createDynamicsCompressor(); press.threshold.value = -16; press.ratio.value = 5; out.connect(press).connect(ctx.destination);
    voices = [-0.35, 0.35].map((side, k) => {
      const gain = ctx.createGain(), low = ctx.createBiquadFilter(), pan = ctx.createStereoPanner?.() ?? ctx.createGain(); if (pan.pan) pan.pan.value = side;
      gain.gain.value = 0; low.type = "lowpass"; low.frequency.value = 500; low.Q.value = 0.8;
      const osc = NOTES.map((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = i ? "triangle" : "sine"; o.frequency.value = f; g.gain.value = [0.5, 0.3, 0.16][i]; o.connect(g).connect(low); o.start(); return o; });
      low.connect(gain).connect(pan).connect(out);
      return { gain, low, osc, k };
    });
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() < 0.02 ? (Math.random() * 2 - 1) : d[i - 1] * 0.55 || 0; // (small beads rolling: sparse clicks)
    hiss = ctx.createBufferSource(); hiss.buffer = buf; hiss.loop = true; const band = ctx.createBiquadFilter(); band.type = "bandpass"; band.frequency.value = 3400; band.Q.value = 0.7;
    hissGain = ctx.createGain(); hissGain.gain.value = 0; hiss.connect(band).connect(hissGain).connect(out); hiss.start();
  }
  return {
    touch() { if (!ctx) begin(); if (ctx && ctx.state !== "running" && !document.hidden) ctx.resume().catch(() => {}); },
    set(v) { on = v; if (ctx) out.gain.setTargetAtTime(v ? 0.9 : 0, ctx.currentTime, 0.03); },
    // speed 0..1, lost 0..1, height -1..1 (where the finger is), back: is it going back?
    follow(speed, lost, height, back) {
      height = Math.max(-1, Math.min(1, height));
      if (!ctx) return; const t = ctx.currentTime;
      hissGain.gain.setTargetAtTime(0.5 * speed, t, 0.05);
      for (const v of voices) {
        v.gain.gain.setTargetAtTime(0.20 * Math.min(1, speed * 1.6), t, speed > 0.02 ? 0.08 : 0.5);
        v.low.frequency.setTargetAtTime(420 + 900 * speed + 350 * (back ? 0.6 : -height), t, 0.08);
        v.osc.forEach((o, i) => o.detune.setTargetAtTime((back ? 0 : -200) + v.k * lost * [-70, 95, -130][i], t, 0.15));
      }
    },
    // the end of going back: the same chord from both trays
    home(lost) {
      if (!ctx) return; const t = ctx.currentTime + 0.03;
      [293.66, 440, 587.33, 739.99, 880].forEach((f, i) => [0, 1].forEach((k) => {
        const o = ctx.createOscillator(), g = ctx.createGain(), pan = ctx.createStereoPanner?.() ?? ctx.createGain(); if (pan.pan) pan.pan.value = k ? 0.4 : -0.4;
        const at = t + i * 0.085 + k * 0.62, sour = k * lost;
        o.type = "triangle"; o.frequency.value = f; o.detune.value = sour * [-90, 130, -170, 110, -140][i]; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.13, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0004, at + 1.7 - sour);
        o.connect(g).connect(pan).connect(out); o.start(at); o.stop(at + 1.8);
      }));
    },
    tick(up) {
      if (!ctx) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = up ? 880 : 660; g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.09); o.connect(g).connect(out); o.start(t); o.stop(t + 0.1);
    },
    sleep() { ctx?.suspend().catch(() => {}); },
  };
}
