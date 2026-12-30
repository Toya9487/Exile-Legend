import { ITEM_CATEGORIES, EQUIP_SLOTS } from "./categories.js";

function createDefaultBaseStats(categoryId, subCategoryId, tags) {
  if (categoryId === "one_hand_weapon" || categoryId === "two_hand_weapon") {
    if (tags.includes("fishing")) {
      return {
        implicitMods: [],
        baseStats: {
          attackSpeed: 1.0,
          fishingPower: 10,
        },
      };
    }

    const isTwoHand = categoryId === "two_hand_weapon";
    const isCaster = tags.includes("caster") && !tags.includes("attack");
    return {
      implicitMods: [],
      baseStats: {
        minPhysDmg: isCaster ? 4 : isTwoHand ? 24 : 12,
        maxPhysDmg: isCaster ? 9 : isTwoHand ? 44 : 22,
        attackSpeed: isTwoHand ? 1.25 : 1.45,
        critChance: subCategoryId.includes("dagger") ? 0.08 : 0.05,
      },
    };
  }

  if (categoryId === "accessory") {
    if (subCategoryId === "belt") {
      return { implicitMods: [], baseStats: { life: 25 } };
    }
    if (subCategoryId === "ring") {
      return { implicitMods: [], baseStats: { accuracy: 40 } };
    }
    return { implicitMods: [], baseStats: { allAttributes: 6 } };
  }

  if (tags.includes("quiver")) {
    return {
      implicitMods: [],
      baseStats: {
        projectileDmgPct: 0.1,
        accuracy: 50,
      },
    };
  }

  const baseStats = {};
  if (tags.includes("str")) baseStats.armour = tags.includes("shield") ? 90 : 65;
  if (tags.includes("dex")) baseStats.evasion = tags.includes("shield") ? 90 : 65;
  if (tags.includes("int")) baseStats.energyShield = tags.includes("shield") ? 35 : 24;

  if (categoryId === "body_armour") {
    for (const k of Object.keys(baseStats)) baseStats[k] = Math.round(baseStats[k] * 1.6);
  } else if (categoryId === "helmet" || categoryId === "gloves" || categoryId === "boots") {
    for (const k of Object.keys(baseStats)) baseStats[k] = Math.round(baseStats[k] * 0.9);
  }

  return {
    implicitMods: [],
    baseStats,
  };
}

function buildRepresentativeBases() {
  const bases = [];

  for (const category of Object.values(ITEM_CATEGORIES)) {
    for (const sub of category.subCategories) {
      const equipSlot = sub.equipSlot ?? category.equipSlot ?? EQUIP_SLOTS.weapon;
      const tags = Array.from(
        new Set([
          ...(category.baseTags ?? []),
          ...(sub.tags ?? []),
          sub.id,
        ])
      );
      const { implicitMods, baseStats } = createDefaultBaseStats(category.id, sub.id, tags);

      bases.push({
        id: `base_${sub.id}_t1`,
        name: sub.label,
        category: category.id,
        subCategory: sub.id,
        equipSlot,
        twoHanded: Boolean(category.twoHanded),
        attrReq: sub.defaultAttr,
        tier: 1,
        tags,
        implicitMods,
        baseStats,
      });
    }
  }

  return Object.freeze(bases);
}

export const ITEM_BASES = buildRepresentativeBases();

export function getItemBaseById(baseId) {
  return ITEM_BASES.find((b) => b.id === baseId) ?? null;
}

export function getBasesByEquipSlot(equipSlot) {
  return ITEM_BASES.filter((b) => b.equipSlot === equipSlot);
}
