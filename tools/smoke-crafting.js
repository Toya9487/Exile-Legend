import assert from "node:assert/strict";
import { DB } from "../data/manifest.js";
import {
  applyCurrencyCraft,
  getItemMods,
  inferItemRarity,
} from "../src/systems/crafting.js";

const baseWeapon = {
  uid: "test_wp_1",
  kind: "weapon",
  name: "測試法杖",
  base: { id: "wand_base", name: "枯木法杖", baseMin: 10, baseMax: 16, baseCrit: 0.06 },
  mods: [],
  locked: false,
  faction: null,
};

const r1 = applyCurrencyCraft(DB, baseWeapon, "transmutation");
assert.equal(r1.ok, true, "蛻變石應成功升級普通武器");
assert.equal(inferItemRarity(r1.item), "magic");
assert.equal(getItemMods(r1.item).length, 1);

const badAug = applyCurrencyCraft(DB, baseWeapon, "augmentation");
assert.equal(badAug.ok, false, "普通武器不可直接使用增幅石");

const r2 = applyCurrencyCraft(DB, r1.item, "augmentation");
assert.equal(r2.ok, true, "增幅石應為魔法武器補詞綴");
assert.equal(getItemMods(r2.item).length, 2);

const r3 = applyCurrencyCraft(DB, baseWeapon, "orb_of_alchemy");
assert.equal(r3.ok, true, "點金石應升級普通武器為稀有");
assert.equal(inferItemRarity(r3.item), "rare");
assert.ok(getItemMods(r3.item).length >= 2);

const r4 = applyCurrencyCraft(DB, r3.item, "chaos_orb");
assert.equal(r4.ok, true, "混沌石應重骰稀有武器");
assert.equal(inferItemRarity(r4.item), "rare");

const corrupted = { ...r3.item, corrupted: true };
const r5 = applyCurrencyCraft(DB, corrupted, "chaos_orb");
assert.equal(r5.ok, false, "已腐化物品不可使用混沌石");

console.log("Currency craft smoke test passed.");
