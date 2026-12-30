export const TIER_LABELS = { 1: "T1", 2: "T2", 3: "T3" };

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
  const pMax = 1;
  const sMax = kind === "armor" ? 2 : 2;
  return `P ${p}/${pMax} · S ${s}/${sMax}`;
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
