import { DB } from "../data/manifest.js";
import { ITEM_CATEGORIES, EQUIP_SLOTS, ATTR_COMBOS } from "../data/items/categories.js";

const VALID_CATEGORIES = new Set(Object.keys(ITEM_CATEGORIES));
const VALID_SLOTS = new Set(Object.values(EQUIP_SLOTS));
const VALID_ATTRS = new Set(Object.values(ATTR_COMBOS));

function validateData(db) {
  const errors = [];
  const warnings = [];
  const seenIds = new Map();

  const trackId = (scope, id) => {
    if (!id || typeof id !== "string") {
      errors.push(`[${scope}] 缺少合法字串 id`);
      return;
    }
    if (seenIds.has(id)) {
      errors.push(`[${scope}] 重複 id "${id}"（已存在於 ${seenIds.get(id)}）`);
      return;
    }
    seenIds.set(id, scope);
  };

  // 1. 驗證基底表
  const bases = db?.items?.bases ?? [];
  if (!Array.isArray(bases) || bases.length === 0) {
    errors.push("[items.bases] 基底表為空或不是陣列");
  } else {
    for (const base of bases) {
      trackId("items.bases", base?.id);
      if (!base?.name || typeof base.name !== "string") {
        errors.push(`[base:${base?.id ?? "?"}] 缺少 name`);
      }
      if (!VALID_CATEGORIES.has(base?.category)) {
        errors.push(`[base:${base?.id ?? "?"}] 無效 category: ${base?.category}`);
      }
      if (!VALID_SLOTS.has(base?.equipSlot)) {
        errors.push(`[base:${base?.id ?? "?"}] 無效 equipSlot: ${base?.equipSlot}`);
      }
      if (!VALID_ATTRS.has(base?.attrReq)) {
        errors.push(`[base:${base?.id ?? "?"}] 無效 attrReq: ${base?.attrReq}`);
      }
      if (!Array.isArray(base?.tags) || base.tags.length === 0) {
        errors.push(`[base:${base?.id ?? "?"}] tags 必須是非空陣列`);
      }
      if (base?.tags?.includes("no_combat_mods")) {
        warnings.push(`[base:${base.id}] 標記為 no_combat_mods（跳過戰鬥詞綴池）`);
      }
    }
  }

  // 2. 驗證通貨與傳奇 ID
  for (const cur of db?.items?.currencies ?? []) {
    trackId("items.currencies", cur?.id);
  }
  for (const uniq of db?.items?.uniques ?? []) {
    trackId("items.uniques", uniq?.id);
  }

  // 3. 驗證詞綴池
    const checkAffixSection = (sectionKey, expectedSlot) => {
    const groups = db?.affixes?.[sectionKey] ?? {};
    for (const [poolName, list] of Object.entries(groups)) {
      if (!Array.isArray(list)) {
        errors.push(`[affixes.${sectionKey}.${poolName}] 不是陣列`);
        continue;
      }
      for (const mod of list) {
        trackId(`affixes.${sectionKey}.${poolName}`, mod?.id);
        if (mod?.slot !== expectedSlot) {
          errors.push(`[affix:${mod?.id ?? "?"}] slot 應為 ${expectedSlot}，實際為 ${mod?.slot}`);
        }
        const statKey = mod?.statKey ?? mod?.stat ?? mod?.key;
        if (!statKey || typeof statKey !== "string") {
          errors.push(`[affix:${mod?.id ?? "?"}] 缺少 statKey`);
        }
        const tierSource = mod?.tiers ?? mod?.tierRanges ?? mod?.levels;
        const hasTiers =
          (Array.isArray(tierSource) && tierSource.length > 0) ||
          (tierSource && typeof tierSource === "object" && Object.keys(tierSource).length > 0);
        if (!hasTiers) {
          errors.push(`[affix:${mod?.id ?? "?"}] 缺少 tiers 定義`);
        }
        const tags = Array.isArray(mod?.tags) ? mod.tags : [];
        const excludes = Array.isArray(mod?.excludeTags) ? mod.excludeTags : [];
        const overlap = tags.filter((t) => excludes.includes(t));
        if (overlap.length > 0) {
          errors.push(`[affix:${mod?.id ?? "?"}] tags 與 excludeTags 重疊: ${overlap.join(", ")}`);
        }
      }
    }
  };


  checkAffixSection("prefixes", "prefix");
  checkAffixSection("suffixes", "suffix");

  return { errors, warnings, totalIds: seenIds.size };
}

const result = validateData(DB);

for (const w of result.warnings) {
  console.warn("WARN:", w);
}

if (result.errors.length > 0) {
  console.error(`Data validation failed (${result.errors.length} errors):`);
  for (const e of result.errors) console.error(" -", e);
  process.exit(1);
}

console.log(`Data validation passed. (${result.totalIds} unique IDs checked)`);
