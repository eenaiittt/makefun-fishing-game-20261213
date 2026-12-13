// The Lantern Pier — painting. One canvas, no images: sky, hills, water,
// pier, angler and every fish are drawn from paths each frame, tinted by
// the slice of day. The UI panels register their buttons on state.buttons
// so main.js can route clicks without knowing any layout.

import { BAITS, GEAR, SPECIES, VIEW, ZONES, quotaForDay } from "./config.js";
import { baitById, gearTier, logTotals } from "./engine.js";
import { clamp, lerp } from "./random.js";

const SKIES = {
  dawn:  { top: "#7fa8c9", mid: "#f2c99b", low: "#f7dfba", sun: "#ffd9a0", hill: "#5d7a72", hill2: "#47635c", water: "#3e7d8c", deep: "#26505e" },
  day:   { top: "#6fb6d9", mid: "#a8d8e8", low: "#e6f3ec", sun: "#fff3c4", hill: "#6d9a7d", hill2: "#4e7a63", water: "#2f8fa3", deep: "#1d5f73" },
  dusk:  { top: "#4a5a8a", mid: "#c97b6a", low: "#f2b880", sun: "#ffb37a", hill: "#4a5d5a", hill2: "#37473f", water: "#35657c", deep: "#1e4054" },
  night: { top: "#101c33", mid: "#1d2f4a", low: "#2c435f", sun: "#f4ecd8", hill: "#22343a", hill2: "#18262c", water: "#1d4356", deep: "#102a3a" },
};

export function skyFor(sliceId) {
  return SKIES[sliceId] ?? SKIES.day;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function label(ctx, text, x, y, { size = 16, color = "#fff", align = "left", weight = 600, font = "Georgia, serif" } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, state, time) {
  const { w, h, waterY } = VIEW;
  const sky = skyFor(state.slice.id);
  const grad = ctx.createLinearGradient(0, 0, 0, waterY);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.55, sky.mid);
  grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, waterY + 2);

  drawSunMoon(ctx, state, sky, time);
  drawClouds(ctx, state, sky);
  drawHills(ctx, sky, waterY);
  drawWater(ctx, state, sky, time);
  drawAmbientFish(ctx, state, time);
  drawPier(ctx, state, time);
  drawReeds(ctx, state, time);
  if (state.weather.id === "rain") drawRain(ctx, state, time);
  if (state.slice.id === "dusk" || state.slice.id === "night") drawFireflies(ctx, state, time);
}

function drawSunMoon(ctx, state, sky, time) {
  const frac = state.dayFraction;
  const x = lerp(180, 1120, frac);
  const arc = Math.sin(clamp(frac, 0, 1) * Math.PI);
  const y = state.slice.id === "night" ? 96 : 330 - arc * 240;
  const glow = ctx.createRadialGradient(x, y, 4, x, y, 130);
  glow.addColorStop(0, sky.sun + "cc");
  glow.addColorStop(1, sky.sun + "00");
  ctx.fillStyle = glow;
  ctx.fillRect(x - 140, y - 140, 280, 280);
  ctx.beginPath();
  ctx.arc(x, y, state.slice.id === "night" ? 26 : 34, 0, Math.PI * 2);
  ctx.fillStyle = sky.sun;
  ctx.fill();
  if (state.slice.id === "night") {
    ctx.beginPath();
    ctx.arc(x + 12, y - 6, 22, 0, Math.PI * 2);
    ctx.fillStyle = sky.top;
    ctx.fill();
    // stars, placed by a fixed hash so they do not twinkle-jump
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 90; i++) {
      const sx = (i * 173.3) % VIEW.w;
      const sy = (i * 97.7) % 300;
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(time * 0.8 + i));
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
}

function drawClouds(ctx, state, sky) {
  ctx.fillStyle = state.slice.id === "night" ? "#ffffff14" : "#ffffff55";
  for (const c of state.clouds) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 70 * c.s, 17 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + 42 * c.s, c.y + 4, 48 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x - 46 * c.s, c.y + 5, 44 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // distant birds, two arcs apiece
  ctx.strokeStyle = state.slice.id === "night" ? "#00000000" : "#2c435f99";
  ctx.lineWidth = 2;
  for (const b of state.birds) {
    const flap = Math.sin(b.t * 7) * 4;
    ctx.beginPath();
    ctx.moveTo(b.x - 9, b.y + flap);
    ctx.quadraticCurveTo(b.x - 3, b.y - 3, b.x, b.y);
    ctx.quadraticCurveTo(b.x + 3, b.y - 3, b.x + 9, b.y + flap);
    ctx.stroke();
  }
}

