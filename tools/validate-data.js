import { DB } from "../data/manifest.js";

const ids = new Set();
const groups = [
  ...DB.affixes.prefixes.weapon,
  ...DB.affixes.prefixes.armour,
  ...DB.affixes.prefixes.jewellery,
  ...DB.affixes.suffixes.weapon,
  ...DB.affixes.suffixes.jewellery,
  ...DB.items.bases,
  ...DB.skills.active,
  ...DB.enemies.monsters,
];

for (const item of groups) {
  if (!item?.id) throw new Error("發現缺少 id 的資料列");
  if (ids.has(item.id)) throw new Error(`重複的 id: ${item.id}`);
  ids.add(item.id);
}
console.log(`檢查通過，共驗證 ${ids.size} 筆資料。`);
