// The Lantern Pier — pure game logic. No canvas, no DOM, no clock of its
// own: every function takes its randomness and its dt from the caller, so
// the headless tests can fish a thousand days in a blink.

import { BAITS, GEAR, SPECIES, WEATHERS, quotaForDay, sliceFor, zoneForX } from "./config.js";
import { clamp, weightedPick } from "./random.js";

export function baitById(id) {
  return BAITS.find((b) => b.id === id) ?? BAITS[0];
}

export function gearTier(gear, id) {
  const track = GEAR.find((g) => g.id === id);
  return track.tiers[clamp(gear[id] ?? 0, 0, track.tiers.length - 1)];
}

// How far a charged cast flies, in canvas x. Power is 0..1 from the charge
// meter; the rod tier stretches the far end, never the near end, so a soft
// cast into the shallows stays available with the best rod in the shop.
export function castLandingX(power, rodValue) {
  const p = clamp(power, 0, 1);
  const eased = p * p * (3 - 2 * p);
  return 415 + eased * 700 * rodValue;
}

// Which species is circling the bobber. Zone is the gate; bait, time of day
// and the lantern bend the odds, and rare fish get rarer without good bait.
export function pickSpecies(rng, { x, baitId, slice, lanternValue }) {
  const zone = zoneForX(x);
  const bait = baitById(baitId);
  const pool = SPECIES.filter((s) => s.zone === zone.id).map((s) => {
    let w = s.weight;
    if (s.bait === baitId) w *= 2.4;
    if (s.time === slice) w *= 1.9;
    else if (s.time !== "any") w *= 0.45;
    if ((slice === "dusk" || slice === "night") && s.time === slice) w *= lanternValue;
    if (s.weight <= 7) w *= bait.rare;
    return { ...s, weight: w };
  });
  return weightedPick(rng, pool);
}

// One concrete fish: a species, a weight skewed toward the small end, and
// the coin value the shopkeeper will pay, streak bonus included.
export function rollFish(rng, species, streak) {
  const t = Math.pow(rng.next(), 1.35);
  const kg = species.kg[0] + t * (species.kg[1] - species.kg[0]);
  const trophy = t > 0.92;
  const streakBonus = 1 + Math.min(streak, 8) * 0.06;
  const value = Math.max(1, Math.round(kg * species.coinsPerKg * streakBonus * (trophy ? 1.5 : 1)));
  return { species, kg: Math.round(kg * 100) / 100, value, trophy, sizeT: t };
}

// Seconds until the bobber dips. Better bait, rain and a favoured hour all
// shorten the wait; the deep shelf makes you earn it.
export function biteDelay(rng, { x, baitId, slice, weatherId, lanternValue }) {
  const bait = baitById(baitId);
  const weather = WEATHERS.find((w) => w.id === weatherId) ?? WEATHERS[0];
  const zone = zoneForX(x);
  let base = rng.range(2.2, 6.5);
  if (zone.id === "deep") base *= 1.35;
  if (zone.id === "shallows") base *= 0.8;
  let rate = bait.bite * weather.bite;
  if (slice === "dawn" || slice === "dusk") rate *= 1.25;
  if (slice === "night") rate *= 0.8 * lanternValue;
  return clamp(base / rate, 0.9, 11);
}

// The hook window: generous for a minnow, a blink for a legend.
export function hookWindow(species) {
  return clamp(1.05 - species.strength * 0.22, 0.55, 1.0);
}

export function hookGrade(delay, species) {
  const w = hookWindow(species);
  if (delay < 0) return "early";
  if (delay > w) return "late";
  return delay <= w * 0.35 ? "perfect" : "good";
}

// ---- the fight -----------------------------------------------------------
// A hooked fish is a small tug-of-war. Holding the reel winds it in and
// loads the line; the fish surges in telegraphed bursts that spike tension;
// letting go bleeds tension off but gives line back. Land it at distance 0,
// lose it if tension sits over the line's limit, or if slack lets it shake
// the hook for too long.

export function startFight(rng, fish, castX, grade) {
  const distance = clamp((castX - 360) / 26, 9, 34);
  return {
    fish,
    distance,
    startDistance: distance,
    tension: 18,
    slackTime: 0,
    overTime: 0,
    stamina: clamp(0.55 + fish.species.strength * 0.45 + fish.sizeT * 0.35, 0.4, 1.6)
      * (grade === "perfect" ? 0.78 : 1),
    surgeIn: rng.range(1.2, 2.6),
    surgeLeft: 0,
    telegraph: 0,
    phase: rng.range(0, Math.PI * 2),
    done: null, // "landed" | "snapped" | "escaped"
  };
}

