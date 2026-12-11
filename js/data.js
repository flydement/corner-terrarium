(function (global) {
  "use strict";

  const Terrarium = (global.Terrarium = global.Terrarium || {});

  Terrarium.W = 640;
  Terrarium.H = 540;
  Terrarium.STORAGE_KEY = "corner_terrarium_v4";
  Terrarium.LEGACY_KEYS = ["corner_terrarium_v3", "corner_terrarium_v2", "corner_terrarium_v1"];

  Terrarium.SPECIES = {
    // 6 Common Plants
    fern: {
      name: "翠叶蕨",
      category: "plant",
      rarity: "常见",
      base: "fern",
      color: "#3d8b40",
      accent: "#65b368",
      desc: "温润苔藓上的常青小蕨，羽状叶片随微风舒展。",
      hint: "播撒「蕨类孢子」即可生长"
    },
    mushroom: {
      name: "琥珀小菇",
      category: "plant",
      rarity: "常见",
      base: "mushroom",
      color: "#d97706",
      accent: "#fbbf24",
      desc: "潮湿木屑旁成簇冒出的暖色小伞菌。",
      hint: "播撒「菌丝孢子」即可生长"
    },
    succulent: {
      name: "玉露多肉",
      category: "plant",
      rarity: "常见",
      base: "succulent",
      color: "#65a30d",
      accent: "#bef264",
      desc: "层叠饱满的莲座叶片，叶尖透出清凉光泽。",
      hint: "播撒「多肉叶插」即可生长"
    },
    bell: {
      name: "白铃草",
      category: "plant",
      rarity: "常见",
      base: "bell",
      color: "#f8fafc",
      accent: "#e2e8f0",
      desc: "细长花茎垂着素雅小铃铛，轻触会微微摇曳。",
      hint: "播撒「风铃花种」即可生长"
    },
    clover: {
      name: "三叶酢浆草",
      category: "plant",
      rarity: "常见",
      base: "clover",
      color: "#22a06b",
      accent: "#6ee7b7",
      desc: "成片铺展的心形小叶，给苔藓坡添上活泼绿意。",
      hint: "播撒「幸运草种」即可生长"
    },
    pitcher: {
      name: "迷你捕虫堇",
      category: "plant",
      rarity: "常见",
      base: "pitcher",
      color: "#ec4899",
      accent: "#fbcfe8",
      desc: "叶片泛着玫瑰色微光的微型食虫小花。",
      hint: "播撒「露滴花种」即可生长"
    },

    // 6 Rare Mutations
    star_fern: {
      name: "星光蕨",
      category: "rare",
      rarity: "稀有变异",
      base: "fern",
      color: "#38bdf8",
      accent: "#bae6fd",
      glow: true,
      desc: "在清晨或星夜的高湿微气候里，叶脉凝出幽蓝星光。",
      hint: "湿度 ≥ 72% 且天色为清晨或星夜时，播撒「蕨类孢子」"
    },
    dew_mushroom: {
      name: "露珠荧光菇",
      category: "rare",
      rarity: "稀有变异",
      base: "mushroom",
      color: "#10b981",
      accent: "#a7f3d0",
      glow: true,
      desc: "伞盖边缘悬着晶莹的翡翠荧光露珠，夜晚尤为清透。",
      hint: "湿度 ≥ 75% 时播撒「菌丝孢子」"
    },
    moon_succulent: {
      name: "月影多肉",
      category: "rare",
      rarity: "稀有变异",
      base: "succulent",
      color: "#a855f7",
      accent: "#e9d5ff",
      glow: true,
      desc: "偏干环境与暖光台灯交织，令叶缘染上淡紫月晕。",
      hint: "湿度 ≤ 52%（可开盖透气）且开启小台灯时，播撒「多肉叶插」"
    },
    glass_bell: {
      name: "玻璃风铃草",
      category: "rare",
      rarity: "稀有变异",
      base: "bell",
      color: "#60a5fa",
      accent: "#dbeafe",
      glow: true,
      desc: "沐浴充足光线后，花瓣化作半透明的琉璃风铃。",
      hint: "光照 ≥ 78% 时播撒「风铃花种」"
    },
    lucky_clover: {
      name: "四叶星辰草",
      category: "rare",
      rarity: "稀有变异",
      base: "clover",
      color: "#eab308",
      accent: "#fef08a",
      glow: true,
      desc: "罕见的四叶变种，叶心藏着一抹温暖的金色微芒。",
      hint: "湿度在 55%–70% 且午后/清晨阳光下播撒「幸运草种」"
    },
    crystal_pitcher: {
      name: "琉璃露滴堇",
      category: "rare",
      rarity: "稀有变异",
      base: "pitcher",
      color: "#f472b6",
      accent: "#fdf2f8",
      glow: true,
      desc: "高湿与暖光共同滋养出的水晶质感花朵，珠光闪烁。",
      hint: "湿度 ≥ 74% 且开启小台灯时，播撒「露滴花种」"
    },

    // 6 Visitors
    firefly: {
      name: "萤火虫",
      category: "visitor",
      rarity: "访客",
      color: "#fde047",
      accent: "#fef9c3",
      desc: "星夜降临时提着暖黄小灯笼悄悄飞入瓶中的精灵。",
      hint: "在星夜天色下静候造访"
    },
    ladybug: {
      name: "七星瓢虫",
      category: "visitor",
      rarity: "访客",
      color: "#ef4444",
      accent: "#1f2937",
      desc: "喜欢在温暖白天停在叶尖晒太阳的小红豆。",
      hint: "在清晨或午后天色下造访"
    },
    snail: {
      name: "透明小蜗牛",
      category: "visitor",
      rarity: "访客",
      color: "#cbd5e1",
      accent: "#f8fafc",
      desc: "水雾刚散去时，背着半透明螺壳缓缓爬上玻璃壁。",
      hint: "保持湿度 > 70% 时悄悄出现"
    },
    butterfly: {
      name: "蓝翼小蝶",
      category: "visitor",
      rarity: "访客",
      color: "#3b82f6",
      accent: "#93c5fd",
      desc: "草木丰茂花开满瓶时，振翅翩然而至的蓝翅访客。",
      hint: "瓶内至少有成熟植物（成长度 > 70%）时造访"
    },
    frog: {
      name: "雨露小树蛙",
      category: "visitor",
      rarity: "访客",
      color: "#4ade80",
      accent: "#166534",
      desc: "绿豆般圆滚滚的小树蛙，最爱湿润多雨的苔藓角落。",
      hint: "湿度 ≥ 80% 或窗外细雨时造访"
    },
    moth: {
      name: "月光小蛾",
      category: "visitor",
      rarity: "访客",
      color: "#c4b5fd",
      accent: "#f5f3ff",
      desc: "被深夜小台灯的暖光吸引而来，翼尖带着银白鳞粉。",
      hint: "星夜且开启小台灯时造访"
    }
  };

  Terrarium.SEEDS = [
    { id: "fern", icon: "🌱", label: "蕨类孢子", rareKey: "star_fern" },
    { id: "mushroom", icon: "🍄", label: "菌丝孢子", rareKey: "dew_mushroom" },
    { id: "succulent", icon: "🪴", label: "多肉叶插", rareKey: "moon_succulent" },
    { id: "bell", icon: "🔔", label: "风铃花种", rareKey: "glass_bell" },
    { id: "clover", icon: "🍀", label: "幸运草种", rareKey: "lucky_clover" },
    { id: "pitcher", icon: "🌸", label: "露滴花种", rareKey: "crystal_pitcher" }
  ];

  Terrarium.JARS = [
    { id: "globe", name: "圆肚生态瓶" },
    { id: "mason", name: "广口梅森瓶" },
    { id: "wardian", name: "棱角玻璃罩" }
  ];

  Terrarium.DECOR_ITEMS = [
    { id: "stone", icon: "🪨", name: "青苔石", defaultX: 418 },
    { id: "wood", icon: "🪵", name: "微缩沉木", defaultX: 222 },
    { id: "lantern", icon: "🏮", name: "小石灯笼", defaultX: 324 }
  ];

  Terrarium.SKY_MODES = ["auto", "dawn", "day", "dusk", "night"];
  Terrarium.SKY_NAMES = {
    auto: "自动",
    dawn: "清晨",
    day: "午后",
    dusk: "黄昏",
    night: "星夜"
  };

  Terrarium.SKY_THEME_COLORS = {
    dawn: "#efeae9",
    day: "#edf2e9",
    dusk: "#f1e8e0",
    night: "#111927"
  };

  Terrarium.WEATHERS = ["clear", "rain", "snow"];
  Terrarium.WEATHER_NAMES = {
    clear: "晴朗",
    rain: "细雨",
    snow: "微雪"
  };

  Terrarium.SEASONS = ["auto", "spring", "summer", "autumn", "winter"];
  Terrarium.SEASON_NAMES = {
    auto: "随节气",
    spring: "春樱",
    summer: "夏萤",
    autumn: "秋枫",
    winter: "冬雪"
  };

  Terrarium.SOUNDSCAPES = [
    { id: "off", label: "静音" },
    { id: "rain", label: "林间细雨" },
    { id: "breeze", label: "微风树叶" },
    { id: "night", label: "夜虫轻鸣" },
    { id: "cozy", label: "暖灯低语" }
  ];

  Terrarium.BIOME_PRESETS = [
    {
      id: "moss_forest",
      name: "晨露蕨林",
      jarStyle: "globe",
      skyMode: "dawn",
      weather: "rain",
      humidity: 76,
      lampOn: false,
      lidOpen: false,
      decor: { stone: true, wood: true, lantern: false },
      decorPos: { stone: 422, wood: 220, lantern: 324 },
      plants: [
        { base: "fern", species: "star_fern", x: 245, growth: 0.65 },
        { base: "mushroom", species: "dew_mushroom", x: 315, growth: 0.55 },
        { base: "clover", species: "clover", x: 382, growth: 0.72 }
      ]
    },
    {
      id: "night_glow",
      name: "星夜荧光",
      jarStyle: "wardian",
      skyMode: "night",
      weather: "clear",
      humidity: 78,
      lampOn: true,
      lidOpen: false,
      decor: { stone: false, wood: true, lantern: true },
      decorPos: { stone: 418, wood: 215, lantern: 332 },
      plants: [
        { base: "mushroom", species: "dew_mushroom", x: 255, growth: 0.78 },
        { base: "pitcher", species: "crystal_pitcher", x: 392, growth: 0.68 },
        { base: "fern", species: "star_fern", x: 438, growth: 0.58 }
      ]
    },
    {
      id: "sunny_succulent",
      name: "晴日多肉",
      jarStyle: "mason",
      skyMode: "day",
      weather: "clear",
      humidity: 48,
      lampOn: true,
      lidOpen: true,
      decor: { stone: true, wood: false, lantern: false },
      decorPos: { stone: 410, wood: 222, lantern: 324 },
      plants: [
        { base: "succulent", species: "moon_succulent", x: 240, growth: 0.72 },
        { base: "bell", species: "glass_bell", x: 326, growth: 0.8 },
        { base: "succulent", species: "succulent", x: 382, growth: 0.6 }
      ]
    }
  ];

  Terrarium.QUEST_POOL = [
    { id: "mist_2", event: "mist", target: 2, reward: 12, text: "喷洒 2 次细密水雾" },
    { id: "plant_1", event: "plant", target: 1, reward: 12, text: "播撒 1 颗任意植物种子" },
    { id: "visitor_1", event: "visitor", target: 1, reward: 15, text: "轻触 1 位造访瓶内的小生灵" },
    { id: "tap_2", event: "tap", target: 2, reward: 10, text: "轻敲生态瓶玻璃 2 次" },
    { id: "boost_1", event: "boost", target: 1, reward: 10, text: "使用 1 次时光加速或完成专注" },
    { id: "lid_1", event: "lid", target: 1, reward: 10, text: "开关 1 次软木塞调节透气" }
  ];

  Terrarium.MILESTONES = [
    { id: "first_rare", icon: "🌟", name: "初见微光", desc: "解锁任意 1 种稀有变异植物", check: (p) => p.discovered.some((k) => Terrarium.SPECIES[k] && Terrarium.SPECIES[k].category === "rare") },
    { id: "visitor_friend", icon: "🦋", name: "生灵挚友", desc: "邂逅至少 3 种不同访客", check: (p) => p.discovered.filter((k) => Terrarium.SPECIES[k] && Terrarium.SPECIES[k].category === "visitor").length >= 3 },
    { id: "multi_jar", icon: "🏺", name: "小小温室", desc: "在至少 2 个瓶架槽位中种有植物", check: (p) => p.slots.filter((s) => s.plants.length > 0).length >= 2 },
    { id: "focus_keeper", icon: "⏳", name: "专注守护者", desc: "累计完成 1 次专注陪伴", check: (p) => (p.focusCompleted || 0) >= 1 },
    { id: "dew_collector", icon: "💧", name: "晨露收藏家", desc: "累计获得 60 滴以上露珠", check: (p) => (p.totalDewEarned || 0) >= 60 },
    { id: "codex_master", icon: "📖", name: "生态博物家", desc: "收集至少 12 项生态手账图鉴", check: (p) => p.discovered.length >= 12 }
  ];
})(window);
