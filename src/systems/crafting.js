import { MOD_LIMITS } from "./rules.js";

export const TIER_LABELS = Object.freeze({ 1: "T1", 2: "T2", 3: "T3" });

export const WEAPON_MOD_LIMITS = MOD_LIMITS.weapon;
export const ARMOR_MOD_LIMITS = MOD_LIMITS.armor;

export const ARMOR_PREFIX_POOL = Object.freeze([
  {
    id: "ar_life_flat",
    slot: "prefix",
    name: "堅韌",
    tags: ["life"],
    statKey: "lifeAdd",
    tiers: [
      { tier: 1, min: 70, max: 110, weight: 1 },
      { tier: 2, min: 40, max: 69, weight: 3 },
      { tier: 3, min: 18, max: 39, weight: 6 },
    ],
  },
]);

export const ARMOR_SUFFIX_POOL = Object.freeze([
  {
    id: "ar_fire_res",
    slot: "suffix",
    name: "防火",
    tags: ["fire", "resistance"],
    statKey: "fireResAdd",
    tiers: [
      { tier: 1, min: 0.22, max: 0.32, weight: 1 },
      { tier: 2, min: 0.12, max: 0.21, weight: 3 },
      { tier: 3, min: 0.05, max: 0.11, weight: 6 },
    ],
  },
  {
    id: "ar_regen",
    slot: "suffix",
    name: "回春",
    tags: ["life", "regen"],
    statKey: "regenAdd",
    tiers: [
      { tier: 1, min: 12, max: 20, weight: 1 },
      { tier: 2, min: 6, max: 11, weight: 3 },
      { tier: 3, min: 2, max: 5, weight: 6 },
    ],
  },
]);

function pickWeighted(list) {
  if (!Array.isArray(list) || list.length === 0) return null;
  const total = list.reduce((sum, item) => sum + Math.max(0, item.weight ?? 1), 0);
  if (total <= 0) return list[0];
  let r = Math.random() * total;
  for (const item of list) {
    r -= Math.max(0, item.weight ?? 1);
    if (r <= 0) return item;
  }
  return list[list.length - 1];
}

function randomInRange(min, max, decimals = 3) {
  const safeMin = Number(min ?? 0);
  const safeMax = Number(max ?? safeMin);
  const raw = safeMin + Math.random() * (safeMax - safeMin);
  return Number(raw.toFixed(decimals));
}

function instantiateMod(template) {
  if (!template || typeof template !== "object") return null;
  if (!Array.isArray(template.tiers) || template.tiers.length === 0 || !template.statKey) {
    return { ...template };
  }
  const pickedTier = pickWeighted(template.tiers) ?? template.tiers[0];
  const decimals = template.statKey === "flatMin" ? 0 : 3;
  const rolledValue = randomInRange(pickedTier.min, pickedTier.max, decimals);

  const mod = {
    id: template.id,
    slot: template.slot,
    name: template.name,
    tags: Array.isArray(template.tags) ? [...template.tags] : [],
    tier: pickedTier.tier,
    [template.statKey]: rolledValue,
  };

  if (template.id === "wp_fire_flat") {
    const span = randomInRange(pickedTier.spanMin ?? 4, pickedTier.spanMax ?? 10, 0);
    mod.flatMax = rolledValue + span;
  }

  return mod;
}

function rollUniqueFromPool(pool = [], count = 1) {
  if (!Array.isArray(pool) || pool.length === 0 || count <= 0) return [];
  const available = [...pool];
  const picked = [];
  for (let i = 0; i < count && available.length > 0; i += 1) {
    const chosen = pickWeighted(available);
    if (!chosen) break;
    const mod = instantiateMod(chosen);
    if (mod) picked.push(mod);
    const idx = available.findIndex((item) => item.id === chosen.id);
    if (idx !== -1) available.splice(idx, 1);
  }
  return picked;
}

export function getModCounts(mods = []) {
  const list = Array.isArray(mods) ? mods : [];
  return {
    prefixes: list.filter((m) => m?.slot === "prefix").length,
    suffixes: list.filter((m) => m?.slot === "suffix").length,
  };
}

export function rollWeaponMods(db) {
  const prefixes = rollUniqueFromPool(db?.affixes?.prefixes?.weapon, WEAPON_MOD_LIMITS.prefixes);
  const suffixes = rollUniqueFromPool(db?.affixes?.suffixes?.weapon, WEAPON_MOD_LIMITS.suffixes);
  return [...prefixes, ...suffixes].filter(Boolean);
}

export function rerollWeaponSuffixes(db, currentMods = []) {
  const keptPrefixes = (Array.isArray(currentMods) ? currentMods : []).filter((m) => m?.slot === "prefix");
  const nextSuffixes = rollUniqueFromPool(db?.affixes?.suffixes?.weapon, WEAPON_MOD_LIMITS.suffixes);
  return [...keptPrefixes, ...nextSuffixes].filter(Boolean);
}