function drawHills(ctx, sky, waterY) {
  ctx.fillStyle = sky.hill;
  ctx.beginPath();
  ctx.moveTo(0, waterY);
  ctx.quadraticCurveTo(220, waterY - 150, 470, waterY - 92);
  ctx.quadraticCurveTo(720, waterY - 175, 980, waterY - 100);
  ctx.quadraticCurveTo(1140, waterY - 60, VIEW.w, waterY - 84);
  ctx.lineTo(VIEW.w, waterY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = sky.hill2;
  ctx.beginPath();
  ctx.moveTo(0, waterY);
  ctx.quadraticCurveTo(340, waterY - 84, 640, waterY - 46);
  ctx.quadraticCurveTo(940, waterY - 96, VIEW.w, waterY - 40);
  ctx.lineTo(VIEW.w, waterY);
  ctx.closePath();
  ctx.fill();
  // pine silhouettes along the near ridge
  ctx.fillStyle = sky.hill2;
  for (let i = 0; i < 26; i++) {
    const x = 30 + i * 50 + ((i * 37) % 23);
    const base = waterY - 34 - Math.sin(i * 1.7) * 16;
    const tall = 26 + ((i * 53) % 22);
    ctx.beginPath();
    ctx.moveTo(x, base - tall);
    ctx.lineTo(x - 9, base);
    ctx.lineTo(x + 9, base);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWater(ctx, state, sky, time) {
  const { w, h, waterY } = VIEW;
  const grad = ctx.createLinearGradient(0, waterY, 0, h);
  grad.addColorStop(0, sky.water);
  grad.addColorStop(1, sky.deep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, waterY, w, h - waterY);
  // sun glitter path
  const sunX = lerp(180, 1120, state.dayFraction);
  ctx.fillStyle = sky.sun;
  for (let i = 0; i < 46; i++) {
    const yy = waterY + 8 + i * 6;
    const spread = 26 + i * 3.2;
    const xx = sunX + Math.sin(i * 12.9 + time * 1.7) * spread;
    ctx.globalAlpha = Math.max(0, 0.34 - i * 0.007);
    ctx.fillRect(xx - 14 - i, yy, 28 + i * 2, 2.4);
  }
  ctx.globalAlpha = 1;
  // drifting wave strokes
  ctx.strokeStyle = "#ffffff2e";
  ctx.lineWidth = 2;
  for (let row = 0; row < 7; row++) {
    const yy = waterY + 26 + row * 36;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 32) {
      const y = yy + Math.sin(x * 0.02 + time * (1 + row * 0.16) + row * 2) * 3;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // zone markers: faint buoys naming the three waters
  for (const z of ZONES) {
    const x = (z.minX + z.maxX) / 2;
    ctx.globalAlpha = 0.5;
    label(ctx, z.name.toUpperCase(), x, VIEW.h - 18, { size: 12, color: "#dff2f2", align: "center", weight: 700 });
    ctx.globalAlpha = 1;
  }
  // ripples and splashes the game asked for
  for (const r of state.ripples) {
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,255,255,${clamp(r.alpha, 0, 1)})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  for (const p of state.particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawAmbientFish(ctx, state, time) {
  for (const f of state.shadows) {
    ctx.save();
    ctx.translate(f.x, f.y + Math.sin(time * 2 + f.phase) * 4);
    ctx.scale(f.dir * f.size, f.size);
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = "#0d2c3a";
    fishBodyPath(ctx, 46, 15);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// A fish silhouette centred on the origin, nose to the right.
export function fishBodyPath(ctx, len, height) {
  ctx.beginPath();
  ctx.moveTo(len / 2, 0);
  ctx.quadraticCurveTo(len * 0.18, -height, -len * 0.32, -height * 0.55);
  ctx.lineTo(-len / 2, -height * 0.95);
  ctx.lineTo(-len * 0.4, 0);
  ctx.lineTo(-len / 2, height * 0.95);
  ctx.lineTo(-len * 0.32, height * 0.55);
  ctx.quadraticCurveTo(len * 0.18, height, len / 2, 0);
  ctx.closePath();
}

// A full-colour fish with its species pattern, for the fight and the card.
export function drawFish(ctx, species, x, y, len, flip, time) {
  const height = len * 0.34;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);
  const wag = Math.sin(time * 9) * 0.06;
  ctx.rotate(wag);
  const [body, fin, belly] = species.colors;
  // tail and fins first, under the body
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.34, 0);
  ctx.lineTo(-len * 0.58, -height * 0.85);
  ctx.quadraticCurveTo(-len * 0.48, 0, -len * 0.58, height * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-len * 0.05, -height * 0.72);
  ctx.quadraticCurveTo(len * 0.12, -height * 1.35, len * 0.3, -height * 0.6);
  ctx.closePath();
  ctx.fill();
  // body
  const grad = ctx.createLinearGradient(0, -height, 0, height);
  grad.addColorStop(0, body);
  grad.addColorStop(0.72, body);
  grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  fishBodyPath(ctx, len, height);
  ctx.fill();
  ctx.save();
  fishBodyPath(ctx, len, height);
  ctx.clip();
  drawPattern(ctx, species, len, height, fin, belly);
  ctx.restore();
  // pectoral fin, gill, eye, mouth
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.globalAlpha = 0.75;
  ctx.ellipse(len * 0.1, height * 0.4, len * 0.07, height * 0.2, 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = fin;
  ctx.lineWidth = Math.max(1.6, len * 0.016);
  ctx.beginPath();
  ctx.arc(len * 0.24, 0, height * 0.72, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(len * 0.36, -height * 0.28, len * 0.028, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#14202a";
  ctx.beginPath(); ctx.arc(len * 0.37, -height * 0.28, len * 0.015, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#14202a88";
  ctx.beginPath();
  ctx.arc(len * 0.47, height * 0.12, len * 0.05, 0.4, 2.4);
  ctx.stroke();
  ctx.restore();
}

function drawPattern(ctx, species, len, height, fin, belly) {
  ctx.fillStyle = fin;
  ctx.strokeStyle = fin;
  switch (species.pattern) {
    case "bands":
      ctx.globalAlpha = 0.55;
      for (let i = 0; i < 4; i++) ctx.fillRect(-len * 0.3 + i * len * 0.17, -height, len * 0.07, height * 2);
      break;
    case "spots":
    case "speckle":
      ctx.globalAlpha = 0.6;
      for (let i = 0; i < 26; i++) {
        const px = -len * 0.36 + ((i * 61) % 80) / 100 * len * 0.85;
        const py = -height * 0.7 + ((i * 37) % 70) / 100 * height * 1.3;
        ctx.beginPath(); ctx.arc(px, py, len * 0.022, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case "stripe":
      ctx.globalAlpha = 0.75;
      ctx.fillRect(-len * 0.4, -height * 0.16, len * 0.86, height * 0.32);
      break;
    case "patch":
      ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.ellipse(-len * 0.08, -height * 0.2, len * 0.2, height * 0.62, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = belly;
      ctx.beginPath(); ctx.ellipse(len * 0.2, height * 0.25, len * 0.13, height * 0.45, -0.3, 0, Math.PI * 2); ctx.fill();
      break;
    case "scales":
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 1.6;
      for (let row = 0; row < 4; row++) {
        for (let i = 0; i < 7; i++) {
          ctx.beginPath();
          ctx.arc(-len * 0.32 + i * len * 0.11 + (row % 2) * 8, -height * 0.55 + row * height * 0.36, len * 0.055, 0, Math.PI);
          ctx.stroke();
        }
      }
      break;
    case "ridge":
      ctx.globalAlpha = 0.85;
      for (let i = 0; i < 6; i++) {
        const px = -len * 0.3 + i * len * 0.13;
        ctx.beginPath();
        ctx.moveTo(px, -height * 0.62);
        ctx.lineTo(px + len * 0.05, -height * 0.95);
        ctx.lineTo(px + len * 0.1, -height * 0.62);
        ctx.closePath(); ctx.fill();
      }
      break;
    case "glow":
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = belly;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(-len * 0.3 + i * len * 0.16, height * 0.3, len * 0.03, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    default:
      break;
  }
  ctx.globalAlpha = 1;
}

function drawPier(ctx, state, time) {
  const { waterY, pierEndX } = VIEW;
  const deckY = waterY - 46;
  // posts into the water, with reflections
  ctx.fillStyle = "#4c3826";
  for (const x of [36, 130, 224, 300]) {
    ctx.fillRect(x, deckY, 15, 128);
    ctx.globalAlpha = 0.25;
    ctx.fillRect(x + Math.sin(time * 2 + x) * 2, waterY + 30, 15, 60);
    ctx.globalAlpha = 1;
  }
  // deck planks
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = i % 2 ? "#7a5a38" : "#86653f";
    ctx.fillRect(i * 38, deckY, 36, 14);
  }
  ctx.fillStyle = "#5d4429";
  ctx.fillRect(0, deckY + 14, pierEndX + 24, 8);
  // a bucket, a crate, and the lantern on its post
  ctx.fillStyle = "#3f6b7a";
  ctx.beginPath();
  ctx.moveTo(96, deckY - 26); ctx.lineTo(128, deckY - 26);
  ctx.lineTo(123, deckY); ctx.lineTo(101, deckY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#8a6a42";
  ctx.fillRect(24, deckY - 34, 42, 34);
  ctx.strokeStyle = "#6b4f2e";
  ctx.lineWidth = 3;
  ctx.strokeRect(24, deckY - 34, 42, 34);
  ctx.beginPath(); ctx.moveTo(24, deckY - 34); ctx.lineTo(66, deckY); ctx.stroke();
  drawLanternPost(ctx, state, time, deckY);
  drawAngler(ctx, state, time, deckY);
}

function drawLanternPost(ctx, state, time, deckY) {
  const x = 292;
  ctx.fillStyle = "#4c3826";
  ctx.fillRect(x, deckY - 118, 8, 118);
  ctx.fillRect(x - 4, deckY - 124, 34, 7);
  const lit = state.slice.id === "dusk" || state.slice.id === "night" || state.slice.id === "dawn";
  const lx = x + 24, ly = deckY - 100;
  if (lit) {
    const flicker = 0.9 + Math.sin(time * 11) * 0.05 + Math.sin(time * 23) * 0.04;
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 150 * flicker);
    glow.addColorStop(0, "rgba(255,214,140,0.55)");
    glow.addColorStop(1, "rgba(255,214,140,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 160, ly - 160, 320, 320);
    // light pool on the water
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = "#ffd68c";
    ctx.beginPath();
    ctx.ellipse(lx + 90, VIEW.waterY + 42, 150, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = "#2c2c34";
  ctx.lineWidth = 3;
  ctx.strokeRect(lx - 11, ly - 15, 22, 30);
  ctx.fillStyle = lit ? "#ffd68c" : "#c8d4d8";
  ctx.fillRect(lx - 8, ly - 12, 16, 24);
  ctx.fillStyle = "#2c2c34";
  ctx.beginPath();
  ctx.moveTo(lx - 14, ly - 15); ctx.lineTo(lx, ly - 26); ctx.lineTo(lx + 14, ly - 15);
  ctx.closePath(); ctx.fill();
}

function drawAngler(ctx, state, time, deckY) {
  const x = 238, feet = deckY;
  const lean = state.phase === "charging" ? -0.12 - state.charge * 0.1
    : state.phase === "fighting" ? 0.14 + Math.sin(time * 3) * 0.03
    : Math.sin(time * 1.4) * 0.015;
  ctx.save();
  ctx.translate(x, feet);
  // boots and legs
  ctx.fillStyle = "#3a3f4a";
  ctx.fillRect(-13, -52, 10, 50);
  ctx.fillRect(4, -52, 10, 50);
  ctx.fillStyle = "#2c2620";
  ctx.fillRect(-16, -6, 16, 6);
  ctx.fillRect(2, -6, 17, 6);
  ctx.rotate(lean);
  // coat
  ctx.fillStyle = "#b8573f";
  ctx.beginPath();
  ctx.moveTo(-17, -108);
  ctx.quadraticCurveTo(0, -118, 18, -106);
  ctx.lineTo(15, -48);
  ctx.lineTo(-14, -48);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#9c4630";
  ctx.fillRect(-15, -66, 31, 7);
  // scarf
  ctx.fillStyle = "#e8c87a";
  ctx.fillRect(-11, -114, 24, 9);
  ctx.fillRect(-14, -106, 8, 22 + Math.sin(time * 2.2) * 2);
  // head and hat
  ctx.fillStyle = "#e8b48c";
  ctx.beginPath(); ctx.arc(2, -128, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#5d6b4a";
  ctx.beginPath(); ctx.ellipse(2, -138, 24, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-12, -152, 28, 15);
  ctx.fillStyle = "#48543a";
  ctx.fillRect(-12, -142, 28, 5);
  // arms to the rod grip
  const grip = rodGrip(state);
  ctx.strokeStyle = "#b8573f";
  ctx.lineWidth = 11;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(8, -100);
  ctx.quadraticCurveTo(30, -92, grip.x - x, grip.y - feet);
  ctx.stroke();
  ctx.strokeStyle = "#a04c34";
  ctx.beginPath();
  ctx.moveTo(4, -96);
  ctx.quadraticCurveTo(22, -80, grip.x - x - 12, grip.y - feet + 10);
  ctx.stroke();
  ctx.fillStyle = "#e8b48c";
  ctx.beginPath(); ctx.arc(grip.x - x, grip.y - feet, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  drawRodAndLine(ctx, state, time);
}

// Where the hands hold the rod, and where the tip ends up, per phase.
export function rodGrip(state) {
  return { x: 278, y: VIEW.waterY - 46 - 88 };
}

export function rodTip(state, time) {
  const grip = rodGrip(state);
  const bend = state.phase === "fighting"
    ? clamp(state.fight.tension / 160, 0, 0.75)
    : state.phase === "charging" ? -state.charge * 0.35 : 0.06;
  const aim = state.phase === "aim" || state.phase === "charging"
    ? state.aimAngle : -0.62;
  const len = 215;
  const ang = aim + bend * 0.55 + Math.sin(time * 1.6) * 0.008;
  return { x: grip.x + Math.cos(ang) * len, y: grip.y + Math.sin(ang) * len, grip };
}

function drawRodAndLine(ctx, state, time) {
  const { x: tipX, y: tipY, grip } = rodTip(state, time);
  ctx.strokeStyle = "#6b4a2c";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(grip.x - 26, grip.y + 16);
  ctx.quadraticCurveTo((grip.x + tipX) / 2, (grip.y + tipY) / 2 - 14, tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = "#8a6238";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(grip.x, grip.y);
  ctx.quadraticCurveTo((grip.x + tipX) / 2, (grip.y + tipY) / 2 - 13, tipX, tipY);
  ctx.stroke();
  // reel
  ctx.fillStyle = "#c8a24a";
  ctx.beginPath(); ctx.arc(grip.x + 4, grip.y + 12, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#8a6a2a";
  ctx.beginPath(); ctx.arc(grip.x + 4, grip.y + 12, 3.4, 0, Math.PI * 2); ctx.fill();

  const target = lineTarget(state, time);
  if (!target) return;
  ctx.strokeStyle = "rgba(240,248,250,0.85)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  const sag = state.phase === "fighting" ? 4 : 26;
  ctx.quadraticCurveTo((tipX + target.x) / 2, Math.max(tipY, target.y) + sag, target.x, target.y);
  ctx.stroke();
}

function lineTarget(state, time) {
  if (state.phase === "flying" || state.phase === "waiting" || state.phase === "bite") {
    return { x: state.bobber.x, y: state.bobber.y };
  }
  if (state.phase === "fighting" && state.fightFishPos) return state.fightFishPos;
  if (state.phase === "aim" || state.phase === "charging") {
    const tip = rodTip(state, time);
    return { x: tip.x + 6, y: tip.y + 34 + Math.sin(time * 2.4) * 3 };
  }
  return null;
}

function drawReeds(ctx, state, time) {
  ctx.strokeStyle = "#3f6b4a";
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  const clumps = [356, 392, 640, 676, 1188, 1226];
  for (const baseX of clumps) {
    for (let i = 0; i < 6; i++) {
      const x = baseX + (i - 3) * 7;
      const tall = 54 + ((i * 29 + baseX) % 40);
      const sway = Math.sin(time * 1.3 + x * 0.05) * 5;
      ctx.beginPath();
      ctx.moveTo(x, VIEW.waterY + 16);
      ctx.quadraticCurveTo(x + sway * 0.4, VIEW.waterY - tall * 0.6, x + sway, VIEW.waterY - tall);
      ctx.stroke();
      if (i % 2 === 0) {
        ctx.fillStyle = "#6b4a2c";
        ctx.beginPath();
        ctx.ellipse(x + sway, VIEW.waterY - tall - 6, 4, 11, sway * 0.02, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // lily pads in the shallows
  ctx.fillStyle = "#4a7d52";
  for (const [x, y, r] of [[470, 486, 22], [540, 516, 16], [612, 478, 18], [1080, 500, 20]]) {
    ctx.beginPath();
    ctx.ellipse(x, y + Math.sin(time + x) * 2, r, r * 0.36, 0, 0.4, Math.PI * 2 - 0.4);
    ctx.fill();
  }
  ctx.fillStyle = "#f2b8c6";
  ctx.beginPath(); ctx.arc(540, 508 + Math.sin(time + 540) * 2, 6, 0, Math.PI * 2); ctx.fill();
}

function drawRain(ctx, state, time) {
  ctx.strokeStyle = "rgba(200,225,240,0.5)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 110; i++) {
    const x = ((i * 137.5 + time * 260) % (VIEW.w + 80)) - 40;
    const y = (i * 89.3 + time * 620) % VIEW.h;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 15);
  }
  ctx.stroke();
}

function drawFireflies(ctx, state, time) {
  for (const f of state.fireflies) {
    const x = f.x + Math.sin(time * f.speed + f.phase) * 26;
    const y = f.y + Math.cos(time * f.speed * 0.8 + f.phase) * 14;
    const a = 0.25 + 0.75 * Math.abs(Math.sin(time * 1.4 + f.phase * 3));
    ctx.globalAlpha = a * 0.35;
    ctx.fillStyle = "#ffe9a8";
    ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- foreground: bobber, the fight, and every panel ----------------------

export function drawForeground(ctx, state, time) {
  state.buttons = [];
  if (state.phase === "flying" || state.phase === "waiting" || state.phase === "bite") {
    drawBobber(ctx, state, time);
  }
  if (state.phase === "waiting") drawWaitingFish(ctx, state, time);
  if (state.phase === "fighting") drawFight(ctx, state, time);
  if (state.phase === "charging") drawCharge(ctx, state);
  if (state.phase === "aim" && !state.overlay) drawAimHint(ctx, state, time);
  drawHud(ctx, state, time);
  if (state.message && state.message.t > 0) drawMessage(ctx, state);
  if (state.phase === "title") drawTitle(ctx, state, time);
  if (state.phase === "caught" && state.catchCard) drawCatchCard(ctx, state, time);
  if (state.phase === "dayend") drawDayEnd(ctx, state);
  if (state.overlay === "shop") drawShop(ctx, state);
  if (state.overlay === "log") drawLog(ctx, state);
  if (state.overlay === "help") drawHelp(ctx, state);
  if (state.paused) {
    ctx.fillStyle = "rgba(10,18,26,0.45)";
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    label(ctx, "Paused — press P to keep fishing", VIEW.w / 2, VIEW.h / 2,
      { size: 30, align: "center", color: "#f7ecd2" });
  }
}

function drawBobber(ctx, state, time) {
  const b = state.bobber;
  const dip = state.phase === "bite" ? 9 : Math.sin(time * 3.2) * 2.4;
  const y = b.y + (state.phase === "flying" ? 0 : dip);
  if (state.phase !== "flying") {
    ctx.beginPath();
    ctx.ellipse(b.x, VIEW.waterY + 4, 26 + Math.sin(time * 3) * 5, 7, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = "#e8e2d2";
  ctx.beginPath(); ctx.arc(b.x, y, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#c93a2e";
  ctx.beginPath(); ctx.arc(b.x, y, 9, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(b.x - 1.6, y - 20, 3.2, 12);
  ctx.fillStyle = "#f2c94c";
  ctx.beginPath(); ctx.arc(b.x, y - 21, 3.6, 0, Math.PI * 2); ctx.fill();
  if (state.phase === "bite") {
    const pulse = 1 + Math.sin(time * 14) * 0.12;
    ctx.save();
    ctx.translate(b.x, y - 58);
    ctx.scale(pulse, pulse);
    label(ctx, "!", 0, 0, { size: 54, align: "center", color: "#ffd94a", weight: 900, font: "Arial, sans-serif" });
    ctx.restore();
    label(ctx, "CLICK / SPACE — HOOK IT!", b.x, y - 96,
      { size: 19, align: "center", color: "#ffffff", weight: 800, font: "Arial, sans-serif" });
  }
}

function drawWaitingFish(ctx, state, time) {
  // the curious shadow circling in on the bait, closer as the bite nears
  const near = clamp(1 - state.waitLeft / Math.max(0.1, state.waitTotal), 0, 1);
  const orbit = lerp(150, 26, near);
  const ang = time * (0.7 + near * 1.6);
  const x = state.bobber.x + Math.cos(ang) * orbit;
  const y = VIEW.waterY + 54 + Math.sin(ang) * 20 + near * 8;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(Math.cos(ang) > 0 ? -1 : 1, 1);
  ctx.globalAlpha = 0.4 + near * 0.3;
  ctx.fillStyle = "#0d2c3a";
  fishBodyPath(ctx, 58, 19);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawFight(ctx, state, time) {
  const fight = state.fight;
  const pos = state.fightFishPos;
  const species = fight.fish.species;
  const len = 74 + fight.fish.sizeT * 95;
  // splashes where the fish breaks the surface
  if (pos.y < VIEW.waterY + 26) {
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * (0.15 + i * 0.17);
      ctx.beginPath();
      ctx.moveTo(pos.x, VIEW.waterY + 2);
      ctx.lineTo(pos.x + Math.cos(a) * (26 + Math.sin(time * 9 + i) * 8),
        VIEW.waterY + 2 + Math.sin(a) * 30);
      ctx.stroke();
    }
  }
  drawFish(ctx, species, pos.x, pos.y, len, -1, time * (fight.surgeLeft > 0 ? 1.8 : 1));
  if (fight.telegraph > 0) {
    label(ctx, "IT'S TURNING — EASE OFF!", pos.x, pos.y - 86,
      { size: 20, align: "center", color: "#ffd94a", weight: 800, font: "Arial, sans-serif" });
  } else if (fight.surgeLeft > 0) {
    label(ctx, "SURGE!", pos.x, pos.y - 86,
      { size: 24, align: "center", color: "#ff8a6a", weight: 900, font: "Arial, sans-serif" });
  }
  drawFightMeters(ctx, state);
}

function drawFightMeters(ctx, state) {
  const fight = state.fight;
  const limit = gearTier(state.wallet.gear, "line").value;
  const x = 430, w = 520;
  panel(ctx, x - 18, 112, w + 36, 104, 0.82);
  label(ctx, `${fight.fish.species.name} — ${fight.distance.toFixed(1)} m out`,
    x + w / 2, 134, { size: 20, align: "center", color: "#f7ecd2" });
  // distance progress
  bar(ctx, x, 150, w, 13, 1 - fight.distance / fight.startDistance, "#7fc97f", "#22303a");
  label(ctx, "REEL IT IN", x, 144, { size: 11, color: "#bcd2da", weight: 700, font: "Arial, sans-serif" });
  // tension, with the safe band and the snap line marked
  const tFrac = clamp(fight.tension / (limit * 1.18), 0, 1);
  const danger = fight.tension > limit * 0.82;
  bar(ctx, x, 178, w, 17, tFrac, danger ? "#e2503a" : "#f2c94c", "#22303a");
  const snapX = x + w * (limit / (limit * 1.18));
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(snapX - 1.5, 174, 3, 25);
  label(ctx, "LINE TENSION — HOLD TO REEL, RELEASE BEFORE IT SNAPS", x, 172,
    { size: 11, color: "#bcd2da", weight: 700, font: "Arial, sans-serif" });
  if (fight.overTime > 0) {
    label(ctx, "THE LINE IS SCREAMING!", x + w / 2, 204,
      { size: 16, align: "center", color: "#ff8a6a", weight: 900, font: "Arial, sans-serif" });
  }
}

function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0.005) {
    ctx.fillStyle = fill;
    rr(ctx, x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2);
    ctx.fill();
  }
}

function panel(ctx, x, y, w, h, alpha = 0.9) {
  ctx.fillStyle = `rgba(18,30,40,${alpha})`;
  rr(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = "rgba(247,236,210,0.35)";
  ctx.lineWidth = 1.6;
  rr(ctx, x, y, w, h, 16);
  ctx.stroke();
}

function button(ctx, state, id, x, y, w, h, text, { disabled = false, accent = false, size = 16 } = {}) {
  const hover = !disabled && state.mouse.x >= x && state.mouse.x <= x + w
    && state.mouse.y >= y && state.mouse.y <= y + h;
  ctx.fillStyle = disabled ? "#33424e" : accent ? (hover ? "#d98a4a" : "#c97b3f") : (hover ? "#3d5a6b" : "#2c4353");
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(247,236,210,0.4)";
  ctx.lineWidth = 1.2;
  rr(ctx, x, y, w, h, 10);
  ctx.stroke();
  label(ctx, text, x + w / 2, y + h / 2 + 1,
    { size, align: "center", color: disabled ? "#8fa5b0" : "#f7ecd2", weight: 700, font: "Arial, sans-serif" });
  if (!disabled) state.buttons.push({ id, x, y, w, h });
}

function drawCharge(ctx, state) {
  const x = 470, w = 440;
  panel(ctx, x - 16, 556, w + 32, 74, 0.85);
  label(ctx, "CAST POWER — release to throw", x + w / 2, 576,
    { size: 15, align: "center", color: "#f7ecd2", weight: 700, font: "Arial, sans-serif" });
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, "#7fc97f");
  grad.addColorStop(0.55, "#f2c94c");
  grad.addColorStop(1, "#e2703a");
  ctx.fillStyle = "#22303a";
  rr(ctx, x, 592, w, 18, 9);
  ctx.fill();
  ctx.fillStyle = grad;
  rr(ctx, x, 592, Math.max(18, w * state.charge), 18, 9);
  ctx.fill();
  for (const z of ZONES) {
    const zx = x + w * ((z.minX + z.maxX) / 2 - 415) / 760;
    label(ctx, z.name, clamp(zx, x + 40, x + w - 40), 646,
      { size: 11, align: "center", color: "#bcd2da", font: "Arial, sans-serif" });
  }
}

function drawAimHint(ctx, state, time) {
  const pulse = 0.75 + Math.sin(time * 3) * 0.2;
  ctx.globalAlpha = pulse;
  label(ctx, "Hold CLICK or SPACE to charge your cast — further casts reach rarer water",
    VIEW.w / 2 + 120, 640, { size: 19, align: "center", color: "#ffffff" });
  ctx.globalAlpha = 1;
}

function drawHud(ctx, state, time) {
  if (state.phase === "title") return;
  const d = state.dayState;
  panel(ctx, 16, 14, 430, 86, 0.78);
  label(ctx, `Day ${d.day} · ${state.slice.name} · ${state.weather.name}`, 34, 38,
    { size: 20, color: "#f7ecd2" });
  // day progress with slice ticks
  bar(ctx, 34, 54, 394, 10, state.dayFraction, "#f2c94c", "#22303a");
  const mins = Math.floor(d.secondsLeft / 60);
  const secs = Math.floor(d.secondsLeft % 60);
  label(ctx, `${mins}:${String(secs).padStart(2, "0")} of light left`, 34, 82,
    { size: 14, color: "#bcd2da", font: "Arial, sans-serif" });
  label(ctx, `Quota ${d.earned}/${d.quota} coins`, 428, 82,
    { size: 14, align: "right", color: d.earned >= d.quota ? "#9fe08a" : "#f2c94c", font: "Arial, sans-serif", weight: 700 });

  panel(ctx, VIEW.w - 446, 14, 430, 86, 0.78);
  label(ctx, `🪙 ${state.wallet.coins} coins`, VIEW.w - 428, 38,
    { size: 20, color: "#ffd94a" });
  label(ctx, `Caught today: ${d.caught}   Streak: ${state.streak}🔥`, VIEW.w - 34, 38,
    { size: 16, align: "right", color: "#f7ecd2", font: "Arial, sans-serif" });
  const bait = baitById(state.baitId);
  const stock = bait.price === 0 ? "∞" : (state.wallet.bait[state.baitId] ?? 0);
  label(ctx, `Bait: ${bait.name} (${stock})  [1–5]`, VIEW.w - 428, 66,
    { size: 15, color: bait.color, font: "Arial, sans-serif" });
  label(ctx, `Earned today: ${d.earned} coins`, VIEW.w - 34, 66,
    { size: 15, align: "right", color: "#bcd2da", font: "Arial, sans-serif" });
  label(ctx, "[B] Shop   [L] Log   [H] Help   [M] Sound   [P] Pause", VIEW.w - 428, 88,
    { size: 12.5, color: "#8fa5b0", font: "Arial, sans-serif" });
}

function drawMessage(ctx, state) {
  const a = clamp(state.message.t, 0, 1);
  ctx.globalAlpha = a;
  panel(ctx, VIEW.w / 2 - 330, 196, 660, 52, 0.82);
  label(ctx, state.message.text, VIEW.w / 2, 223,
    { size: 21, align: "center", color: "#f7ecd2" });
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, state, time) {
  ctx.fillStyle = "rgba(10,20,30,0.34)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  label(ctx, "THE LANTERN PIER", VIEW.w / 2, 128,
    { size: 74, align: "center", color: "#f7ecd2", weight: 800 });
  label(ctx, "One pier, three waters, and whatever the dusk brings in.", VIEW.w / 2, 178,
    { size: 23, align: "center", color: "#ffe9b8" });
  const lines = [
    "Hold CLICK / SPACE to charge a cast, release to throw it.",
    "When the bobber dips and the ! appears, click fast to hook.",
    "Then hold to reel — but ease off when it surges, or the line snaps.",
    "Sell your catch, buy bait and gear at the shop [B], fill the log [L].",
    "Meet each day's coin quota before the light runs out.",
  ];
  lines.forEach((line, i) => {
    label(ctx, line, VIEW.w / 2, 248 + i * 34,
      { size: 20, align: "center", color: "#eaf2f2", font: "Arial, sans-serif" });
  });
  button(ctx, state, "start", VIEW.w / 2 - 150, 452, 300, 62, "CAST THE FIRST LINE", { accent: true, size: 20 });
  const totals = logTotals(state.log);
  if (totals.count > 0) {
    label(ctx, `Lifetime: ${totals.count} fish · ${totals.species}/${totals.ofSpecies} species · ${totals.value} coins of fish`,
      VIEW.w / 2, 552, { size: 17, align: "center", color: "#bcd2da", font: "Arial, sans-serif" });
  }
  label(ctx, "Keyboard & mouse · sound on for the splash · M mutes", VIEW.w / 2, 596,
    { size: 15, align: "center", color: "#9db8c4", font: "Arial, sans-serif" });
}

function drawCatchCard(ctx, state, time) {
  const { fish, grade } = state.catchCard;
  const s = fish.species;
  const x = VIEW.w / 2 - 300, y = 120, w = 600, h = 400;
  panel(ctx, x, y, w, h, 0.94);
  label(ctx, grade === "perfect" ? "PERFECT HOOK!" : "CAUGHT!", VIEW.w / 2, y + 44,
    { size: 34, align: "center", color: grade === "perfect" ? "#ffd94a" : "#f7ecd2", weight: 800 });
  drawFish(ctx, s, VIEW.w / 2, y + 172, 205 + fish.sizeT * 60, 1, time);
  if (fish.trophy) {
    label(ctx, "★ TROPHY SPECIMEN ★", VIEW.w / 2, y + 80,
      { size: 17, align: "center", color: "#ffb37a", weight: 800, font: "Arial, sans-serif" });
  }
  label(ctx, s.name, VIEW.w / 2, y + 258, { size: 34, align: "center", color: "#ffffff" });
  label(ctx, `${fish.kg.toFixed(2)} kg`, VIEW.w / 2 - 130, y + 300,
    { size: 24, align: "center", color: "#bcd2da", font: "Arial, sans-serif" });
  label(ctx, `+${fish.value} coins`, VIEW.w / 2 + 130, y + 300,
    { size: 26, align: "center", color: "#ffd94a", weight: 800, font: "Arial, sans-serif" });
  // the catch, counted
  const row = state.log[s.id];
  label(ctx, `Catch #${state.dayState.caught} today · ${s.name} ×${row ? row.count : 1} in the log · best ${row ? row.bestKg.toFixed(2) : fish.kg.toFixed(2)} kg`,
    VIEW.w / 2, y + 334, { size: 16, align: "center", color: "#9fe08a", font: "Arial, sans-serif" });
  label(ctx, s.blurb, VIEW.w / 2, y + 362,
    { size: 15.5, align: "center", color: "#c8d8de" });
  button(ctx, state, "keep-fishing", VIEW.w / 2 - 130, y + h + 18, 260, 54, "KEEP FISHING", { accent: true, size: 18 });
}

function drawDayEnd(ctx, state) {
  const d = state.dayState;
  const met = d.earned >= d.quota;
  ctx.fillStyle = "rgba(8,14,24,0.55)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = VIEW.w / 2 - 310, y = 110, w = 620, h = 430;
  panel(ctx, x, y, w, h, 0.95);
  label(ctx, `Day ${d.day} — the lantern goes out`, VIEW.w / 2, y + 48,
    { size: 34, align: "center", color: "#f7ecd2" });
  const rows = [
    ["Fish caught", `${d.caught}`],
    ["Fish lost", `${d.lost}`],
    ["Best catch", d.bestName ? `${d.bestName} · ${d.bestKg.toFixed(2)} kg` : "—"],
    ["Earned today", `${d.earned} coins`],
    ["Quota", `${d.quota} coins ${met ? "✓ met" : "— missed"}`],
    ["Quota bonus", met ? "+60 coins" : "—"],
    ["Purse", `${state.wallet.coins} coins`],
  ];
  rows.forEach(([k, v], i) => {
    label(ctx, k, x + 90, y + 112 + i * 38, { size: 20, color: "#bcd2da", font: "Arial, sans-serif" });
    label(ctx, v, x + w - 90, y + 112 + i * 38,
      { size: 20, align: "right", color: "#ffffff", weight: 700, font: "Arial, sans-serif" });
  });
  label(ctx, `Tomorrow's quota: ${quotaForDay(d.day + 1)} coins. The deep shelf pays best at dusk.`,
    VIEW.w / 2, y + h - 66, { size: 16, align: "center", color: "#ffe9b8" });
  button(ctx, state, "next-day", VIEW.w / 2 - 140, y + h + 18, 280, 56, `START DAY ${d.day + 1}`, { accent: true, size: 19 });
}

function drawShop(ctx, state) {
  ctx.fillStyle = "rgba(8,14,24,0.5)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = 190, y = 84, w = 900, h = 556;
  panel(ctx, x, y, w, h, 0.96);
  label(ctx, "The Pier Shop", x + 36, y + 42, { size: 32, color: "#f7ecd2" });
  label(ctx, `🪙 ${state.wallet.coins} coins · earned today ${state.dayState.earned} · quota ${state.dayState.quota}`,
    x + w - 36, y + 42, { size: 18, align: "right", color: "#ffd94a", font: "Arial, sans-serif" });
  label(ctx, "BAIT (packs of 5) — keys 1–5 choose what is on the hook", x + 36, y + 84,
    { size: 14, color: "#8fa5b0", weight: 700, font: "Arial, sans-serif" });
  BAITS.forEach((bait, i) => {
    const ry = y + 104 + i * 52;
    const owned = bait.price === 0 ? "∞" : (state.wallet.bait[bait.id] ?? 0);
    const selected = state.baitId === bait.id;
    ctx.fillStyle = selected ? "rgba(242,201,76,0.14)" : "rgba(255,255,255,0.04)";
    rr(ctx, x + 28, ry - 21, w - 56, 44, 10);
    ctx.fill();
    ctx.fillStyle = bait.color;
    ctx.beginPath(); ctx.arc(x + 56, ry + 1, 9, 0, Math.PI * 2); ctx.fill();
    label(ctx, `${i + 1}. ${bait.name}`, x + 78, ry - 6, { size: 18, color: "#ffffff", font: "Arial, sans-serif", weight: 700 });
    label(ctx, bait.blurb, x + 78, ry + 14, { size: 13.5, color: "#9db8c4", font: "Arial, sans-serif" });
    label(ctx, `have ${owned}`, x + w - 300, ry + 1, { size: 16, align: "right", color: "#bcd2da", font: "Arial, sans-serif" });
    if (bait.price > 0) {
      button(ctx, state, `buy-bait:${bait.id}`, x + w - 278, ry - 18, 118, 38,
        `Buy · ${bait.price}`, { disabled: state.wallet.coins < bait.price, size: 15 });
    }
    button(ctx, state, `use-bait:${bait.id}`, x + w - 148, ry - 18, 118, 38,
      selected ? "On hook ✓" : "Use", { disabled: selected || (bait.price > 0 && (state.wallet.bait[bait.id] ?? 0) <= 0), size: 15 });
  });
  const gy = y + 104 + BAITS.length * 52 + 14;
  label(ctx, "GEAR", x + 36, gy, { size: 14, color: "#8fa5b0", weight: 700, font: "Arial, sans-serif" });
  GEAR.forEach((track, i) => {
    const gx = x + 28 + i * ((w - 56) / 3);
    const gw = (w - 56) / 3 - 12;
    const tier = state.wallet.gear[track.id] ?? 0;
    const next = track.tiers[tier + 1];
    ctx.fillStyle = "rgba(255,255,255,0.04)";
    rr(ctx, gx, gy + 16, gw, 104, 10);
    ctx.fill();
    label(ctx, `${track.name}: ${track.tiers[tier].name}`, gx + 14, gy + 38,
      { size: 16.5, color: "#ffffff", font: "Arial, sans-serif", weight: 700 });
    label(ctx, track.blurb, gx + 14, gy + 60, { size: 12.5, color: "#9db8c4", font: "Arial, sans-serif" });
    if (next) {
      button(ctx, state, `buy-gear:${track.id}`, gx + 14, gy + 76, gw - 28, 36,
        `${next.name} · ${next.price}`, { disabled: state.wallet.coins < next.price, size: 14 });
    } else {
      label(ctx, "Best in the shop ✓", gx + 14, gy + 94, { size: 15, color: "#9fe08a", font: "Arial, sans-serif" });
    }
  });
  button(ctx, state, "close-overlay", x + w - 190, y + h - 58, 154, 42, "Back [B]", { accent: true });
}

function drawLog(ctx, state) {
  ctx.fillStyle = "rgba(8,14,24,0.5)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = 230, y = 84, w = 820, h = 552;
  panel(ctx, x, y, w, h, 0.96);
  const totals = logTotals(state.log);
  label(ctx, "The Catch Log", x + 36, y + 42, { size: 32, color: "#f7ecd2" });
  label(ctx, `${totals.species}/${totals.ofSpecies} species · ${totals.count} fish · ${totals.value} coins of fish, all time`,
    x + w - 36, y + 42, { size: 16.5, align: "right", color: "#ffd94a", font: "Arial, sans-serif" });
  SPECIES.forEach((s, i) => {
    const col = i < 6 ? 0 : 1;
    const row = i % 6;
    const cx = x + 36 + col * (w / 2 - 18);
    const cy = y + 104 + row * 64;
    const entry = state.log[s.id];
    ctx.fillStyle = "rgba(255,255,255,0.04)";
    rr(ctx, cx, cy - 26, w / 2 - 54, 56, 10);
    ctx.fill();
    if (entry) {
      drawFish(ctx, s, cx + 52, cy + 2, 76, 1, 0);
      label(ctx, s.name, cx + 104, cy - 9, { size: 17, color: "#ffffff", font: "Arial, sans-serif", weight: 700 });
      label(ctx, `×${entry.count} · best ${entry.bestKg.toFixed(2)} kg · ${entry.totalValue} coins`,
        cx + 104, cy + 13, { size: 13.5, color: "#9db8c4", font: "Arial, sans-serif" });
    } else {
      ctx.save();
      ctx.translate(cx + 52, cy + 2);
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = "#0d2c3a";
      fishBodyPath(ctx, 76, 24);
      ctx.fill();
      ctx.restore();
      label(ctx, "??? — not yet caught", cx + 104, cy - 9, { size: 17, color: "#8fa5b0", font: "Arial, sans-serif", weight: 700 });
      label(ctx, `${s.zone === "shallows" ? "Reed Shallows" : s.zone === "open" ? "Open Water" : "The Deep Shelf"} · favours ${s.time}`,
        cx + 104, cy + 13, { size: 13.5, color: "#7d95a2", font: "Arial, sans-serif" });
    }
  });
  label(ctx, `Today so far: ${state.dayState.caught} caught, ${state.dayState.earned} coins earned against a ${state.dayState.quota}-coin quota.`,
    x + 36, y + h - 40, { size: 16, color: "#ffe9b8" });
  button(ctx, state, "close-overlay", x + w - 190, y + h - 62, 154, 42, "Back [L]", { accent: true });
}

function drawHelp(ctx, state) {
  ctx.fillStyle = "rgba(8,14,24,0.5)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = VIEW.w / 2 - 360, y = 96, w = 720, h = 500;
  panel(ctx, x, y, w, h, 0.96);
  label(ctx, "How to fish the pier", x + 40, y + 46, { size: 32, color: "#f7ecd2" });
  const lines = [
    ["Aim", "Move the mouse to angle the rod; ←/→ nudge it too."],
    ["Cast", "Hold CLICK or SPACE to charge, release to throw."],
    ["", "Soft casts land in the Reed Shallows, full power reaches"],
    ["", "the Deep Shelf, where the rare and heavy fish live."],
    ["Hook", "Wait for the bobber to dip and the ! — then click fast."],
    ["", "A perfect hook tires the fish before the fight starts."],
    ["Reel", "Hold to wind in. Tension climbs as you reel and spikes"],
    ["", "when the fish surges — release to let it bleed off."],
    ["", "Over the white mark for long and the line snaps;"],
    ["", "too much slack and the hook shakes free."],
    ["Shop [B]", "Bait packs and gear: rod, line, lantern. Keys 1–5 pick bait."],
    ["Log [L]", "Twelve species to find. Dusk and night favour the strange ones."],
    ["Day", "Three minutes of light, dawn to night. Meet the coin quota"],
    ["", "for a bonus, then start the next day with a bigger one."],
  ];
  lines.forEach(([k, v], i) => {
    if (k) label(ctx, k, x + 40, y + 96 + i * 28, { size: 17, color: "#ffd94a", weight: 700, font: "Arial, sans-serif" });
    label(ctx, v, x + 150, y + 96 + i * 28, { size: 17, color: "#eaf2f2", font: "Arial, sans-serif" });
  });
  button(ctx, state, "close-overlay", x + w - 190, y + h - 62, 154, 42, "Back [H]", { accent: true });
}
