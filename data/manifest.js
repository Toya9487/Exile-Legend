import { TIER_RULES } from "./affixes/tiers.js";
import { WEAPON_PREFIXES } from "./affixes/prefixes/weapon.js";
import { ARMOUR_PREFIXES } from "./affixes/prefixes/armour.js";
import { JEWELLERY_PREFIXES } from "./affixes/prefixes/jewellery.js";
import { WEAPON_SUFFIXES } from "./affixes/suffixes/weapon.js";
import { JEWELLERY_SUFFIXES } from "./affixes/suffixes/jewellery.js";
import { ITEM_BASES } from "./items/bases.js";
import { CURRENCIES } from "./items/currencies.js";
import { UNIQUES } from "./items/uniques.js";
import { ACTIVE_SKILLS } from "./skills/active.js";
import { SUPPORT_SKILLS } from "./skills/supports.js";
import { MONSTERS } from "./enemies/monsters.js";
import { MAPS } from "./enemies/maps.js";

export const DB = {
  affixes: {
    rules: TIER_RULES,
    prefixes: { weapon: WEAPON_PREFIXES, armour: ARMOUR_PREFIXES, jewellery: JEWELLERY_PREFIXES },
    suffixes: { weapon: WEAPON_SUFFIXES, jewellery: JEWELLERY_SUFFIXES },
  },
  items: { bases: ITEM_BASES, currencies: CURRENCIES, uniques: UNIQUES },
  skills: { active: ACTIVE_SKILLS, supports: SUPPORT_SKILLS },
  enemies: { monsters: MONSTERS, maps: MAPS },
};