export function rerollWeaponPrefixes(db, currentMods = []) {
  const keptSuffixes = (Array.isArray(currentMods) ? currentMods : []).filter((m) => m?.slot === "suffix");
  const nextPrefixes = rollUniqueFromPool(db?.affixes?.prefixes?.weapon, WEAPON_MOD_LIMITS.prefixes);
  return [...nextPrefixes, ...keptSuffixes].filter(Boolean);
}

export function exaltWeaponMod(db, currentMods = []) {
  const safeMods = Array.isArray(currentMods) ? currentMods : [];
  const { prefixes, suffixes } = getModCounts(safeMods);
  if (prefixes >= WEAPON_MOD_LIMITS.prefixes && suffixes >= WEAPON_MOD_LIMITS.suffixes) {
    return { ok: false, reason: "full", mods: safeMods };
  }

  const nextMods = [...safeMods];
  if (prefixes < WEAPON_MOD_LIMITS.prefixes) {
    const pool = (db?.affixes?.prefixes?.weapon ?? []).filter(
      (tpl) => !nextMods.some((m) => m.id === tpl.id)
    );
    const [prefix] = rollUniqueFromPool(pool, 1);
    if (prefix) nextMods.push(prefix);
  } else {
    const pool = (db?.affixes?.suffixes?.weapon ?? []).filter(
      (tpl) => !nextMods.some((m) => m.id === tpl.id)
    );
    const [suffix] = rollUniqueFromPool(pool, 1);
    if (suffix) nextMods.push(suffix);
  }

  return { ok: true, mods: nextMods };
}

export function rollArmorMods() {
  const prefixes = rollUniqueFromPool(ARMOR_PREFIX_POOL, ARMOR_MOD_LIMITS.prefixes);
  const suffixes = rollUniqueFromPool(ARMOR_SUFFIX_POOL, 1);
  return [...prefixes, ...suffixes].filter(Boolean);
}

export function rerollArmorSuffixes(currentMods = []) {
  const keptPrefixes = (Array.isArray(currentMods) ? currentMods : []).filter((m) => m?.slot === "prefix");
  const nextSuffixes = rollUniqueFromPool(ARMOR_SUFFIX_POOL, 1);
  return [...keptPrefixes, ...nextSuffixes].filter(Boolean);
}

export function rerollArmorPrefixes(currentMods = []) {
  const keptSuffixes = (Array.isArray(currentMods) ? currentMods : []).filter((m) => m?.slot === "suffix");
  const nextPrefixes = rollUniqueFromPool(ARMOR_PREFIX_POOL, ARMOR_MOD_LIMITS.prefixes);
  return [...nextPrefixes, ...keptSuffixes].filter(Boolean);
}

export function exaltArmorMod(currentMods = []) {
  const safeMods = Array.isArray(currentMods) ? currentMods : [];
  const { prefixes, suffixes } = getModCounts(safeMods);
  if (prefixes >= ARMOR_MOD_LIMITS.prefixes && suffixes >= ARMOR_MOD_LIMITS.suffixes) {
    return { ok: false, reason: "full", mods: safeMods };
  }

  const nextMods = [...safeMods];
  if (prefixes < ARMOR_MOD_LIMITS.prefixes) {
    const pool = ARMOR_PREFIX_POOL.filter((tpl) => !nextMods.some((m) => m.id === tpl.id));
    const [prefix] = rollUniqueFromPool(pool, 1);
    if (prefix) nextMods.push(prefix);
  } else {
    const pool = ARMOR_SUFFIX_POOL.filter((tpl) => !nextMods.some((m) => m.id === tpl.id));
    const [suffix] = rollUniqueFromPool(pool, 1);
    if (suffix) nextMods.push(suffix);
  }

  return { ok: true, mods: nextMods };
}

export function getItemMods(item) {
  return item?.kind === "armor" ? (item.armor?.mods ?? []) : (item?.mods ?? []);
}

export function getRarityMeta(mods = []) {
  const t1Count = mods.filter((m) => m.tier === 1).length;
  if (t1Count >= 2 && mods.length >= 3) {
    return { key: "exalted", label: "尊崇稀有" };
  }
  if (mods.length >= 2) {
    return { key: "rare", label: "稀有物品" };
  }
  if (mods.length === 1) {
    return { key: "magic", label: "魔法物品" };
  }
  return { key: "normal", label: "普通物品" };
}

export function getSlotSummary(mods = [], kind = "weapon") {
  const p = mods.filter((m) => m.slot === "prefix").length;
  const s = mods.filter((m) => m.slot === "suffix").length;
  const limits = kind === "armor" ? ARMOR_MOD_LIMITS : WEAPON_MOD_LIMITS;
  return `P ${p}/${limits.prefixes} · S ${s}/${limits.suffixes}`;
}

