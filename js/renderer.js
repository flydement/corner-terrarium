(function (global) {
  "use strict";

  const Terrarium = (global.Terrarium = global.Terrarium || {});
  const W = Terrarium.W;
  const H = Terrarium.H;

  const STARS = Array.from({ length: 42 }, (_, i) => ({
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

  // Deterministic river pebbles for bottom substrate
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

  function mossYAt(x) {
    // Undulating moss horizon inside the jar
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
      // Geometric faceted glass terrarium
      ctx.moveTo(235, 118);
      ctx.lineTo(405, 118);
      ctx.lineTo(518, 240);
      ctx.lineTo(482, 466);
      ctx.lineTo(320, 490);
      ctx.lineTo(158, 466);
      ctx.lineTo(122, 240);
      ctx.closePath();
    } else {
      // Classic globe jar
      ctx.ellipse(320, 304, 210, 184, 0, 0, Math.PI * 2);
    }
  }

  function drawSkyAndAtmosphere(ctx, state, sky, t, reducedMotion) {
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

    // Sun or Moon
    if (sky === "night") {
      // Stars
      for (const s of STARS) {
        const tw = reducedMotion ? 0.7 : 0.38 + 0.55 * Math.sin(t * 0.0024 + s.phase);
        ctx.fillStyle = `rgba(241, 245, 249, ${tw.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Crescent moon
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
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 88);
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
      ctx.arc(sunX, sunY, 88, 0, Math.PI * 2);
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

    // Subtle sunlit window beam during daytime/dawn/dusk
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

    // Outside weather (rain or snow behind the jar)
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
    }

    // Warm desk lamp beam & subtle shade silhouette
    if (state.lampOn) {
      const lg = ctx.createRadialGradient(320, 48, 12, 320, 280, 310);
      lg.addColorStop(0, "rgba(255, 232, 160, 0.5)");
      lg.addColorStop(0.55, "rgba(255, 214, 118, 0.16)");
      lg.addColorStop(1, "rgba(255, 214, 118, 0)");
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, W, H);

      // Minimal overhead lamp dome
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

  function drawDesk(ctx, sky) {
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

    // Subtle wood grain lines
    ctx.strokeStyle = sky === "night" ? "rgba(255,255,255,0.05)" : "rgba(92,58,28,0.1)";
    ctx.lineWidth = 1;
    for (let y = 476; y < H; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(210, y + 3, 420, y - 3, W, y + 1);
      ctx.stroke();
    }

    // Soft jar drop shadow
    ctx.fillStyle = sky === "night" ? "rgba(5, 10, 18, 0.42)" : "rgba(45, 34, 22, 0.2)";
    ctx.beginPath();
    ctx.ellipse(320, 490, 178, 17, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSubstrateAndDecor(ctx, state, sky) {
    // 1. River pebble drainage layer
    ctx.fillStyle = "#7a7165";
    ctx.fillRect(90, 442, 460, 62);
    for (const pb of PEBBLES) {
      ctx.save();
      ctx.translate(pb.x, pb.y);
      ctx.rotate(pb.rot);
      ctx.fillStyle = pb.tone;
      ctx.beginPath();
      ctx.ellipse(0, 0, pb.rx, pb.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.beginPath();
      ctx.ellipse(-pb.rx * 0.25, -pb.ry * 0.25, pb.rx * 0.4, pb.ry * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Thin activated charcoal layer
    ctx.fillStyle = "#33312e";
    ctx.fillRect(90, 434, 460, 10);

    // 3. Rich soil layer
    const soilGrad = ctx.createLinearGradient(0, 408, 0, 440);
    soilGrad.addColorStop(0, "#5c4230");
    soilGrad.addColorStop(1, "#443022");
    ctx.fillStyle = soilGrad;
    ctx.fillRect(90, 410, 460, 26);

    // 4. Lush undulating moss carpet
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

    // 5. Hardscape Decor
    const decor = state.decor || {};
    if (decor.wood) {
      // Miniature driftwood branch on left-center
      ctx.save();
      ctx.strokeStyle = "#6e4d34";
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(188, mossYAt(188) + 4);
      ctx.quadraticCurveTo(222, mossYAt(222) - 20, 262, mossYAt(262) - 10);
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(226, mossYAt(226) - 14);
      ctx.lineTo(242, mossYAt(242) - 34);
      ctx.stroke();
      // Moss cap on wood
      ctx.fillStyle = "#6aa354";
      ctx.beginPath();
      ctx.ellipse(216, mossYAt(216) - 16, 14, 4, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (decor.stone) {
      // Mossy river stone on right-center
      const sx = 418;
      const sy = mossYAt(sx) + 2;
      ctx.save();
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
      // Miniature Japanese stone lantern (glows warmly at night or dusk!)
      const lx = 324;
      const ly = mossYAt(lx) + 2;
      ctx.save();
      // Pedestal
      ctx.fillStyle = "#9ca39c";
      ctx.fillRect(lx - 11, ly - 6, 22, 6);
      ctx.fillRect(lx - 5, ly - 22, 10, 16);
      // Firebox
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
      // Roof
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
      ctx.shadowColor = "rgba(255,255,255,0.8)";
      ctx.shadowBlur = 10;
    }

    if (p.base === "fern") {
      // Twin arching fronds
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

        // Curved stem
        ctx.strokeStyle = "#f2e6cf";
        ctx.lineWidth = Math.max(3.5, 7 * c.scale);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx, baseY);
        ctx.quadraticCurveTo(cx + c.ox * 0.15, baseY - sh * 0.5, tipX, baseY - sh);
        ctx.stroke();

        // Cap underside
        ctx.fillStyle = "rgba(120, 90, 60, 0.35)";
        ctx.beginPath();
        ctx.ellipse(tipX, baseY - sh + 1, capR * 0.92, capR * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();

        // Cap dome
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(tipX, baseY - sh + 1, capR, Math.PI, 0);
        ctx.closePath();
        ctx.fill();

        // Cap speckles
        ctx.fillStyle = sp.accent;
        ctx.beginPath();
        ctx.arc(tipX - capR * 0.35, baseY - sh - capR * 0.38, 2.2 * c.scale, 0, Math.PI * 2);
        ctx.arc(tipX + capR * 0.25, baseY - sh - capR * 0.52, 1.8 * c.scale, 0, Math.PI * 2);
        ctx.arc(tipX + capR * 0.45, baseY - sh - capR * 0.2, 1.5 * c.scale, 0, Math.PI * 2);
        ctx.fill();

        // Dewdrop beads on rare dew_mushroom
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
      // Outer rosette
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
      // Inner translucent rosette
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

      // Small stem leaves
      ctx.fillStyle = "#5d945f";
      ctx.beginPath();
      ctx.ellipse(p.x + sway * 0.2 - 7, baseY - h * 0.34, 8, 3.2, -0.5, 0, Math.PI * 2);
      ctx.ellipse(p.x + sway * 0.28 + 7, baseY - h * 0.48, 7, 3, 0.5, 0, Math.PI * 2);
      ctx.fill();

      // Hanging bell blossoms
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
      // Base rosette + delicate upright flower stem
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

      // 5-petal blossom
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
      // Spots
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.arc(-1.5 * dir, -2.2, 1.1, 0, Math.PI * 2);
      ctx.arc(-1.5 * dir, 2.2, 1.1, 0, Math.PI * 2);
      ctx.arc(1.2 * dir, -1.8, 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (v.kind === "snail") {
      // Soft body
      ctx.fillStyle = "rgba(241, 245, 249, 0.88)";
      ctx.beginPath();
      ctx.ellipse(0, 3, 8.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      // Eyestalks
      ctx.strokeStyle = "rgba(226, 232, 240, 0.9)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(6 * dir, 1.5);
      ctx.lineTo(8.5 * dir, -2.5);
      ctx.moveTo(5 * dir, 1.5);
      ctx.lineTo(6.5 * dir, -3);
      ctx.stroke();
      // Translucent spiral shell
      ctx.fillStyle = "rgba(203, 213, 225, 0.72)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-1.5 * dir, -1.5, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (v.kind === "butterfly" || v.kind === "moth") {
      const flap = reducedMotion ? 0.75 : 0.32 + 0.68 * Math.abs(Math.sin(t * 0.015 + v.phase));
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
      // Tiny green tree frog sitting/hopping near moss
      ctx.fillStyle = "#4ade80";
      ctx.beginPath();
      ctx.ellipse(0, 1, 7.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#bbf7d0";
      ctx.beginPath();
      ctx.ellipse(0, 3, 4.5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cute protruding eyes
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

    // Outer glass rim
    ctx.save();
    traceJarPath(ctx, style);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Inner subtle dark bevel
    ctx.strokeStyle = "rgba(25, 40, 28, 0.14)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Specular glass shine highlight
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

    // Cork lid (lifts up & tilts slightly when lidOpen is true!)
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

    // Cork pores & twine band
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

    // Subtle open-lid airflow indicator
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
      t,
      reducedMotion,
      droplets,
      visitors,
      particles,
      selectedPlantId,
      pendingSeed,
      hoverPos
    } = runtime;

    drawSkyAndAtmosphere(ctx, state, sky, t, reducedMotion);
    drawDesk(ctx, sky);

    // Inside glass jar (clipped)
    ctx.save();
    traceJarPath(ctx, state.jarStyle || "globe");
    ctx.clip();

    // Subtle glass tint
    ctx.fillStyle = sky === "night" ? "rgba(210, 235, 255, 0.09)" : "rgba(255, 255, 255, 0.16)";
    ctx.fillRect(90, 90, 460, 420);

    drawSubstrateAndDecor(ctx, state, sky);

    // Floating dust/pollen motes
    for (const m of MOTES) {
      const mx = m.x + (reducedMotion ? 0 : Math.sin(t * 0.0009 + m.phase) * 12);
      const my = m.y + (reducedMotion ? 0 : Math.cos(t * 0.0011 + m.phase) * 8);
      ctx.fillStyle = state.lampOn ? "rgba(255, 244, 196, 0.36)" : "rgba(255, 255, 255, 0.22)";
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Plants (sorted slightly by x for consistent overlap)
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

    // High-humidity glass condensation fog (can be wiped by dragging!)
    const fogLevel = Math.max(0, Math.min(1, (state.humidity - 76) / 24)) * (1 - (runtime.wipeClear || 0));
    if (fogLevel > 0.03) {
      const fogGrad = ctx.createRadialGradient(320, 260, 60, 320, 290, 225);
      fogGrad.addColorStop(0, `rgba(235, 248, 255, ${(fogLevel * 0.08).toFixed(3)})`);
      fogGrad.addColorStop(1, `rgba(225, 244, 255, ${(fogLevel * 0.34).toFixed(3)})`);
      ctx.fillStyle = fogGrad;
      ctx.fillRect(90, 90, 460, 420);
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

  Terrarium.Renderer = {
    render,
    mossYAt
  };
})(window);
