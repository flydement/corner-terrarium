(function (global) {
  "use strict";

  const Terrarium = global.Terrarium;
  const { W, H, SPECIES, SEEDS, JARS, DECOR_ITEMS, SKY_MODES, SKY_NAMES, WEATHERS, WEATHER_NAMES, SOUNDSCAPES } = Terrarium;
  const AudioEngine = Terrarium.Audio;
  const Renderer = Terrarium.Renderer;

  const canvas = document.getElementById("jarCanvas");
  const ctx = canvas.getContext("2d");
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function setupCanvasDPR() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupCanvasDPR();
  window.addEventListener("resize", setupCanvasDPR);

  // DOM References
  const app = document.getElementById("app");
  const skyLabel = document.getElementById("skyLabel");
  const btnSky = document.getElementById("btnSky");
  const btnWeather = document.getElementById("btnWeather");
  const btnPhoto = document.getElementById("btnPhoto");
  const btnSfx = document.getElementById("btnSfx");
  const btnCodex = document.getElementById("btnCodex");
  const codexCount = document.getElementById("codexCount");
  const btnZen = document.getElementById("btnZen");
  const btnExitZen = document.getElementById("btnExitZen");
  const toastEl = document.getElementById("toast");

  const plantModeBar = document.getElementById("plantModeBar");
  const plantModeText = document.getElementById("plantModeText");
  const btnPlantRandom = document.getElementById("btnPlantRandom");
  const btnPlantCancel = document.getElementById("btnPlantCancel");

  const plantInspector = document.getElementById("plantInspector");
  const inspDot = document.getElementById("inspDot");
  const inspName = document.getElementById("inspName");
  const inspMeta = document.getElementById("inspMeta");
  const btnPrune = document.getElementById("btnPrune");
  const btnCloseInsp = document.getElementById("btnCloseInsp");

  const jarSwitcher = document.getElementById("jarSwitcher");
  const decorSwitcher = document.getElementById("decorSwitcher");
  const seedGrid = document.getElementById("seedGrid");
  const soundSwitcher = document.getElementById("soundSwitcher");
  const ambVolume = document.getElementById("ambVolume");

  const climateHint = document.getElementById("climateHint");
  const humVal = document.getElementById("humVal");
  const humBar = document.getElementById("humBar");
  const lightVal = document.getElementById("lightVal");
  const lightBar = document.getElementById("lightBar");
  const tempVal = document.getElementById("tempVal");
  const lidVal = document.getElementById("lidVal");

  const btnMist = document.getElementById("btnMist");
  const btnLamp = document.getElementById("btnLamp");
  const btnLid = document.getElementById("btnLid");
  const btnBoost = document.getElementById("btnBoost");
  const btnClear = document.getElementById("btnClear");

  const focusCountBadge = document.getElementById("focusCountBadge");
  const focusDisplay = document.getElementById("focusDisplay");
  const btnFocusToggle = document.getElementById("btnFocusToggle");
  const btnFocusReset = document.getElementById("btnFocusReset");

  const codexModal = document.getElementById("codexModal");
  const btnCloseCodex = document.getElementById("btnCloseCodex");
  const codexGrid = document.getElementById("codexGrid");
  const codexBar = document.getElementById("codexBar");
  const codexPct = document.getElementById("codexPct");
  const codexTabs = document.getElementById("codexTabs");

  // Persistent State
  let state = {
    humidity: 62,
    light: 68,
    lampOn: false,
    lidOpen: false,
    skyMode: "auto",
    weather: "clear",
    jarStyle: "globe",
    decor: { stone: true, wood: false, lantern: false },
    sfxOn: true,
    soundMode: "off",
    ambVolume: 0.5,
    focusCompleted: 0,
    plants: [],
    discovered: [],
    lastSaved: Date.now()
  };

  // Ephemeral Runtime State
  let droplets = [];
  let visitors = [];
  let particles = [];
  let toastTimer = null;
  let uiAccum = 0;
  let wipeClear = 0;
  let isPointerDown = false;
  let pendingSeed = null;
  let selectedPlantId = null;
  let hoverPos = null;
  let clearConfirmArmed = false;
  let clearConfirmTimer = null;
  let codexCategory = "all";

  // Focus Timer State
  let focusPresetMin = 25;
  let focusRemainingSec = 25 * 60;
  let focusRunning = false;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2800);
  }

  function spawnParticles(x, y, colorRgb, count) {
    for (let i = 0; i < (count || 10); i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 18 + Math.random() * 44;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 14,
        r: 1.6 + Math.random() * 2.2,
        alpha: 0.95,
        color: `rgba(${colorRgb}, ALPHA)`
      });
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

  function unlock(key) {
    if (!SPECIES[key]) return;
    if (!state.discovered.includes(key)) {
      state.discovered.push(key);
      codexCount.textContent = state.discovered.length;
      AudioEngine.playUnlockChime(state.sfxOn);
      showToast(`✨ 图鉴解锁：${SPECIES[key].name}（${SPECIES[key].rarity}）`);
      saveState();
    }
  }

  function saveState() {
    state.lastSaved = Date.now();
    try {
      localStorage.setItem(Terrarium.STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(Terrarium.STORAGE_KEY) || localStorage.getItem(Terrarium.LEGACY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          state = {
            ...state,
            ...parsed,
            decor: { ...state.decor, ...(parsed.decor || {}) },
            plants: Array.isArray(parsed.plants) ? parsed.plants : [],
            discovered: Array.isArray(parsed.discovered) ? parsed.discovered : []
          };
          const offlineSec = Math.min(7200, Math.max(0, (Date.now() - (state.lastSaved || Date.now())) / 1000));
          if (offlineSec > 15 && state.plants.length > 0) {
            state.plants.forEach((p) => {
              p.growth = Math.min(1, (p.growth || 0.15) + offlineSec * 0.0018);
            });
            showToast(`🌱 离开期间植物静静生长了 ${Math.max(1, Math.round(offlineSec / 60))} 分钟`);
          }
        }
      } else {
        plantSeed("fern", 242, true);
        plantSeed("bell", 386, true);
      }
    } catch (e) {
      plantSeed("fern", 242, true);
      plantSeed("bell", 386, true);
    }

    ambVolume.value = Math.round((state.ambVolume || 0.5) * 100);
    // Soundscapes stay off on initial page load until user interacts (browser autoplay policy)
    state.soundMode = "off";
    renderDynamicControls();
    syncStaticButtons();
    updateUI();
  }

  function resolveSpecies(seedType) {
    const sky = getActiveSky();
    if (seedType === "fern" && state.humidity >= 72 && (sky === "night" || sky === "dawn")) return "star_fern";
    if (seedType === "mushroom" && state.humidity >= 75) return "dew_mushroom";
    if (seedType === "succulent" && state.humidity <= 52 && state.lampOn) return "moon_succulent";
    if (seedType === "bell" && state.light >= 78) return "glass_bell";
    if (seedType === "clover" && state.humidity >= 55 && state.humidity <= 70 && (sky === "day" || sky === "dawn")) return "lucky_clover";
    if (seedType === "pitcher" && state.humidity >= 74 && state.lampOn) return "crystal_pitcher";
    return seedType;
  }

  function plantSeed(seedType, fixedX, silent) {
    if (state.plants.length >= 12) {
      showToast("生态瓶已经满满当当啦，可点击单株植物修剪，或重置造景～");
      setPendingSeed(null);
      return;
    }
    const x = typeof fixedX === "number"
      ? Math.max(175, Math.min(465, fixedX))
      : 185 + Math.random() * 270;
    const species = resolveSpecies(seedType);
    const plant = {
      id: Date.now() + Math.random(),
      base: seedType,
      species,
      x,
      growth: 0.16,
      swayPhase: Math.random() * Math.PI * 2,
      rustle: 0.6
    };
    state.plants.push(plant);
    state.plants.sort((a, b) => a.x - b.x);

    if (!silent) {
      AudioEngine.playTone(SPECIES[species].glow ? 680 : 520, 0.1, "sine", 0.04, state.sfxOn);
      spawnParticles(x, Renderer.mossYAt(x) - 10, SPECIES[species].glow ? "186, 230, 253" : "187, 247, 208", 12);
      if (SPECIES[species].glow) {
        showToast(`🌟 触发稀有变异！种下了「${SPECIES[species].name}」`);
      }
    }
    unlock(species);
    setPendingSeed(null);
    updateUI();
    saveState();
  }

  function setPendingSeed(seedId) {
    pendingSeed = seedId;
    document.querySelectorAll(".seed-btn").forEach((b) => {
      b.classList.toggle("selected", b.dataset.seed === seedId);
    });
    if (seedId) {
      const seedInfo = SEEDS.find((s) => s.id === seedId);
      plantModeText.textContent = `${seedInfo ? seedInfo.icon : "🌱"} 点击苔藓任意位置种下「${seedInfo ? seedInfo.label : seedId}」`;
      plantModeBar.classList.remove("hidden");
      closeInspector();
    } else {
      plantModeBar.classList.add("hidden");
    }
  }

  function openInspector(plant) {
    selectedPlantId = plant.id;
    const sp = SPECIES[plant.species] || SPECIES.fern;
    inspDot.style.background = sp.color;
    inspName.textContent = sp.name;
    inspMeta.textContent = `${sp.rarity} · 成长度 ${Math.round(plant.growth * 100)}%`;
    plantInspector.classList.remove("hidden");
  }

  function closeInspector() {
    selectedPlantId = null;
    plantInspector.classList.add("hidden");
  }

  function sprayMist() {
    state.humidity = Math.min(100, state.humidity + 14);
    wipeClear = Math.max(0, wipeClear - 0.5);
    for (let i = 0; i < 20; i++) {
      droplets.push({
        x: 155 + Math.random() * 330,
        y: 120 + Math.random() * 260,
        r: 1.8 + Math.random() * 3.2,
        vy: 14 + Math.random() * 28,
        alpha: 0.88
      });
    }
    AudioEngine.playMistSound(state.sfxOn);
    showToast("💦 喷洒了细腻水雾，玻璃壁凝起水珠");
    updateUI();
    saveState();
  }

  function toggleLid() {
    state.lidOpen = !state.lidOpen;
    AudioEngine.playTone(state.lidOpen ? 460 : 340, 0.08, "triangle", 0.035, state.sfxOn);
    showToast(state.lidOpen ? "🫧 已轻启瓶盖，微风进入，湿度将缓缓下降" : "🪵 已盖紧软木塞，瓶内水汽保持温润");
    syncStaticButtons();
    updateUI();
    saveState();
  }

  function maybeSpawnVisitor(force) {
    if ((!force && visitors.length >= 3) || state.plants.length === 0) return;
    const sky = getActiveSky();
    const candidates = [];

    if (sky === "night") {
      candidates.push("firefly");
      if (state.lampOn) candidates.push("moth", "moth");
    } else {
      candidates.push("ladybug");
    }
    if (state.humidity > 70) candidates.push("snail");
    if (state.humidity >= 80 || state.weather === "rain") candidates.push("frog");
    if (state.plants.some((p) => p.growth > 0.7)) candidates.push("butterfly");

    const kind = candidates[Math.floor(Math.random() * candidates.length)] || "ladybug";
    const isGround = kind === "frog";
    const vx = isGround ? (Math.random() - 0.5) * 14 : (Math.random() - 0.5) * 32;
    const vy = isGround ? 0 : (Math.random() - 0.5) * 18;
    const x = 195 + Math.random() * 250;
    const y = isGround ? Renderer.mossYAt(x) - 5 : 190 + Math.random() * 175;

    visitors.push({
      kind,
      x,
      y,
      vx,
      vy,
      phase: Math.random() * Math.PI * 2,
      life: 26 + Math.random() * 18
    });
  }

  function renderDynamicControls() {
    // Jar style chips
    jarSwitcher.innerHTML = "";
    JARS.forEach((j) => {
      const btn = document.createElement("button");
      btn.className = "chip" + (state.jarStyle === j.id ? " active" : "");
      btn.textContent = j.name;
      btn.addEventListener("click", () => {
        state.jarStyle = j.id;
        AudioEngine.playTone(540, 0.06, "sine", 0.03, state.sfxOn);
        renderDynamicControls();
        saveState();
      });
      jarSwitcher.appendChild(btn);
    });

    // Decor chips
    decorSwitcher.innerHTML = "";
    DECOR_ITEMS.forEach((d) => {
      const active = !!(state.decor && state.decor[d.id]);
      const btn = document.createElement("button");
      btn.className = "chip" + (active ? " active" : "");
      btn.textContent = `${d.icon} ${d.name}`;
      btn.setAttribute("aria-pressed", String(active));
      btn.addEventListener("click", () => {
        state.decor[d.id] = !state.decor[d.id];
        AudioEngine.playTone(state.decor[d.id] ? 600 : 410, 0.06, "triangle", 0.03, state.sfxOn);
        renderDynamicControls();
        saveState();
      });
      decorSwitcher.appendChild(btn);
    });

    // Seed buttons
    seedGrid.innerHTML = "";
    SEEDS.forEach((s) => {
      const btn = document.createElement("button");
      btn.className = "seed-btn" + (pendingSeed === s.id ? " selected" : "");
      btn.dataset.seed = s.id;
      btn.textContent = `${s.icon} ${s.label}`;
      btn.addEventListener("click", () => {
        if (pendingSeed === s.id) {
          plantSeed(s.id);
        } else {
          setPendingSeed(s.id);
        }
      });
      seedGrid.appendChild(btn);
    });

    // Soundscape chips
    soundSwitcher.innerHTML = "";
    SOUNDSCAPES.forEach((sc) => {
      const btn = document.createElement("button");
      btn.className = "chip" + (state.soundMode === sc.id ? " active" : "");
      btn.textContent = sc.label;
      btn.setAttribute("aria-pressed", String(state.soundMode === sc.id));
      btn.addEventListener("click", () => {
        state.soundMode = sc.id;
        AudioEngine.setAmbience(sc.id, state.ambVolume);
        renderDynamicControls();
      });
      soundSwitcher.appendChild(btn);
    });
  }

  function syncStaticButtons() {
    btnLamp.textContent = state.lampOn ? "💡 关小台灯" : "💡 开小台灯";
    btnLamp.classList.toggle("active", !!state.lampOn);
    btnLid.textContent = state.lidOpen ? "🪵 盖紧瓶盖" : "🫧 开盖透气";
    btnLid.classList.toggle("vent-on", !!state.lidOpen);
    btnSfx.textContent = state.sfxOn ? "🔊 音效" : "🔇 静音";
    btnSfx.setAttribute("aria-pressed", String(!!state.sfxOn));
    codexCount.textContent = state.discovered.length;
    focusCountBadge.textContent = `专注 ${state.focusCompleted || 0} 次`;
  }

  function updateFocusDisplay() {
    const mins = Math.floor(focusRemainingSec / 60);
    const secs = Math.floor(focusRemainingSec % 60);
    focusDisplay.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    btnFocusToggle.textContent = focusRunning ? "⏸ 暂停专注" : "▶ 开始专注";
    btnFocusToggle.classList.toggle("active", focusRunning);
  }

  function updateUI() {
    const sky = getActiveSky();
    document.body.dataset.sky = sky;
    skyLabel.textContent = `当前天色：${SKY_NAMES[sky]} · ${WEATHER_NAMES[state.weather]} · 瓶内 ${state.plants.length} 株植物`;
    btnSky.textContent = `天色：${SKY_NAMES[state.skyMode]}`;
    btnWeather.textContent = `天气：${WEATHER_NAMES[state.weather]}`;

    const hum = Math.round(state.humidity);
    humVal.textContent = hum + "%";
    humBar.style.width = hum + "%";

    const weatherLightPenalty = state.weather === "clear" ? 0 : -10;
    const baseLight = sky === "night" ? 22 : sky === "dusk" ? 48 : sky === "dawn" ? 64 : 78;
    const effLight = Math.max(10, Math.min(100, baseLight + weatherLightPenalty + (state.lampOn ? 24 : 0)));
    state.light = effLight;
    lightVal.textContent = Math.round(effLight) + "%";
    lightBar.style.width = Math.round(effLight) + "%";

    const temp = (sky === "night" ? 18 : sky === "dawn" ? 20 : 22) + (state.lampOn ? 3 : 0) - (state.weather === "snow" ? 3 : 0) - (state.humidity > 80 ? 1 : 0);
    tempVal.textContent = temp + "°C";
    lidVal.textContent = state.lidOpen ? "透气中" : "已盖紧";

    if (hum >= 80) climateHint.textContent = "湿润起雾";
    else if (hum <= 48) climateHint.textContent = "偏干透气";
    else climateHint.textContent = "温润适宜";

    // Live-update selected plant inspector
    if (selectedPlantId) {
      const p = state.plants.find((item) => item.id === selectedPlantId);
      if (p) {
        const sp = SPECIES[p.species] || SPECIES.fern;
        inspMeta.textContent = `${sp.rarity} · 成长度 ${Math.round(p.growth * 100)}%`;
      } else {
        closeInspector();
      }
    }
  }

  function update(dt) {
    // Humidity drift (faster drying when lid is open or lamp is on)
    const dryRate = (state.lidOpen ? 1.45 : 0.22) + (state.lampOn ? 0.14 : 0);
    const rainGain = state.weather === "rain" && state.lidOpen ? 0.4 : 0;
    state.humidity = Math.max(22, Math.min(100, state.humidity + (rainGain - dryRate) * dt));

    if (wipeClear > 0) wipeClear = Math.max(0, wipeClear - dt * 0.08);

    // Plant growth & rustle decay
    for (const p of state.plants) {
      const rate = 0.016 * (0.6 + state.humidity / 150) * (0.6 + state.light / 150) * (focusRunning ? 1.35 : 1);
      p.growth = Math.min(1, p.growth + dt * rate);
      if (p.rustle > 0) p.rustle = Math.max(0, p.rustle - dt * 1.4);
    }

    // Droplets
    for (let i = droplets.length - 1; i >= 0; i--) {
      const d = droplets[i];
      d.y += d.vy * dt;
      d.alpha -= dt * 0.13;
      if (d.alpha <= 0 || d.y > 432) droplets.splice(i, 1);
    }

    // Sparkle particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 18 * dt;
      pt.alpha -= dt * 0.9;
      if (pt.alpha <= 0) particles.splice(i, 1);
    }

    // Visitors
    if (Math.random() < dt * 0.15) maybeSpawnVisitor(false);
    for (let i = visitors.length - 1; i >= 0; i--) {
      const v = visitors[i];
      v.x += v.vx * dt;
      v.y += v.vy * dt;
      if (v.kind === "frog") {
        v.y = Renderer.mossYAt(v.x) - 5;
        if (v.x < 185 || v.x > 455) v.vx *= -1;
      } else {
        if (v.x < 168 || v.x > 472) v.vx *= -1;
        if (v.y < 155 || v.y > 395) v.vy *= -1;
      }
      v.life -= dt;
      if (v.life <= 0) visitors.splice(i, 1);
    }

    // Focus timer countdown
    if (focusRunning) {
      focusRemainingSec -= dt;
      if (focusRemainingSec <= 0) {
        focusRunning = false;
        focusRemainingSec = focusPresetMin * 60;
        state.focusCompleted = (state.focusCompleted || 0) + 1;
        state.plants.forEach((p) => { p.growth = Math.min(1, p.growth + 0.35); });
        maybeSpawnVisitor(true);
        AudioEngine.playUnlockChime(state.sfxOn);
        showToast("🎉 专注完成！瓶内草木舒展成长，并吸引了一位新访客");
        syncStaticButtons();
        saveState();
      }
      updateFocusDisplay();
    }

    uiAccum += dt;
    if (uiAccum >= 0.25) {
      uiAccum = 0;
      updateUI();
    }
  }

  // Canvas coordinate helper
  function getCanvasPos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * W,
      y: ((e.clientY - r.top) / r.height) * H
    };
  }

  canvas.addEventListener("pointermove", (e) => {
    const pos = getCanvasPos(e);
    hoverPos = pos;
    // Dragging on foggy glass wipes condensation!
    if (isPointerDown && !pendingSeed && state.humidity > 76) {
      if (Math.hypot(pos.x - 320, pos.y - 300) < 200) {
        wipeClear = Math.min(1, wipeClear + 0.045);
        if (Math.random() < 0.22) {
          droplets.push({ x: pos.x, y: pos.y, r: 2.2, vy: 28, alpha: 0.75 });
        }
      }
    }
  });

  canvas.addEventListener("pointerleave", () => {
    hoverPos = null;
    isPointerDown = false;
  });

  canvas.addEventListener("pointerup", () => {
    isPointerDown = false;
  });

  canvas.addEventListener("pointerdown", (e) => {
    isPointerDown = true;
    const { x: mx, y: my } = getCanvasPos(e);

    // 1. Planting mode
    if (pendingSeed) {
      if (mx >= 155 && mx <= 485 && my >= 160 && my <= 465) {
        plantSeed(pendingSeed, mx);
      } else {
        showToast("请点击生态瓶内的苔藓区域播撒种子");
      }
      return;
    }

    // 2. Cork lid click toggles ventilation
    if (mx >= 242 && mx <= 398 && my >= 64 && my <= 126) {
      toggleLid();
      return;
    }

    // 3. Visitor click
    for (const v of visitors) {
      if (Math.hypot(v.x - mx, v.y - my) < 28) {
        unlock(v.kind);
        v.vx = (Math.random() - 0.5) * 48;
        if (v.kind !== "frog") v.vy = -24;
        spawnParticles(v.x, v.y, "254, 240, 138", 10);
        AudioEngine.playTone(760, 0.09, "sine", 0.04, state.sfxOn);
        showToast(`🐾 轻触了来访的「${SPECIES[v.kind].name}」！`);
        return;
      }
    }

    // 4. Plant click (rustle + inspect)
    let closest = null;
    let bestDist = 34;
    for (const p of state.plants) {
      const baseY = Renderer.mossYAt(p.x);
      const midY = baseY - (18 + p.growth * 48);
      const d = Math.hypot(p.x - mx, midY - my);
      if (d < bestDist) {
        bestDist = d;
        closest = p;
      }
    }
    if (closest) {
      closest.rustle = 1.0;
      const sp = SPECIES[closest.species] || SPECIES.fern;
      spawnParticles(closest.x, Renderer.mossYAt(closest.x) - 35, sp.glow ? "196, 181, 253" : "220, 252, 231", 8);
      AudioEngine.playTone(620, 0.07, "sine", 0.03, state.sfxOn);
      openInspector(closest);
      return;
    }

    closeInspector();
  });

  // Plant Mode & Inspector Buttons
  btnPlantRandom.addEventListener("click", () => {
    if (pendingSeed) plantSeed(pendingSeed);
  });
  btnPlantCancel.addEventListener("click", () => setPendingSeed(null));
  btnCloseInsp.addEventListener("click", closeInspector);
  btnPrune.addEventListener("click", () => {
    if (!selectedPlantId) return;
    const idx = state.plants.findIndex((p) => p.id === selectedPlantId);
    if (idx !== -1) {
      const removed = state.plants.splice(idx, 1)[0];
      const sp = SPECIES[removed.species] || SPECIES.fern;
      AudioEngine.playTone(360, 0.08, "sine", 0.03, state.sfxOn);
      showToast(`✂️ 已轻柔修剪「${sp.name}」`);
      closeInspector();
      updateUI();
      saveState();
    }
  });

  // Core Action Buttons
  btnMist.addEventListener("click", sprayMist);
  btnLid.addEventListener("click", toggleLid);

  btnLamp.addEventListener("click", () => {
    state.lampOn = !state.lampOn;
    AudioEngine.playTone(state.lampOn ? 580 : 420, 0.07, "triangle", 0.035, state.sfxOn);
    syncStaticButtons();
    updateUI();
    saveState();
  });

  btnBoost.addEventListener("click", () => {
    state.plants.forEach((p) => { p.growth = Math.min(1, p.growth + 0.25); });
    maybeSpawnVisitor(false);
    AudioEngine.playTone(640, 0.12, "sine", 0.035, state.sfxOn);
    showToast("⏳ 时光悄然流过，瓶内草木抽枝成长");
    updateUI();
    saveState();
  });

  // Safe two-step reset button
  btnClear.addEventListener("click", () => {
    if (!clearConfirmArmed) {
      clearConfirmArmed = true;
      btnClear.textContent = "⚠️ 再次点击确认清空植物";
      btnClear.classList.add("confirm-danger");
      clearTimeout(clearConfirmTimer);
      clearConfirmTimer = setTimeout(() => {
        clearConfirmArmed = false;
        btnClear.textContent = "🧹 重置生态瓶";
        btnClear.classList.remove("confirm-danger");
      }, 3500);
      return;
    }
    clearConfirmArmed = false;
    clearTimeout(clearConfirmTimer);
    btnClear.textContent = "🧹 重置生态瓶";
    btnClear.classList.remove("confirm-danger");
    state.plants = [];
    visitors = [];
    closeInspector();
    AudioEngine.playTone(320, 0.1, "sine", 0.035, state.sfxOn);
    updateUI();
    saveState();
    showToast("🧹 生态瓶已清空（生态手账已保留），重新撒下种子吧");
  });

  // Topbar Controls
  btnSky.addEventListener("click", () => {
    const idx = (SKY_MODES.indexOf(state.skyMode) + 1) % SKY_MODES.length;
    state.skyMode = SKY_MODES[idx];
    AudioEngine.playTone(490, 0.07, "sine", 0.03, state.sfxOn);
    updateUI();
    saveState();
  });

  btnWeather.addEventListener("click", () => {
    const idx = (WEATHERS.indexOf(state.weather) + 1) % WEATHERS.length;
    state.weather = WEATHERS[idx];
    AudioEngine.playTone(530, 0.07, "sine", 0.03, state.sfxOn);
    showToast(`窗外切换为：${WEATHER_NAMES[state.weather]}`);
    updateUI();
    saveState();
  });

  btnSfx.addEventListener("click", () => {
    state.sfxOn = !state.sfxOn;
    syncStaticButtons();
    saveState();
  });

  // Snapshot / Postcard Export
  function saveSnapshot() {
    try {
      const link = document.createElement("a");
      const d = new Date();
      const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
      link.download = `corner-terrarium-${stamp}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      AudioEngine.playTone(820, 0.08, "triangle", 0.04, state.sfxOn);
      showToast("📷 已保存当前生态瓶高清留影");
    } catch (e) {
      showToast("保存留影失败，请重试");
    }
  }
  btnPhoto.addEventListener("click", saveSnapshot);

  // Volume & Focus Timer Controls
  ambVolume.addEventListener("input", () => {
    state.ambVolume = Number(ambVolume.value) / 100;
    AudioEngine.setAmbienceVolume(state.ambVolume);
    saveState();
  });

  document.querySelectorAll(".focus-presets .mini-btn").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll(".focus-presets .mini-btn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      focusPresetMin = Number(b.dataset.min) || 25;
      if (!focusRunning) {
        focusRemainingSec = focusPresetMin * 60;
        updateFocusDisplay();
      }
    });
  });

  btnFocusToggle.addEventListener("click", () => {
    focusRunning = !focusRunning;
    AudioEngine.playTone(focusRunning ? 600 : 440, 0.07, "sine", 0.035, state.sfxOn);
    if (focusRunning && state.soundMode === "off") {
      showToast("▶ 专注开始！可按需开启上方林间细雨或微风白噪音");
    }
    updateFocusDisplay();
  });

  btnFocusReset.addEventListener("click", () => {
    focusRunning = false;
    focusRemainingSec = focusPresetMin * 60;
    updateFocusDisplay();
  });

  // Zen Mode
  function setZen(on) {
    app.classList.toggle("zen-mode", on);
    btnExitZen.classList.toggle("hidden", !on);
    if (on) {
      setPendingSeed(null);
      closeInspector();
    }
  }
  btnZen.addEventListener("click", () => setZen(true));
  btnExitZen.addEventListener("click", () => setZen(false));

  // Codex Modal with Category Filters & Hints
  function renderCodex() {
    const entries = Object.entries(SPECIES);
    const total = entries.length;
    const unlockedCount = state.discovered.length;
    const pct = Math.round((unlockedCount / total) * 100);
    codexBar.style.width = pct + "%";
    codexPct.textContent = `${unlockedCount}/${total} (${pct}%)`;

    codexGrid.innerHTML = "";
    entries
      .filter(([, sp]) => codexCategory === "all" || sp.category === codexCategory)
      .forEach(([k, sp]) => {
        const ok = state.discovered.includes(k);
        const card = document.createElement("div");
        card.className = "codex-card" + (ok ? "" : " locked");
        card.innerHTML = ok
          ? `<div class="codex-card-head"><span class="swatch" style="background:${sp.color}"></span><strong>${sp.name}</strong><span class="codex-tag">${sp.rarity}</span></div><div>${sp.desc}</div>`
          : `<div class="codex-card-head"><span class="swatch" style="background:#94a3b8"></span><strong>？？？</strong><span class="codex-tag">${sp.rarity}</span></div><div class="codex-hint">线索：${sp.hint}</div>`;
        codexGrid.appendChild(card);
      });
  }

  btnCodex.addEventListener("click", () => {
    renderCodex();
    codexModal.classList.remove("hidden");
  });
  btnCloseCodex.addEventListener("click", () => codexModal.classList.add("hidden"));
  codexModal.addEventListener("click", (e) => {
    if (e.target === codexModal) codexModal.classList.add("hidden");
  });

  codexTabs.querySelectorAll(".tab-btn").forEach((tb) => {
    tb.addEventListener("click", () => {
      codexCategory = tb.dataset.cat;
      codexTabs.querySelectorAll(".tab-btn").forEach((x) => {
        const active = x === tb;
        x.classList.toggle("active", active);
        x.setAttribute("aria-selected", String(active));
      });
      renderCodex();
    });
  });

  // Keyboard Shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!codexModal.classList.contains("hidden")) codexModal.classList.add("hidden");
      else if (pendingSeed) setPendingSeed(null);
      else if (selectedPlantId) closeInspector();
      else if (app.classList.contains("zen-mode")) setZen(false);
      return;
    }
    if (e.target && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
    if (e.code === "KeyM") sprayMist();
    else if (e.code === "KeyL") btnLamp.click();
    else if (e.code === "KeyV") toggleLid();
    else if (e.code === "KeyT") btnBoost.click();
    else if (e.code === "KeyZ") setZen(!app.classList.contains("zen-mode"));
    else if (e.code === "KeyC") btnCodex.click();
    else if (e.code === "KeyP") saveSnapshot();
  });

  // Pause & Background Growth Catch-up
  let hiddenAt = null;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hiddenAt = Date.now();
      saveState();
    } else if (hiddenAt) {
      const awaySec = Math.min(3600, (Date.now() - hiddenAt) / 1000);
      hiddenAt = null;
      if (awaySec > 5) {
        state.plants.forEach((p) => { p.growth = Math.min(1, p.growth + awaySec * 0.0018); });
        if (focusRunning) focusRemainingSec = Math.max(0, focusRemainingSec - awaySec);
        updateUI();
      }
      last = performance.now();
    }
  });

  // Init
  loadState();
  updateFocusDisplay();
  setInterval(saveState, 15000);
  window.addEventListener("beforeunload", saveState);

  let last = performance.now();
  function loop(ts) {
    if (!document.hidden) {
      const dt = Math.min(0.05, Math.max(0, (ts - last) / 1000));
      last = ts;
      update(dt);
      Renderer.render(ctx, {
        state,
        sky: getActiveSky(),
        t: ts,
        reducedMotion,
        droplets,
        visitors,
        particles,
        selectedPlantId,
        pendingSeed,
        hoverPos,
        wipeClear
      });
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})(window);
