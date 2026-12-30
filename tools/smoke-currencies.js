import assert from "node:assert/strict";
import { DB } from "../data/manifest.js";
import { CURRENCIES, getCurrencyById, isCurrencyImplemented } from "../data/items/currencies.js";
import { parseQuotedTerms, renderDescHtml } from "../src/ui/termGlossary.js";

const dbCurrencies = DB?.items?.currencies;

assert.ok(Array.isArray(CURRENCIES) && CURRENCIES.length === 43, "CURRENCIES 數量應為 43");
assert.ok(
  Array.isArray(dbCurrencies) && dbCurrencies.length === CURRENCIES.length,
  "DB.items.currencies 未與 CURRENCIES 對齊"
);

const ids = CURRENCIES.map((c) => c.id);
assert.equal(new Set(ids).size, ids.length, "CURRENCIES 存在重複 ID");

for (const id of ["alteration", "transmutation", "augmentation", "orb_of_alchemy", "chaos_orb"]) {
  assert.equal(isCurrencyImplemented(id), true, `${id} 應為已實裝`);
}
assert.equal(isCurrencyImplemented("reroll_suffix"), false, "塑界後綴石應為未實裝");
assert.equal(isCurrencyImplemented("vaal_orb"), false, "瓦爾寶珠目前應為未實裝");

const awakener = getCurrencyById("awakener_orb");
assert.ok(awakener && typeof awakener.desc === "string", "找不到喚醒者之玉說明");

const quotedCurrencies = CURRENCIES.filter((c) => /["「][^"」]+["」]/.test(c.desc ?? ""));
assert.ok(quotedCurrencies.length > 0, "通貨說明中至少應有一筆包含引號詞彙");

const parsedAny = parseQuotedTerms(quotedCurrencies[0].desc);
assert.ok(parsedAny.some((p) => p.type === "term"), "引號詞彙未被解析");

const vaalOrb = getCurrencyById("vaal_orb");
assert.ok(vaalOrb && typeof vaalOrb.desc === "string", "找不到瓦爾寶珠說明");
const html = renderDescHtml(vaalOrb.desc);
assert.ok(typeof html === "string" && html.length > 0, "renderDescHtml 輸出為空");

const implCount = CURRENCIES.filter((c) => c.implemented === true).length;
console.log(
  `Currency smoke test passed: total=${CURRENCIES.length}, implemented=${implCount}, unimplemented=${CURRENCIES.length - implCount}, quoted=${quotedCurrencies.length}`
);