// Advance the fight by dt. `reeling` is the held button. Returns events the
// caller may turn into sound and splashes: surge-start, surge-end, landed…
export function fightStep(rng, fight, { reeling, dt, lineLimit, rodValue }) {
  const events = [];
  if (fight.done) return events;
  const s = fight.fish.species;
  fight.phase += dt * (2 + s.speed * 2);

  // Surge scheduling: a short telegraph (the fish turns, the line sings),
  // then a burst of pull. Tired fish surge less often and less hard.
  if (fight.surgeLeft > 0) {
    fight.surgeLeft -= dt;
    if (fight.surgeLeft <= 0) events.push("surge-end");
  } else if (fight.telegraph > 0) {
    fight.telegraph -= dt;
    if (fight.telegraph <= 0) {
      fight.surgeLeft = rng.range(0.55, 1.05);
      events.push("surge-start");
    }
  } else {
    fight.surgeIn -= dt * (1.25 - Math.min(0.6, fight.stamina * 0.35));
    if (fight.surgeIn <= 0) {
      fight.telegraph = 0.45;
      fight.surgeIn = rng.range(1.6, 3.4) / Math.max(0.35, fight.stamina);
      events.push("telegraph");
    }
  }
  const surging = fight.surgeLeft > 0;
  const pull = s.strength * (0.55 + fight.fish.sizeT * 0.7) * fight.stamina
    * (surging ? 2.5 : 1);

  if (reeling) {
    const wind = (2.6 + rodValue * 1.5) * (surging ? 0.3 : 1);
    fight.distance -= wind * dt;
    fight.tension += (20 + pull * 44) * dt;
    fight.stamina = Math.max(0.18, fight.stamina - dt * 0.045);
    fight.slackTime = 0;
  } else {
    fight.distance += pull * 1.5 * dt;
    fight.tension -= 40 * dt;
    if (fight.tension < 6) fight.slackTime += dt;
    else fight.slackTime = Math.max(0, fight.slackTime - dt * 2);
  }
  fight.distance = clamp(fight.distance, 0, fight.startDistance + 7);
  fight.tension = clamp(fight.tension, 0, lineLimit + 40);

  if (fight.tension > lineLimit) {
    fight.overTime += dt;
    if (fight.overTime > 0.55) { fight.done = "snapped"; events.push("snapped"); }
  } else {
    fight.overTime = Math.max(0, fight.overTime - dt * 2);
  }
  if (fight.slackTime > 2.6) { fight.done = "escaped"; events.push("escaped"); }
  if (fight.distance <= 0.05) { fight.done = "landed"; events.push("landed"); }
  return events;
}

// ---- the day, the shop, the log ------------------------------------------

export function newDay(day) {
  return {
    day,
    quota: quotaForDay(day),
    earned: 0,
    caught: 0,
    lost: 0,
    bestKg: 0,
    bestName: "",
    secondsLeft: 180,
  };
}

export function daySlice(dayState) {
  return sliceFor(1 - dayState.secondsLeft / 180);
}

// Buying is all-or-nothing and never lets coins go negative; bait stacks,
// gear climbs one tier at a time.
export function buyBait(wallet, baitId) {
  const bait = baitById(baitId);
  if (bait.price === 0) return { ok: false, why: "free" };
  if (wallet.coins < bait.price) return { ok: false, why: "coins" };
  wallet.coins -= bait.price;
  wallet.bait[baitId] = (wallet.bait[baitId] ?? 0) + 5;
  return { ok: true };
}

export function buyGear(wallet, gearId) {
  const track = GEAR.find((g) => g.id === gearId);
  const tier = wallet.gear[gearId] ?? 0;
  if (tier >= track.tiers.length - 1) return { ok: false, why: "max" };
  const next = track.tiers[tier + 1];
  if (wallet.coins < next.price) return { ok: false, why: "coins" };
  wallet.coins -= next.price;
  wallet.gear[gearId] = tier + 1;
  return { ok: true, tier: next };
}

export function recordCatch(log, fish) {
  const id = fish.species.id;
  const row = log[id] ?? { count: 0, bestKg: 0, totalValue: 0 };
  row.count += 1;
  row.bestKg = Math.max(row.bestKg, fish.kg);
  row.totalValue += fish.value;
  log[id] = row;
  return row;
}

export function logTotals(log) {
  let count = 0, value = 0, species = 0;
  for (const row of Object.values(log)) {
    count += row.count;
    value += row.totalValue;
    if (row.count > 0) species += 1;
  }
  return { count, value, species, ofSpecies: SPECIES.length };
}

export function pickWeather(rng) {
  return weightedPick(rng, WEATHERS);
}
