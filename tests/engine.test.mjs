// Headless checks for The Lantern Pier's rules: a bot fishes whole days
// with a sensible hand on the reel, and the economy is audited for leaks.
// Run: node tests/engine.test.mjs
import assert from "node:assert/strict";
import { BAITS, GEAR, SPECIES, quotaForDay, sliceFor } from "../game/src/config.js";
import {
  baitById, biteDelay, buyBait, buyGear, castLandingX, fightStep, gearTier,
  hookGrade, hookWindow, logTotals, newDay, pickSpecies, recordCatch,
  rollFish, startFight,
} from "../game/src/engine.js";
import { makeRng } from "../game/src/random.js";

let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks += 1; };

// cast geometry: soft casts stay shallow, full power reaches the deep shelf
ok(castLandingX(0, 1) < 500, "soft cast lands near the pier");
ok(castLandingX(1, 1) > 1000, "full cast reaches deep water");
ok(castLandingX(1, 1.3) > castLandingX(1, 1), "better rod throws further");
ok(castLandingX(0.5, 1) > castLandingX(0.25, 1), "power is monotonic");

// species stay in their zone, and bait bends the odds
{
  const rng = makeRng(7);
  for (let i = 0; i < 400; i++) {
    const s = pickSpecies(rng, { x: 500, baitId: "worm", slice: "day", lanternValue: 1 });
    ok(s.zone === "shallows", "shallows only deal shallow fish");
  }
  let mothLegends = 0, crumbLegends = 0;
  for (let i = 0; i < 3000; i++) {
    const a = pickSpecies(rng, { x: 1080, baitId: "moth", slice: "dusk", lanternValue: 1.8 });
    if (a.id === "golden-alevin") mothLegends += 1;
    const b = pickSpecies(rng, { x: 1080, baitId: "crumb", slice: "day", lanternValue: 1 });
    if (b.id === "golden-alevin") crumbLegends += 1;
  }
  ok(mothLegends > crumbLegends * 2, "glow moth at dusk finds the legend");
  ok(mothLegends > 0, "the legend is catchable at all");
}

// rolled fish respect their tables; streaks and trophies pay more
{
  const rng = makeRng(11);
  for (const species of SPECIES) {
    for (let i = 0; i < 60; i++) {
      const fish = rollFish(rng, species, 0);
      ok(fish.kg >= species.kg[0] - 0.01 && fish.kg <= species.kg[1] + 0.01, "weight in range");
      ok(fish.value >= 1, "every fish is worth something");
    }
  }
  const bass = SPECIES.find((s) => s.id === "storm-bass");
  const plain = rollFish(makeRng(3), bass, 0).value;
  const streaky = rollFish(makeRng(3), bass, 8).value;
  ok(streaky > plain, "a streak pays a bonus");
}

// bite timing and hook grades
{
  const rng = makeRng(5);
  for (let i = 0; i < 200; i++) {
    const d = biteDelay(rng, { x: 800, baitId: "shrimp", slice: "dusk", weatherId: "rain", lanternValue: 1.35 });
    ok(d >= 0.9 && d <= 11, "bite delay in bounds");
  }
  const minnow = SPECIES[0];
  ok(hookGrade(-0.1, minnow) === "early", "early is early");
  ok(hookGrade(0.05, minnow) === "perfect", "instant click is perfect");
  ok(hookGrade(hookWindow(minnow) * 0.8, minnow) === "good", "late-but-in is good");
  ok(hookGrade(hookWindow(minnow) + 0.2, minnow) === "late", "too late is late");
  ok(hookWindow(SPECIES.at(-1)) < hookWindow(minnow), "legends give a shorter window");
}

// A bot with a sensible hand: reel under 62% of the line limit, ease off
// above it, never let slack build. It should land most fish and some of
// the monsters; a bot that just holds should snap lines constantly.
function botFight(rng, fish, castX, strategy, gear) {
  const fight = startFight(rng, fish, castX, "good");
  const limit = gearTier(gear, "line").value;
  let t = 0;
  while (!fight.done && t < 90) {
    const reeling = strategy === "hold"
      ? true
      : fight.tension < limit * 0.62 && fight.telegraph <= 0;
    fightStep(rng, fight, { reeling, dt: 1 / 30, lineLimit: limit, rodValue: gearTier(gear, "rod").value });
    t += 1 / 30;
  }
  return fight.done ?? "timeout";
}

