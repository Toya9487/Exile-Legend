function pickWeighted(list) {
  const total = list.reduce((sum, item) => sum + (item.weight ?? 1), 0);
  let r = Math.random() * total;
  for (const item of list) {
    r -= item.weight ?? 1;
    if (r <= 0) return item;
  }
  return list[0];
}

export function rollWeaponMods(db) {
  return [
    pickWeighted(db.affixes.prefixes.weapon),
    pickWeighted(db.affixes.suffixes.weapon),
  ].filter(Boolean);
}
