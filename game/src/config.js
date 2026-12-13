// The Lantern Pier — data tables: fish, bait, gear and the day's shape.
// Everything the lake can offer lives here so the engine stays pure logic
// and the renderer only has to know how to paint what it is handed.

export const VIEW = { w: 1280, h: 720, waterY: 438, pierEndX: 318 };
export const DAY_SECONDS = 180;

export const ZONES = [
  { id: "shallows", name: "Reed Shallows", minX: 400, maxX: 660 },
  { id: "open", name: "Open Water", minX: 660, maxX: 940 },
  { id: "deep", name: "The Deep Shelf", minX: 940, maxX: 1210 },
];

export function zoneForX(x) {
  for (const z of ZONES) if (x >= z.minX && x < z.maxX) return z;
  return x < ZONES[0].minX ? ZONES[0] : ZONES[ZONES.length - 1];
}

// time: which slice of the day the species favours (dawn/day/dusk/night/any)
// bait: bait id it cannot resist; pattern: how the renderer marks its flank.
export const SPECIES = [
  { id: "pebble-minnow", name: "Pebble Minnow", zone: "shallows", weight: 30,
    kg: [0.05, 0.3], coinsPerKg: 26, strength: 0.25, speed: 0.7,
    colors: ["#9db8a4", "#5f7f6a", "#e8f0e2"], pattern: "speckle", time: "any", bait: "crumb",
    blurb: "A thumb-sized silver flicker that schools around the pier posts." },
  { id: "amber-perch", name: "Amber Perch", zone: "shallows", weight: 24,
    kg: [0.2, 0.9], coinsPerKg: 44, strength: 0.45, speed: 0.9,
    colors: ["#e0a458", "#9c5a2e", "#f7e3bd"], pattern: "bands", time: "day", bait: "worm",
    blurb: "Striped like late sunlight through the reeds, and just as warm." },
  { id: "reed-carp", name: "Reed Carp", zone: "shallows", weight: 16,
    kg: [0.8, 3.4], coinsPerKg: 38, strength: 0.8, speed: 0.55,
    colors: ["#8a9a5b", "#55663a", "#e6e8c8"], pattern: "scales", time: "dawn", bait: "corn",
    blurb: "Slow, broad and unbothered — until the hook sets, then a plough." },
  { id: "glass-eel", name: "Glass Eel", zone: "open", weight: 15,
    kg: [0.15, 0.7], coinsPerKg: 95, strength: 0.55, speed: 1.25,
    colors: ["#bfe3e0", "#5e9a9c", "#ffffff"], pattern: "stripe", time: "dusk", bait: "shrimp",
    blurb: "Nearly transparent; you see the river light bend inside it." },
  { id: "moon-trout", name: "Moon Trout", zone: "open", weight: 18,
    kg: [0.4, 1.8], coinsPerKg: 72, strength: 0.85, speed: 1.1,
    colors: ["#7d94b8", "#42597c", "#e9eef7"], pattern: "spots", time: "dawn", bait: "worm",
    blurb: "Pale as a coin dropped in the lake, speckled with small stars." },
  { id: "storm-bass", name: "Storm Bass", zone: "open", weight: 13,
    kg: [0.9, 3.2], coinsPerKg: 68, strength: 1.15, speed: 1.0,
    colors: ["#5d7a72", "#31473f", "#dfe8d8"], pattern: "bands", time: "day", bait: "shrimp",
    blurb: "It hits like weather arriving. Hold on and mind the tension." },
  { id: "ember-koi", name: "Ember Koi", zone: "open", weight: 6,
    kg: [1.2, 4.5], coinsPerKg: 120, strength: 0.95, speed: 0.8,
    colors: ["#e2703a", "#a83e1f", "#ffe9d2"], pattern: "patch", time: "dusk", bait: "corn",
    blurb: "A slow coal drifting under the surface, worth a week's bait." },
  { id: "shelf-sturgeon", name: "Shelf Sturgeon", zone: "deep", weight: 11,
    kg: [2.5, 9.0], coinsPerKg: 58, strength: 1.5, speed: 0.6,
    colors: ["#6b6f7a", "#3c4048", "#cfd3d8"], pattern: "ridge", time: "any", bait: "worm",
    blurb: "Armoured, ancient, and entirely unimpressed by your little rod." },
  { id: "lantern-fish", name: "Lantern Fish", zone: "deep", weight: 9,
    kg: [0.3, 1.1], coinsPerKg: 150, strength: 0.7, speed: 1.3,
    colors: ["#3d5a80", "#22344d", "#ffe9a8"], pattern: "glow", time: "night", bait: "moth",
    blurb: "It carries its own small lamp and follows yours out of curiosity." },
  { id: "velvet-catfish", name: "Velvet Catfish", zone: "deep", weight: 12,
    kg: [1.5, 6.5], coinsPerKg: 52, strength: 1.35, speed: 0.65,
    colors: ["#5a4a63", "#362a3f", "#d8cde0"], pattern: "plain", time: "night", bait: "shrimp",
    blurb: "Whiskers first, questions later. A heavy, patient pull." },
  { id: "golden-alevin", name: "Golden Alevin", zone: "deep", weight: 2.2,
    kg: [0.2, 0.6], coinsPerKg: 900, strength: 0.6, speed: 1.45,
    colors: ["#f2c94c", "#c9930a", "#fff6d8"], pattern: "glow", time: "dusk", bait: "moth",
    blurb: "The pier legend: a finger of living gold. The log keeps a page for it." },
  { id: "old-bramble", name: "Old Bramble", zone: "deep", weight: 1.4,
    kg: [6.0, 14.0], coinsPerKg: 110, strength: 1.9, speed: 0.75,
    colors: ["#4f6b4a", "#2c4229", "#e3e8cf"], pattern: "ridge", time: "dawn", bait: "corn",
    blurb: "One fish, older than the pier, scarred like a fence post. Good luck." },
];

