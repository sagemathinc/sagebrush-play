// The sound, made here: a held chord that belongs to the space, a plucked note at each door (its pitch says how far home is),
// air while walking. Nothing starts before a touch.
const CHORDS = { 3: [130.81, 196.0, 261.63, 329.63], 4: [130.81, 196.0, 293.66, 392.0], 5: [110.0, 164.81, 277.18, 415.3], 6: [98.0, 146.83, 277.18, 440.0], 7: [92.5, 138.59, 311.13, 493.88] };
const SCALE = [0, 2, 4, 7, 9];
export function sound() {
  let ac = null, out, wet, voices = [], wind, creak, on = true, wanted = 5;
  function begin() {
    const A = window.AudioContext ?? window.webkitAudioContext;
    if (!A) return;
    ac = new A();
    out = ac.createGain(); out.gain.value = 0; out.gain.setTargetAtTime(on ? 0.85 : 0, ac.currentTime, 0.6);
    const lid = ac.createDynamicsCompressor(); out.connect(lid); lid.connect(ac.destination);
    const len = Math.round(ac.sampleRate * 3), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < len; i++) { const t = i / len; l += (Math.random() * 2 - 1 - l) * (0.55 - 0.45 * t); d[i] = l * (1 - t) ** 3.2; } }
    const hall = ac.createConvolver(); hall.buffer = ir; wet = ac.createGain(); wet.gain.value = 0.9; wet.connect(hall); hall.connect(out);
    const pad = ac.createGain(), low = ac.createBiquadFilter(); low.type = "lowpass"; low.frequency.value = 760; pad.gain.value = 0.5; pad.connect(low); low.connect(out); low.connect(wet);
    CHORDS[wanted].forEach((f, i) => { const o = ac.createOscillator(), p = ac.createOscillator(), g = ac.createGain(), slow = ac.createOscillator(), sg = ac.createGain(); o.type = "triangle"; p.type = "sine"; o.frequency.value = f; p.frequency.value = f * 1.0035; g.gain.value = 0.05; slow.frequency.value = 0.05 + 0.023 * i; sg.gain.value = 0.022; slow.connect(sg); sg.connect(g.gain); o.connect(g); p.connect(g); g.connect(pad); o.start(); p.start(); slow.start(); voices.push([o, p]); });
    const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const noise = (freq, q) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(out); g.connect(wet); s.start(); return { f, g }; };
    wind = noise(420, 0.8); creak = noise(190, 9);
  }
  function note(f, vol = 0.2, when = 0, long = 1.6) {
    if (!ac || ac.state !== "running" || !on) return;
    const t = ac.currentTime + when;
    for (const [m, v, d] of [[1, 1, long], [2.003, 0.28, long * 0.5], [4.02, 0.09, long * 0.18]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(out); g.connect(wet); o.start(t); o.stop(t + d + 0.05); }
  }
  return {
    wake() { if (!ac) begin(); if (ac && ac.state !== "running") ac.resume().catch(() => {}); },
    sleep() { ac?.suspend().catch(() => {}); }, back() { if (ac) ac.resume().catch(() => {}); },
    set on(v) { on = v; if (ac) out.gain.setTargetAtTime(v ? 0.85 : 0, ac.currentTime, 0.12); }, get on() { return on; },
    bend(n, torn) { wanted = Math.round(n); if (!ac) return; const a = Math.min(6, Math.max(3, Math.floor(n))), t = n - a; voices.forEach((v, i) => { const f = CHORDS[a][i] ** (1 - t) * CHORDS[a + 1][i] ** t; v[0].frequency.setTargetAtTime(f * (1 + 0.012 * torn * (i & 1 ? 1 : -1)), ac.currentTime, 0.06); v[1].frequency.setTargetAtTime(f * (1.0035 + 0.02 * torn), ac.currentTime, 0.06); }); creak.g.gain.setTargetAtTime(0.35 * torn, ac.currentTime, 0.05); creak.f.frequency.setTargetAtTime(120 + 60 * n, ac.currentTime, 0.05); },
    wind(v) { if (wind) { wind.g.gain.setTargetAtTime(Math.min(0.11, 0.028 * v), ac.currentTime, 0.15); wind.f.frequency.setTargetAtTime(300 + 130 * v, ac.currentTime, 0.2); } },
    door(rooms) { const s = Math.max(0, 12 - Math.round(rooms)); note(220 * 2 ** ((SCALE[s % 5] + 12 * Math.floor(s / 5)) / 12), 0.13); },
    touch() { note(880, 0.035, 0, 0.9); }, echo() { note(1318.5, 0.07, 0, 2.2); note(987.8, 0.05, 0.05, 2.2); },
    fit(n) { note(CHORDS[n][2], 0.16, 0, 2.4); note(CHORDS[n][3], 0.12, 0.07, 2.4); },
    home() { [261.6, 329.6, 392, 523.3, 659.3].forEach((f, i) => note(f, 0.13, 0.11 * i, 2.6)); },
  };
}
