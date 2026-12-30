export const DEFAULT_ARMOR = Object.freeze({
  name: "破舊鎖甲",
  life: 25,
  fireRes: 0.1,
  mods: [],
});

export const DEFAULT_CURRENCIES = Object.freeze({
  chaos: 12,
  alteration: 25,
  suffixOrb: 8,
  exalted: 1,
  alchemy: 18,
});

export const DEFAULT_DAILY_CHECKS = Object.freeze([
  { title: "每日簽到", status: "可領取", done: false },
  { title: "異界契約", status: "生效中", done: true },
  { title: "行動冷卻", status: "可以行動", done: true },
  { title: "昇華祭壇", status: "已解鎖", done: true },
  { title: "委託進度", status: "4 / 50", done: false },
]);

export const DEFAULT_DUNGEONS = Object.freeze([
  { name: "古樹之森", left: 1 },
  { name: "寒冰之地", left: 1 },
  { name: "黑暗迴廊", left: 1 },
  { name: "惡夢迷宮", left: 1 },
  { name: "裂界核心", left: 1 },
]);

export function createInitialState(db) {
  const defaultBase = db?.items?.bases?.[0] ?? {
    id: "wand_base",
    name: "枯木法杖",
    baseMin: 10,
    baseMax: 16,
    baseCrit: 0.06,
  };

  return {
    schemaVersion: 4,
    turnCount: 0,
    kills: 0,
    level: 5,
    fatigue: 0,
    exp: 0,
    expNext: 100,
    baseMaxHp: 100,
    playerMaxHp: 125,
    playerHp: 125,
    mana: 50,
    maxMana: 50,
    igniteTurns: 0,
    igniteDps: 0,
    currentTier: "t1",
    enemyName: "第一階：暮光木樁",
    enemyMaxHp: 220,
    enemyHp: 220,
    enemyFireRes: 0.25,
    enemyDamage: 12,
    weaponBase: { ...defaultBase },
    weaponMods: [],
    armor: { ...DEFAULT_ARMOR, mods: [] },
    inventory: [],
    passivePoints: 1,
    allocatedPassives: ["start"],
    currencies: { ...DEFAULT_CURRENCIES },
    dailyChecks: DEFAULT_DAILY_CHECKS.map((d) => ({ ...d })),
    dungeons: DEFAULT_DUNGEONS.map((dg) => ({ ...dg })),
    logs: [],
  };
}
