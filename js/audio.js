(function (global) {
  "use strict";

  const Terrarium = (global.Terrarium = global.Terrarium || {});

  let audioCtx = null;
  let masterAmbGain = null;
  let activeNodes = [];
  let ambienceTimer = null;
  let currentMode = "off";
  let currentVolume = 0.5;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function createNoiseBuffer(ac, seconds, type) {
    const length = Math.floor(ac.sampleRate * seconds);
    const buf = ac.createBuffer(1, length, ac.sampleRate);
    const data = buf.getChannelData(0);
    if (type === "pink") {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
        b6 = white * 0.115926;
      }
    } else if (type === "brown") {
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 2.2;
      }
    } else {
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return buf;
  }

  function stopAmbience() {
    clearInterval(ambienceTimer);
    ambienceTimer = null;
    activeNodes.forEach((n) => {
      try {
        if (typeof n.stop === "function") n.stop();
        if (typeof n.disconnect === "function") n.disconnect();
      } catch (e) {}
    });
    activeNodes = [];
    if (masterAmbGain) {
      try { masterAmbGain.disconnect(); } catch (e) {}
      masterAmbGain = null;
    }
  }

  function setAmbience(mode, volume) {
    currentMode = mode || "off";
    if (typeof volume === "number") currentVolume = Math.max(0, Math.min(1, volume));
    stopAmbience();
    if (currentMode === "off") return;

    const ac = ensureAudio();
    if (!ac) return;

    masterAmbGain = ac.createGain();
    masterAmbGain.gain.setValueAtTime(0.0001, ac.currentTime);
    masterAmbGain.gain.linearRampToValueAtTime(0.095 * currentVolume, ac.currentTime + 0.5);
    masterAmbGain.connect(ac.destination);

    if (currentMode === "rain") {
      const src = ac.createBufferSource();
      src.buffer = createNoiseBuffer(ac, 3, "pink");
      src.loop = true;

      const hp = ac.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 260;

      const lp = ac.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1850;

      src.connect(hp);
      hp.connect(lp);
      lp.connect(masterAmbGain);
      src.start();
      activeNodes.push(src, hp, lp);

      ambienceTimer = setInterval(() => {
        if (currentMode !== "rain" || !audioCtx || document.hidden) return;
        if (Math.random() < 0.45) {
          const o = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          const now = audioCtx.currentTime;
          o.type = "sine";
          const f = 920 + Math.random() * 720;
          o.frequency.setValueAtTime(f, now);
          o.frequency.exponentialRampToValueAtTime(f * 1.35, now + 0.045);
          g.gain.setValueAtTime(0.012 * currentVolume, now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
          o.connect(g);
          g.connect(audioCtx.destination);
          o.start(now);
          o.stop(now + 0.065);
        }
      }, 650);
    } else if (currentMode === "breeze") {
      const src = ac.createBufferSource();
      src.buffer = createNoiseBuffer(ac, 4, "brown");
      src.loop = true;

      const bp = ac.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 420;
      bp.Q.value = 1.4;

      const lfo = ac.createOscillator();
      lfo.type = "sine";
      lfo.frequency.value = 0.16;

      const lfoGain = ac.createGain();
      lfoGain.gain.value = 190;

      lfo.connect(lfoGain);
      lfoGain.connect(bp.frequency);

      src.connect(bp);
      bp.connect(masterAmbGain);
      src.start();
      lfo.start();
      activeNodes.push(src, bp, lfo, lfoGain);
    } else if (currentMode === "night") {
      const src = ac.createBufferSource();
      src.buffer = createNoiseBuffer(ac, 3, "brown");
      src.loop = true;

      const lp = ac.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 260;

      const bedGain = ac.createGain();
      bedGain.gain.value = 0.45;

      src.connect(lp);
      lp.connect(bedGain);
      bedGain.connect(masterAmbGain);
      src.start();
      activeNodes.push(src, lp, bedGain);

      ambienceTimer = setInterval(() => {
        if (currentMode !== "night" || !audioCtx || document.hidden) return;
        if (Math.random() < 0.65) {
          const baseF = 3600 + Math.random() * 450;
          for (let i = 0; i < 3; i++) {
            const now = audioCtx.currentTime + i * 0.075;
            const o = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            o.type = "sine";
            o.frequency.setValueAtTime(baseF, now);
            g.gain.setValueAtTime(0.0001, now);
            g.gain.linearRampToValueAtTime(0.011 * currentVolume, now + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
            o.connect(g);
            g.connect(audioCtx.destination);
            o.start(now);
            o.stop(now + 0.06);
          }
        }
      }, 1700);
    } else if (currentMode === "cozy") {
      // Warm analog room hum + gentle vinyl/fireplace soft crackles
      const src = ac.createBufferSource();
      src.buffer = createNoiseBuffer(ac, 4, "brown");
      src.loop = true;

      const lp = ac.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 210;

      const warmOsc = ac.createOscillator();
      warmOsc.type = "sine";
      warmOsc.frequency.value = 110;
      const warmGain = ac.createGain();
      warmGain.gain.value = 0.06;

      src.connect(lp);
      lp.connect(masterAmbGain);
      warmOsc.connect(warmGain);
      warmGain.connect(masterAmbGain);
      src.start();
      warmOsc.start();
      activeNodes.push(src, lp, warmOsc, warmGain);

      ambienceTimer = setInterval(() => {
        if (currentMode !== "cozy" || !audioCtx || document.hidden) return;
        if (Math.random() < 0.5) {
          const now = audioCtx.currentTime;
          const pop = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          pop.type = "triangle";
          pop.frequency.setValueAtTime(1600 + Math.random() * 1400, now);
          g.gain.setValueAtTime(0.008 * currentVolume, now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.016);
          pop.connect(g);
          g.connect(audioCtx.destination);
          pop.start(now);
          pop.stop(now + 0.02);
        }
      }, 420);
    }
  }

  function setAmbienceVolume(vol) {
    currentVolume = Math.max(0, Math.min(1, vol));
    if (masterAmbGain && audioCtx) {
      masterAmbGain.gain.setTargetAtTime(0.095 * currentVolume, audioCtx.currentTime, 0.08);
    }
  }

  function playTone(freq, dur, type, vol, enabled) {
    if (!enabled) return;
    try {
      const ac = ensureAudio();
      if (!ac) return;
      const now = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type || "sine";
      o.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(vol || 0.035, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g);
      g.connect(ac.destination);
      o.start(now);
      o.stop(now + dur + 0.01);
    } catch (e) {}
  }

  function playGlassTap(enabled) {
    if (!enabled) return;
    try {
      const ac = ensureAudio();
      if (!ac) return;
      const now = ac.currentTime;
      [1318.5, 2637, 3520].forEach((freq, idx) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(freq, now);
        const amp = idx === 0 ? 0.028 : idx === 1 ? 0.014 : 0.007;
        g.gain.setValueAtTime(amp, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + (0.18 - idx * 0.04));
        o.connect(g);
        g.connect(ac.destination);
        o.start(now);
        o.stop(now + 0.2);
      });
    } catch (e) {}
  }

  function playMistSound(enabled) {
    if (!enabled) return;
    try {
      const ac = ensureAudio();
      if (!ac) return;
      const now = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = createNoiseBuffer(ac, 0.3, "white");
      const bp = ac.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(3400, now);
      bp.Q.value = 0.85;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.048, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      src.connect(bp);
      bp.connect(g);
      g.connect(ac.destination);
      src.start(now);
      src.stop(now + 0.3);
    } catch (e) {}
  }

  function playUnlockChime(enabled) {
    if (!enabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => playTone(n, 0.24, "triangle", 0.04, true), idx * 85);
    });
  }

  Terrarium.Audio = {
    setAmbience,
    setAmbienceVolume,
    stopAmbience,
    playTone,
    playGlassTap,
    playMistSound,
    playUnlockChime
  };
})(window);