export const BAITS = [
  { id: "crumb", name: "Bread Crumb", price: 0, bite: 0.75, rare: 0.6, color: "#e8dcc0",
    blurb: "Free forever. The minnows approve; the legends do not." },
  { id: "worm", name: "Garden Worm", price: 4, bite: 1.0, rare: 1.0, color: "#c97b6a",
    blurb: "The honest classic. Everything in the lake has an opinion on worms." },
  { id: "corn", name: "Golden Corn", price: 7, bite: 0.95, rare: 1.25, color: "#f2c94c",
    blurb: "Sweet, bright, and carp cannot walk past it. Fish cannot walk at all." },
  { id: "shrimp", name: "River Shrimp", price: 11, bite: 1.15, rare: 1.45, color: "#f0a08a",
    blurb: "For bass, eels and catfish with expensive tastes." },
  { id: "moth", name: "Glow Moth", price: 18, bite: 1.05, rare: 2.1, color: "#ffe9a8",
    blurb: "It glows faintly in the dark water. So do the things that hunt it." },
];

// Three gear tracks, three tiers each. `stat` is what the tier multiplies.
export const GEAR = [
  { id: "rod", name: "Rod", stat: "cast", tiers: [
    { name: "Hazel Stick", price: 0, value: 1.0 },
    { name: "Split-Cane Rod", price: 120, value: 1.14 },
    { name: "Lanternwood Rod", price: 340, value: 1.3 } ],
    blurb: "Throws further, reels faster." },
  { id: "line", name: "Line", stat: "tension", tiers: [
    { name: "Cotton Twine", price: 0, value: 100 },
    { name: "Braided Silk", price: 100, value: 128 },
    { name: "Moonthread Line", price: 300, value: 165 } ],
    blurb: "Forgives a heavier hand." },
  { id: "lantern", name: "Lantern", stat: "nightBite", tiers: [
    { name: "Candle Jar", price: 0, value: 1.0 },
    { name: "Oil Lantern", price: 90, value: 1.35 },
    { name: "Pier Beacon", price: 260, value: 1.8 } ],
    blurb: "Draws night fish closer." },
];

export const WEATHERS = [
  { id: "clear", name: "Clear", bite: 1.0, weight: 5 },
  { id: "breeze", name: "Breeze", bite: 1.12, weight: 3 },
  { id: "rain", name: "Soft Rain", bite: 1.3, weight: 2 },
];

// The day in four slices; `at` is the fraction of the day each begins.
export const DAY_SLICES = [
  { id: "dawn", name: "Dawn", at: 0 },
  { id: "day", name: "Midday", at: 0.22 },
  { id: "dusk", name: "Dusk", at: 0.62 },
  { id: "night", name: "Night", at: 0.85 },
];

export function sliceFor(fraction) {
  let current = DAY_SLICES[0];
  for (const s of DAY_SLICES) if (fraction >= s.at) current = s;
  return current;
}

export function quotaForDay(day) {
  return 140 + (day - 1) * 90;
}
