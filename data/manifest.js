import { MOD_LIMITS, BASE_RULES } from "../src/systems/rules.js";
import { TIER_LABELS } from "../src/systems/crafting.js";

import { WEAPON_PREFIXES } from "./affixes/prefixes/weapon.js";
import { ARMOUR_PREFIXES } from "./affixes/prefixes/armour.js";
import { JEWELLERY_PREFIXES } from "./affixes/prefixes/jewellery.js";
import { WEAPON_SUFFIXES } from "./affixes/suffixes/weapon.js";
import { ARMOUR_SUFFIXES } from "./affixes/suffixes/armour.js";
import { JEWELLERY_SUFFIXES } from "./affixes/suffixes/jewellery.js";

import { ITEM_BASES } from "./items/bases.js";
import { CURRENCIES } from "./items/currencies.js";
import { UNIQUES } from "./items/uniques.js";

import { ACTIVE_SKILLS } from "./skills/active.js";
import { SUPPORT_SKILLS } from "./skills/supports.js";

import { MONSTERS } from "./enemies/monsters.js";
import { MAPS } from "./enemies/maps.js";

const AFFIX_RULES = Object.freeze({
  maxPrefixes: MOD_LIMITS.weapon.prefixes,
  maxSuffixes: MOD_LIMITS.weapon.suffixes,
  armorMaxPrefixes: MOD_LIMITS.armor.prefixes,
  armorMaxSuffixes: MOD_LIMITS.armor.suffixes,
  tierWeights: MOD_LIMITS.tierWeights,
  tierLabels: TIER_LABELS,
});

export const DB = Object.freeze({
  rules: BASE_RULES,
  modLimits: MOD_LIMITS,
  affixes: Object.freeze({
    rules: AFFIX_RULES,
    tiers: MOD_LIMITS.tierWeights,
    prefixes: Object.freeze({
      weapon: WEAPON_PREFIXES,
      armour: ARMOUR_PREFIXES,
      jewellery: JEWELLERY_PREFIXES,
    }),
    suffixes: Object.freeze({
      weapon: WEAPON_SUFFIXES,
      armour: ARMOUR_SUFFIXES,
      jewellery: JEWELLERY_SUFFIXES,
    }),
  }),
  items: Object.freeze({
    bases: ITEM_BASES,
    currencies: CURRENCIES,
    uniques: UNIQUES,
  }),
  skills: Object.freeze({
    active: ACTIVE_SKILLS,
    supports: SUPPORT_SKILLS,
  }),
  enemies: Object.freeze({
    monsters: MONSTERS,
    maps: MAPS,
  }),
});

export { AFFIX_RULES, MOD_LIMITS, TIER_LABELS };
