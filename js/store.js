(function (global) {
  "use strict";

  const Terrarium = (global.Terrarium = global.Terrarium || {});

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function createDefaultJar(index) {
    return {
      name: `生态瓶 #${index + 1}`,
      humidity: 62,
      light: 68,
      lampOn: false,
      lidOpen: false,
      skyMode: "auto",
      weather: "clear",
      seasonMode: "auto",
      jarStyle: index === 1 ? "mason" : index === 2 ? "wardian" : "globe",
      decor: { stone: true, wood: false, lantern: false },
      decorPos: { stone: 418, wood: 222, lantern: 324 },
      blessed: false,
      plants: []
    };
  }

  function buildDailyQuests(dateStr) {
    // Deterministic 3 daily quests from date hash
    let hash = 0;
    for (let i = 0; i < dateStr.length; i++) hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
    const pool = Terrarium.QUEST_POOL.slice();
    const picked = [];
    for (let i = 0; i < 3 && pool.length; i++) {
      const idx = (hash + i * 7) % pool.length;
      const q = pool.splice(idx, 1)[0];
      picked.push({ ...q, progress: 0, claimed: false });
    }
    return { date: dateStr, items: picked };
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

  const listeners = {};
  function on(evt, fn) {
    if (!listeners[evt]) listeners[evt] = [];
    listeners[evt].push(fn);
  }
  function emit(evt, payload) {
    (listeners[evt] || []).forEach((fn) => {
      try { fn(payload); } catch (e) {}
    });
  }

  let profile = {
    activeSlot: 0,
    sfxOn: true,
    soundMode: "off",
    ambVolume: 0.5,
    focusCompleted: 0,
    dewdrops: 25,
    totalDewEarned: 25,
    discovered: [],
    milestones: [],
    diary: [],
    daily: buildDailyQuests(todayKey()),
    slots: [createDefaultJar(0), createDefaultJar(1), createDefaultJar(2)],
    lastSaved: Date.now()
  };

  function getProfile() {
    return profile;
  }

  function currentJar() {
    return profile.slots[profile.activeSlot] || profile.slots[0];
  }

  function addDiary(text) {
    const now = new Date();
    const time = `${String(now.getMonth() + 1).padStart(2, "0")}/${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    profile.diary.unshift({ time, text });
    if (profile.diary.length > 40) profile.diary.length = 40;
  }

  function addDewdrops(amount, silent) {
    if (!amount || amount <= 0) return;
    profile.dewdrops = (profile.dewdrops || 0) + amount;
    profile.totalDewEarned = (profile.totalDewEarned || 0) + amount;
    checkMilestones();
    if (!silent) emit("dew", { amount, total: profile.dewdrops });
  }

  function spendDewdrops(cost) {
    if ((profile.dewdrops || 0) < cost) return false;
    profile.dewdrops -= cost;
    emit("dew", { amount: -cost, total: profile.dewdrops });
    return true;
  }

  function checkMilestones() {
    if (!Array.isArray(profile.milestones)) profile.milestones = [];
    Terrarium.MILESTONES.forEach((m) => {
      if (!profile.milestones.includes(m.id) && m.check(profile)) {
        profile.milestones.push(m.id);
        addDiary(`达成生态徽章「${m.name}」`);
        emit("milestone", m);
      }
    });
  }

  function ensureDailyQuests() {
    const key = todayKey();
    if (!profile.daily || profile.daily.date !== key || !Array.isArray(profile.daily.items)) {
      profile.daily = buildDailyQuests(key);
    }
  }

  function recordQuestEvent(eventName, delta) {
    ensureDailyQuests();
    let changed = false;
    profile.daily.items.forEach((q) => {
      if (q.event === eventName && !q.claimed) {
        q.progress = Math.min(q.target, (q.progress || 0) + (delta || 1));
        changed = true;
        if (q.progress >= q.target) {
          q.claimed = true;
          addDewdrops(q.reward, true);
          addDiary(`完成每日微委托「${q.text}」，获得 ${q.reward} 滴露珠`);
          emit("questComplete", q);
        }
      }
    });
    if (changed) emit("questsUpdated", profile.daily);
  }

  function save() {
    profile.lastSaved = Date.now();
    try {
      localStorage.setItem(Terrarium.STORAGE_KEY, JSON.stringify(profile));
    } catch (e) {}
  }

  function load() {
    let offlineMinutes = 0;
    let isFresh = false;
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
              dewdrops: typeof parsed.dewdrops === "number" ? parsed.dewdrops : 25,
              totalDewEarned: typeof parsed.totalDewEarned === "number" ? parsed.totalDewEarned : 25,
              discovered: Array.isArray(parsed.discovered) ? parsed.discovered : [],
              milestones: Array.isArray(parsed.milestones) ? parsed.milestones : [],
              diary: Array.isArray(parsed.diary) ? parsed.diary : [],
              slots: [0, 1, 2].map((i) => hydrateSlot(parsed.slots[i], i))
            };
          } else {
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
            if (grew) offlineMinutes = Math.max(1, Math.round(offlineSec / 60));
          }
        }
      } else {
        isFresh = true;
      }
    } catch (e) {
      isFresh = true;
    }

    ensureDailyQuests();
    checkMilestones();
    profile.soundMode = "off";
    return { isFresh, offlineMinutes };
  }

  function importJSON(jsonText) {
    const parsed = JSON.parse(String(jsonText || ""));
    if (!parsed || !Array.isArray(parsed.slots)) throw new Error("invalid");
    profile = {
      ...profile,
      ...parsed,
      dewdrops: typeof parsed.dewdrops === "number" ? parsed.dewdrops : 25,
      totalDewEarned: typeof parsed.totalDewEarned === "number" ? parsed.totalDewEarned : 25,
      discovered: Array.isArray(parsed.discovered) ? parsed.discovered : [],
      milestones: Array.isArray(parsed.milestones) ? parsed.milestones : [],
      diary: Array.isArray(parsed.diary) ? parsed.diary : [],
      slots: [0, 1, 2].map((i) => hydrateSlot(parsed.slots[i], i))
    };
    profile.soundMode = "off";
    ensureDailyQuests();
    checkMilestones();
    save();
  }

  Terrarium.Store = {
    on,
    emit,
    getProfile,
    currentJar,
    addDiary,
    addDewdrops,
    spendDewdrops,
    recordQuestEvent,
    checkMilestones,
    save,
    load,
    importJSON
  };
})(window);
