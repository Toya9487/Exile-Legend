export const BASE_RULES = Object.freeze({
  attributes: Object.freeze({
    per10Str: Object.freeze({ maxLife: 5, meleePhysInc: 0.02 }),
    per10Dex: Object.freeze({ accuracy: 20, evasionInc: 0.02 }),
    per10Int: Object.freeze({ maxMana: 5, energyShieldInc: 0.02 }),
    requirementCheckEnabled: true,
  }),

  characterStart: Object.freeze({
    evasionFlat: 15,
    esRechargePerSec: 0.2,
    baseCritMulti: 1.5,
    manaRegenPerSecPct: 0.018,
  }),

  dualWield: Object.freeze({
    attackBlockChance: 0.15,
    moreAttackSpeed: 0.1,
  }),

  charges: Object.freeze({
    maxEndurance: 3,
    maxFrenzy: 3,
    maxPower: 3,
    maxBlood: 5,
    maxInspiration: 5,
    perEndurance: Object.freeze({ allEleRes: 0.04, physDamageReduction: 0.04 }),
    perFrenzy: Object.freeze({ attackSpeedInc: 0.04, castSpeedInc: 0.04, moreDamage: 0.04 }),
    perPower: Object.freeze({ globalCritChanceInc: 0.4 }),
  }),

  caps: Object.freeze({
    maxTotems: 1,
    maxMines: 15,
    maxTraps: 15,

    esLeechCapPct: 0.1,
    lifeLeechCapPct: 0.1,
    manaLeechCapPct: 0.1,
    esLeechRatePerSecPct: 0.1,
    lifeLeechRatePerSecPct: 0.2,
    manaLeechRatePerSecPct: 0.2,

    maxAttackBlock: 0.75,
    maxSpellBlock: 0.75,
    maxDodge: 0.75,
    maxSpellDodge: 0.75,
    maxChaosRes: 0.75,
    maxColdRes: 0.75,
    maxFireRes: 0.75,
    maxLightningRes: 0.75,
    maxPhysDamageReduction: 0.9,

    maxRage: 50,
    maxRampage: 1000,
    rampageMoveSpeedPerStacks: Object.freeze({ step: 20, inc: 0.01 }),
    rampageDamagePerStacks: Object.freeze({ step: 10, inc: 0.02 }),

    maxBladeFlurryStages: 6,
    maxCallOfSteelShards: 12,
    maxVirulentAffliction: 10,
    maxDarknessStacks: 5000,
    maxCrestNovaStacks: 20,
    maxExplosiveArrowCharges: 5,
    maxBeamStages: 8,
    maxViperStrikeOrbs: 4,
    maxTalismanDegenStacks: null,

    maxGolems: 1,
    maxCurses: 1,
  }),

  perLevel: Object.freeze({
    passivePoints: 1,
    maxLife: 12,
    accuracy: 2,
    maxMana: 6,
  }),
});

export const MOD_LIMITS = Object.freeze({
  weapon: Object.freeze({ prefixes: 1, suffixes: 2 }),
  armor: Object.freeze({ prefixes: 1, suffixes: 2 }),
  tierWeights: Object.freeze({ T1: 5, T2: 15, T3: 30 }),
});

