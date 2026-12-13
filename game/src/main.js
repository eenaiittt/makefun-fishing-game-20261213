// The Lantern Pier — the game itself: state, input and the day's rhythm.
// Rendering lives in render.js, rules in engine.js, tables in config.js.

import { BAITS, DAY_SECONDS, SPECIES, VIEW, sliceFor } from "./config.js";
import {
  baitById, biteDelay, buyBait, buyGear, castLandingX, daySlice, fightStep,
  gearTier, hookGrade, hookWindow, newDay, pickSpecies, pickWeather,
  recordCatch, rollFish, startFight,
} from "./engine.js";
import { PierAudio } from "./audio.js";
import { clamp, makeRng } from "./random.js";
import { drawForeground, drawScene } from "./render.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") ?? 20261213) || 20261213;
const rng = makeRng(seed);
const audio = new PierAudio();

function loadSave() {
  try {
    const raw = localStorage.getItem("lantern-pier-save");
    if (raw) return JSON.parse(raw);
  } catch { /* a fresh pier is fine */ }
  return null;
}

const save = loadSave();
const state = {
  phase: "title", // title | aim | charging | flying | waiting | bite | fighting | caught | dayend
  overlay: null, // shop | log | help
  paused: false,
  slice: sliceFor(0),
  dayFraction: 0,
  dayState: newDay(save?.day ?? 1),
  wallet: save?.wallet ?? { coins: 40, bait: { worm: 5 }, gear: { rod: 0, line: 0, lantern: 0 } },
  log: save?.log ?? {},
  baitId: "worm",
  streak: 0,
  weather: pickWeather(rng),
  aimAngle: -0.72,
  charge: 0,
  chargeDir: 1,
  bobber: { x: 0, y: 0, vx: 0, vy: 0 },
  castX: 0,
  waitTotal: 0,
  waitLeft: 0,
  biteAt: 0,
  hooked: null,
  hookGrade: "good",
  fight: null,
  fightFishPos: null,
  catchCard: null,
  message: null,
  mouse: { x: 0, y: 0 },
  buttons: [],
  holding: false,
  reelClickT: 0,
  clouds: Array.from({ length: 7 }, () => ({ x: rng.range(0, VIEW.w), y: rng.range(40, 190), s: rng.range(0.7, 1.6), v: rng.range(4, 11) })),
  birds: Array.from({ length: 5 }, () => ({ x: rng.range(0, VIEW.w), y: rng.range(70, 210), v: rng.range(22, 40), t: rng.range(0, 9) })),
  shadows: Array.from({ length: 8 }, () => ({
    x: rng.range(380, 1220), y: rng.range(VIEW.waterY + 46, VIEW.h - 60),
    dir: rng.chance(0.5) ? 1 : -1, size: rng.range(0.6, 1.5), phase: rng.range(0, 9),
  })),
  fireflies: Array.from({ length: 26 }, () => ({
    x: rng.range(320, 1240), y: rng.range(VIEW.waterY - 90, VIEW.waterY + 30),
    speed: rng.range(0.3, 0.9), phase: rng.range(0, 9),
  })),
  ripples: [],
  particles: [],
  shotMode: params.get("shot"),
};

function persist() {
  try {
    localStorage.setItem("lantern-pier-save", JSON.stringify({
      day: state.dayState.day, wallet: state.wallet, log: state.log,
    }));
  } catch { /* private mode: the day still fishes fine */ }
}

function say(text, seconds = 2.6) {
  state.message = { text, t: seconds };
  statusEl.textContent = text;
}

function splash(x, y, count, color = "#dff2f2") {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x, y,
      vx: rng.range(-70, 70), vy: rng.range(-190, -40),
      r: rng.range(1.6, 3.6), life: rng.range(0.4, 0.9), color,
    });
  }
  state.ripples.push({ x, y: VIEW.waterY + 4, r: 8, alpha: 0.8 });
}

