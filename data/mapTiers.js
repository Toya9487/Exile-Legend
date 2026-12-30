export const MAP_TIERS = {
  t1:  { name: "第一階：暮光木樁", level: 6,  maxHp: 220,    fireRes: 0.25, damage: 12,  baseExp: 180,      rewardPoints: 1 },
  t2:  { name: "第二階：餘燼守衛", level: 18, maxHp: 520,    fireRes: 0.45, damage: 24,  baseExp: 1450,     rewardPoints: 2 },
  t3:  { name: "第三階：灰燼領主", level: 35, maxHp: 1100,   fireRes: 0.65, damage: 42,  baseExp: 18500,    rewardPoints: 3 },
  t4:  { name: "第四階：熔核看守", level: 48, maxHp: 2600,   fireRes: 0.68, damage: 68,  baseExp: 145000,   rewardPoints: 4 },
  t5:  { name: "第五階：黑曜祭司", level: 58, maxHp: 6200,   fireRes: 0.70, damage: 105, baseExp: 680000,   rewardPoints: 5 },
  t6:  { name: "第六階：裂隙使徒", level: 67, maxHp: 14500,  fireRes: 0.72, damage: 158, baseExp: 2400000,  rewardPoints: 6 },
  t7:  { name: "第七階：熾焰化身", level: 75, maxHp: 32000,  fireRes: 0.73, damage: 230, baseExp: 6900000,  rewardPoints: 7 },
  t8:  { name: "第八階：餘燼君王", level: 82, maxHp: 68000,  fireRes: 0.74, damage: 325, baseExp: 16500000, rewardPoints: 8 },
  t9:  { name: "第九階：永劫塑界影", level: 90, maxHp: 140000, fireRes: 0.75, damage: 450, baseExp: 36000000, rewardPoints: 9 },
  t10: { name: "第十階：終焉灰燼神", level: 98, maxHp: 280000, fireRes: 0.75, damage: 620, baseExp: 78000000, rewardPoints: 10 },
};

export const MAP_TIER_ORDER = Object.keys(MAP_TIERS);

export const FACTION_KEYS = ["crusader", "elder", "hunter", "redeemer", "shaper", "warlord"];

export const ARMOR_POOL = [
  { name: "破舊鎖甲", life: 25, fireRes: 0.1, mods: [] },
  { name: "餘燼皮甲", life: 55, fireRes: 0.2, mods: [] },
  { name: "聖堂戰鎧", life: 95, fireRes: 0.32, mods: [] },
  { name: "塑界者法袍", life: 130, fireRes: 0.42, mods: [] },
];
