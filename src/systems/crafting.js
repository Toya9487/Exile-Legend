import { MOD_LIMITS } from "./rules.js";

export const TIER_LABELS = Object.freeze({ 1: "T1", 2: "T2", 3: "T3" });

export const WEAPON_MOD_LIMITS = MOD_LIMITS.weapon;
export const ARMOR_MOD_LIMITS = MOD_LIMITS.armor;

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

export function resolveItemTags(db, itemOrSpec = null) {
  const tags = new Set();
  const bases = Array.isArray(db?.items?.bases) ? db.items.bases : [];

  if (typeof itemOrSpec === "string") {
    tags.add(itemOrSpec);
  } else if (itemOrSpec && typeof itemOrSpec === "object") {
    if (Array.isArray(itemOrSpec.tags)) {
      itemOrSpec.tags.forEach((t) => t && tags.add(t));
    }
    const baseId = itemOrSpec.baseId ?? itemOrSpec.armor?.baseId ?? null;
    if (baseId) {
      const base = bases.find((b) => b.id === baseId);
      if (base?.tags) base.tags.forEach((t) => t && tags.add(t));
      if (base?.equipSlot) tags.add(base.equipSlot);
    }

    const slot = itemOrSpec.equipSlot ?? itemOrSpec.slot ?? itemOrSpec.kind ?? null;
    if (slot === "weapon") tags.add("weapon");
    if (slot === "armor" || slot === "armour" || ["body", "helmet", "gloves", "boots"].includes(slot)) {
      tags.add("armour");
      if (slot && slot !== "armor") tags.add(slot);
    }
    if (["amulet", "ring", "belt", "jewellery", "accessory"].includes(slot)) {
      tags.add("jewellery");
      tags.add("accessory");
      if (slot) tags.add(slot);
    }
    if (slot === "offhand") tags.add("offhand");
  }

  return Array.from(tags);
}

function getPoolByTags(db, slotType, itemTags = []) {
  const tagSet = new Set(itemTags);
  if (tagSet.has("no_combat_mods")) return [];

  const sectionKey = slotType === "prefix" ? "prefixes" : "suffixes";
  const pools = db?.affixes?.[sectionKey] ?? {};

  let candidatePool = [];
  if (tagSet.has("weapon")) {
    candidatePool = pools.weapon ?? [];
  } else if (tagSet.has("jewellery") || tagSet.has("accessory")) {
    candidatePool = pools.jewellery ?? [];
  } else if (tagSet.has("armour") || tagSet.has("shield") || tagSet.has("offhand")) {
    candidatePool = pools.armour ?? [];
  } else {
    candidatePool = pools.weapon ?? pools.armour ?? [];
  }

  return candidatePool.filter((tpl) => {
    if (!tpl || typeof tpl !== "object") return false;
    const excludes = Array.isArray(tpl.excludeTags) ? tpl.excludeTags : [];
    if (excludes.some((t) => tagSet.has(t))) return false;

    const required = Array.isArray(tpl.tags) ? tpl.tags : [];
    if (required.length === 0) return true;
    const domainTags = ["weapon", "armour", "jewellery", "accessory", "offhand", "shield", "quiver"];
    const hasDomainReq = required.some((t) => domainTags.includes(t));
    if (!hasDomainReq) return true;
    return required.some((t) => tagSet.has(t));
  });
}

export function getModLimitsForTags(itemTags = []) {
  const tagSet = new Set(itemTags);
  if (tagSet.has("weapon")) return WEAPON_MOD_LIMITS;
  return ARMOR_MOD_LIMITS;
}

export function getModCounts(mods = []) {
  const list = Array.isArray(mods) ? mods : [];
  return {
    prefixes: list.filter((m) => m?.slot === "prefix").length,
    suffixes: list.filter((m) => m?.slot === "suffix").length,
  };
}

export function rollModsByTags(db, itemOrSpec = "weapon") {
  const tags = resolveItemTags(db, itemOrSpec);
  const limits = getModLimitsForTags(tags);
  const prefixPool = getPoolByTags(db, "prefix", tags);
  const suffixPool = getPoolByTags(db, "suffix", tags);

  const prefixes = rollUniqueFromPool(prefixPool, limits.prefixes);
  const suffixes = rollUniqueFromPool(suffixPool, limits.suffixes);
  return [...prefixes, ...suffixes].filter(Boolean);
}

export function rollWeaponMods(db, itemOrSpec = "weapon") {
  const tags = resolveItemTags(db, itemOrSpec);
  const mergedTags = tags.includes("weapon") ? tags : ["weapon", ...tags];
  return rollModsByTags(db, mergedTags);
}