// ---- input ----------------------------------------------------------------

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW.w, rect.height / VIEW.h);
  const ox = (rect.width - VIEW.w * scale) / 2;
  const oy = (rect.height - VIEW.h * scale) / 2;
  return {
    x: (event.clientX - rect.left - ox) / scale,
    y: (event.clientY - rect.top - oy) / scale,
  };
}

canvas.addEventListener("pointermove", (event) => {
  state.mouse = toGameCoords(event);
  if (state.phase === "aim" || state.phase === "charging") {
    const dx = state.mouse.x - 278;
    const dy = state.mouse.y - (VIEW.waterY - 134);
    if (dx > 30) state.aimAngle = clamp(Math.atan2(dy, dx), -1.25, -0.28);
  }
});

canvas.addEventListener("pointerdown", (event) => {
  audio.ensure();
  state.mouse = toGameCoords(event);
  press();
});

window.addEventListener("pointerup", () => release());

window.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  audio.ensure();
  const key = event.key.toLowerCase();
  if (key === " ") { event.preventDefault(); press(); }
  else if (key === "arrowleft") state.aimAngle = clamp(state.aimAngle - 0.05, -1.25, -0.28);
  else if (key === "arrowright") state.aimAngle = clamp(state.aimAngle + 0.05, -1.25, -0.28);
  else if (key === "b") toggleOverlay("shop");
  else if (key === "l") toggleOverlay("log");
  else if (key === "h") toggleOverlay("help");
  else if (key === "m") { audio.setMuted(!audio.muted); say(audio.muted ? "Sound off" : "Sound on", 1.2); }
  else if (key === "p") state.paused = !state.paused;
  else if (key === "escape") state.overlay = null;
  else if (key === "enter") press();
  else if (["1", "2", "3", "4", "5"].includes(key)) chooseBait(BAITS[Number(key) - 1].id);
});

window.addEventListener("keyup", (event) => {
  if (event.key === " ") release();
});

function toggleOverlay(name) {
  if (state.phase === "title" || state.phase === "dayend") return;
  state.overlay = state.overlay === name ? null : name;
}

function chooseBait(id) {
  const bait = baitById(id);
  if (bait.price > 0 && (state.wallet.bait[id] ?? 0) <= 0) {
    say(`No ${bait.name} left — the shop [B] sells packs of 5.`);
    audio.denied();
    return;
  }
  state.baitId = id;
  say(`${bait.name} on the hook.`, 1.4);
}

// One press means different things per phase: start, charge, hook, reel,
// or a button. Buttons win first so panels stay clickable over the water.
function press() {
  if (state.holding) return;
  state.holding = true;
  const hit = state.buttons.find((b) =>
    state.mouse.x >= b.x && state.mouse.x <= b.x + b.w
    && state.mouse.y >= b.y && state.mouse.y <= b.y + b.h);
  if (hit) { doButton(hit.id); return; }
  if (state.overlay || state.paused) return;
  switch (state.phase) {
    case "title": startDay(state.dayState.day); break;
    case "aim":
      state.phase = "charging";
      state.charge = 0;
      state.chargeDir = 1;
      break;
    case "waiting": hookAttempt(true); break;
    case "bite": hookAttempt(false); break;
    case "caught": state.phase = "aim"; state.catchCard = null; break;
    case "dayend": startDay(state.dayState.day + 1); break;
    default: break; // fighting: holding is the reel, read in update
  }
}

function release() {
  if (!state.holding) return;
  state.holding = false;
  if (state.phase === "charging" && !state.overlay) throwCast();
}

