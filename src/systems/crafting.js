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

const ARMOR_PREFIX_POOL = [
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
];

const ARMOR_SUFFIX_POOL = [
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
];

export const WEAPON_MOD_LIMITS = Object.freeze({ prefixes: 1, suffixes: 2 });
export const ARMOR_MOD_LIMITS = Object.freeze({ prefixes: 1, suffixes: 2 });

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
