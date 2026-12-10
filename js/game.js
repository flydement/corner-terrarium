(function (global) {
  "use strict";

  const Terrarium = global.Terrarium;
  const {
    W, H, SPECIES, SEEDS, JARS, DECOR_ITEMS, SKY_MODES, SKY_NAMES,
    WEATHERS, WEATHER_NAMES, SOUNDSCAPES, BIOME_PRESETS
  } = Terrarium;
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
  const btnMoveLeft = document.getElementById("btnMoveLeft");
  const btnMoveRight = document.getElementById("btnMoveRight");
  const btnPrune = document.getElementById("btnPrune");
  const btnCloseInsp = document.getElementById("btnCloseInsp");

  const slotSwitcher = document.getElementById("slotSwitcher");
  const jarSwitcher = document.getElementById("jarSwitcher");
  const decorSwitcher = document.getElementById("decorSwitcher");
  const presetSwitcher = document.getElementById("presetSwitcher");
  const seedGrid = document.getElementById("seedGrid");
  const soundSwitcher = document.getElementById("soundSwitcher");
  const ambVolume = document.getElementById("ambVolume");

  const climateHint = document.getElementById("climateHint");
  const humVal = document.getElementById("humVal");
  const humBar = document.getElementById("humBar");
  const lightVal = document.getElementById("lightVal");
  const lightBar = document.getElementById("lightBar");
  const vitalVal = document.getElementById("vitalVal");
  const vitalBar = document.getElementById("vitalBar");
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
  const diaryList = document.getElementById("diaryList");
  const codexBar = document.getElementById("codexBar");
  const codexPct = document.getElementById("codexPct");
  const codexTabs = document.getElementById("codexTabs");
  const btnExportSave = document.getElementById("btnExportSave");
  const btnImportSave = document.getElementById("btnImportSave");
  const importFileInput = document.getElementById("importFileInput");

  function createDefaultJar(index) {
    return {
      name: `生态瓶 #${index + 1}`,
      humidity: 62,
      light: 68,
      lampOn: false,
      lidOpen: false,
      skyMode: "auto",
      weather: "clear",
      jarStyle: index === 1 ? "mason" : index === 2 ? "wardian" : "globe",
      decor: { stone: true, wood: false, lantern: false },
      decorPos: { stone: 418, wood: 222, lantern: 324 },
      plants: []
    };
  }

  // Root Persistent Profile (3 Jar Slots + Shared Codex, Diary, Audio & Focus Stats)
  let profile = {
    activeSlot: 0,
    sfxOn: true,
    soundMode: "off",
    ambVolume: 0.5,
    focusCompleted: 0,
    discovered: [],
    diary: [],
    slots: [createDefaultJar(0), createDefaultJar(1), createDefaultJar(2)],
    lastSaved: Date.now()
  };

  function currentJar() {
    return profile.slots[profile.activeSlot] || profile.slots[0];
  }

  // Ephemeral Runtime State
  let droplets = [];
  let visitors = [];
  let particles = [];
  let ripples = [];
  let mistSprayTimer = 0;
  let toastTimer = null;
  let uiAccum = 0;
  let isPointerDown = false;
  let pointerMoved = false;
  let pointerStart = null;
  let draggingDecor = null;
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

  function addDiary(text) {
    const now = new Date();
    const time = `${String(now.getMonth() + 1).padStart(2, "0")}/${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    profile.diary.unshift({ time, text });
    if (profile.diary.length > 35) profile.diary.length = 35;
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
    const jar = currentJar();
    if (jar.skyMode !== "auto") return jar.skyMode;
    const h = new Date().getHours();
    if (h >= 5 && h < 9) return "dawn";
    if (h >= 9 && h < 17) return "day";
    if (h >= 17 && h < 20) return "dusk";
    return "night";
  }

  function computeVitality(jar) {
    if (!jar.plants.length) return 15;
    const avgGrowth = jar.plants.reduce((s, p) => s + (p.growth || 0), 0) / jar.plants.length;
    const uniqueTypes = new Set(jar.plants.map((p) => p.species)).size;
    const humScore = 1 - Math.min(1, Math.abs(jar.humidity - 65) / 50);
    const score = 20 + avgGrowth * 40 + Math.min(4, uniqueTypes) * 6 + humScore * 16;
    return Math.round(Math.max(10, Math.min(100, score)));
  }

  function unlock(key) {
    if (!SPECIES[key]) return;
    if (!profile.discovered.includes(key)) {
      profile.discovered.push(key);
      codexCount.textContent = profile.discovered.length;
      AudioEngine.playUnlockChime(profile.sfxOn);
      showToast(`✨ 图鉴解锁：${SPECIES[key].name}（${SPECIES[key].rarity}）`);
      addDiary(`解锁新图鉴「${SPECIES[key].name}」（${SPECIES[key].rarity}）`);
      saveState();
    }
  }

  function saveState() {
    profile.lastSaved = Date.now();
    try {
      localStorage.setItem(Terrarium.STORAGE_KEY, JSON.stringify(profile));
    } catch (e) {}
  }

  function hydrateSlot(slot, idx) {
    const base = createDefaultJar(idx);
    return {
      ...base,
      ...(slot || {}),
      decor: { ...base.decor, ...((slot && slot.decor) || {}) },
      decorPos: { ...base.decorPos, ...((slot && slot.decorPos) || {}) },
      plants: Array.isArray(slot && slot.plants) ? slot.plants : []
    };
  }

  function loadState() {
    try {
      let raw = localStorage.getItem(Terrarium.STORAGE_KEY);
      if (!raw && Array.isArray(Terrarium.LEGACY_KEYS)) {
        for (const k of Terrarium.LEGACY_KEYS) {
          const legacy = localStorage.getItem(k);
          if (legacy) {
            raw = legacy;
            break;
          }
        }
      }
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          if (Array.isArray(parsed.slots)) {
            profile = {
              ...profile,
              ...parsed,
              discovered: Array.isArray(parsed.discovered) ? parsed.discovered : [],
              diary: Array.isArray(parsed.diary) ? parsed.diary : [],
              slots: [0, 1, 2].map((i) => hydrateSlot(parsed.slots[i], i))
            };
          } else {
            // Migrate v1/v2 flat state into slot #0
            profile.sfxOn = parsed.sfxOn !== false;
            profile.ambVolume = typeof parsed.ambVolume === "number" ? parsed.ambVolume : 0.5;
            profile.focusCompleted = parsed.focusCompleted || 0;
            profile.discovered = Array.isArray(parsed.discovered) ? parsed.discovered : [];
            profile.lastSaved = parsed.lastSaved || Date.now();
            profile.slots[0] = hydrateSlot(parsed, 0);
          }

          const offlineSec = Math.min(7200, Math.max(0, (Date.now() - (profile.lastSaved || Date.now())) / 1000));
          if (offlineSec > 15) {
            let grew = false;
            profile.slots.forEach((slot) => {
              slot.plants.forEach((p) => {
                if (p.growth < 1) {
                  p.growth = Math.min(1, (p.growth || 0.15) + offlineSec * 0.0018);
                  grew = true;
                }
              });
            });
            if (grew) {
              showToast(`🌱 离开期间瓶内植物静静生长了 ${Math.max(1, Math.round(offlineSec / 60))} 分钟`);
            }
          }
        }
      } else {
        plantSeed("fern", 242, true);
        plantSeed("bell", 386, true);
        addDiary("开启了你的第一只一角生态瓶");
      }
    } catch (e) {
      plantSeed("fern", 242, true);
      plantSeed("bell", 386, true);
    }

    ambVolume.value = Math.round((profile.ambVolume || 0.5) * 100);
    profile.soundMode = "off";
    renderDynamicControls();
    syncStaticButtons();
    updateUI();
  }

  function resolveSpecies(seedType) {
    const jar = currentJar();
    const sky = getActiveSky();
    if (seedType === "fern" && jar.humidity >= 72 && (sky === "night" || sky === "dawn")) return "star_fern";
    if (seedType === "mushroom" && jar.humidity >= 75) return "dew_mushroom";
    if (seedType === "succulent" && jar.humidity <= 52 && jar.lampOn) return "moon_succulent";
    if (seedType === "bell" && jar.light >= 78) return "glass_bell";
    if (seedType === "clover" && jar.humidity >= 55 && jar.humidity <= 70 && (sky === "day" || sky === "dawn")) return "lucky_clover";
    if (seedType === "pitcher" && jar.humidity >= 74 && jar.lampOn) return "crystal_pitcher";
    return seedType;
  }

  function plantSeed(seedType, fixedX, silent) {
    const jar = currentJar();
    if (jar.plants.length >= 12) {
      showToast("当前生态瓶已经满满当当啦，可修剪单株或切换其他瓶架槽位～");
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
    jar.plants.push(plant);
    jar.plants.sort((a, b) => a.x - b.x);

    if (!silent) {
      AudioEngine.playTone(SPECIES[species].glow ? 680 : 520, 0.1, "sine", 0.04, profile.sfxOn);
      spawnParticles(x, Renderer.mossYAt(x) - 10, SPECIES[species].glow ? "186, 230, 253" : "187, 247, 208", 12);
      if (SPECIES[species].glow) {
        showToast(`🌟 触发稀有变异！种下了「${SPECIES[species].name}」`);
        addDiary(`在${jar.name}中触发稀有变异「${SPECIES[species].name}」`);
      }
    }
    unlock(species);
    setPendingSeed(null);
    updateUI();
    saveState();
  }

  function applyPreset(preset) {
    const jar = currentJar();
    jar.jarStyle = preset.jarStyle;
    jar.skyMode = preset.skyMode;
    jar.weather = preset.weather;
    jar.humidity = preset.humidity;
    jar.lampOn = preset.lampOn;
    jar.lidOpen = preset.lidOpen;
    jar.decor = { ...preset.decor };
    jar.decorPos = { ...preset.decorPos };
    jar.plants = preset.plants.map((p, idx) => ({
      id: Date.now() + idx + Math.random(),
      base: p.base,
      species: p.species,
      x: p.x,
      growth: p.growth,
      swayPhase: Math.random() * Math.PI * 2,
      rustle: 0.5
    }));
    jar.plants.forEach((p) => unlock(p.species));
    visitors = [];
    closeInspector();
    setPendingSeed(null);
    AudioEngine.playUnlockChime(profile.sfxOn);
    showToast(`✨ 已为 ${jar.name} 应用「${preset.name}」灵感造景`);
    addDiary(`为${jar.name}应用了「${preset.name}」主题造景`);
    renderDynamicControls();
    syncStaticButtons();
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
    const jar = currentJar();
    jar.humidity = Math.min(100, jar.humidity + 14);
    mistSprayTimer = 0.75;
    for (let i = 0; i < 22; i++) {
      droplets.push({
        x: 155 + Math.random() * 330,
        y: 120 + Math.random() * 260,
        r: 1.8 + Math.random() * 3.2,
        vy: 14 + Math.random() * 28,
        alpha: 0.88
      });
    }
    AudioEngine.playMistSound(profile.sfxOn);
    showToast("💦 喷洒了细腻水雾，玻璃壁凝起水珠");
    updateUI();
    saveState();
  }

  function toggleLid() {
    const jar = currentJar();
    jar.lidOpen = !jar.lidOpen;
    AudioEngine.playTone(jar.lidOpen ? 460 : 340, 0.08, "triangle", 0.035, profile.sfxOn);
    showToast(jar.lidOpen ? "🫧 已轻启瓶盖，微风进入，湿度将缓缓下降" : "🪵 已盖紧软木塞，瓶内水汽保持温润");
    syncStaticButtons();
    updateUI();
    saveState();
  }

  function maybeSpawnVisitor(force) {
    const jar = currentJar();
    if ((!force && visitors.length >= 3) || jar.plants.length === 0) return;
    const sky = getActiveSky();
    const candidates = [];

    if (sky === "night") {
      candidates.push("firefly");
      if (jar.lampOn) candidates.push("moth", "moth");
    } else {
      candidates.push("ladybug");
    }
    if (jar.humidity > 70) candidates.push("snail");
    if (jar.humidity >= 80 || jar.weather === "rain") candidates.push("frog");
    if (jar.plants.some((p) => p.growth > 0.7)) candidates.push("butterfly");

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
      hopVy: 0,
      perchTimer: 0,
      phase: Math.random() * Math.PI * 2,
      life: 28 + Math.random() * 18
    });
  }

  function renderDynamicControls() {
    const jar = currentJar();

    // 3-slot switcher
    slotSwitcher.innerHTML = "";
    profile.slots.forEach((slot, idx) => {
      const btn = document.createElement("button");
      btn.className = "chip" + (profile.activeSlot === idx ? " active" : "");
      btn.textContent = `${slot.name} (${slot.plants.length})`;
      btn.addEventListener("click", () => {
        if (profile.activeSlot === idx) return;
        profile.activeSlot = idx;
        visitors = [];
        droplets = [];
        closeInspector();
        setPendingSeed(null);
        AudioEngine.playTone(580, 0.06, "sine", 0.03, profile.sfxOn);
        renderDynamicControls();
        syncStaticButtons();
        updateUI();
        saveState();
        showToast(`已切换至 ${slot.name}`);
      });
      slotSwitcher.appendChild(btn);
    });

    // Jar style chips
    jarSwitcher.innerHTML = "";
    JARS.forEach((j) => {
      const btn = document.createElement("button");
      btn.className = "chip" + (jar.jarStyle === j.id ? " active" : "");
      btn.textContent = j.name;
      btn.addEventListener("click", () => {
        jar.jarStyle = j.id;
        AudioEngine.playTone(540, 0.06, "sine", 0.03, profile.sfxOn);
        renderDynamicControls();
        saveState();
      });
      jarSwitcher.appendChild(btn);
    });

    // Decor chips
    decorSwitcher.innerHTML = "";
    DECOR_ITEMS.forEach((d) => {
      const active = !!(jar.decor && jar.decor[d.id]);
      const btn = document.createElement("button");
      btn.className = "chip" + (active ? " active" : "");
      btn.textContent = `${d.icon} ${d.name}`;
      btn.setAttribute("aria-pressed", String(active));
      btn.addEventListener("click", () => {
        jar.decor[d.id] = !jar.decor[d.id];
        AudioEngine.playTone(jar.decor[d.id] ? 600 : 410, 0.06, "triangle", 0.03, profile.sfxOn);
        renderDynamicControls();
        saveState();
      });
      decorSwitcher.appendChild(btn);
    });

    // Biome presets
    presetSwitcher.innerHTML = "";
    BIOME_PRESETS.forEach((pr) => {
      const btn = document.createElement("button");
      btn.className = "chip";
      btn.textContent = pr.name;
      btn.addEventListener("click", () => applyPreset(pr));
      presetSwitcher.appendChild(btn);
    });

    // Seed buttons
    seedGrid.innerHTML = "";
    SEEDS.forEach((s) => {
      const btn = document.createElement("button");
      btn.className = "seed-btn" + (pendingSeed === s.id ? " selected" : "");
      btn.dataset.seed = s.id;
      btn.textContent = `${s.icon} ${s.label}`;
      btn.addEventListener("click", () => {
        if (pendingSeed === s.id) plantSeed(s.id);
        else setPendingSeed(s.id);
      });
      seedGrid.appendChild(btn);
    });

    // Soundscape chips
    soundSwitcher.innerHTML = "";
    SOUNDSCAPES.forEach((sc) => {
      const btn = document.createElement("button");
      btn.className = "chip" + (profile.soundMode === sc.id ? " active" : "");
      btn.textContent = sc.label;
      btn.setAttribute("aria-pressed", String(profile.soundMode === sc.id));
      btn.addEventListener("click", () => {
        profile.soundMode = sc.id;
        AudioEngine.setAmbience(sc.id, profile.ambVolume);
        renderDynamicControls();
      });
      soundSwitcher.appendChild(btn);
    });
  }

  function syncStaticButtons() {
    const jar = currentJar();
    btnLamp.textContent = jar.lampOn ? "💡 关小台灯" : "💡 开小台灯";
    btnLamp.classList.toggle("active", !!jar.lampOn);
    btnLid.textContent = jar.lidOpen ? "🪵 盖紧瓶盖" : "🫧 开盖透气";
    btnLid.classList.toggle("vent-on", !!jar.lidOpen);
    btnSfx.textContent = profile.sfxOn ? "🔊 音效" : "🔇 静音";
    btnSfx.setAttribute("aria-pressed", String(!!profile.sfxOn));
    codexCount.textContent = profile.discovered.length;
    focusCountBadge.textContent = `专注 ${profile.focusCompleted || 0} 次`;
  }

  function updateFocusDisplay() {
    const mins = Math.floor(focusRemainingSec / 60);
    const secs = Math.floor(focusRemainingSec % 60);
    focusDisplay.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    btnFocusToggle.textContent = focusRunning ? "⏸ 暂停专注" : "▶ 开始专注";
    btnFocusToggle.classList.toggle("active", focusRunning);
  }

  function updateUI() {
    const jar = currentJar();
    const sky = getActiveSky();
    document.body.dataset.sky = sky;
    skyLabel.textContent = `${jar.name} · ${SKY_NAMES[sky]} · ${WEATHER_NAMES[jar.weather]} · 瓶内 ${jar.plants.length} 株`;
    btnSky.textContent = `天色：${SKY_NAMES[jar.skyMode]}`;
    btnWeather.textContent = `天气：${WEATHER_NAMES[jar.weather]}`;

    const hum = Math.round(jar.humidity);
    humVal.textContent = hum + "%";
    humBar.style.width = hum + "%";

    const weatherLightPenalty = jar.weather === "clear" ? 0 : -10;
    const baseLight = sky === "night" ? 22 : sky === "dusk" ? 48 : sky === "dawn" ? 64 : 78;
    const effLight = Math.max(10, Math.min(100, baseLight + weatherLightPenalty + (jar.lampOn ? 24 : 0)));
    jar.light = effLight;
    lightVal.textContent = Math.round(effLight) + "%";
    lightBar.style.width = Math.round(effLight) + "%";

    const vitality = computeVitality(jar);
    vitalVal.textContent = vitality + "%";
    vitalBar.style.width = vitality + "%";

    const temp = (sky === "night" ? 18 : sky === "dawn" ? 20 : 22) + (jar.lampOn ? 3 : 0) - (jar.weather === "snow" ? 3 : 0) - (jar.humidity > 80 ? 1 : 0);
    tempVal.textContent = temp + "°C";
    lidVal.textContent = jar.lidOpen ? "透气中" : "已盖紧";

    if (hum >= 80) climateHint.textContent = "湿润起雾";
    else if (hum <= 48) climateHint.textContent = "偏干透气";
    else if (vitality >= 80) climateHint.textContent = "生机勃勃";
    else climateHint.textContent = "温润适宜";

    // Sync slot count labels lightly
    const slotBtns = slotSwitcher.querySelectorAll(".chip");
    slotBtns.forEach((b, i) => {
      if (profile.slots[i]) b.textContent = `${profile.slots[i].name} (${profile.slots[i].plants.length})`;
    });

    if (selectedPlantId) {
      const p = jar.plants.find((item) => item.id === selectedPlantId);
      if (p) {
        const sp = SPECIES[p.species] || SPECIES.fern;
        inspMeta.textContent = `${sp.rarity} · 成长度 ${Math.round(p.growth * 100)}%`;
      } else {
        closeInspector();
      }
    }
  }

  function update(dt) {
    const jar = currentJar();

    // Microclimate physics: lid venting + gentle plant transpiration
    const transpire = Math.min(0.12, jar.plants.length * 0.015);
    const dryRate = (jar.lidOpen ? 1.45 : 0.22) + (jar.lampOn ? 0.14 : 0);
    const rainGain = jar.weather === "rain" && jar.lidOpen ? 0.42 : 0;
    jar.humidity = Math.max(22, Math.min(100, jar.humidity + (rainGain + transpire - dryRate) * dt));

    if (mistSprayTimer > 0) mistSprayTimer = Math.max(0, mistSprayTimer - dt);

    // Plant growth & natural propagation
    for (const p of jar.plants) {
      const rate = 0.016 * (0.6 + jar.humidity / 150) * (0.6 + jar.light / 150) * (focusRunning ? 1.35 : 1);
      p.growth = Math.min(1, p.growth + dt * rate);
      if (p.rustle > 0) p.rustle = Math.max(0, p.rustle - dt * 1.4);
    }

    // Gentle natural spore propagation when ecosystem is thriving & has room
    if (jar.plants.length > 0 && jar.plants.length < 10 && Math.random() < dt * 0.008) {
      const mature = jar.plants.filter((p) => p.growth >= 0.99);
      if (mature.length > 0 && jar.humidity >= 55 && jar.humidity <= 85) {
        const parent = mature[Math.floor(Math.random() * mature.length)];
        const offset = (Math.random() < 0.5 ? -1 : 1) * (24 + Math.random() * 34);
        const nx = Math.max(178, Math.min(462, parent.x + offset));
        const sp = SPECIES[parent.species] || SPECIES.fern;
        jar.plants.push({
          id: Date.now() + Math.random(),
          base: parent.base,
          species: parent.species,
          x: nx,
          growth: 0.14,
          swayPhase: Math.random() * Math.PI * 2,
          rustle: 0.5
        });
        jar.plants.sort((a, b) => a.x - b.x);
        spawnParticles(nx, Renderer.mossYAt(nx) - 8, "187, 247, 208", 10);
        showToast(`🌱 成熟的「${sp.name}」在旁自然萌发了一株新芽！`);
        addDiary(`${jar.name}中的「${sp.name}」自然繁衍出新芽`);
        saveState();
      }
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

    // Glass tap ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += 75 * dt;
      rp.alpha -= dt * 1.4;
      if (rp.alpha <= 0) ripples.splice(i, 1);
    }

    // Visitors with perching & frog hopping AI
    if (Math.random() < dt * 0.15) maybeSpawnVisitor(false);
    for (let i = visitors.length - 1; i >= 0; i--) {
      const v = visitors[i];
      if (v.kind === "frog") {
        const groundY = Renderer.mossYAt(v.x) - 5;
        if (v.hopVy !== 0 || v.y < groundY) {
          v.x += v.vx * dt * 1.4;
          v.y += v.hopVy * dt;
          v.hopVy += 190 * dt;
          if (v.y >= groundY) {
            v.y = groundY;
            v.hopVy = 0;
          }
        } else if (Math.random() < dt * 0.35) {
          v.vx = (Math.random() - 0.5) * 32;
          v.hopVy = -68;
        }
        if (v.x < 185 || v.x > 455) {
          v.x = Math.max(185, Math.min(455, v.x));
          v.vx *= -1;
        }
      } else if (v.perchTimer > 0) {
        v.perchTimer -= dt;
        if (v.perchTimer <= 0) {
          v.vx = (Math.random() - 0.5) * 34;
          v.vy = -12 - Math.random() * 14;
        }
      } else {
        v.x += v.vx * dt;
        v.y += v.vy * dt;
        if (v.kind === "firefly") {
          v.y += Math.sin(performance.now() * 0.003 + v.phase) * 8 * dt;
        }
        if (v.x < 168 || v.x > 472) v.vx *= -1;
        if (v.y < 155 || v.y > 395) v.vy *= -1;

        // Butterflies / ladybugs / moths occasionally perch on mature plant tips
        if ((v.kind === "butterfly" || v.kind === "ladybug" || v.kind === "moth") && Math.random() < dt * 0.22) {
          for (const p of jar.plants) {
            if (p.growth > 0.55) {
              const tipY = Renderer.mossYAt(p.x) - (22 + p.growth * 90);
              if (Math.hypot(v.x - p.x, v.y - tipY) < 22) {
                v.x = p.x;
                v.y = tipY;
                v.perchTimer = 3.2 + Math.random() * 2.5;
                break;
              }
            }
          }
        }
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
        profile.focusCompleted = (profile.focusCompleted || 0) + 1;
        jar.plants.forEach((p) => { p.growth = Math.min(1, p.growth + 0.35); });
        maybeSpawnVisitor(true);
        AudioEngine.playUnlockChime(profile.sfxOn);
        showToast("🎉 专注完成！瓶内草木舒展成长，并吸引了一位新访客");
        addDiary(`完成 ${focusPresetMin} 分钟专注，${jar.name}草木舒展`);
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

  function getCanvasPos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * W,
      y: ((e.clientY - r.top) / r.height) * H
    };
  }

  function hitTestDecor(mx, my) {
    const jar = currentJar();
    const decor = jar.decor || {};
    const pos = jar.decorPos || { stone: 418, wood: 222, lantern: 324 };
    for (const key of ["lantern", "stone", "wood"]) {
      if (!decor[key]) continue;
      const dx = pos[key] || 320;
      const dy = Renderer.mossYAt(dx) - (key === "lantern" ? 22 : 12);
      if (Math.hypot(mx - dx, my - dy) < 28) return key;
    }
    return null;
  }

  canvas.addEventListener("pointermove", (e) => {
    const pos = getCanvasPos(e);
    hoverPos = pos;

    if (isPointerDown && pointerStart && Math.hypot(pos.x - pointerStart.x, pos.y - pointerStart.y) > 5) {
      pointerMoved = true;
    }

    // Dragging hardscape decor along moss bed
    if (draggingDecor) {
      const jar = currentJar();
      jar.decorPos[draggingDecor] = Math.max(180, Math.min(460, Math.round(pos.x)));
      return;
    }

    // Spatial wiping of condensation fog on glass!
    const jar = currentJar();
    if (isPointerDown && !pendingSeed && jar.humidity > 74) {
      if (Math.hypot(pos.x - 320, pos.y - 300) < 200) {
        Renderer.wipeFogAt(pos.x, pos.y, 28);
        if (Math.random() < 0.24) {
          droplets.push({ x: pos.x, y: pos.y, r: 2.2, vy: 28, alpha: 0.78 });
        }
      }
    }
  });

  canvas.addEventListener("pointerleave", () => {
    hoverPos = null;
    if (draggingDecor) {
      draggingDecor = null;
      saveState();
    }
    isPointerDown = false;
  });

  canvas.addEventListener("pointerup", () => {
    if (draggingDecor) {
      draggingDecor = null;
      saveState();
      showToast("✨ 已调整瓶内造景位置");
    }
    isPointerDown = false;
    pointerStart = null;
  });

  canvas.addEventListener("pointerdown", (e) => {
    isPointerDown = true;
    pointerMoved = false;
    const pos = getCanvasPos(e);
    pointerStart = pos;
    const { x: mx, y: my } = pos;
    const jar = currentJar();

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
        v.perchTimer = 0;
        v.vx = (Math.random() - 0.5) * 48;
        if (v.kind === "frog") v.hopVy = -72;
        else v.vy = -24;
        spawnParticles(v.x, v.y, "254, 240, 138", 10);
        AudioEngine.playTone(760, 0.09, "sine", 0.04, profile.sfxOn);
        showToast(`🐾 轻触了来访的「${SPECIES[v.kind].name}」！`);
        return;
      }
    }

    // 4. Plant click (rustle + inspect)
    let closest = null;
    let bestDist = 34;
    for (const p of jar.plants) {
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
      AudioEngine.playTone(620, 0.07, "sine", 0.03, profile.sfxOn);
      openInspector(closest);
      return;
    }

    // 5. Draggable decor check
    const hitDecor = hitTestDecor(mx, my);
    if (hitDecor) {
      draggingDecor = hitDecor;
      closeInspector();
      AudioEngine.playTone(460, 0.05, "triangle", 0.025, profile.sfxOn);
      return;
    }

    // 6. Empty glass tap — resonant clink + ripple + gentle startle!
    closeInspector();
    if (Math.hypot(mx - 320, my - 304) < 195) {
      ripples.push({ x: mx, y: my, r: 4, alpha: 0.75 });
      AudioEngine.playGlassTap(profile.sfxOn);
      visitors.forEach((v) => {
        if (Math.hypot(v.x - mx, v.y - my) < 90) {
          v.perchTimer = 0;
          v.vx = (v.x >= mx ? 1 : -1) * (26 + Math.random() * 20);
          if (v.kind === "frog") v.hopVy = -64;
        }
      });
    }
  });

  // Plant Mode & Inspector Buttons
  btnPlantRandom.addEventListener("click", () => {
    if (pendingSeed) plantSeed(pendingSeed);
  });
  btnPlantCancel.addEventListener("click", () => setPendingSeed(null));
  btnCloseInsp.addEventListener("click", closeInspector);

  function nudgeSelectedPlant(delta) {
    if (!selectedPlantId) return;
    const jar = currentJar();
    const p = jar.plants.find((item) => item.id === selectedPlantId);
    if (!p) return;
    p.x = Math.max(175, Math.min(465, p.x + delta));
    p.rustle = 0.5;
    jar.plants.sort((a, b) => a.x - b.x);
    AudioEngine.playTone(500, 0.05, "sine", 0.025, profile.sfxOn);
    saveState();
  }
  btnMoveLeft.addEventListener("click", () => nudgeSelectedPlant(-16));
  btnMoveRight.addEventListener("click", () => nudgeSelectedPlant(16));

  btnPrune.addEventListener("click", () => {
    if (!selectedPlantId) return;
    const jar = currentJar();
    const idx = jar.plants.findIndex((p) => p.id === selectedPlantId);
    if (idx !== -1) {
      const removed = jar.plants.splice(idx, 1)[0];
      const sp = SPECIES[removed.species] || SPECIES.fern;
      AudioEngine.playTone(360, 0.08, "sine", 0.03, profile.sfxOn);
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
    const jar = currentJar();
    jar.lampOn = !jar.lampOn;
    AudioEngine.playTone(jar.lampOn ? 580 : 420, 0.07, "triangle", 0.035, profile.sfxOn);
    syncStaticButtons();
    updateUI();
    saveState();
  });

  btnBoost.addEventListener("click", () => {
    const jar = currentJar();
    jar.plants.forEach((p) => { p.growth = Math.min(1, p.growth + 0.25); });
    maybeSpawnVisitor(false);
    AudioEngine.playTone(640, 0.12, "sine", 0.035, profile.sfxOn);
    showToast("⏳ 时光悄然流过，瓶内草木抽枝成长");
    updateUI();
    saveState();
  });

  // Safe two-step reset
  btnClear.addEventListener("click", () => {
    if (!clearConfirmArmed) {
      clearConfirmArmed = true;
      btnClear.textContent = "⚠️ 再次点击确认清空当前瓶内植物";
      btnClear.classList.add("confirm-danger");
      clearTimeout(clearConfirmTimer);
      clearConfirmTimer = setTimeout(() => {
        clearConfirmArmed = false;
        btnClear.textContent = "🧹 清空当前瓶内植物";
        btnClear.classList.remove("confirm-danger");
      }, 3500);
      return;
    }
    clearConfirmArmed = false;
    clearTimeout(clearConfirmTimer);
    btnClear.textContent = "🧹 清空当前瓶内植物";
    btnClear.classList.remove("confirm-danger");
    const jar = currentJar();
    jar.plants = [];
    visitors = [];
    closeInspector();
    AudioEngine.playTone(320, 0.1, "sine", 0.035, profile.sfxOn);
    updateUI();
    saveState();
    showToast(`🧹 ${jar.name}已清空（图鉴与日记已保留），重新撒下种子吧`);
  });

  // Topbar Controls
  btnSky.addEventListener("click", () => {
    const jar = currentJar();
    const idx = (SKY_MODES.indexOf(jar.skyMode) + 1) % SKY_MODES.length;
    jar.skyMode = SKY_MODES[idx];
    AudioEngine.playTone(490, 0.07, "sine", 0.03, profile.sfxOn);
    updateUI();
    saveState();
  });

  btnWeather.addEventListener("click", () => {
    const jar = currentJar();
    const idx = (WEATHERS.indexOf(jar.weather) + 1) % WEATHERS.length;
    jar.weather = WEATHERS[idx];
    AudioEngine.playTone(530, 0.07, "sine", 0.03, profile.sfxOn);
    showToast(`窗外切换为：${WEATHER_NAMES[jar.weather]}`);
    updateUI();
    saveState();
  });

  btnSfx.addEventListener("click", () => {
    profile.sfxOn = !profile.sfxOn;
    syncStaticButtons();
    saveState();
  });

  // Collectible Postcard PNG Snapshot
  function saveSnapshot() {
    try {
      const d = new Date();
      const dateStr = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
      const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
      const metaText = `一角生态瓶 · ${dateStr} · ${SKY_NAMES[getActiveSky()]}`;
      const link = document.createElement("a");
      link.download = `corner-terrarium-${stamp}.png`;
      link.href = Renderer.exportPostcardDataURL(canvas, metaText);
      link.click();
      AudioEngine.playTone(820, 0.08, "triangle", 0.04, profile.sfxOn);
      showToast("📷 已保存带日期印记的生态瓶明信片");
    } catch (e) {
      showToast("保存留影失败，请重试");
    }
  }
  btnPhoto.addEventListener("click", saveSnapshot);

  // Volume & Focus Timer
  ambVolume.addEventListener("input", () => {
    profile.ambVolume = Number(ambVolume.value) / 100;
    AudioEngine.setAmbienceVolume(profile.ambVolume);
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
    AudioEngine.playTone(focusRunning ? 600 : 440, 0.07, "sine", 0.035, profile.sfxOn);
    if (focusRunning && profile.soundMode === "off") {
      showToast("▶ 专注开始！可按需开启上方林间细雨或暖灯低语白噪音");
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

  // Codex & Diary Modal
  function renderCodex() {
    const entries = Object.entries(SPECIES);
    const total = entries.length;
    const unlockedCount = profile.discovered.length;
    const pct = Math.round((unlockedCount / total) * 100);
    codexBar.style.width = pct + "%";
    codexPct.textContent = `${unlockedCount}/${total} (${pct}%)`;

    if (codexCategory === "diary") {
      codexGrid.classList.add("hidden");
      diaryList.classList.remove("hidden");
      diaryList.innerHTML = "";
      if (!profile.diary.length) {
        diaryList.innerHTML = '<div class="diary-item"><span class="diary-time">--:--</span><span>还没有生态记录，试着播撒种子或等待访客造访吧～</span></div>';
      } else {
        profile.diary.forEach((item) => {
          const row = document.createElement("div");
          row.className = "diary-item";
          row.innerHTML = `<span class="diary-time">${item.time}</span><span>${item.text}</span>`;
          diaryList.appendChild(row);
        });
      }
      return;
    }

    diaryList.classList.add("hidden");
    codexGrid.classList.remove("hidden");
    codexGrid.innerHTML = "";
    entries
      .filter(([, sp]) => codexCategory === "all" || sp.category === codexCategory)
      .forEach(([k, sp]) => {
        const ok = profile.discovered.includes(k);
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

  // Save Export / Import JSON
  btnExportSave.addEventListener("click", () => {
    try {
      const blob = new Blob([JSON.stringify(profile, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "corner-terrarium-save.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("⬇️ 已导出生态瓶存档文件");
    } catch (e) {
      showToast("导出存档失败");
    }
  });

  btnImportSave.addEventListener("click", () => importFileInput.click());
  importFileInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        if (!parsed || !Array.isArray(parsed.slots)) throw new Error("invalid");
        profile = {
          ...profile,
          ...parsed,
          discovered: Array.isArray(parsed.discovered) ? parsed.discovered : [],
          diary: Array.isArray(parsed.diary) ? parsed.diary : [],
          slots: [0, 1, 2].map((i) => hydrateSlot(parsed.slots[i], i))
        };
        profile.soundMode = "off";
        saveState();
        renderDynamicControls();
        syncStaticButtons();
        updateUI();
        renderCodex();
        showToast("⬆️ 存档导入成功，已恢复你的生态瓶架！");
      } catch (err) {
        showToast("存档文件格式无效，请检查后重试");
      }
      importFileInput.value = "";
    };
    reader.readAsText(file);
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
        profile.slots.forEach((slot) => {
          slot.plants.forEach((p) => { p.growth = Math.min(1, p.growth + awaySec * 0.0018); });
        });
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
        state: currentJar(),
        sky: getActiveSky(),
        t: ts,
        dt,
        reducedMotion,
        droplets,
        visitors,
        particles,
        ripples,
        mistSprayTimer,
        selectedPlantId,
        draggingDecor,
        pendingSeed,
        hoverPos
      });
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})(window);