export function rerollWeaponSuffixes(db, currentMods = [], itemOrSpec = "weapon") {
  const tags = resolveItemTags(db, itemOrSpec);
  const mergedTags = tags.includes("weapon") ? tags : ["weapon", ...tags];
  const keptPrefixes = (Array.isArray(currentMods) ? currentMods : []).filter((m) => m?.slot === "prefix");
  const suffixPool = getPoolByTags(db, "suffix", mergedTags);
  const nextSuffixes = rollUniqueFromPool(suffixPool, WEAPON_MOD_LIMITS.suffixes);
  return [...keptPrefixes, ...nextSuffixes].filter(Boolean);
}

export function rerollWeaponPrefixes(db, currentMods = [], itemOrSpec = "weapon") {
  const tags = resolveItemTags(db, itemOrSpec);
  const mergedTags = tags.includes("weapon") ? tags : ["weapon", ...tags];
  const keptSuffixes = (Array.isArray(currentMods) ? currentMods : []).filter((m) => m?.slot === "suffix");
  const prefixPool = getPoolByTags(db, "prefix", mergedTags);
  const nextPrefixes = rollUniqueFromPool(prefixPool, WEAPON_MOD_LIMITS.prefixes);
  return [...nextPrefixes, ...keptSuffixes].filter(Boolean);
}

export function exaltWeaponMod(db, currentMods = [], itemOrSpec = "weapon") {
  const tags = resolveItemTags(db, itemOrSpec);
  const mergedTags = tags.includes("weapon") ? tags : ["weapon", ...tags];
  const safeMods = Array.isArray(currentMods) ? currentMods : [];
  const { prefixes, suffixes } = getModCounts(safeMods);
  if (prefixes >= WEAPON_MOD_LIMITS.prefixes && suffixes >= WEAPON_MOD_LIMITS.suffixes) {
    return { ok: false, reason: "full", mods: safeMods };
  }

  const nextMods = [...safeMods];
  if (prefixes < WEAPON_MOD_LIMITS.prefixes) {
    const pool = getPoolByTags(db, "prefix", mergedTags).filter(
      (tpl) => !nextMods.some((m) => m.id === tpl.id)
    );
    const [prefix] = rollUniqueFromPool(pool, 1);
    if (prefix) nextMods.push(prefix);
  } else {
    const pool = getPoolByTags(db, "suffix", mergedTags).filter(
      (tpl) => !nextMods.some((m) => m.id === tpl.id)
    );
    const [suffix] = rollUniqueFromPool(pool, 1);
    if (suffix) nextMods.push(suffix);
  }

  return { ok: true, mods: nextMods };
}

export function rollArmorMods(db, itemOrSpec = "armour") {
  const tags = resolveItemTags(db, itemOrSpec);
  const mergedTags = tags.includes("armour") ? tags : ["armour", ...tags];
  return rollModsByTags(db, mergedTags);
}

export function rerollArmorSuffixes(dbOrMods, currentModsOrSpec = [], maybeSpec = "armour") {
  const hasDb = dbOrMods && typeof dbOrMods === "object" && dbOrMods.affixes;
  const db = hasDb ? dbOrMods : null;
  const currentMods = hasDb ? currentModsOrSpec : dbOrMods;
  const itemOrSpec = hasDb ? maybeSpec : currentModsOrSpec;

  const tags = resolveItemTags(db, itemOrSpec);
  const mergedTags = tags.includes("armour") ? tags : ["armour", ...tags];
  const keptPrefixes = (Array.isArray(currentMods) ? currentMods : []).filter((m) => m?.slot === "prefix");
  const suffixPool = getPoolByTags(db, "suffix", mergedTags);
  const nextSuffixes = rollUniqueFromPool(suffixPool, 1);
  return [...keptPrefixes, ...nextSuffixes].filter(Boolean);
}

export function rerollArmorPrefixes(dbOrMods, currentModsOrSpec = [], maybeSpec = "armour") {
  const hasDb = dbOrMods && typeof dbOrMods === "object" && dbOrMods.affixes;
  const db = hasDb ? dbOrMods : null;
  const currentMods = hasDb ? currentModsOrSpec : dbOrMods;
  const itemOrSpec = hasDb ? maybeSpec : currentModsOrSpec;

  const tags = resolveItemTags(db, itemOrSpec);
  const mergedTags = tags.includes("armour") ? tags : ["armour", ...tags];
  const keptSuffixes = (Array.isArray(currentMods) ? currentMods : []).filter((m) => m?.slot === "suffix");
  const prefixPool = getPoolByTags(db, "prefix", mergedTags);
  const nextPrefixes = rollUniqueFromPool(prefixPool, ARMOR_MOD_LIMITS.prefixes);
  return [...nextPrefixes, ...keptSuffixes].filter(Boolean);
}