function doButton(id) {
  state.holding = false;
  if (id === "start") startDay(state.dayState.day);
  else if (id === "keep-fishing") { state.phase = "aim"; state.catchCard = null; }
  else if (id === "next-day") startDay(state.dayState.day + 1);
  else if (id === "close-overlay") state.overlay = null;
  else if (id.startsWith("buy-bait:")) {
    const result = buyBait(state.wallet, id.slice(9));
    if (result.ok) { audio.coin(); persist(); } else audio.denied();
  } else if (id.startsWith("use-bait:")) {
    chooseBait(id.slice(9));
  } else if (id.startsWith("buy-gear:")) {
    const result = buyGear(state.wallet, id.slice(9));
    if (result.ok) { audio.coin(); say(`${result.tier.name} — yours.`, 2); persist(); }
    else audio.denied();
  }
}

function startDay(day) {
  state.dayState = newDay(day);
  state.weather = pickWeather(rng);
  state.streak = 0;
  state.phase = "aim";
  state.overlay = null;
  state.catchCard = null;
  state.fight = null;
  say(`Day ${day}: earn ${state.dayState.quota} coins before dark. ${state.weather.name} over the lake.`, 3.4);
  persist();
}

function throwCast() {
  const bait = baitById(state.baitId);
  if (bait.price > 0) {
    if ((state.wallet.bait[state.baitId] ?? 0) <= 0) {
      state.phase = "aim";
      chooseBait(state.baitId);
      state.baitId = "crumb";
      return;
    }
    state.wallet.bait[state.baitId] -= 1;
  }
  const rod = gearTier(state.wallet.gear, "rod").value;
  state.castX = clamp(castLandingX(state.charge, rod), 400, 1210);
  const tipX = 278 + Math.cos(state.aimAngle) * 215;
  const tipY = (VIEW.waterY - 134) + Math.sin(state.aimAngle) * 215;
  const flight = 0.75 + state.charge * 0.55;
  state.bobber = {
    x: tipX, y: tipY,
    vx: (state.castX - tipX) / flight,
    vy: (VIEW.waterY - tipY) / flight - 0.5 * 900 * flight,
  };
  state.phase = "flying";
  audio.cast();
}

function landBobber() {
  state.bobber.y = VIEW.waterY;
  state.phase = "waiting";
  const lantern = gearTier(state.wallet.gear, "lantern").value;
  state.waitTotal = biteDelay(rng, {
    x: state.castX, baitId: state.baitId, slice: state.slice.id,
    weatherId: state.weather.id, lanternValue: lantern,
  });
  state.waitLeft = state.waitTotal;
  state.hooked = rollFish(rng, pickSpecies(rng, {
    x: state.castX, baitId: state.baitId, slice: state.slice.id, lanternValue: lantern,
  }), state.streak);
  splash(state.bobber.x, VIEW.waterY, 14);
  audio.splash();
}

function hookAttempt(early) {
  if (early) {
    state.streak = 0;
    state.phase = "aim";
    say("Too soon — you yanked the bait clean away. Wait for the !");
    audio.escape();
    return;
  }
  const delay = hookWindow(state.hooked.species) - state.biteLeft;
  state.hookGrade = hookGrade(delay, state.hooked.species);
  state.fight = startFight(rng, state.hooked, state.castX, state.hookGrade);
  state.phase = "fighting";
  splash(state.bobber.x, VIEW.waterY, 22);
  audio.hook();
  if (state.hookGrade === "perfect") say("Perfect hook — it's already tired!", 1.8);
}

function endFight(outcome) {
  const fish = state.fight.fish;
  state.fight = null;
  state.hooked = null;
  if (outcome === "landed") {
    state.wallet.coins += fish.value;
    state.dayState.earned += fish.value;
    state.dayState.caught += 1;
    if (fish.kg > state.dayState.bestKg) {
      state.dayState.bestKg = fish.kg;
      state.dayState.bestName = fish.species.name;
    }
    state.streak += 1;
    recordCatch(state.log, fish);
    state.catchCard = { fish, grade: state.hookGrade };
    state.phase = "caught";
    audio.caught(fish.trophy);
    splash(330, VIEW.waterY - 10, 26, "#ffe9a8");
    persist();
  } else {
    state.dayState.lost += 1;
    state.streak = 0;
    state.phase = "aim";
    if (outcome === "snapped") {
      say(`The line snapped — the ${fish.species.name} keeps your ${baitById(state.baitId).name}.`);
      audio.snap();
    } else {
      say(`It shook the hook free. Keep some tension on, always.`);
      audio.escape();
    }
  }
}

