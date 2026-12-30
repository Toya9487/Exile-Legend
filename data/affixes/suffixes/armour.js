export const ARMOUR_SUFFIXES = Object.freeze([
  {
    id: "as_fire_res",
    slot: "suffix",
    name: "防火之",
    tags: ["fire", "resist"],
    statKey: "fireResAdd",
    weight: 30,
    tiers: [
      { tier: 1, min: 0.22, max: 0.32, weight: 1 },
      { tier: 2, min: 0.12, max: 0.21, weight: 3 },
      { tier: 3, min: 0.05, max: 0.11, weight: 6 },
    ],
  },
]);