export function exaltArmorMod(dbOrMods, currentModsOrSpec = [], maybeSpec = "armour") {
  const hasDb = dbOrMods && typeof dbOrMods === "object" && dbOrMods.affixes;
  const db = hasDb ? dbOrMods : null;
  const currentMods = hasDb ? currentModsOrSpec : dbOrMods;
  const itemOrSpec = hasDb ? maybeSpec : currentModsOrSpec;

  const tags = resolveItemTags(db, itemOrSpec);
  const mergedTags = tags.includes("armour") ? tags : ["armour", ...tags];
  const safeMods = Array.isArray(currentMods) ? currentMods : [];
  const { prefixes, suffixes } = getModCounts(safeMods);
  if (prefixes >= ARMOR_MOD_LIMITS.prefixes && suffixes >= ARMOR_MOD_LIMITS.suffixes) {
    return { ok: false, reason: "full", mods: safeMods };
  }

  const nextMods = [...safeMods];
  if (prefixes < ARMOR_MOD_LIMITS.prefixes) {
    const pool = getPoolByTags(db, "prefix", mergedTags).filter(
      (tpl) => !nextMods.some((m) => m.id === tpl.id)
    );
    const [prefix] = rollUniqueFromPool(pool, 1);
    if (prefix) nextMods.push(prefix);
  } else {
    const pool = getPoolByTags(db, "suffix", mergedTags).filter(
      (tpl) => !nextMods.some((m) => m.id === tpl.id)
    );
    const [suffix] = rollUniqueFromPool(pool, 1);
    if (suffix) nextMods.push(suffix);
  }

  return { ok: true, mods: nextMods };
}

export function getItemMods(item) {
  return item?.kind === "armor" ? (item.armor?.mods ?? []) : (item?.mods ?? []);
}

export function inferItemRarity(item) {
  if (item?.corrupted && item?.rarity === "rare") return "rare";
  if (typeof item?.rarity === "string" && item.rarity) return item.rarity;
  const mods = getItemMods(item);
  if (mods.length === 0) return "normal";
  if (mods.length === 1) return "magic";
  return "rare";
}

function cloneItemWithMods(item, nextMods, nextRarity) {
  const safeMods = Array.isArray(nextMods) ? nextMods.map((m) => ({ ...m })) : [];
  if (item?.kind === "armor") {
    return {
      ...item,
      rarity: nextRarity,
      armor: {
        ...(item.armor ?? {}),
        mods: safeMods,
      },
    };
  }
  return {
    ...item,
    rarity: nextRarity,
    mods: safeMods,
  };
}

function getLimitsForItem(db, item) {
  const tags = resolveItemTags(db, item);
  if (item?.kind === "armor" || tags.includes("armour")) return ARMOR_MOD_LIMITS;
  return WEAPON_MOD_LIMITS;
}

function rollSingleMagicMod(db, item, existingMods = []) {
  const tags = resolveItemTags(db, item);
  const mergedTags =
    item?.kind === "armor"
      ? (tags.includes("armour") ? tags : ["armour", ...tags])
      : (tags.includes("weapon") ? tags : ["weapon", ...tags]);
  const limits = getLimitsForItem(db, item);
  const { prefixes, suffixes } = getModCounts(existingMods);
  const usedIds = new Set((existingMods ?? []).map((m) => m?.id).filter(Boolean));

  const slots = [];
  if (prefixes < limits.prefixes) slots.push("prefix");
  if (suffixes < limits.suffixes) slots.push("suffix");
  if (slots.length === 0) return null;

  const chosenSlot = slots[Math.floor(Math.random() * slots.length)];
  const pool = getPoolByTags(db, chosenSlot, mergedTags).filter((tpl) => !usedIds.has(tpl.id));
  const [rolled] = rollUniqueFromPool(pool, 1);
  return rolled ?? null;
}

export function transmuteToMagic(db, item) {
  if (!item || typeof item !== "object") return { ok: false, reason: "invalid_item", item };
  if (item.corrupted) return { ok: false, reason: "corrupted", item };
  const currentMods = getItemMods(item);
  const rarity = inferItemRarity(item);
  if (rarity !== "normal" || currentMods.length > 0) {
    return { ok: false, reason: "not_normal", item };
  }
  const rolled = rollSingleMagicMod(db, item, []);
  const nextMods = rolled ? [rolled] : [];
  return { ok: true, item: cloneItemWithMods(item, nextMods, "magic"), mods: nextMods };
}