function endDay() {
  const met = state.dayState.earned >= state.dayState.quota;
  if (met) state.wallet.coins += 60;
  state.phase = "dayend";
  state.overlay = null;
  state.fight = null;
  audio.dayEnd(met);
  persist();
}

// ---- update -----------------------------------------------------------------

function update(dt, time) {
  // ambient life always drifts, even behind panels
  for (const c of state.clouds) {
    c.x += c.v * dt * (state.weather.id === "breeze" ? 2.2 : 1);
    if (c.x > VIEW.w + 160) { c.x = -160; c.y = rng.range(40, 190); }
  }
  for (const b of state.birds) {
    b.x += b.v * dt;
    b.t += dt;
    if (b.x > VIEW.w + 40) { b.x = -40; b.y = rng.range(70, 210); }
  }
  for (const f of state.shadows) {
    f.x += f.dir * dt * 16 * f.size;
    if (f.x > 1250) f.dir = -1;
    if (f.x < 360) f.dir = 1;
  }
  state.ripples = state.ripples.filter((r) => (r.r += dt * 46, r.alpha -= dt * 0.55, r.alpha > 0));
  state.particles = state.particles.filter((p) => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 620 * dt;
    p.life -= dt;
    return p.life > 0;
  });
  if (state.message) state.message.t -= dt;
  if (state.paused || state.shotMode) return;

  const fishing = !["title", "dayend"].includes(state.phase);
  if (fishing && !state.overlay) {
    state.dayState.secondsLeft -= dt;
    if (state.dayState.secondsLeft <= 0) {
      state.dayState.secondsLeft = 0;
      endDay();
    }
  }
  state.dayFraction = clamp(1 - state.dayState.secondsLeft / DAY_SECONDS, 0, 1);
  state.slice = daySlice(state.dayState);
  if (state.overlay) return;

  switch (state.phase) {
    case "charging": {
      state.charge += state.chargeDir * dt * 0.85;
      if (state.charge >= 1) { state.charge = 1; state.chargeDir = -1; }
      if (state.charge <= 0) { state.charge = 0; state.chargeDir = 1; }
      break;
    }
    case "flying": {
      const b = state.bobber;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 900 * dt;
      if (b.y >= VIEW.waterY && b.vy > 0) landBobber();
      break;
    }
    case "waiting": {
      state.waitLeft -= dt;
      if (rng.chance(dt * 0.7)) {
        state.ripples.push({ x: state.bobber.x + rng.range(-60, 60), y: VIEW.waterY + 4, r: 6, alpha: 0.5 });
      }
      if (state.waitLeft <= 0) {
        state.phase = "bite";
        state.biteLeft = hookWindow(state.hooked.species);
        splash(state.bobber.x, VIEW.waterY, 10);
        audio.bite();
      }
      break;
    }
    case "bite": {
      state.biteLeft -= dt;
      if (state.biteLeft <= 0) {
        state.streak = 0;
        state.dayState.lost += 1;
        state.phase = "aim";
        say("It took the bait and left. Click the instant the ! appears.");
        audio.escape();
      }
      break;
    }
    case "fighting": {
      const events = fightStep(rng, state.fight, {
        reeling: state.holding,
        dt,
        lineLimit: gearTier(state.wallet.gear, "line").value,
        rodValue: gearTier(state.wallet.gear, "rod").value,
      });
      const fight = state.fight;
      const frac = clamp(fight.distance / fight.startDistance, 0, 1.15);
      const fx = 360 + frac * (state.castX - 360);
      const depth = VIEW.waterY + 34 + Math.sin(fight.phase) * 26
        - (fight.surgeLeft > 0 ? 30 : 0);
      state.fightFishPos = { x: fx, y: depth };
      if (state.holding) {
        state.reelClickT -= dt;
        if (state.reelClickT <= 0) { audio.reelClick(); state.reelClickT = 0.09; }
      }
      if (fight.tension > gearTier(state.wallet.gear, "line").value * 0.85 && rng.chance(dt * 3)) {
        audio.strain();
      }
      for (const e of events) {
        if (e === "surge-start") splash(fx, VIEW.waterY, 16);
        if (e === "landed" || e === "snapped" || e === "escaped") endFight(e);
      }
      break;
    }
    default: break;
  }
}

