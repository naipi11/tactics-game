// audio.js — every sound is synthesised with WebAudio: sword clashes,
// bow twangs, ember novas, healing chimes and a low caldera rumble.
// No audio files, no network. The context wakes on the first gesture.
'use strict';
window.EF = window.EF || {};

EF.audio = (() => {
  let ctx = null;
  let master = null;
  let muted = false;

  function wake() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    rumble();
  }

  // A slow filtered-noise bed so the island feels alive under the fight.
  function rumble() {
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 130;
    const gain = ctx.createGain(); gain.gain.value = 0.16;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.06;
    lfo.connect(lfoGain); lfoGain.connect(gain.gain);
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start(); lfo.start();
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, freq, vol, delay, q) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = q || 0.9;
    const gain = ctx.createGain(); gain.gain.value = vol;
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start(t0);
  }

  const sounds = {
    select() { tone(660, 0.09, 'triangle', 0.12, 880); },
    step() { noise(0.07, 320, 0.10); tone(95, 0.07, 'sine', 0.10, 60); },
    sword() { noise(0.16, 3400, 0.22, 0, 2.2); tone(1250, 0.14, 'square', 0.05, 420); },
    bow() { tone(300, 0.12, 'triangle', 0.16, 90); noise(0.2, 1800, 0.10, 0.02); },
    nova() { noise(0.55, 240, 0.4, 0, 0.6); tone(160, 0.55, 'sawtooth', 0.16, 38); },
    heal() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'sine', 0.13, null, i * 0.09)); },
    hurt() { tone(210, 0.16, 'square', 0.12, 110); noise(0.12, 700, 0.14); },
    miss() { noise(0.18, 2600, 0.10, 0, 1.6); },
    death() { tone(320, 0.6, 'triangle', 0.2, 55); noise(0.5, 300, 0.18); },
    turn() { tone(392, 0.22, 'triangle', 0.16); tone(587, 0.3, 'triangle', 0.16, null, 0.13); },
    foeTurn() { tone(196, 0.3, 'sawtooth', 0.10, 147); tone(147, 0.4, 'sawtooth', 0.10, 98, 0.16); },
    victory() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.55, 'triangle', 0.2, null, i * 0.14)); },
    defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, 'triangle', 0.18, null, i * 0.2)); },
    denied() { tone(160, 0.14, 'square', 0.10, 120); },
  };

  return {
    wake,
    play(name) { if (sounds[name]) sounds[name](); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
  };
})();
