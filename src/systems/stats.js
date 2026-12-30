import { BASE_RULES, computeAttributeImplicitBonuses, resolveCap } from "./rules.js";

function toFiniteNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clampCharge(value, maxCharges) {
  const safeMax = Math.max(0, Math.floor(toFiniteNumber(maxCharges, 0)));
  const raw = Math.max(0, Math.floor(toFiniteNumber(value, 0)));
  return Math.min(safeMax, raw);
}

export function computeStats(state, extra = {}) {
  const s = state ?? {};
  const base = s.weaponBase ?? { baseMin: 10, baseMax: 16, baseCrit: 0.06 };
  const mods = Array.isArray(s.weaponMods) ? s.weaponMods : [];
  const armor = s.armor ?? {};
  const armorMods = Array.isArray(armor.mods) ? armor.mods : [];
  const character = s.character ?? {};
  const attributes = character.attributes ?? { str: 0, dex: 0, int: 0 };

  const level = Math.max(1, Math.floor(toFiniteNumber(s.level, 1)));
  const levelSteps = Math.max(0, level - 1);

  const attrBonuses = computeAttributeImplicitBonuses(attributes, extra.attrOverrides ?? {});

  const chargeCapBonus = extra.chargeCapBonus ?? {};
  const chargeState = s.charges ?? character.charges ?? {};
  const chargeCaps = {
    endurance: Math.max(0, BASE_RULES.charges.maxEndurance + toFiniteNumber(chargeCapBonus.endurance, 0)),
    frenzy: Math.max(0, BASE_RULES.charges.maxFrenzy + toFiniteNumber(chargeCapBonus.frenzy, 0)),
    power: Math.max(0, BASE_RULES.charges.maxPower + toFiniteNumber(chargeCapBonus.power, 0)),
    blood: Math.max(0, BASE_RULES.charges.maxBlood + toFiniteNumber(chargeCapBonus.blood, 0)),
    inspiration: Math.max(0, BASE_RULES.charges.maxInspiration + toFiniteNumber(chargeCapBonus.inspiration, 0)),
  };
  const charges = {
    endurance: clampCharge(chargeState.endurance, chargeCaps.endurance),
    frenzy: clampCharge(chargeState.frenzy, chargeCaps.frenzy),
    power: clampCharge(chargeState.power, chargeCaps.power),
    blood: clampCharge(chargeState.blood, chargeCaps.blood),
    inspiration: clampCharge(chargeState.inspiration, chargeCaps.inspiration),
  };

  const enduranceBonus = {
    allEleRes: charges.endurance * BASE_RULES.charges.perEndurance.allEleRes,
    physDamageReduction: charges.endurance * BASE_RULES.charges.perEndurance.physDamageReduction,
  };
  const frenzyBonus = {
    attackSpeedInc: charges.frenzy * BASE_RULES.charges.perFrenzy.attackSpeedInc,
    castSpeedInc: charges.frenzy * BASE_RULES.charges.perFrenzy.castSpeedInc,
    moreDamage: Math.pow(1 + BASE_RULES.charges.perFrenzy.moreDamage, charges.frenzy),
  };
  const powerBonus = {
    globalCritChanceInc: charges.power * BASE_RULES.charges.perPower.globalCritChanceInc,
  };

  let baseMin = toFiniteNumber(base.baseMin, 10);
  let baseMax = toFiniteNumber(base.baseMax, 16);
  let inc = toFiniteNumber(extra.passiveInc, 0) + attrBonuses.meleePhysIncFromStr;
  let moreProd = toFiniteNumber(extra.linkMore, 1) * frenzyBonus.moreDamage;
  let critChance = toFiniteNumber(base.baseCrit, 0.06);
  let critMulti = toFiniteNumber(extra.baseCritMulti, BASE_RULES.characterStart.baseCritMulti);
  let firePen = 0;
  let attackSpeedInc = frenzyBonus.attackSpeedInc;
  let castSpeedInc = frenzyBonus.castSpeedInc;
  let moreAttackSpeed = 1;
  let accuracyFlat = attrBonuses.accuracyFromDex + levelSteps * BASE_RULES.perLevel.accuracy;
  let evasionFlat = toFiniteNumber(extra.baseEvasion, BASE_RULES.characterStart.evasionFlat);
  let evasionInc = attrBonuses.evasionIncFromDex;
  let esInc = attrBonuses.esIncFromInt;
  let blockChance = 0;
  let spellBlockChance = 0;

  for (const m of [...mods, ...armorMods]) {
    if (!m || typeof m !== "object") continue;
    if (typeof m.addMin === "number") baseMin += m.addMin;
    if (typeof m.addMax === "number") baseMax += m.addMax;
    if (typeof m.flatMin === "number") baseMin += m.flatMin;
    if (typeof m.flatMax === "number") baseMax += m.flatMax;
    if (typeof m.inc === "number") inc += m.inc;
    if (typeof m.more === "number") moreProd *= 1 + m.more;
    if (typeof m.critAdd === "number") critChance += m.critAdd;
    if (typeof m.flatCrit === "number") critChance += m.flatCrit;
    if (typeof m.critInc === "number") critChance *= 1 + m.critInc;
    if (typeof m.critMultiAdd === "number") critMulti += m.critMultiAdd;
    if (typeof m.critMultiFlat === "number") critMulti += m.critMultiFlat;
    if (typeof m.firePen === "number") firePen += m.firePen;
    if (typeof m.attackSpeedInc === "number") attackSpeedInc += m.attackSpeedInc;
    if (typeof m.castSpeedInc === "number") castSpeedInc += m.castSpeedInc;
    if (typeof m.accuracyAdd === "number") accuracyFlat += m.accuracyAdd;
    if (typeof m.evasionAdd === "number") evasionFlat += m.evasionAdd;
    if (typeof m.evasionInc === "number") evasionInc += m.evasionInc;
    if (typeof m.esInc === "number") esInc += m.esInc;
    if (typeof m.blockChance === "number") blockChance += m.blockChance;
    if (typeof m.spellBlockChance === "number") spellBlockChance += m.spellBlockChance;
  }

  critChance += powerBonus.globalCritChanceInc;

  const isDualWield = Boolean(s.isDualWield ?? extra.isDualWield);
  if (isDualWield) {
    blockChance += toFiniteNumber(extra.dualWieldBlockChance, BASE_RULES.dualWield.attackBlockChance);
    moreAttackSpeed *= 1 + toFiniteNumber(extra.dualWieldMoreAttackSpeed, BASE_RULES.dualWield.moreAttackSpeed);
    moreProd *= moreAttackSpeed;
  }

  const levelBonusLife = levelSteps * BASE_RULES.perLevel.maxLife;
  const levelBonusMana = levelSteps * BASE_RULES.perLevel.maxMana;
  const baseMaxHp = toFiniteNumber(s.baseMaxHp, 100);
  const armorLife = toFiniteNumber(armor.life, 0);
  const maxHp = Math.max(1, baseMaxHp + armorLife + attrBonuses.lifeFromStr + levelBonusLife);

  const baseMaxMana = Math.max(50, toFiniteNumber(s.baseMaxMana ?? s.maxMana, 50));
  const maxMana = Math.max(1, baseMaxMana + attrBonuses.manaFromInt + levelBonusMana);

  const capBonus = extra.capBonus ?? {};
  const caps = {
    maxAttackBlock: resolveCap("maxAttackBlock", capBonus.maxAttackBlock ?? 0),
    maxSpellBlock: resolveCap("maxSpellBlock", capBonus.maxSpellBlock ?? 0),
    maxDodge: resolveCap("maxDodge", capBonus.maxDodge ?? 0),
    maxSpellDodge: resolveCap("maxSpellDodge", capBonus.maxSpellDodge ?? 0),
    maxChaosRes: resolveCap("maxChaosRes", capBonus.maxChaosRes ?? 0),
    maxColdRes: resolveCap("maxColdRes", capBonus.maxColdRes ?? 0),
    maxFireRes: resolveCap("maxFireRes", capBonus.maxFireRes ?? 0),
    maxLightningRes: resolveCap("maxLightningRes", capBonus.maxLightningRes ?? 0),
    maxPhysDamageReduction: resolveCap("maxPhysDamageReduction", capBonus.maxPhysDamageReduction ?? 0),
    maxRage: resolveCap("maxRage", capBonus.maxRage ?? 0),
    maxRampage: resolveCap("maxRampage", capBonus.maxRampage ?? 0),
    maxTotems: resolveCap("maxTotems", capBonus.maxTotems ?? 0),
    maxMines: resolveCap("maxMines", capBonus.maxMines ?? 0),
    maxTraps: resolveCap("maxTraps", capBonus.maxTraps ?? 0),
    maxGolems: resolveCap("maxGolems", capBonus.maxGolems ?? 0),
    maxCurses: resolveCap("maxCurses", capBonus.maxCurses ?? 0),
  };

  const effectiveBlockChance = Math.min(caps.maxAttackBlock ?? 0.75, Math.max(0, blockChance));
  const effectiveSpellBlockChance = Math.min(caps.maxSpellBlock ?? 0.75, Math.max(0, spellBlockChance));
  const effectiveEvasion = Math.max(0, evasionFlat * (1 + evasionInc));
  const effectivePhysReduction = Math.min(
    caps.maxPhysDamageReduction ?? 0.9,
    Math.max(0, enduranceBonus.physDamageReduction + toFiniteNumber(extra.physDamageReductionAdd, 0))
  );

  return {
    baseMin,
    baseMax,
    baseDamage: (baseMin + baseMax) / 2,
    inc,
    moreProd,
    critChance: Math.max(0, Math.min(1, critChance)),
    critMulti: Math.max(1, critMulti),
    firePen: Math.max(0, firePen),
    attackSpeedInc,
    castSpeedInc,
    moreAttackSpeed,
    isDualWield,
    blockChance: effectiveBlockChance,
    spellBlockChance: effectiveSpellBlockChance,
    accuracy: Math.max(0, accuracyFlat),
    evasion: effectiveEvasion,
    esInc,
    maxHp,
    maxMana,
    levelBonusLife,
    levelBonusMana,
    manaRegenPerSecPct: BASE_RULES.characterStart.manaRegenPerSecPct,
    esRechargePerSec: BASE_RULES.characterStart.esRechargePerSec,
    charges,
    chargeCaps,
    enduranceBonus,
    frenzyBonus,
    powerBonus,
    attrBonuses,
    caps,
    effectivePhysReduction,
  };
}
