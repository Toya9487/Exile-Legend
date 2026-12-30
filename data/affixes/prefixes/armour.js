export const ARMOUR_PREFIXES = Object.freeze([
  {
    id: "ap_life_flat",
    slot: "prefix",
    name: "強健的",
    tags: ["life", "defence"],
    statKey: "lifeFlat",
    lifeFlat: 40,
    weight: 30,
    tiers: [
      { tier: 1, min: 70, max: 110, weight: 1 },
      { tier: 2, min: 40, max: 69, weight: 3 },
      { tier: 3, min: 18, max: 39, weight: 6 },
    ],
  },
]);
