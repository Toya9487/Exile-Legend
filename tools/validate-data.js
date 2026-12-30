import { DB } from "../data/manifest.js";
import { MOD_LIMITS } from "../src/systems/rules.js";

function assertUniqueIds(list, label) {
  if (!Array.isArray(list)) {
    throw new Error(`${label} must be an array`);
  }
  const seen = new Set();
  for (const item of list) {
    if (!item || typeof item.id !== "string" || !item.id.trim()) {
      throw new Error(`${label} contains an item with missing id`);
    }
    if (seen.has(item.id)) {
      throw new Error(`Duplicate id in ${label}: ${item.id}`);
    }
    seen.add(item.id);
  }
}

function assertModLimitsConsistent(rules, limits) {
  if (!rules || typeof rules !== "object") {
    throw new Error("DB.affixes.rules is missing");
  }
  if (rules.maxPrefixes !== limits.weapon.prefixes || rules.maxSuffixes !== limits.weapon.suffixes) {
    throw new Error(
      `Affix rule mismatch: DB.affixes.rules (${rules.maxPrefixes}/${rules.maxSuffixes}) !== MOD_LIMITS.weapon (${limits.weapon.prefixes}/${limits.weapon.suffixes})`
    );
  }
}

assertUniqueIds(DB.affixes.prefixes.weapon, "affixes.prefixes.weapon");
assertUniqueIds(DB.affixes.prefixes.armour, "affixes.prefixes.armour");
assertUniqueIds(DB.affixes.prefixes.jewellery, "affixes.prefixes.jewellery");
assertUniqueIds(DB.affixes.suffixes.weapon, "affixes.suffixes.weapon");
assertUniqueIds(DB.affixes.suffixes.jewellery, "affixes.suffixes.jewellery");

assertUniqueIds(DB.items.bases, "items.bases");
assertUniqueIds(DB.items.currencies, "items.currencies");
assertUniqueIds(DB.items.uniques, "items.uniques");

assertUniqueIds(DB.skills.active, "skills.active");
assertUniqueIds(DB.skills.supports, "skills.supports");

assertUniqueIds(DB.enemies.monsters, "enemies.monsters");
assertUniqueIds(DB.enemies.maps, "enemies.maps");

assertModLimitsConsistent(DB.affixes.rules, MOD_LIMITS);

console.log("Data validation passed.");