// ---- screenshot staging -------------------------------------------------------
// ?shot=fight|catch|shop|dusk&seed=N poses a real game state so the entry
// screenshots show the game's own rendering, deterministically.

function stageShot(name) {
  state.wallet = { coins: 186, bait: { worm: 8, corn: 5, shrimp: 5, moth: 3 }, gear: { rod: 1, line: 1, lantern: 1 } };
  state.log = {};
  for (const id of ["pebble-minnow", "amber-perch", "reed-carp", "moon-trout", "storm-bass", "glass-eel"]) {
    const species = SPECIES.find((s) => s.id === id);
    recordCatch(state.log, { species, kg: (species.kg[0] + species.kg[1]) / 2, value: 42 });
  }
  state.dayState = newDay(2);
  state.dayState.caught = 5;
  state.dayState.earned = 164;
  state.dayState.bestKg = 2.41;
  state.dayState.bestName = "Storm Bass";
  state.streak = 3;
  state.baitId = "shrimp";
  state.weather = { id: "breeze", name: "Breeze", bite: 1.12 };

  const setTime = (fraction) => {
    state.dayState.secondsLeft = DAY_SECONDS * (1 - fraction);
    state.dayFraction = fraction;
    state.slice = daySlice(state.dayState);
  };

  if (name === "fight") {
    setTime(0.42);
    const species = SPECIES.find((s) => s.id === "storm-bass");
    const fish = { species, kg: 2.41, value: 164, trophy: false, sizeT: 0.62 };
    state.castX = 880;
    state.hooked = fish;
    state.fight = startFight(rng, fish, 880, "good");
    state.fight.distance = 11.4;
    state.fight.tension = 74;
    state.fight.surgeLeft = 0.6;
    state.fightFishPos = { x: 612, y: VIEW.waterY + 18 };
    state.phase = "fighting";
    splash(612, VIEW.waterY, 18);
  } else if (name === "catch") {
    setTime(0.68);
    const species = SPECIES.find((s) => s.id === "ember-koi");
    const fish = { species, kg: 3.86, value: 512, trophy: true, sizeT: 0.95 };
    recordCatch(state.log, fish);
    state.dayState.caught = 6;
    state.dayState.earned = 676;
    state.catchCard = { fish, grade: "perfect" };
    state.phase = "caught";
  } else if (name === "shop") {
    setTime(0.3);
    state.phase = "aim";
    state.overlay = "shop";
  } else if (name === "dusk") {
    setTime(0.78);
    state.phase = "waiting";
    state.castX = 1030;
    state.bobber = { x: 1030, y: VIEW.waterY, vx: 0, vy: 0 };
    state.waitTotal = 5;
    state.waitLeft = 1.1;
    state.baitId = "moth";
    state.ripples.push({ x: 1030, y: VIEW.waterY + 4, r: 30, alpha: 0.7 });
  } else {
    setTime(0.1);
    state.phase = "title";
  }
  state.message = null;
}

if (state.shotMode) stageShot(state.shotMode);

// ---- frame loop -----------------------------------------------------------------

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener("resize", resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  const time = now / 1000;
  update(dt, time);
  const scale = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#16222e";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - VIEW.w * scale) / 2, (canvas.height - VIEW.h * scale) / 2);
  drawScene(ctx, state, time);
  drawForeground(ctx, state, time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
