export function createInitialState(db) {
  const enemy = db.enemies.monsters[0];
  return {
    version: 1,
    weaponBase: db.items.bases[0],
    weaponMods: [],
    passivePoints: 2,
    allocatedPassives: ["start"],
    playerHp: 100,
    playerMaxHp: 100,
    enemyHp: enemy.maxHp,
    enemyMaxHp: enemy.maxHp,
    enemyFireRes: enemy.fireRes,
    enemyDamage: enemy.damage ?? 12,
    logs: ["骨架已載入，可開始洗詞綴與測試。"],
  };
}
