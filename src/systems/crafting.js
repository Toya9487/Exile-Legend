function pickWeighted(list) {
  const total = list.reduce((sum, item) => sum + (item.weight ?? 1), 0);
  let r = Math.random() * total;
  for (const item of list) {
    r -= item.weight ?? 1;
    if (r <= 0) return item;
  }
  return list[0];
}

function randomInRange(min, max, decimals = 3) {
  const raw = min + Math.random() * (max - min);
  return Number(raw.toFixed(decimals));
}

function instantiateMod(template) {
  if (!template.tiers || !template.statKey) {
    return { ...template };
  }
  const pickedTier = pickWeighted(template.tiers);
  const rolledValue = randomInRange(pickedTier.min, pickedTier.max, 3);
  return {
    id: template.id,
    slot: template.slot,
    name: template.name,
    tags: template.tags,
    tier: pickedTier.tier,
    [template.statKey]: rolledValue,
  };
}

function rollUniqueFromPool(pool, count) {
  const available = [...pool];
  const picked = [];
  for (let i = 0; i < count && available.length > 0; i += 1) {
    const chosen = pickWeighted(available);
    picked.push(instantiateMod(chosen));
    const idx = available.findIndex((item) => item.id === chosen.id);
    if (idx !== -1) available.splice(idx, 1);
  }
  return picked;
}

export function rollWeaponMods(db) {
  const prefixes = rollUniqueFromPool(db.affixes.prefixes.weapon, 1);
  const suffixes = rollUniqueFromPool(db.affixes.suffixes.weapon, 2);
  return [...prefixes, ...suffixes].filter(Boolean);
}

export function rerollWeaponSuffixes(db, currentMods = []) {
  const keptPrefixes = currentMods.filter((m) => m.slot === "prefix");
  const nextSuffixes = rollUniqueFromPool(db.affixes.suffixes.weapon, 2);
  return [...keptPrefixes, ...nextSuffixes].filter(Boolean);
}
