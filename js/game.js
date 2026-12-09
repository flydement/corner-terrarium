(function () {
  "use strict";

  const canvas = document.getElementById("jarCanvas");
  const ctx = canvas.getContext("2d");
  const W = 640;
  const H = 540;
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function setupCanvasDPR() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupCanvasDPR();
  window.addEventListener("resize", setupCanvasDPR);

  const app = document.getElementById("app");
  const skyLabel = document.getElementById("skyLabel");
  const btnSky = document.getElementById("btnSky");
  const btnNoise = document.getElementById("btnNoise");
  const btnSfx = document.getElementById("btnSfx");
  const btnCodex = document.getElementById("btnCodex");
  const codexCount = document.getElementById("codexCount");
  const btnZen = document.getElementById("btnZen");
  const btnExitZen = document.getElementById("btnExitZen");
  const toastEl = document.getElementById("toast");
  const humVal = document.getElementById("humVal");
  const humBar = document.getElementById("humBar");
  const lightVal = document.getElementById("lightVal");
  const lightBar = document.getElementById("lightBar");
  const tempVal = document.getElementById("tempVal");
  const btnMist = document.getElementById("btnMist");
  const btnLamp = document.getElementById("btnLamp");
  const btnBoost = document.getElementById("btnBoost");
  const btnClear = document.getElementById("btnClear");
  const codexModal = document.getElementById("codexModal");
  const btnCloseCodex = document.getElementById("btnCloseCodex");
  const codexGrid = document.getElementById("codexGrid");

  const SPECIES = {
    fern: { name: "翠叶蕨", rarity: "常见", color: "#3d8b40", desc: "温润苔藓上的常青小蕨" },
    star_fern: { name: "星光蕨", rarity: "稀有变异", color: "#7dd3fc", glow: true, desc: "夜晚或清晨高湿环境下生出微光叶脉" },
    mushroom: { name: "琥珀小菇", rarity: "常见", color: "#d97706", desc: "潮湿木屑旁冒出的小伞菌" },
    dew_mushroom: { name: "露珠荧光菇", rarity: "稀有变异", color: "#34d399", glow: true, desc: "高湿度（≥75%）下伞盖凝结荧光露珠" },
    succulent: { name: "玉露多肉", rarity: "常见", color: "#65a30d", desc: "圆润饱满的透亮叶片" },
    moon_succulent: { name: "月影多肉", rarity: "稀有变异", color: "#c084fc", glow: true, desc: "低湿（≤52%）且开小台灯时凝出淡紫月晕" },
    bell: { name: "白铃草", rarity: "常见", color: "#f8fafc", desc: "随微风轻晃的素雅小花" },
    glass_bell: { name: "玻璃风铃草", rarity: "稀有变异", color: "#93c5fd", glow: true, desc: "光照充足（≥75%）时花瓣剔透如琉璃" },
    firefly: { name: "萤火虫", rarity: "访客", color: "#fde047", desc: "星夜里提着灯笼造访的微光精灵" },
    ladybug: { name: "七星瓢虫", rarity: "访客", color: "#ef4444", desc: "喜欢停在蕨叶尖晒太阳的小红点" },
    snail: { name: "透明小蜗牛", rarity: "访客", color: "#e2e8f0", desc: "喷过水雾后悄悄爬上玻璃壁" },
    butterfly: { name: "蓝翼小蝶", rarity: "访客", color: "#60a5fa", desc: "花开满瓶时翩然而至的访客" }
  };

  const SKY_MODES = ["auto", "dawn", "day", "dusk", "night"];
  const SKY_NAMES = { auto: "自动", dawn: "清晨", day: "午后", dusk: "黄昏", night: "星夜" };

  const STARS = Array.from({ length: 34 }, (_, i) => ({
    x: ((i * 97 + 43) % (W - 40)) + 20,
    y: ((i * 53 + 19) % 240) + 14,
    r: (i % 3 === 0 ? 1.8 : 1.1),
    phase: i * 0.7
  }));

  const MOTES = Array.from({ length: 14 }, (_, i) => ({
    x: 180 + ((i * 37) % 280),
    y: 190 + ((i * 29) % 200),
    r: 1.2 + (i % 3) * 0.6,
    phase: i * 1.1
  }));

  let state = {
    humidity: 62,
    light: 65,
    lampOn: false,
    skyMode: "auto",
    sfxOn: true,
    plants: [],
    discovered: [],
    lastSaved: Date.now()
  };

  let droplets = [];
  let visitors = [];
  let toastTimer = null;
  let audioCtx = null;
  let noiseOn = false;
  let noiseGain = null;
  let uiAccum = 0;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playTone(freq, dur, type, vol) {
    if (!state.sfxOn) return;
    try {
      const ac = ensureAudio();
      if (!ac) return;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type || "sine";
      o.frequency.setValueAtTime(freq, ac.currentTime);
      g.gain.setValueAtTime(vol || 0.04, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      o.connect(g);
      g.connect(ac.destination);
      o.start();
      o.stop(ac.currentTime + dur);
    } catch (e) {}
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2600);
  }

  function unlock(key) {
    if (!SPECIES[key]) return;
    if (!state.discovered.includes(key)) {
      state.discovered.push(key);
      codexCount.textContent = state.discovered.length;
      playTone(660, 0.14, "triangle", 0.05);
      setTimeout(() => playTone(880, 0.2, "triangle", 0.05), 110);
      showToast(`✨ 图鉴解锁：${SPECIES[key].name}（${SPECIES[key].rarity}）`);
      saveState();
    }
  }

  function getActiveSky() {
    if (state.skyMode !== "auto") return state.skyMode;
    const h = new Date().getHours();
    if (h >= 5 && h < 9) return "dawn";
    if (h >= 9 && h < 17) return "day";
    if (h >= 17 && h < 20) return "dusk";
    return "night";
  }

  function saveState() {
    state.lastSaved = Date.now();
    try { localStorage.setItem("corner_terrarium_v1", JSON.stringify(state)); } catch (e) {}
  }

  function syncStaticButtons() {
    btnLamp.textContent = state.lampOn ? "💡 关小台灯" : "💡 开小台灯";
    btnLamp.classList.toggle("active", !!state.lampOn);
    btnSfx.textContent = state.sfxOn ? "🔊 音效" : "🔇 静音";
    btnSfx.setAttribute("aria-pressed", String(!!state.sfxOn));
    codexCount.textContent = state.discovered.length;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem("corner_terrarium_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          state = {
            ...state,
            ...parsed,
            plants: Array.isArray(parsed.plants) ? parsed.plants : [],
            discovered: Array.isArray(parsed.discovered) ? parsed.discovered : []
          };
          const offlineSec = Math.min(3600, Math.max(0, (Date.now() - (state.lastSaved || Date.now())) / 1000));
          if (offlineSec > 10 && state.plants.length > 0) {
            state.plants.forEach((p) => { p.growth = Math.min(1, (p.growth || 0.15) + offlineSec * 0.002); });
            showToast(`🌱 离开期间植物继续生长了 ${Math.max(1, Math.round(offlineSec / 60))} 分钟`);
          }
        }
      } else {
        plantSeed("fern", 250);
        plantSeed("bell", 390);
      }
    } catch (e) {
      plantSeed("fern", 250);
      plantSeed("bell", 390);
    }
    syncStaticButtons();
    updateUI();
  }

  function plantSeed(seedType, fixedX) {
    if (state.plants.length >= 9) {
      showToast("生态瓶已经很茂盛啦，可以先重置再重新造景～");
      return;
    }
    const x = fixedX || 185 + Math.random() * 270;
    let species = seedType;
    const sky = getActiveSky();
    if (seedType === "fern" && state.humidity >= 72 && (sky === "night" || sky === "dawn")) species = "star_fern";
    else if (seedType === "mushroom" && state.humidity >= 75) species = "dew_mushroom";
    else if (seedType === "succulent" && state.humidity <= 52 && state.lampOn) species = "moon_succulent";
    else if (seedType === "bell" && state.light >= 75) species = "glass_bell";

    state.plants.push({
      id: Date.now() + Math.random(),
      base: seedType,
      species,
      x,
      growth: 0.15,
      swayPhase: Math.random() * Math.PI * 2
    });
    playTone(520, 0.09, "sine", 0.04);
    unlock(species);
    updateUI();
    saveState();
  }

  function sprayMist() {
    state.humidity = Math.min(100, state.humidity + 14);
    for (let i = 0; i < 18; i++) {
      droplets.push({
        x: 160 + Math.random() * 320,
        y: 120 + Math.random() * 260,
        r: 2 + Math.random() * 3,
        vy: 12 + Math.random() * 26,
        alpha: 0.85
      });
    }
    playTone(980, 0.07, "sine", 0.025);
    showToast("💦 喷洒了细腻水雾，玻璃壁凝起水珠");
    updateUI();
    saveState();
  }

  function maybeSpawnVisitor() {
    if (visitors.length >= 3 || state.plants.length === 0) return;
    const sky = getActiveSky();
    let kind = "ladybug";
    if (sky === "night") kind = "firefly";
    else if (state.humidity > 72 && Math.random() < 0.5) kind = "snail";
    else if (state.plants.some((p) => p.growth > 0.7)) kind = "butterfly";

    visitors.push({
      kind,
      x: 200 + Math.random() * 240,
      y: 220 + Math.random() * 140,
      vx: (Math.random() - 0.5) * 28,
      vy: (Math.random() - 0.5) * 18,
      life: 24 + Math.random() * 15
    });
  }

  function updateUI() {
    const sky = getActiveSky();
    skyLabel.textContent = `当前天色：${SKY_NAMES[sky]} · 瓶内 ${state.plants.length} 株植物`;
    btnSky.textContent = `天色：${SKY_NAMES[state.skyMode]}`;
    const hum = Math.round(state.humidity);
    humVal.textContent = hum + "%";
    humBar.style.width = hum + "%";
    const effLight = Math.min(100, (sky === "night" ? 25 : sky === "dusk" ? 50 : 72) + (state.lampOn ? 25 : 0));
    state.light = effLight;
    lightVal.textContent = Math.round(effLight) + "%";
    lightBar.style.width = Math.round(effLight) + "%";
    const temp = (sky === "night" ? 18 : 22) + (state.lampOn ? 3 : 0) - (state.humidity > 80 ? 1 : 0);
    tempVal.textContent = temp + "°C";
  }

  function update(dt) {
    state.humidity = Math.max(20, state.humidity - dt * 0.25);

    for (const p of state.plants) {
      const rate = 0.018 * (0.6 + state.humidity / 150) * (0.6 + state.light / 150);
      p.growth = Math.min(1, p.growth + dt * rate);
    }

    for (let i = droplets.length - 1; i >= 0; i--) {
      const d = droplets[i];
      d.y += d.vy * dt;
      d.alpha -= dt * 0.14;
      if (d.alpha <= 0 || d.y > 430) droplets.splice(i, 1);
    }

    if (Math.random() < dt * 0.16) maybeSpawnVisitor();
    for (let i = visitors.length - 1; i >= 0; i--) {
      const v = visitors[i];
      v.x += v.vx * dt;
      v.y += v.vy * dt;
      if (v.x < 170 || v.x > 470) v.vx *= -1;
      if (v.y < 160 || v.y > 395) v.vy *= -1;
      v.life -= dt;
      if (v.life <= 0) visitors.splice(i, 1);
    }

    uiAccum += dt;
    if (uiAccum >= 0.25) {
      uiAccum = 0;
      updateUI();
    }
  }

  function drawPlant(p, t) {
    const sp = SPECIES[p.species] || SPECIES.fern;
    const baseY = 412;
    const h = 24 + p.growth * 95;
    const sway = reducedMotion ? 0 : Math.sin(t * 0.002 + p.swayPhase) * 6 * p.growth;

    ctx.save();
    if (sp.glow) {
      ctx.shadowColor = sp.color;
      ctx.shadowBlur = 14;
    }

    if (p.base === "fern") {
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, baseY);
      ctx.quadraticCurveTo(p.x + sway * 0.5, baseY - h * 0.5, p.x + sway, baseY - h);
      ctx.stroke();
      const leaves = Math.floor(3 + p.growth * 6);
      for (let i = 1; i <= leaves; i++) {
        const f = i / (leaves + 1);
        const lx = p.x + sway * f;
        const ly = baseY - h * f;
        const lw = (1 - f * 0.45) * 18 * p.growth;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.ellipse(lx - lw * 0.6, ly, lw * 0.65, 4, -0.4, 0, Math.PI * 2);
        ctx.ellipse(lx + lw * 0.6, ly, lw * 0.65, 4, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.base === "mushroom") {
      const sh = h * 0.65;
      ctx.fillStyle = "#f3e8d2";
      ctx.fillRect(p.x - 4, baseY - sh, 8, sh);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(p.x, baseY - sh, 12 + p.growth * 14, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
    } else if (p.base === "succulent") {
      const r = 10 + p.growth * 18;
      for (let a = 0; a < 7; a++) {
        const ang = -Math.PI + (a / 6) * Math.PI;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.ellipse(p.x + Math.cos(ang) * r * 0.7, baseY - 12 + Math.sin(ang) * r * 0.5, r * 0.55, r * 0.32, ang, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = "#4d7c4f";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(p.x, baseY);
      ctx.quadraticCurveTo(p.x + sway * 0.4, baseY - h * 0.6, p.x + sway, baseY - h);
      ctx.stroke();
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(p.x + sway, baseY - h, 6 + p.growth * 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function draw(t) {
    const sky = getActiveSky();
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    if (sky === "dawn") { bgGrad.addColorStop(0, "#4b6cb7"); bgGrad.addColorStop(1, "#f7c59f"); }
    else if (sky === "day") { bgGrad.addColorStop(0, "#b8dcdf"); bgGrad.addColorStop(1, "#edf5ea"); }
    else if (sky === "dusk") { bgGrad.addColorStop(0, "#3b3a66"); bgGrad.addColorStop(1, "#e89f71"); }
    else { bgGrad.addColorStop(0, "#0f172a"); bgGrad.addColorStop(1, "#1e293b"); }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Night stars
    if (sky === "night") {
      for (const s of STARS) {
        const tw = reducedMotion ? 0.65 : 0.45 + 0.5 * Math.sin(t * 0.0025 + s.phase);
        ctx.fillStyle = `rgba(241, 245, 249, ${tw.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Warm desk lamp beam
    if (state.lampOn) {
      const lg = ctx.createRadialGradient(320, 70, 15, 320, 290, 290);
      lg.addColorStop(0, "rgba(255, 224, 140, 0.42)");
      lg.addColorStop(1, "rgba(255, 224, 140, 0)");
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, W, H);
    }

    // Wooden desk surface & jar shadow
    ctx.fillStyle = "#c69c6d";
    ctx.fillRect(0, 468, W, 72);
    ctx.fillStyle = "rgba(39, 51, 40, 0.16)";
    ctx.beginPath();
    ctx.ellipse(320, 488, 172, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Clip to glass jar silhouette
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(320, 300, 210, 188, 0, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.fillRect(100, 100, 440, 400);

    // Pebble & soil & moss layers
    ctx.fillStyle = "#8d8274";
    ctx.fillRect(100, 442, 440, 60);
    ctx.fillStyle = "#5c4433";
    ctx.fillRect(100, 416, 440, 32);
    ctx.fillStyle = "#5e8c4d";
    ctx.beginPath();
    ctx.ellipse(320, 418, 215, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle floating dust/pollen motes
    for (const m of MOTES) {
      const mx = m.x + (reducedMotion ? 0 : Math.sin(t * 0.0009 + m.phase) * 12);
      const my = m.y + (reducedMotion ? 0 : Math.cos(t * 0.0011 + m.phase) * 8);
      ctx.fillStyle = state.lampOn ? "rgba(255, 244, 196, 0.35)" : "rgba(255, 255, 255, 0.22)";
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Plants
    state.plants.forEach((p) => drawPlant(p, t));

    // Visitors
    visitors.forEach((v) => {
      const sp = SPECIES[v.kind] || SPECIES.ladybug;
      ctx.save();
      if (v.kind === "firefly") {
        ctx.shadowColor = "#fde047";
        ctx.shadowBlur = 14;
      }
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(v.x, v.y, v.kind === "butterfly" ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Droplets
    droplets.forEach((d) => {
      ctx.fillStyle = `rgba(220, 245, 255, ${Math.max(0, d.alpha)})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();

    // Jar rim & specular highlight
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(320, 300, 210, 188, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Cork lid
    ctx.fillStyle = "#b58458";
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(248, 92, 144, 30, 8);
    } else {
      ctx.rect(248, 92, 144, 30);
    }
    ctx.fill();
    ctx.strokeStyle = "#8a603b";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glass shine arc
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(320, 300, 182, -2.5, -1.9);
    ctx.stroke();
  }

  // Pointer interaction (works on both mouse and touch)
  canvas.addEventListener("pointerdown", (e) => {
    const r = canvas.getBoundingClientRect();
    const mx = ((e.clientX - r.left) / r.width) * W;
    const my = ((e.clientY - r.top) / r.height) * H;
    for (const v of visitors) {
      if (Math.hypot(v.x - mx, v.y - my) < 28) {
        unlock(v.kind);
        v.vx = (Math.random() - 0.5) * 45;
        v.vy = -24;
        playTone(740, 0.08, "sine", 0.04);
        showToast(`🐾 轻触了来访的 ${SPECIES[v.kind].name}！`);
        return;
      }
    }
  });

  btnMist.addEventListener("click", sprayMist);
  btnLamp.addEventListener("click", () => {
    state.lampOn = !state.lampOn;
    playTone(state.lampOn ? 580 : 420, 0.07, "triangle", 0.035);
    syncStaticButtons();
    updateUI();
    saveState();
  });
  btnBoost.addEventListener("click", () => {
    state.plants.forEach((p) => { p.growth = Math.min(1, p.growth + 0.25); });
    maybeSpawnVisitor();
    playTone(640, 0.12, "sine", 0.035);
    showToast("⏳ 时光悄然流过，瓶内草木抽枝成长");
    saveState();
  });
  btnClear.addEventListener("click", () => {
    state.plants = [];
    visitors = [];
    playTone(320, 0.1, "sine", 0.035);
    updateUI();
    saveState();
    showToast("🧹 生态瓶已清空，重新撒下种子吧");
  });

  document.querySelectorAll(".seed-btn").forEach((b) => {
    b.addEventListener("click", () => plantSeed(b.dataset.seed));
  });

  btnSky.addEventListener("click", () => {
    const idx = (SKY_MODES.indexOf(state.skyMode) + 1) % SKY_MODES.length;
    state.skyMode = SKY_MODES[idx];
    playTone(490, 0.07, "sine", 0.03);
    updateUI();
    saveState();
  });

  btnSfx.addEventListener("click", () => {
    state.sfxOn = !state.sfxOn;
    syncStaticButtons();
    saveState();
  });

  btnNoise.addEventListener("click", () => {
    const ac = ensureAudio();
    if (!ac) return;
    if (!noiseGain) {
      const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const lp = ac.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 520;
      noiseGain = ac.createGain();
      noiseGain.gain.value = 0;
      src.connect(lp);
      lp.connect(noiseGain);
      noiseGain.connect(ac.destination);
      src.start();
    }
    noiseOn = !noiseOn;
    btnNoise.classList.toggle("active", noiseOn);
    btnNoise.setAttribute("aria-pressed", String(noiseOn));
    noiseGain.gain.setTargetAtTime(noiseOn ? 0.045 : 0, ac.currentTime, 0.15);
  });

  function setZen(on) {
    app.classList.toggle("zen-mode", on);
    btnExitZen.classList.toggle("hidden", !on);
  }
  btnZen.addEventListener("click", () => setZen(true));
  btnExitZen.addEventListener("click", () => setZen(false));

  btnCodex.addEventListener("click", () => {
    codexGrid.innerHTML = "";
    Object.entries(SPECIES).forEach(([k, sp]) => {
      const ok = state.discovered.includes(k);
      const card = document.createElement("div");
      card.className = "codex-card" + (ok ? "" : " locked");
      card.innerHTML = ok
        ? `<strong>${sp.name}</strong> · ${sp.rarity}<br/>${sp.desc}`
        : `<strong>？？？</strong> · ${sp.rarity}<br/>调整温湿度与天色等待邂逅`;
      codexGrid.appendChild(card);
    });
    codexModal.classList.remove("hidden");
  });
  btnCloseCodex.addEventListener("click", () => codexModal.classList.add("hidden"));
  codexModal.addEventListener("click", (e) => {
    if (e.target === codexModal) codexModal.classList.add("hidden");
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!codexModal.classList.contains("hidden")) codexModal.classList.add("hidden");
      else if (app.classList.contains("zen-mode")) setZen(false);
      return;
    }
    if (e.target && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
    if (e.code === "KeyM") sprayMist();
    else if (e.code === "KeyL") btnLamp.click();
    else if (e.code === "KeyT") btnBoost.click();
    else if (e.code === "KeyZ") setZen(!app.classList.contains("zen-mode"));
  });

  loadState();
  setInterval(saveState, 15000);
  window.addEventListener("beforeunload", saveState);

  let last = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    update(dt);
    draw(ts);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