export const CHARACTER_CLASSES = Object.freeze({
  marauder: Object.freeze({
    id: "marauder",
    name: "野蠻人",
    baseStats: Object.freeze({ str: 32, dex: 14, int: 14 }),
    ascendancies: Object.freeze([
      Object.freeze({ id: "juggernaut", name: "勇士" }),
      Object.freeze({ id: "berserker", name: "暴徒" }),
      Object.freeze({ id: "chieftain", name: "酋長" }),
    ]),
  }),
  ranger: Object.freeze({
    id: "ranger",
    name: "弓箭手",
    baseStats: Object.freeze({ str: 14, dex: 32, int: 14 }),
    ascendancies: Object.freeze([
      Object.freeze({ id: "deadeye", name: "銳眼" }),
      Object.freeze({ id: "warden", name: "守林" }),
      Object.freeze({ id: "pathfinder", name: "追獵" }),
    ]),
  }),
  witch: Object.freeze({
    id: "witch",
    name: "魔法師",
    baseStats: Object.freeze({ str: 14, dex: 14, int: 32 }),
    ascendancies: Object.freeze([
      Object.freeze({ id: "elementalist", name: "元素" }),
      Object.freeze({ id: "necromancer", name: "死靈" }),
      Object.freeze({ id: "occultist", name: "秘術" }),
    ]),
  }),
  duelist: Object.freeze({
    id: "duelist",
    name: "決鬥者",
    baseStats: Object.freeze({ str: 23, dex: 23, int: 14 }),
    ascendancies: Object.freeze([
      Object.freeze({ id: "slayer", name: "處刑" }),
      Object.freeze({ id: "gladiator", name: "衛士" }),
      Object.freeze({ id: "champion", name: "冠軍" }),
    ]),
  }),
  templar: Object.freeze({
    id: "templar",
    name: "聖騎士",
    baseStats: Object.freeze({ str: 23, dex: 14, int: 23 }),
    ascendancies: Object.freeze([
      Object.freeze({ id: "inquisitor", name: "判官" }),
      Object.freeze({ id: "hierophant", name: "聖宗" }),
      Object.freeze({ id: "guardian", name: "守護" }),
    ]),
  }),
  shadow: Object.freeze({
    id: "shadow",
    name: "影刺客",
    baseStats: Object.freeze({ str: 14, dex: 23, int: 23 }),
    ascendancies: Object.freeze([
      Object.freeze({ id: "assassin", name: "暗影" }),
      Object.freeze({ id: "trickster", name: "詐欺" }),
      Object.freeze({ id: "saboteur", name: "破壞" }),
    ]),
  }),
  scion: Object.freeze({
    id: "scion",
    name: "遊蕩者",
    baseStats: Object.freeze({ str: 20, dex: 20, int: 20 }),
    ascendancies: Object.freeze([
      Object.freeze({ id: "ascendant_divine", name: "神使" }),
      Object.freeze({ id: "ascendant_relic", name: "遺守" }),
      Object.freeze({ id: "ascendant_radiant", name: "輝耀" }),
    ]),
  }),
});

export const CHARACTER_CLASS_LIST = Object.freeze(Object.values(CHARACTER_CLASSES));
export const MAX_ASCENDANCY_POINTS = 8;

export const ASCENDANCY_TREES = Object.freeze({
  juggernaut: Object.freeze({ nodes: Object.freeze([]) }),
  berserker: Object.freeze({ nodes: Object.freeze([]) }),
  chieftain: Object.freeze({ nodes: Object.freeze([]) }),
  deadeye: Object.freeze({ nodes: Object.freeze([]) }),
  warden: Object.freeze({ nodes: Object.freeze([]) }),
  pathfinder: Object.freeze({ nodes: Object.freeze([]) }),
  elementalist: Object.freeze({ nodes: Object.freeze([]) }),
  necromancer: Object.freeze({ nodes: Object.freeze([]) }),
  occultist: Object.freeze({ nodes: Object.freeze([]) }),
  slayer: Object.freeze({ nodes: Object.freeze([]) }),
  gladiator: Object.freeze({ nodes: Object.freeze([]) }),
  champion: Object.freeze({ nodes: Object.freeze([]) }),
  inquisitor: Object.freeze({ nodes: Object.freeze([]) }),
  hierophant: Object.freeze({ nodes: Object.freeze([]) }),
  guardian: Object.freeze({ nodes: Object.freeze([]) }),
  assassin: Object.freeze({ nodes: Object.freeze([]) }),
  trickster: Object.freeze({ nodes: Object.freeze([]) }),
  saboteur: Object.freeze({ nodes: Object.freeze([]) }),
  ascendant_divine: Object.freeze({ nodes: Object.freeze([]) }),
  ascendant_relic: Object.freeze({ nodes: Object.freeze([]) }),
  ascendant_radiant: Object.freeze({ nodes: Object.freeze([]) }),
});

export const BLOODLINE_ASCENDANCY_REGISTRY = Object.freeze({});
export const BLOODLINE_TREES = Object.freeze({});

