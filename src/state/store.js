export function createInitialState(db) {
  const enemy = db.enemies.monsters[0];
  return {
    version: 1,
    weaponBase: db.items.bases[0],
    weaponMods: [],
    enemyHp: enemy.maxHp,
    enemyMaxHp: enemy.maxHp,
    enemyFireRes: enemy.fireRes,
    logs: ["骨架已載入，可開始洗詞綴與測試。"],
  };
}