export function getSalvageValue(item) {
  const mods = getItemMods(item);
  const t1Bonus = mods.filter((m) => m.tier === 1).length;
  return 2 + Math.floor(mods.length / 2) + t1Bonus;
}

export function formatModDesc(mod) {
  if (mod.flatMin || mod.flatMax) {
    return `附加 ${mod.flatMin ?? 0} 至 ${mod.flatMax ?? 0} 點額外火焰傷害`;
  }
  if (mod.lifeAdd) return `+${Math.round(mod.lifeAdd)} 最大生命`;
  if (mod.fireResAdd) return `+${Math.round(mod.fireResAdd * 100)}% 火焰抗性`;
  if (mod.regenAdd) return `每回合回復 ${Math.round(mod.regenAdd)} 生命`;
  if (mod.inc) return `增加 ${Math.round(mod.inc * 100)}% 火焰傷害`;
  if (mod.more) return `更多 ${Math.round(mod.more * 100)}% 火焰傷害`;
  if (mod.flatCrit) return `+${(mod.flatCrit * 100).toFixed(1)}% 額外基礎暴擊率`;
  if (mod.critInc) return `增加 ${Math.round(mod.critInc * 100)}% 暴擊率`;
  if (mod.critMultiFlat) return `+${Math.round(mod.critMultiFlat * 100)}% 額外暴擊傷害加成`;
  if (mod.firePen) return `傷害穿透 ${Math.round(mod.firePen * 100)}% 火焰抗性`;
  return mod.name;
}

export function findModTemplate(DB, mod) {
  if (!mod?.id) return null;
  const pools = [
    ...(DB?.affixes?.prefixes?.weapon ?? []),
    ...(DB?.affixes?.prefixes?.armour ?? []),
    ...(DB?.affixes?.suffixes?.weapon ?? []),
    ...(DB?.affixes?.suffixes?.jewellery ?? []),
    ...ARMOR_PREFIX_POOL,
    ...ARMOR_SUFFIX_POOL,
  ];
  return pools.find((t) => t.id === mod.id) ?? null;
}

export function formatRollRangeText(DB, mod) {
  const tpl = findModTemplate(DB, mod);
  const tierSpec = tpl?.tiers?.find((t) => t.tier === mod.tier) ?? tpl?.tiers?.[0];
  if (tierSpec) {
    if (mod.id === "wp_fire_flat") {
      const minLo = tierSpec.min;
      const minHi = tierSpec.max;
      const maxLo = tierSpec.min + (tierSpec.spanMin ?? 4);
      const maxHi = tierSpec.max + (tierSpec.spanMax ?? 10);
      return `T${tierSpec.tier} 區間：附加 ${minLo}-${minHi} 至 ${maxLo}-${maxHi} 火焰`;
    }
    const isPct = typeof tierSpec.max === "number" && tierSpec.max <= 1 && mod.statKey !== "flatCrit";
    if (mod.statKey === "flatCrit") {
      return `T${tierSpec.tier} 區間：+${(tierSpec.min * 100).toFixed(1)}%–${(tierSpec.max * 100).toFixed(1)}%`;
    }
    if (isPct) {
      return `T${tierSpec.tier} 區間：${Math.round(tierSpec.min * 100)}%–${Math.round(tierSpec.max * 100)}%`;
    }
    return `T${tierSpec.tier} 區間：${tierSpec.min}–${tierSpec.max}`;
  }
  if (mod.flatMin || mod.flatMax) return `數值：${mod.flatMin ?? 0}–${mod.flatMax ?? 0}`;
  return "無區間資料";
}

export function formatDelta(label, diff, unit = "", decimals = 0) {
  const eps = decimals > 0 ? 0.05 : 0.01;
  const cls = diff > eps ? "delta-pos" : diff < -eps ? "delta-neg" : "delta-eq";
  const sign = diff > eps ? "+" : "";
  const valText = decimals > 0 ? diff.toFixed(decimals) : Math.round(diff);
  return `<span class="${cls}">${label} ${sign}${valText}${unit}</span>`;
}

export function getWeaponAvgAndCrit(baseObj, mods = []) {
  let flatMin = 0;
  let flatMax = 0;
  let flatCrit = 0;
  for (const m of mods) {
    if (typeof m.flatMin === "number") flatMin += m.flatMin;
    if (typeof m.flatMax === "number") flatMax += m.flatMax;
    if (typeof m.flatCrit === "number") flatCrit += m.flatCrit;
  }
  const minDmg = (baseObj?.baseMin ?? 0) + flatMin;
  const maxDmg = (baseObj?.baseMax ?? 0) + flatMax;
  return {
    avgDmg: (minDmg + maxDmg) / 2,
    critPct: ((baseObj?.baseCrit ?? 0) + flatCrit) * 100,
    modCount: mods.length,
  };
}