export function augmentMagicMod(db, item) {
  if (!item || typeof item !== "object") return { ok: false, reason: "invalid_item", item };
  if (item.corrupted) return { ok: false, reason: "corrupted", item };
  const currentMods = getItemMods(item);
  const rarity = inferItemRarity(item);
  if (rarity !== "magic") return { ok: false, reason: "not_magic", item };

  const limits = getLimitsForItem(db, item);
  const { prefixes, suffixes } = getModCounts(currentMods);
  if (prefixes >= limits.prefixes && suffixes >= limits.suffixes) {
    return { ok: false, reason: "full", item };
  }
  const added = rollSingleMagicMod(db, item, currentMods);
  if (!added) return { ok: false, reason: "no_pool", item };
  const nextMods = [...currentMods, added];
  return { ok: true, item: cloneItemWithMods(item, nextMods, "magic"), mods: nextMods };
}

export function alchemyToRare(db, item) {
  if (!item || typeof item !== "object") return { ok: false, reason: "invalid_item", item };
  if (item.corrupted) return { ok: false, reason: "corrupted", item };
  const currentMods = getItemMods(item);
  const rarity = inferItemRarity(item);
  if (rarity !== "normal" || currentMods.length > 0) {
    return { ok: false, reason: "not_normal", item };
  }
  const tags = resolveItemTags(db, item);
  const nextMods =
    item?.kind === "armor" || tags.includes("armour")
      ? rollArmorMods(db, item)
      : rollWeaponMods(db, item);
  return { ok: true, item: cloneItemWithMods(item, nextMods, "rare"), mods: nextMods };
}

export function chaosRerollRare(db, item) {
  if (!item || typeof item !== "object") return { ok: false, reason: "invalid_item", item };
  if (item.corrupted) return { ok: false, reason: "corrupted", item };
  const currentMods = getItemMods(item);
  const rarity = inferItemRarity(item);
  if (rarity !== "rare" && currentMods.length < 2) {
    return { ok: false, reason: "not_rare", item };
  }
  const tags = resolveItemTags(db, item);
  const nextMods =
    item?.kind === "armor" || tags.includes("armour")
      ? rollArmorMods(db, item)
      : rollWeaponMods(db, item);
  return { ok: true, item: cloneItemWithMods(item, nextMods, "rare"), mods: nextMods };
}

export function applyCurrencyCraft(db, item, currencyId) {
  switch (currencyId) {
    case "transmutation":
      return transmuteToMagic(db, item);
    case "augmentation":
      return augmentMagicMod(db, item);
    case "orb_of_alchemy":
      return alchemyToRare(db, item);
    case "chaos_orb":
      return chaosRerollRare(db, item);
    default:
      return { ok: false, reason: "unsupported_currency", item };
  }
}

export function getRarityMeta(mods = []) {
  const safeMods = Array.isArray(mods) ? mods : [];
  const t1Count = safeMods.filter((m) => m?.tier === 1).length;
  if (t1Count >= 2 && safeMods.length >= 3) {
    return { key: "exalted", label: "尊崇稀有" };
  }
  if (safeMods.length >= 2) {
    return { key: "rare", label: "稀有物品" };
  }
  if (safeMods.length === 1) {
    return { key: "magic", label: "魔法物品" };
  }
  return { key: "normal", label: "普通物品" };
}

export function getSlotSummary(mods = [], kind = "weapon") {
  const safeMods = Array.isArray(mods) ? mods : [];
  const p = safeMods.filter((m) => m?.slot === "prefix").length;
  const s = safeMods.filter((m) => m?.slot === "suffix").length;
  const limits = kind === "armor" ? ARMOR_MOD_LIMITS : WEAPON_MOD_LIMITS;
  return `P ${p}/${limits.prefixes} · S ${s}/${limits.suffixes}`;
}

export function getSalvageValue(item) {
  const mods = getItemMods(item);
  const t1Bonus = mods.filter((m) => m?.tier === 1).length;
  return 2 + Math.floor(mods.length / 2) + t1Bonus;
}

export function formatModDesc(mod) {
  if (!mod || typeof mod !== "object") return "";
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
  return mod.name ?? "";
}

export function findModTemplate(DB, mod) {
  if (!mod?.id) return null;
  const pools = [
    ...(DB?.affixes?.prefixes?.weapon ?? []),
    ...(DB?.affixes?.prefixes?.armour ?? []),
    ...(DB?.affixes?.prefixes?.jewellery ?? []),
    ...(DB?.affixes?.suffixes?.weapon ?? []),
    ...(DB?.affixes?.suffixes?.armour ?? []),
    ...(DB?.affixes?.suffixes?.jewellery ?? []),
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