export const EXP_TABLE = Object.freeze([
  0, 525, 1760, 3781, 7184, 12186, 19324, 29377, 43181, 61693,
  85990, 117506, 157384, 207736, 269997, 346462, 439268, 551295, 685171, 843709,
  1030734, 1249629, 1504995, 1800847, 2142652, 2535122, 2984677, 3496798, 4080655, 4742836,
  5490247, 6334393, 7283446, 8348398, 9541110, 10874351, 12361842, 14018289, 15859432, 17905634,
  20171471, 22679999, 25456123, 28517857, 31897771, 35621447, 39721017, 44225461, 49176560, 54607467,
  60565335, 67094245, 74247659, 82075627, 90631041, 99984974, 110197515, 121340161, 133497202, 146749362,
  161191120, 176922628, 194049893, 212684946, 232956711, 255001620, 278952403, 304972236, 333233648, 363906163,
  397194041, 433312945, 472476370, 514937180, 560961898, 610815862, 664824416, 723298169, 786612664, 855129128,
  929261318, 1009443795, 1096169525, 1189918242, 1291270350, 1400795257, 1519130326, 1646943474, 1784977296, 1934009687,
  2094900291, 2268549086, 2455921256, 2658074992, 2876116901, 3111280300, 3364828162, 3638186694, 3932818530, 4250334444,
]);

export const MAX_LEVEL = EXP_TABLE.length;

export function getClassDef(classId) {
  return CHARACTER_CLASSES[classId] ?? CHARACTER_CLASSES.scion;
}

export function getAscendancyDef(classId, ascendancyId) {
  const cls = getClassDef(classId);
  return cls.ascendancies.find((a) => a.id === ascendancyId) ?? null;
}

export function getRequiredExpForNextLevel(level) {
  if (level >= MAX_LEVEL) return 0;
  return EXP_TABLE[level] - EXP_TABLE[level - 1];
}

export function computeEffectiveKillExp(baseExp, playerLevel, monsterLevel, eventMult = 1) {
  const diff = playerLevel - monsterLevel;
  const penalty = diff > 8 ? Math.max(0.15, 1 - (diff - 8) * 0.05) : 1;
  return Math.max(1, Math.round(baseExp * penalty * eventMult));
}

export function computeAttributeImplicitBonuses(attrs = {}, overrides = {}) {
  const str = Math.max(0, Number(attrs.str ?? 0));
  const dex = Math.max(0, Number(attrs.dex ?? 0));
  const int = Math.max(0, Number(attrs.int ?? 0));

  const strSteps = Math.floor(str / 10);
  const dexSteps = Math.floor(dex / 10);
  const intSteps = Math.floor(int / 10);

  const rules = BASE_RULES.attributes;
  return {
    lifeFromStr: strSteps * rules.per10Str.maxLife + (overrides.lifeFromStrAdd ?? 0),
    meleePhysIncFromStr: strSteps * rules.per10Str.meleePhysInc + (overrides.meleePhysIncAdd ?? 0),
    accuracyFromDex: dexSteps * rules.per10Dex.accuracy + (overrides.accuracyFromDexAdd ?? 0),
    evasionIncFromDex: dexSteps * rules.per10Dex.evasionInc + (overrides.evasionIncAdd ?? 0),
    manaFromInt: intSteps * rules.per10Int.maxMana + (overrides.manaFromIntAdd ?? 0),
    esIncFromInt: intSteps * rules.per10Int.energyShieldInc + (overrides.esIncFromIntAdd ?? 0),
  };
}

export function resolveCap(baseCapKey, bonus = 0) {
  const baseVal = BASE_RULES.caps[baseCapKey];
  if (typeof baseVal !== "number") return null;
  return baseVal + bonus;
}

export function checkRequirement(attrs = {}, req = {}) {
  if (!BASE_RULES.attributes.requirementCheckEnabled) {
    return { ok: true, missing: {} };
  }
  const str = Number(attrs.str ?? 0);
  const dex = Number(attrs.dex ?? 0);
  const int = Number(attrs.int ?? 0);
  const missing = {};
  if (req.str && str < req.str) missing.str = req.str - str;
  if (req.dex && dex < req.dex) missing.dex = req.dex - dex;
  if (req.int && int < req.int) missing.int = req.int - int;
  return { ok: Object.keys(missing).length === 0, missing };
}