{
  const rng = makeRng(99);
  const starter = { rod: 0, line: 0, lantern: 0 };
  let landed = 0, total = 0, snappedHold = 0;
  for (let i = 0; i < 300; i++) {
    const species = pickSpecies(rng, { x: rng.range(430, 1150), baitId: "worm", slice: "day", lanternValue: 1 });
    const fish = rollFish(rng, species, 0);
    total += 1;
    if (botFight(rng, fish, 800, "sensible", starter) === "landed") landed += 1;
    if (botFight(rng, fish, 800, "hold", starter) === "snapped") snappedHold += 1;
  }
  ok(landed / total > 0.72, `sensible hand lands most fish (${landed}/${total})`);
  ok(snappedHold / total > 0.35, `holding blindly snaps lines (${snappedHold}/${total})`);

  // Old Bramble with starter gear is a story, not a certainty; with the
  // best gear a good hand wins more often than not.
  const bramble = SPECIES.find((s) => s.id === "old-bramble");
  let weak = 0, strong = 0;
  for (let i = 0; i < 120; i++) {
    const fish = rollFish(rng, bramble, 0);
    if (botFight(rng, fish, 1080, "sensible", starter) === "landed") weak += 1;
    if (botFight(rng, fish, 1080, "sensible", { rod: 2, line: 2, lantern: 2 }) === "landed") strong += 1;
  }
  ok(strong > weak, `gear matters against the legend (${weak} -> ${strong} of 120)`);
}

// the shop never lets coins go negative and gear climbs one tier at a time
{
  const wallet = { coins: 50, bait: {}, gear: { rod: 0, line: 0, lantern: 0 } };
  ok(buyBait(wallet, "crumb").ok === false, "crumb is not for sale");
  ok(buyBait(wallet, "moth").ok && wallet.bait.moth === 5, "moth pack of five");
  ok(wallet.coins === 32, "coins deducted exactly");
  ok(buyGear(wallet, "rod").ok === false, "cannot afford the rod yet");
  wallet.coins = 1000;
  ok(buyGear(wallet, "rod").ok && wallet.gear.rod === 1, "rod tier one");
  ok(buyGear(wallet, "rod").ok && wallet.gear.rod === 2, "rod tier two");
  ok(buyGear(wallet, "rod").ok === false, "no tier three");
  ok(wallet.coins >= 0, "coins never negative");
  for (const track of GEAR) ok(track.tiers.length === 3, "three tiers per track");
  for (const bait of BAITS) ok(baitById(bait.id) === bait, "bait lookup round-trips");
}

// log, quota and day slices
{
  const log = {};
  const rng = makeRng(4);
  for (let i = 0; i < 40; i++) {
    const species = pickSpecies(rng, { x: rng.range(430, 1150), baitId: "shrimp", slice: "dusk", lanternValue: 1.35 });
    recordCatch(log, rollFish(rng, species, 2));
  }
  const totals = logTotals(log);
  ok(totals.count === 40, "every catch counted");
  ok(totals.species >= 4, "a dusk session finds several species");
  ok(quotaForDay(1) === 140 && quotaForDay(3) > quotaForDay(2), "quota grows");
  ok(sliceFor(0).id === "dawn" && sliceFor(0.5).id === "day"
    && sliceFor(0.7).id === "dusk" && sliceFor(0.95).id === "night", "day slices in order");
  ok(newDay(2).quota === quotaForDay(2), "new day carries its quota");
}

// a whole simulated day of sensible fishing should usually meet day one's
// quota — the game must be winnable without luck doing all the work.
{
  let met = 0;
  const days = 60;
  for (let d = 0; d < days; d++) {
    const rng = makeRng(1000 + d);
    const gear = { rod: 0, line: 0, lantern: 0 };
    let earned = 0, streak = 0, clock = 180;
    while (clock > 8) {
      const x = rng.range(560, 980);
      const slice = sliceFor(1 - clock / 180).id;
      clock -= biteDelay(rng, { x, baitId: "worm", slice, weatherId: "clear", lanternValue: 1 }) + 6;
      const fish = rollFish(rng, pickSpecies(rng, { x, baitId: "worm", slice, lanternValue: 1 }), streak);
      if (botFight(rng, fish, x, "sensible", gear) === "landed") {
        earned += fish.value;
        streak += 1;
      } else streak = 0;
    }
    if (earned >= quotaForDay(1)) met += 1;
  }
  ok(met / days > 0.55, `day-one quota usually met (${met}/${days})`);
}

console.log(`engine.test: ${checks} checks passed`);
