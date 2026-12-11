(function (global) {
  "use strict";

  const Terrarium = (global.Terrarium = global.Terrarium || {});
  const W = Terrarium.W;
  const H = Terrarium.H;

  const STARS = Array.from({ length: 44 }, (_, i) => ({
    x: ((i * 97 + 43) % (W - 36)) + 18,
    y: ((i * 53 + 19) % 260) + 14,
    r: i % 4 === 0 ? 1.9 : i % 2 === 0 ? 1.3 : 0.9,
    phase: i * 0.73
  }));

  const CLOUDS = [
    { x: 90, y: 82, s: 1.0, speed: 5.5 },
    { x: 380, y: 60, s: 0.85, speed: 4.1 },
    { x: 540, y: 108, s: 0.72, speed: 6.2 }
  ];

  const MOTES = Array.from({ length: 16 }, (_, i) => ({
    x: 165 + ((i * 39) % 310),
    y: 175 + ((i * 31) % 220),
    r: 1.1 + (i % 3) * 0.55,
    phase: i * 1.17
  }));

  const PEBBLES = Array.from({ length: 34 }, (_, i) => ({
    x: 120 + ((i * 29 + (i % 3) * 11) % 400),
    y: 446 + ((i * 17) % 36),
    rx: 8 + (i % 5) * 3.2,
    ry: 5 + (i % 3) * 2.1,
    rot: ((i * 23) % 10 - 5) * 0.08,
    tone: ["#9a8f80", "#82786a", "#aba193", "#746a5e", "#b5aa99"][i % 5]
  }));

  const MOSS_TUFTS = Array.from({ length: 28 }, (_, i) => ({
    x: 135 + ((i * 37) % 370),
    h: 5 + (i % 4) * 2.5,
    lean: ((i % 5) - 2) * 1.6
  }));

  const OUTSIDE_RAIN = Array.from({ length: 48 }, (_, i) => ({
    x: (i * 53) % W,
    y: (i * 37) % 470,
    len: 12 + (i % 4) * 5,
    spd: 290 + (i % 5) * 35
  }));

  const OUTSIDE_SNOW = Array.from({ length: 38 }, (_, i) => ({
    x: (i * 61) % W,
    y: (i * 41) % 470,
    r: 1.5 + (i % 3) * 0.9,
    spd: 24 + (i % 4) * 10,
    phase: i * 0.9
  }));

  // Offscreen static cache for pebble + charcoal + soil layers (avoids 34 rotated ellipses every frame)
  let substrateCache = null;
  function getSubstrateCache() {
    if (substrateCache) return substrateCache;
    const off = document.createElement("canvas");
    off.width = W;
    off.height = H;
    const octx = off.getContext("2d");

    // 1. River pebble drainage layer
    octx.fillStyle = "#7a7165";
    octx.fillRect(90, 442, 460, 62);
    for (const pb of PEBBLES) {
      octx.save();
      octx.translate(pb.x, pb.y);
      octx.rotate(pb.rot);
      octx.fillStyle = pb.tone;
      octx.beginPath();
      octx.ellipse(0, 0, pb.rx, pb.ry, 0, 0, Math.PI * 2);
      octx.fill();
      octx.fillStyle = "rgba(255,255,255,0.14)";
      octx.beginPath();
      octx.ellipse(-pb.rx * 0.25, -pb.ry * 0.25, pb.rx * 0.4, pb.ry * 0.35, 0, 0, Math.PI * 2);
      octx.fill();
      octx.restore();
    }

    // 2. Thin activated charcoal layer
    octx.fillStyle = "#33312e";
    octx.fillRect(90, 434, 460, 10);

    // 3. Rich soil layer
    const soilGrad = octx.createLinearGradient(0, 408, 0, 440);
    soilGrad.addColorStop(0, "#5c4230");
    soilGrad.addColorStop(1, "#443022");
    octx.fillStyle = soilGrad;
    octx.fillRect(90, 410, 460, 26);

    substrateCache = off;
    return off;
  }

  // Offscreen spatial condensation fog canvas (allows real finger/mouse wiping!)
  let fogCanvas = null;
  let fogCtx = null;
  function ensureFogCanvas() {
    if (!fogCanvas) {
      fogCanvas = document.createElement("canvas");
      fogCanvas.width = W;
      fogCanvas.height = H;
      fogCtx = fogCanvas.getContext("2d");
    }
    return fogCtx;
  }

  function wipeFogAt(x, y, radius) {
    const fctx = ensureFogCanvas();
    fctx.save();
    fctx.globalCompositeOperation = "destination-out";
    const g = fctx.createRadialGradient(x, y, radius * 0.2, x, y, radius);
    g.addColorStop(0, "rgba(0,0,0,0.85)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    fctx.fillStyle = g;
    fctx.beginPath();
    fctx.arc(x, y, radius, 0, Math.PI * 2);
    fctx.fill();
    fctx.restore();
  }

  function updateFogLayer(humidity, dt) {
    const fctx = ensureFogCanvas();
    const targetFog = Math.max(0, Math.min(1, (humidity - 74) / 26));
    if (targetFog <= 0.01) {
      fctx.clearRect(0, 0, W, H);
      return 0;
    }
    // Gently rebuild condensation mist around the jar glass
    fctx.save();
    fctx.globalCompositeOperation = "source-over";
    const buildAlpha = Math.min(0.08, dt * 0.28 * targetFog);
    const fogGrad = fctx.createRadialGradient(320, 265, 55, 320, 295, 225);
    fogGrad.addColorStop(0, `rgba(235, 248, 255, ${(buildAlpha * 0.28).toFixed(4)})`);
    fogGrad.addColorStop(1, `rgba(225, 244, 255, ${(buildAlpha * 0.95).toFixed(4)})`);
    fctx.fillStyle = fogGrad;
    fctx.fillRect(90, 90, 460, 420);
    fctx.restore();
    return targetFog;
  }

  function mossYAt(x) {
    const dx = (x - 320) / 210;
    return 410 + Math.sin(dx * 2.6) * 6 + dx * dx * 10;
  }

  function traceJarPath(ctx, jarStyle) {
    ctx.beginPath();
    if (jarStyle === "mason") {
      const x = 148, y = 132, w = 344, h = 352, r = 54;
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    } else if (jarStyle === "wardian") {
      ctx.moveTo(235, 118);
      ctx.lineTo(405, 118);
      ctx.lineTo(518, 240);
      ctx.lineTo(482, 466);
      ctx.lineTo(320, 490);
      ctx.lineTo(158, 466);
      ctx.lineTo(122, 240);
      ctx.closePath();
    } else {
      ctx.ellipse(320, 304, 210, 184, 0, 0, Math.PI * 2);
    }
  }

  function drawSkyAndAtmosphere(ctx, state, sky, season, t, reducedMotion) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    if (sky === "dawn") {
      bgGrad.addColorStop(0, "#465f9e");
      bgGrad.addColorStop(0.55, "#b78da4");
      bgGrad.addColorStop(1, "#f7caa4");
    } else if (sky === "day") {
      bgGrad.addColorStop(0, "#a7d3dc");
      bgGrad.addColorStop(0.6, "#d4e8e2");
      bgGrad.addColorStop(1, "#edf5ea");
    } else if (sky === "dusk") {
      bgGrad.addColorStop(0, "#2f2e57");
      bgGrad.addColorStop(0.55, "#875372");
      bgGrad.addColorStop(1, "#e89c6f");
    } else {
      bgGrad.addColorStop(0, "#0b1326");
      bgGrad.addColorStop(0.65, "#152238");
      bgGrad.addColorStop(1, "#223047");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle window mullion silhouette in far background
    ctx.save();
    ctx.strokeStyle = sky === "night" ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.16)";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, 224);
    ctx.lineTo(W, 224);
    ctx.moveTo(96, 0);
    ctx.lineTo(96, 466);
    ctx.moveTo(544, 0);
    ctx.lineTo(544, 466);
    ctx.stroke();
    ctx.restore();

    // Sun or Moon
    if (sky === "night") {
      for (const s of STARS) {
        const tw = reducedMotion ? 0.7 : 0.38 + 0.55 * Math.sin(t * 0.0024 + s.phase);
        ctx.fillStyle = `rgba(241, 245, 249, ${tw.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.fillStyle = "rgba(254, 249, 195, 0.9)";
      ctx.shadowColor = "rgba(254, 240, 138, 0.45)";
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(542, 74, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#101b30";
      ctx.beginPath();
      ctx.arc(551, 68, 19, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const sunX = sky === "dawn" ? 110 : sky === "day" ? 515 : 130;
      const sunY = sky === "dawn" ? 150 : sky === "day" ? 76 : 168;
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 90);
      if (sky === "day") {
        sunGrad.addColorStop(0, "rgba(255, 252, 230, 0.92)");
        sunGrad.addColorStop(0.35, "rgba(255, 241, 184, 0.35)");
        sunGrad.addColorStop(1, "rgba(255, 241, 184, 0)");
      } else {
        sunGrad.addColorStop(0, "rgba(255, 214, 153, 0.88)");
        sunGrad.addColorStop(0.45, "rgba(255, 169, 118, 0.3)");
        sunGrad.addColorStop(1, "rgba(255, 169, 118, 0)");
      }
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 90, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft drifting clouds
    const cloudAlpha = sky === "night" ? 0.08 : sky === "day" ? 0.42 : 0.24;
    ctx.fillStyle = `rgba(255, 255, 255, ${cloudAlpha})`;
    for (const c of CLOUDS) {
      const cx = reducedMotion ? c.x : ((c.x + (t * 0.001 * c.speed)) % (W + 140)) - 70;
      const s = c.s;
      ctx.beginPath();
      ctx.arc(cx, c.y, 18 * s, 0, Math.PI * 2);
      ctx.arc(cx + 18 * s, c.y - 6 * s, 22 * s, 0, Math.PI * 2);
      ctx.arc(cx + 38 * s, c.y, 16 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sunlit window beam
    if (sky !== "night" && state.weather === "clear") {
      ctx.save();
      const beamGrad = ctx.createLinearGradient(540, 0, 180, 440);
      beamGrad.addColorStop(0, sky === "day" ? "rgba(255,253,235,0.20)" : "rgba(255,214,170,0.16)");
      beamGrad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(460, 0);
      ctx.lineTo(640, 0);
      ctx.lineTo(360, 470);
      ctx.lineTo(140, 470);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Outside weather
    if (state.weather === "rain") {
      ctx.save();
      ctx.strokeStyle = sky === "night" ? "rgba(186, 230, 253, 0.3)" : "rgba(255, 255, 255, 0.42)";
      ctx.lineWidth = 1.2;
      for (const r of OUTSIDE_RAIN) {
        const y = reducedMotion ? r.y : (r.y + t * 0.001 * r.spd) % 470;
        const x = (r.x - y * 0.14 + W) % W;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 3, y + r.len);
        ctx.stroke();
      }
      ctx.restore();
    } else if (state.weather === "snow") {
      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
      for (const f of OUTSIDE_SNOW) {
        const y = reducedMotion ? f.y : (f.y + t * 0.001 * f.spd) % 470;
        const x = (f.x + (reducedMotion ? 0 : Math.sin(t * 0.0015 + f.phase) * 18) + W) % W;
        ctx.beginPath();
        ctx.arc(x, y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (season === "spring") {
      ctx.save();
      ctx.fillStyle = sky === "night" ? "rgba(251, 207, 232, 0.45)" : "rgba(253, 186, 212, 0.75)";
      for (let i = 0; i < 18; i++) {
        const f = OUTSIDE_SNOW[i];
        const y = reducedMotion ? f.y : (f.y + t * 0.001 * (f.spd * 0.75)) % 460;
        const x = (f.x + (reducedMotion ? 0 : Math.sin(t * 0.0016 + f.phase) * 28 + t * 0.008)) % W;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 0.0012 + f.phase);
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.2, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else if (season === "autumn") {
      ctx.save();
      for (let i = 0; i < 16; i++) {
        const f = OUTSIDE_SNOW[i];
        const y = reducedMotion ? f.y : (f.y + t * 0.001 * (f.spd * 0.85)) % 460;
        const x = (f.x + (reducedMotion ? 0 : Math.sin(t * 0.0014 + f.phase) * 32 + t * 0.006)) % W;
        ctx.fillStyle = i % 2 === 0 ? "rgba(234, 88, 12, 0.65)" : "rgba(217, 119, 6, 0.65)";
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 0.0015 + f.phase);
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.8, 2.5, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else if (season === "summer" && (sky === "night" || sky === "dusk")) {
      ctx.save();
      for (let i = 0; i < 12; i++) {
        const f = OUTSIDE_SNOW[i];
        const glow = reducedMotion ? 0.6 : 0.25 + 0.6 * Math.abs(Math.sin(t * 0.002 + f.phase));
        const x = (f.x + (reducedMotion ? 0 : Math.sin(t * 0.0008 + f.phase) * 24) + W) % W;
        const y = 180 + ((f.y + (reducedMotion ? 0 : Math.cos(t * 0.001 + f.phase) * 18)) % 260);
        ctx.fillStyle = `rgba(253, 224, 71, ${glow.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Warm desk lamp beam
    if (state.lampOn) {
      const lg = ctx.createRadialGradient(320, 48, 12, 320, 280, 315);
      lg.addColorStop(0, "rgba(255, 232, 160, 0.5)");
      lg.addColorStop(0.55, "rgba(255, 214, 118, 0.16)");
      lg.addColorStop(1, "rgba(255, 214, 118, 0)");
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "#3f463d";
      ctx.beginPath();
      ctx.arc(320, 12, 46, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.ellipse(320, 12, 34, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawDesk(ctx, sky, lampOn) {
    const deskGrad = ctx.createLinearGradient(0, 464, 0, H);
    if (sky === "night") {
      deskGrad.addColorStop(0, "#6d5239");
      deskGrad.addColorStop(1, "#4a3726");
    } else {
      deskGrad.addColorStop(0, "#cda477");
      deskGrad.addColorStop(1, "#a97e52");
    }
    ctx.fillStyle = deskGrad;
    ctx.fillRect(0, 464, W, H - 464);

    // Subtle desk top edge bevel
    ctx.fillStyle = sky === "night" ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.28)";
    ctx.fillRect(0, 464, W, 2);

    // Subtle wood grain lines
    ctx.strokeStyle = sky === "night" ? "rgba(255,255,255,0.05)" : "rgba(92,58,28,0.1)";
    ctx.lineWidth = 1;
    for (let y = 478; y < H; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(210, y + 3, 420, y - 3, W, y + 1);
      ctx.stroke();
    }

    // Warm lamp pool on desk
    if (lampOn) {
      const deskGlow = ctx.createRadialGradient(320, 492, 40, 320, 492, 260);
      deskGlow.addColorStop(0, "rgba(255, 224, 130, 0.24)");
      deskGlow.addColorStop(1, "rgba(255, 224, 130, 0)");
      ctx.fillStyle = deskGlow;
      ctx.fillRect(0, 464, W, H - 464);
    }

    // Soft jar drop shadow
    ctx.fillStyle = sky === "night" ? "rgba(5, 10, 18, 0.45)" : "rgba(45, 34, 22, 0.2)";
    ctx.beginPath();
    ctx.ellipse(320, 490, 178, 17, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSubstrateAndDecor(ctx, state, sky, draggingDecor) {
    // Blit cached pebbles + charcoal + soil in one fast drawImage call!
    ctx.drawImage(getSubstrateCache(), 0, 0);

    // Lush undulating moss carpet
    const mossGrad = ctx.createLinearGradient(0, 392, 0, 434);
    const moistBoost = state.humidity > 70 ? "#4e8d44" : "#5e914d";
    mossGrad.addColorStop(0, moistBoost);
    mossGrad.addColorStop(1, "#3d6b35");
    ctx.fillStyle = mossGrad;
    ctx.beginPath();
    ctx.moveTo(90, 424);
    for (let x = 90; x <= 550; x += 20) {
      ctx.lineTo(x, mossYAt(x));
    }
    ctx.lineTo(550, 432);
    ctx.lineTo(90, 432);
    ctx.closePath();
    ctx.fill();

    // Tiny moss tufts
    ctx.strokeStyle = "#76b05c";
    ctx.lineWidth = 1.4;
    for (const tf of MOSS_TUFTS) {
      const y = mossYAt(tf.x);
      ctx.beginPath();
      ctx.moveTo(tf.x, y + 1);
      ctx.lineTo(tf.x + tf.lean, y - tf.h);
      ctx.stroke();
    }

    // Draggable Hardscape Decor
    const decor = state.decor || {};
    const pos = state.decorPos || { stone: 418, wood: 222, lantern: 324 };

    if (decor.wood) {
      const wx = pos.wood || 222;
      const wy = mossYAt(wx) + 4;
      ctx.save();
      if (draggingDecor === "wood") {
        ctx.shadowColor = "rgba(255,255,255,0.85)";
        ctx.shadowBlur = 12;
      }
      ctx.strokeStyle = "#6e4d34";
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(wx - 34, wy);
      ctx.quadraticCurveTo(wx, wy - 22, wx + 40, wy - 12);
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(wx + 4, wy - 16);
      ctx.lineTo(wx + 20, wy - 36);
      ctx.stroke();
      ctx.fillStyle = "#6aa354";
      ctx.beginPath();
      ctx.ellipse(wx - 6, wy - 18, 14, 4, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (decor.stone) {
      const sx = pos.stone || 418;
      const sy = mossYAt(sx) + 2;
      ctx.save();
      if (draggingDecor === "stone") {
        ctx.shadowColor = "rgba(255,255,255,0.85)";
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = "#7c857d";
      ctx.beginPath();
      ctx.ellipse(sx, sy - 8, 28, 16, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#95a196";
      ctx.beginPath();
      ctx.ellipse(sx - 6, sy - 13, 15, 7, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#5c9449";
      ctx.beginPath();
      ctx.ellipse(sx + 4, sy - 18, 12, 4, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (decor.lantern) {
      const lx = pos.lantern || 324;
      const ly = mossYAt(lx) + 2;
      ctx.save();
      if (draggingDecor === "lantern") {
        ctx.shadowColor = "rgba(255,255,255,0.85)";
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = "#9ca39c";
      ctx.fillRect(lx - 11, ly - 6, 22, 6);
      ctx.fillRect(lx - 5, ly - 22, 10, 16);
      const glowing = sky === "night" || sky === "dusk";
      ctx.fillStyle = "#828a82";
      ctx.fillRect(lx - 9, ly - 35, 18, 13);
      if (glowing) {
        ctx.shadowColor = "#fbbf24";
        ctx.shadowBlur = 16;
      }
      ctx.fillStyle = glowing ? "#fde68a" : "#d6dbd6";
      ctx.fillRect(lx - 5, ly - 32, 10, 7);
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#788078";
      ctx.beginPath();
      ctx.moveTo(lx - 16, ly - 35);
      ctx.lineTo(lx, ly - 47);
      ctx.lineTo(lx + 16, ly - 35);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPlant(ctx, p, t, reducedMotion, isSelected) {
    const sp = Terrarium.SPECIES[p.species] || Terrarium.SPECIES.fern;
    const baseY = mossYAt(p.x) + 2;
    const g = Math.max(0.12, p.growth);
    const h = 22 + g * 98;
    const rustle = p.rustle || 0;
    const sway = (reducedMotion ? 0 : Math.sin(t * 0.002 + p.swayPhase) * 5.5 * g) + Math.sin(t * 0.025) * rustle * 10;

    ctx.save();
    if (sp.glow) {
      ctx.shadowColor = sp.color;
      ctx.shadowBlur = 16;
    } else if (isSelected) {
      ctx.shadowColor = "rgba(255,255,255,0.85)";
      ctx.shadowBlur = 11;
    }

    if (p.base === "fern") {
      const fronds = g > 0.45 ? [-1, 1, 0] : [0];
      fronds.forEach((dir, idx) => {
        const fh = h * (idx === 2 || fronds.length === 1 ? 1 : 0.72);
        const fSway = sway + dir * (16 + g * 24);
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = idx === 2 || fronds.length === 1 ? 2.8 : 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, baseY);
        ctx.quadraticCurveTo(p.x + fSway * 0.45, baseY - fh * 0.55, p.x + fSway, baseY - fh);
        ctx.stroke();

        const pairs = Math.floor(4 + g * 6);
        for (let i = 1; i <= pairs; i++) {
          const frac = i / (pairs + 1);
          const lx = p.x + fSway * frac * (0.65 + 0.35 * frac);
          const ly = baseY - fh * frac;
          const lw = (1 - frac * 0.45) * (12 + g * 11) * (idx === 2 || fronds.length === 1 ? 1 : 0.75);
          ctx.fillStyle = i % 2 === 0 ? sp.color : sp.accent;
          ctx.beginPath();
          ctx.ellipse(lx - lw * 0.55, ly, lw * 0.58, 3.4, -0.42, 0, Math.PI * 2);
          ctx.ellipse(lx + lw * 0.55, ly, lw * 0.58, 3.4, 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    } else if (p.base === "mushroom") {
      const caps = [
        { ox: 0, scale: 1 },
        ...(g > 0.35 ? [{ ox: -16, scale: 0.62 }] : []),
        ...(g > 0.65 ? [{ ox: 15, scale: 0.52 }] : [])
      ];
      caps.forEach((c) => {
        const sh = h * 0.58 * c.scale;
        const capR = (11 + g * 13) * c.scale;
        const cx = p.x + c.ox;
        const tipX = cx + sway * 0.25 * c.scale;

        ctx.strokeStyle = "#f2e6cf";
        ctx.lineWidth = Math.max(3.5, 7 * c.scale);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx, baseY);
        ctx.quadraticCurveTo(cx + c.ox * 0.15, baseY - sh * 0.5, tipX, baseY - sh);
        ctx.stroke();

        ctx.fillStyle = "rgba(120, 90, 60, 0.35)";
        ctx.beginPath();
        ctx.ellipse(tipX, baseY - sh + 1, capR * 0.92, capR * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(tipX, baseY - sh + 1, capR, Math.PI, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = sp.accent;
        ctx.beginPath();
        ctx.arc(tipX - capR * 0.35, baseY - sh - capR * 0.38, 2.2 * c.scale, 0, Math.PI * 2);
        ctx.arc(tipX + capR * 0.25, baseY - sh - capR * 0.52, 1.8 * c.scale, 0, Math.PI * 2);
        ctx.arc(tipX + capR * 0.45, baseY - sh - capR * 0.2, 1.5 * c.scale, 0, Math.PI * 2);
        ctx.fill();

        if (sp.glow) {
          ctx.fillStyle = "#ecfdf5";
          ctx.beginPath();
          ctx.arc(tipX - capR * 0.72, baseY - sh + 4, 2.1 * c.scale, 0, Math.PI * 2);
          ctx.arc(tipX + capR * 0.68, baseY - sh + 5, 1.8 * c.scale, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    } else if (p.base === "succulent") {
      const r = 11 + g * 19;
      for (let a = 0; a < 9; a++) {
        const ang = -Math.PI + (a / 8) * Math.PI;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.ellipse(
          p.x + Math.cos(ang) * r * 0.72,
          baseY - 7 + Math.sin(ang) * r * 0.42,
          r * 0.52,
          r * 0.28,
          ang,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      for (let a = 0; a < 5; a++) {
        const ang = -Math.PI * 0.85 + (a / 4) * Math.PI * 0.7;
        ctx.fillStyle = sp.accent;
        ctx.beginPath();
        ctx.ellipse(
          p.x + Math.cos(ang) * r * 0.36,
          baseY - 11 + Math.sin(ang) * r * 0.24,
          r * 0.34,
          r * 0.2,
          ang,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    } else if (p.base === "bell") {
      const tipX = p.x + sway;
      const tipY = baseY - h;
      ctx.strokeStyle = "#4d7c4f";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.x, baseY);
      ctx.quadraticCurveTo(p.x + sway * 0.3, baseY - h * 0.65, tipX, tipY);
      ctx.stroke();

      ctx.fillStyle = "#5d945f";
      ctx.beginPath();
      ctx.ellipse(p.x + sway * 0.2 - 7, baseY - h * 0.34, 8, 3.2, -0.5, 0, Math.PI * 2);
      ctx.ellipse(p.x + sway * 0.28 + 7, baseY - h * 0.48, 7, 3, 0.5, 0, Math.PI * 2);
      ctx.fill();

      const bells = g > 0.55 ? [0, 1] : [0];
      bells.forEach((bIdx) => {
        const bx = bIdx === 0 ? tipX + 3 : p.x + sway * 0.7 - 9;
        const by = bIdx === 0 ? tipY + 2 : baseY - h * 0.76;
        const br = (5.5 + g * 5.5) * (bIdx === 0 ? 1 : 0.8);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.moveTo(bx, by - br * 0.4);
        ctx.quadraticCurveTo(bx - br, by + br * 0.3, bx - br * 0.85, by + br);
        ctx.lineTo(bx + br * 0.85, by + br);
        ctx.quadraticCurveTo(bx + br, by + br * 0.3, bx, by - br * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = sp.accent;
        ctx.beginPath();
        ctx.arc(bx, by + br * 0.95, 2.2, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (p.base === "clover") {
      const stems = [
        { ox: -12, sh: h * 0.45, four: sp.glow },
        { ox: 2, sh: h * 0.58, four: sp.glow },
        ...(g > 0.4 ? [{ ox: 14, sh: h * 0.4, four: false }] : [])
      ];
      stems.forEach((st) => {
        const sx = p.x + st.ox;
        const tx = sx + sway * 0.45;
        const ty = baseY - st.sh;
        ctx.strokeStyle = "#2f7d4f";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(sx, baseY);
        ctx.quadraticCurveTo(sx + sway * 0.2, baseY - st.sh * 0.5, tx, ty);
        ctx.stroke();

        const leafCount = st.four ? 4 : 3;
        const lr = 4.5 + g * 4.5;
        ctx.fillStyle = sp.color;
        for (let k = 0; k < leafCount; k++) {
          const ang = (k / leafCount) * Math.PI * 2 - Math.PI / 2;
          ctx.beginPath();
          ctx.arc(tx + Math.cos(ang) * lr * 0.75, ty + Math.sin(ang) * lr * 0.75, lr * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = sp.accent;
        ctx.beginPath();
        ctx.arc(tx, ty, 2.2, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (p.base === "pitcher") {
      const r = 8 + g * 11;
      for (let a = 0; a < 5; a++) {
        const ang = -Math.PI * 0.9 + (a / 4) * Math.PI * 0.8;
        ctx.fillStyle = "#76a856";
        ctx.beginPath();
        ctx.ellipse(p.x + Math.cos(ang) * r * 0.7, baseY - 4 + Math.sin(ang) * r * 0.3, r * 0.55, r * 0.25, ang, 0, Math.PI * 2);
        ctx.fill();
      }
      const tipX = p.x + sway * 0.7;
      const tipY = baseY - h * 0.82;
      ctx.strokeStyle = "#5b8f4c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, baseY - 5);
      ctx.quadraticCurveTo(p.x + sway * 0.3, baseY - h * 0.45, tipX, tipY);
      ctx.stroke();

      const pr = 4.5 + g * 5.5;
      ctx.fillStyle = sp.color;
      for (let k = 0; k < 5; k++) {
        const ang = (k / 5) * Math.PI * 2 + t * (reducedMotion ? 0 : 0.0004);
        ctx.beginPath();
        ctx.ellipse(tipX + Math.cos(ang) * pr * 0.68, tipY + Math.sin(ang) * pr * 0.68, pr * 0.6, pr * 0.38, ang, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = sp.accent;
      ctx.beginPath();
      ctx.arc(tipX, tipY, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle radiant shimmer dot when fully mature (100% bloom)
    if (g >= 0.98 && !reducedMotion) {
      const shimmer = 0.35 + 0.5 * Math.sin(t * 0.004 + p.swayPhase);
      ctx.fillStyle = sp.glow ? sp.accent : `rgba(255, 255, 255, ${shimmer.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x + sway * 0.7, baseY - h - 8 - Math.sin(t * 0.003 + p.swayPhase) * 4, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawVisitor(ctx, v, t, reducedMotion) {
    ctx.save();
    ctx.translate(v.x, v.y);
    const dir = v.vx >= 0 ? 1 : -1;

    if (v.kind === "firefly") {
      const pulse = reducedMotion ? 0.85 : 0.55 + 0.45 * Math.sin(t * 0.008 + v.phase);
      ctx.shadowColor = "#fde047";
      ctx.shadowBlur = 16 * pulse;
      ctx.fillStyle = `rgba(253, 224, 71, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.ellipse(-3 * dir, -1, 3.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (v.kind === "ladybug") {
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1f2937";
      ctx.beginPath();
      ctx.arc(4.5 * dir, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1f2937";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-5.2 * dir, 0);
      ctx.lineTo(3.5 * dir, 0);
      ctx.stroke();
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.arc(-1.5 * dir, -2.2, 1.1, 0, Math.PI * 2);
      ctx.arc(-1.5 * dir, 2.2, 1.1, 0, Math.PI * 2);
      ctx.arc(1.2 * dir, -1.8, 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (v.kind === "snail") {
      ctx.fillStyle = "rgba(241, 245, 249, 0.88)";
      ctx.beginPath();
      ctx.ellipse(0, 3, 8.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(226, 232, 240, 0.9)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(6 * dir, 1.5);
      ctx.lineTo(8.5 * dir, -2.5);
      ctx.moveTo(5 * dir, 1.5);
      ctx.lineTo(6.5 * dir, -3);
      ctx.stroke();
      ctx.fillStyle = "rgba(203, 213, 225, 0.72)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-1.5 * dir, -1.5, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (v.kind === "butterfly" || v.kind === "moth") {
      const perched = v.perchTimer > 0;
      const flap = reducedMotion
        ? 0.75
        : perched
          ? 0.65 + 0.2 * Math.sin(t * 0.004 + v.phase)
          : 0.32 + 0.68 * Math.abs(Math.sin(t * 0.015 + v.phase));
      const isMoth = v.kind === "moth";
      if (isMoth) {
        ctx.shadowColor = "#ddd6fe";
        ctx.shadowBlur = 10;
      }
      ctx.fillStyle = isMoth ? "#c4b5fd" : "#3b82f6";
      ctx.beginPath();
      ctx.ellipse(-5 * flap, -3, 7 * flap, 4.5, -0.35, 0, Math.PI * 2);
      ctx.ellipse(5 * flap, -3, 7 * flap, 4.5, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isMoth ? "#ede9fe" : "#93c5fd";
      ctx.beginPath();
      ctx.ellipse(-4 * flap, 3, 5 * flap, 3.2, 0.3, 0, Math.PI * 2);
      ctx.ellipse(4 * flap, 3, 5 * flap, 3.2, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(-1, -4.5, 2, 9);
    } else if (v.kind === "frog") {
      ctx.fillStyle = "#4ade80";
      ctx.beginPath();
      ctx.ellipse(0, 1, 7.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#bbf7d0";
      ctx.beginPath();
      ctx.ellipse(0, 3, 4.5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#22c55e";
      ctx.beginPath();
      ctx.arc(-3.2, -4.2, 2.5, 0, Math.PI * 2);
      ctx.arc(3.2, -4.2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(-3.2, -4.2, 1.1, 0, Math.PI * 2);
      ctx.arc(3.2, -4.2, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawLidAndGlassRim(ctx, state) {
    const style = state.jarStyle || "globe";

    ctx.save();
    traceJarPath(ctx, style);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.strokeStyle = "rgba(25, 40, 28, 0.14)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Specular glass shine
    ctx.strokeStyle = "rgba(255, 255, 255, 0.34)";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    if (style === "mason") {
      ctx.moveTo(172, 195);
      ctx.lineTo(172, 330);
    } else if (style === "wardian") {
      ctx.moveTo(222, 148);
      ctx.lineTo(154, 240);
    } else {
      ctx.arc(320, 304, 184, -2.52, -1.92);
    }
    ctx.stroke();

    // Cork lid
    const lidY = state.lidOpen ? 72 : 94;
    const lidTilt = state.lidOpen ? -0.07 : 0;
    ctx.save();
    ctx.translate(320, lidY + 15);
    ctx.rotate(lidTilt);
    const corkGrad = ctx.createLinearGradient(-72, -15, 72, 15);
    corkGrad.addColorStop(0, "#c29263");
    corkGrad.addColorStop(0.5, "#b38152");
    corkGrad.addColorStop(1, "#9a6c40");
    ctx.fillStyle = corkGrad;
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(-72, -15, 144, 30, 8);
    } else {
      ctx.rect(-72, -15, 144, 30);
    }
    ctx.fill();
    ctx.strokeStyle = "#7c5432";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = "rgba(92, 58, 28, 0.28)";
    for (let i = -54; i <= 54; i += 18) {
      ctx.fillRect(i, -6 + ((i * 7) % 10), 4, 2);
    }
    ctx.strokeStyle = "#dfd2bc";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-72, 2);
    ctx.lineTo(72, 2);
    ctx.stroke();
    ctx.restore();

    if (state.lidOpen) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(286, 114);
      ctx.quadraticCurveTo(280, 100, 290, 88);
      ctx.moveTo(354, 114);
      ctx.quadraticCurveTo(360, 100, 350, 88);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  function render(ctx, runtime) {
    const {
      state,
      sky,
      season,
      t,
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
    } = runtime;

    drawSkyAndAtmosphere(ctx, state, sky, season, t, reducedMotion);
    drawDesk(ctx, sky, state.lampOn);

    // Inside glass jar (clipped)
    ctx.save();
    traceJarPath(ctx, state.jarStyle || "globe");
    ctx.clip();

    ctx.fillStyle = sky === "night" ? "rgba(210, 235, 255, 0.09)" : "rgba(255, 255, 255, 0.16)";
    ctx.fillRect(90, 90, 460, 420);

    drawSubstrateAndDecor(ctx, state, sky, draggingDecor);

    // Blessed Dew Elixir aura on moss bed
    if (state.blessed) {
      const pulse = reducedMotion ? 0.22 : 0.14 + 0.1 * Math.sin(t * 0.004);
      const auraGrad = ctx.createRadialGradient(320, 408, 20, 320, 400, 195);
      auraGrad.addColorStop(0, `rgba(167, 243, 208, ${(pulse * 1.4).toFixed(3)})`);
      auraGrad.addColorStop(1, "rgba(167, 243, 208, 0)");
      ctx.fillStyle = auraGrad;
      ctx.fillRect(100, 320, 440, 130);
    }

    // Floating dust/pollen motes
    for (const m of MOTES) {
      const mx = m.x + (reducedMotion ? 0 : Math.sin(t * 0.0009 + m.phase) * 12);
      const my = m.y + (reducedMotion ? 0 : Math.cos(t * 0.0011 + m.phase) * 8);
      ctx.fillStyle = state.lampOn ? "rgba(255, 244, 196, 0.36)" : "rgba(255, 255, 255, 0.22)";
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Plants
    for (const p of state.plants) {
      drawPlant(ctx, p, t, reducedMotion, p.id === selectedPlantId);
    }

    // Visitors
    for (const v of visitors) {
      drawVisitor(ctx, v, t, reducedMotion);
    }

    // Sparkle / pollen burst particles
    for (const pt of particles) {
      ctx.fillStyle = pt.color.replace("ALPHA", Math.max(0, pt.alpha).toFixed(2));
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Animated mist spray cloud cone
    if (mistSprayTimer > 0) {
      const a = Math.min(1, mistSprayTimer * 1.4);
      const sprayGrad = ctx.createRadialGradient(260, 150, 10, 320, 270, 210);
      sprayGrad.addColorStop(0, `rgba(235, 250, 255, ${(a * 0.42).toFixed(3)})`);
      sprayGrad.addColorStop(1, "rgba(235, 250, 255, 0)");
      ctx.fillStyle = sprayGrad;
      ctx.fillRect(100, 100, 440, 380);
    }

    // Spatial wipeable condensation fog layer
    const fogStrength = updateFogLayer(state.humidity, dt || 0.016);
    if (fogStrength > 0.01 && fogCanvas) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, fogStrength);
      ctx.drawImage(fogCanvas, 0, 0);
      ctx.restore();
    }

    // Water droplets sliding down glass
    for (const d of droplets) {
      ctx.fillStyle = `rgba(225, 246, 255, ${Math.max(0, d.alpha).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${(Math.max(0, d.alpha) * 0.7).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.3, d.r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glass tap ripples
    for (const rp of ripples) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${Math.max(0, rp.alpha).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Planting target preview cursor
    if (pendingSeed && hoverPos && hoverPos.x >= 165 && hoverPos.x <= 475) {
      const py = mossYAt(hoverPos.x);
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(hoverPos.x, py - 4, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(255, 255, 255, 0.32)";
      ctx.beginPath();
      ctx.arc(hoverPos.x, py - 4, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();

    drawLidAndGlassRim(ctx, state);
  }

  function exportPostcardDataURL(sourceCanvas, metaText) {
    const out = document.createElement("canvas");
    out.width = sourceCanvas.width;
    out.height = sourceCanvas.height;
    const octx = out.getContext("2d");
    octx.drawImage(sourceCanvas, 0, 0);

    // Subtle collectible postcard corner stamp
    const scale = out.width / W;
    octx.save();
    octx.scale(scale, scale);
    octx.fillStyle = "rgba(20, 28, 22, 0.56)";
    if (typeof octx.roundRect === "function") {
      octx.beginPath();
      octx.roundRect(W - 224, H - 36, 210, 24, 12);
      octx.fill();
    } else {
      octx.fillRect(W - 224, H - 36, 210, 24);
    }
    octx.fillStyle = "rgba(248, 250, 246, 0.92)";
    octx.font = '600 11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    octx.textAlign = "right";
    octx.fillText(metaText, W - 24, H - 20);
    octx.restore();

    return out.toDataURL("image/png");
  }

  Terrarium.Renderer = {
    render,
    mossYAt,
    wipeFogAt,
    exportPostcardDataURL
  };
})(window);
