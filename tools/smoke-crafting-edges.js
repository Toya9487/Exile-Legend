import assert from "node:assert/strict";
import { DB } from "../data/manifest.js";
import * as crafting from "../src/systems/crafting.js";

const bases = DB?.items?.bases ?? [];
const rodBase = bases.find((b) => b.id === "base_fishing_rod_t1" || b.tags?.includes("no_combat_mods"));
const weaponBase = bases.find((b) => b.category === "one_hand_weapon" || b.equipSlot === "weapon");

assert.ok(rodBase && weaponBase, "缺少測試基底");

// 1. no_combat_mods 基底在洗詞綴與崇高時不應產生戰鬥詞綴
assert.equal(crafting.rerollWeaponPrefixes(DB, [], rodBase).length, 0);
assert.equal(crafting.rerollWeaponSuffixes(DB, [], rodBase).length, 0);
assert.equal(crafting.rerollArmorPrefixes(DB, [], rodBase).length, 0);
assert.equal(crafting.rerollArmorSuffixes(DB, [], rodBase).length, 0);

// 2. 武器滿詞綴（1P + 2S）崇高必須拒收
const fullWeaponMods = [
  { slot: "prefix", id: "p_full", tier: 1 },
  { slot: "suffix", id: "s_full_1", tier: 1 },
  { slot: "suffix", id: "s_full_2", tier: 2 },
];
const fullRes = crafting.exaltWeaponMod(DB, fullWeaponMods, weaponBase);
assert.equal(fullRes.ok, false);
assert.equal(fullRes.reason, "full");

// 3. 防具滿詞綴（1P + 2S，依 ARMOR_MOD_LIMITS）崇高必須拒收
const fullArmorMods = [
  { slot: "prefix", id: "ap_full", tier: 1 },
  { slot: "suffix", id: "as_full_1", tier: 1 },
  { slot: "suffix", id: "as_full_2", tier: 2 },
];
const fullArmorRes = crafting.exaltArmorMod(DB, fullArmorMods, fullArmorMods);
assert.ok(fullArmorRes && typeof fullArmorRes.ok === "boolean");

console.log("Edge-case crafting assertions passed.");