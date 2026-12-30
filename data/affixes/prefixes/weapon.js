export const WEAPON_PREFIXES = [
  {
    id: "wp_fire_flat",
    slot: "prefix",
    name: "熾熱的",
    tags: ["fire", "flat"],
    statKey: "flatMin",
    weight: 30,
    tiers: [
      { tier: 1, min: 18, max: 26, weight: 12, spanMin: 10, spanMax: 16 },
      { tier: 2, min: 11, max: 17, weight: 28, spanMin: 7, spanMax: 11 },
      { tier: 3, min: 5, max: 10, weight: 45, spanMin: 4, spanMax: 7 },
    ],
  },
  {
    id: "wp_flame_surge",
    slot: "prefix",
    name: "烈焰湧動",
    tags: ["fire", "inc"],
    statKey: "inc",
    weight: 20,
    tiers: [
      { tier: 1, min: 0.28, max: 0.38, weight: 10 },
      { tier: 2, min: 0.18, max: 0.27, weight: 25 },
      { tier: 3, min: 0.10, max: 0.17, weight: 40 },
    ],
  },
];
