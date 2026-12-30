export const CURRENCIES = Object.freeze([
  // 品質類
  { id: "whetstone", name: "磨刀石", category: "quality", target: "weapon", action: "add_quality", implemented: false, desc: "提升武器的品質。" },
  { id: "armour_scrap", name: "護甲片", category: "quality", target: "armour", action: "add_quality", implemented: false, desc: "提升護甲的品質。" },
  { id: "glassblower_bauble", name: "玻璃彈珠", category: "quality", target: "flask", action: "add_quality", implemented: false, desc: "提升藥水的品質。" },
  { id: "gemcutter_prism", name: "寶石匠的稜鏡", category: "quality", target: "skill", action: "add_quality", implemented: false, desc: "提升技能的品質。" },
  { id: "cartographer_chisel", name: "製圖釘", category: "quality", target: "map", action: "add_quality", implemented: false, desc: "提升地圖的品質。" },

  // 特殊類
  { id: "mirror_of_kalandra", name: "卡蘭德的魔鏡", category: "special", target: "equipment", action: "clone_mirrored", implemented: false, desc: "複製 1 件指定裝備，並加上「已複製」標記。" },
  { id: "orb_of_alchemy", name: "點金石", category: "affix", target: "normal", action: "upgrade_normal_to_rare", implemented: true, desc: "將普通物品升級為稀有物品。" },
  { id: "vaal_orb", name: "瓦爾寶珠", category: "special", target: "equipment_non_flask", action: "corrupt", implemented: false, desc: "腐化 1 件裝備（藥劑不可用）：可能無變化但標記已汙染、新增/取代瓦爾固定詞綴、傳奇降為稀有，或重骰全部詞綴；腐化後無法再使用任何通貨。???????" },
  { id: "orb_of_chance", name: "機會石", category: "special", target: "normal", action: "chance_rarity", implemented: false, desc: "隨機將普通物品升級為任意稀有度。" },
  { id: "orb_of_regret", name: "後悔石", category: "special", target: "passive_tree", action: "refund_character_passive", implemented: false, desc: "獲得 1 點角色天賦重置點數。" },
  { id: "orb_of_unmaking", name: "撤銷石", category: "special", target: "atlas_tree", action: "refund_atlas_passive", implemented: false, desc: "獲得 1 點輿圖天賦重置點數。" },
  { id: "ancient_orb", name: "古變石", category: "special", target: "unique", action: "reroll_unique_same_class", implemented: false, desc: "將 1 件傳奇物品轉化為同類型的傳奇物品。" },

  // 詞綴類（基礎與重骰）
  { id: "transmutation", name: "蛻變石", category: "affix", target: "normal", action: "upgrade_normal_to_magic", implemented: true, desc: "將普通物品升級為魔法物品。" },
  { id: "augmentation", name: "增幅石", category: "affix", target: "magic", action: "add_magic_mod", implemented: true, desc: "為魔法物品新增 1 條隨機詞綴。" },
  { id: "alteration", name: "改造石", category: "affix", target: "magic", action: "reroll_magic", implemented: true, desc: "重骰魔法物品的詞綴。" },
  { id: "regal_orb", name: "富豪石", category: "affix", target: "magic", action: "upgrade_magic_to_rare", implemented: false, desc: "將魔法物品升級成稀有物品。" },
  { id: "exalted_orb", name: "崇高石", category: "affix", target: "rare", action: "add_rare_mod", implemented: false, desc: "為稀有物品新增 1 條隨機詞綴。" },
  { id: "chaos_orb", name: "混沌石", category: "affix", target: "rare", action: "reroll_rare", implemented: true, desc: "重骰稀有物品的詞綴。" },
  { id: "divine_orb", name: "神聖石", category: "affix", target: "explicit_mods", action: "reroll_explicit_values", implemented: false, desc: "隨機化前後詞綴的數值。" },
  { id: "blessed_orb", name: "祝福石", category: "affix", target: "implicit_mods", action: "reroll_implicit_values", implemented: false, desc: "隨機化固定詞綴的數值。" },
  { id: "sacred_orb", name: "聖玉", category: "affix", target: "armour", action: "reroll_armour_defences", implemented: false, desc: "隨機化護甲的數值。" },
  { id: "orb_of_annulment", name: "無效石", category: "affix", target: "explicit_mods", action: "remove_random_mod", implemented: false, desc: "隨機移除 1 條前後詞綴。" },
  { id: "orb_of_scouring", name: "重鑄石", category: "affix", target: "item", action: "reset_to_normal", implemented: false, desc: "將物品上的所有屬性刪除，變回普通物品。" },
  { id: "fracturing_orb", name: "破裂石", category: "affix", target: "rare_4plus_mods", action: "fracture_mod", implemented: false, desc: "破裂至少有 4 條詞綴的稀有物品，並鎖定 1 條前後詞綴。" },
  { id: "reroll_suffix", name: "塑界後綴石", category: "affix", target: "item", action: "reroll_suffix", implemented: false, desc: "重骰物品的後綴詞綴（尚未接線）。" },

  // 勢力崇高石
  { id: "crusader_exalted_orb", name: "聖戰君王的崇高石", category: "influence", target: "rare", action: "add_influence_mod", influence: "crusader", implemented: false, desc: "將稀有物品轉化為聖戰君王勢力並加上聖戰君王詞綴。" },
  { id: "redeemer_exalted_orb", name: "救贖者的崇高石", category: "influence", target: "rare", action: "add_influence_mod", influence: "redeemer", implemented: false, desc: "將稀有物品轉化為救贖者勢力並加上救贖者詞綴。" },
  { id: "hunter_exalted_orb", name: "狩獵者的崇高石", category: "influence", target: "rare", action: "add_influence_mod", influence: "hunter", implemented: false, desc: "將稀有物品轉化為狩獵者勢力並加上狩獵者詞綴。" },
  { id: "warlord_exalted_orb", name: "總督軍的崇高石", category: "influence", target: "rare", action: "add_influence_mod", influence: "warlord", implemented: false, desc: "將稀有物品轉化為總督軍勢力並加上總督軍詞綴。" },
  { id: "shaper_exalted_orb", name: "塑界者的崇高石", category: "influence", target: "rare", action: "add_influence_mod", influence: "shaper", implemented: false, desc: "將稀有物品轉化為塑界者勢力並加上塑界者詞綴。" },
  { id: "elder_exalted_orb", name: "異界尊師的崇高石", category: "influence", target: "rare", action: "add_influence_mod", influence: "elder", implemented: false, desc: "將稀有物品轉化為異界尊師勢力並加上異界尊師詞綴。" },

  // 勢力進階
  { id: "awakener_orb", name: "喚醒者之玉", category: "influence", target: "same_slot_pair", action: "awaken_influence", implemented: false, desc: "摧毀裝備 A 並將其勢力嫁接到同部位裝備 B，重骰為雙勢力稀有裝（通常各留 1 條勢力詞綴）。????????" },
  { id: "maven_orb", name: "支配之玉", category: "influence", target: "body_boots_gloves_helmet", action: "elevate_influence_mod", implemented: false, desc: "限身體護甲、鞋子、手套、頭盔：移除 1 條勢力詞綴並升級另 1 條；滿階升為高尚，已高尚則重骰數值。????????" },

  // 暫無功能（異能／衝突／映像迷霧）
  { id: "lesser_eldritch_ember", name: "低階異能灰燼", category: "eldritch", target: "none", action: "none", implemented: false, desc: "暫無功能。" },
  { id: "greater_eldritch_ember", name: "高階異能灰燼", category: "eldritch", target: "none", action: "none", implemented: false, desc: "暫無功能。" },
  { id: "grand_eldritch_ember", name: "宏偉異能灰燼", category: "eldritch", target: "none", action: "none", implemented: false, desc: "暫無功能。" },
  { id: "exceptional_eldritch_ember", name: "卓越異能灰燼", category: "eldritch", target: "none", action: "none", implemented: false, desc: "暫無功能。" },
  { id: "lesser_eldritch_ichor", name: "低階異能靈液", category: "eldritch", target: "none", action: "none", implemented: false, desc: "暫無功能。" },
  { id: "greater_eldritch_ichor", name: "高階異能靈液", category: "eldritch", target: "none", action: "none", implemented: false, desc: "暫無功能。" },
  { id: "grand_eldritch_ichor", name: "宏偉異能靈液", category: "eldritch", target: "none", action: "none", implemented: false, desc: "暫無功能。" },
  { id: "exceptional_eldritch_ichor", name: "卓越異能靈液", category: "eldritch", target: "none", action: "none", implemented: false, desc: "暫無功能。" },
  { id: "orb_of_conflict", name: "衝突寶珠", category: "eldritch", target: "none", action: "none", implemented: false, desc: "暫無功能。" },
  { id: "Reflecting_mist", name: "映像迷霧", category: "special", target: "none", action: "none", implemented: false, desc: "暫無功能。" },
]);

export function getCurrencyById(id) {
  return CURRENCIES.find((c) => c.id === id) ?? null;
}

export function isCurrencyImplemented(currencyOrId) {
  const item = typeof currencyOrId === "string" ? getCurrencyById(currencyOrId) : currencyOrId;
  return Boolean(item && item.implemented === true);
}
