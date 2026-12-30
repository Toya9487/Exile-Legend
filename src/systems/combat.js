export function resolveAttack(state, stats, triggerBus) {
  const isCrit = Math.random() < stats.critChance;
  const critFactor = isCrit ? stats.critMulti : 1;

  const rawDamage =
    stats.baseDamage *
    (1 + Math.max(0, stats.inc)) *
    Math.max(0.1, stats.moreProd) *
    critFactor;

  const effectiveRes = Math.max(
    -0.75,
    Math.min(0.75, (state.enemyFireRes ?? 0) - (stats.firePen ?? 0))
  );

  const mitigated = Math.max(1, Math.round(rawDamage * (1 - effectiveRes)));
  state.enemyHp = Math.max(0, state.enemyHp - mitigated);

  const extraHits = [];
  const recordHit = (label, dmg) => {
    const hitMitigated = Math.max(1, Math.round(dmg * (1 - effectiveRes)));
    state.enemyHp = Math.max(0, state.enemyHp - hitMitigated);
    extraHits.push({ label, mitigated: hitMitigated });
  };

  if (isCrit && triggerBus) {
    triggerBus.emit("OnCrit", { state, stats, recordHit });
  }

  if (triggerBus?.tickTurns) {
    triggerBus.tickTurns(1);
  }

  const defeated = state.enemyHp <= 0;
  let enemyCounter = 0;
  let playerDown = false;

  if (defeated) {
    state.enemyHp = state.enemyMaxHp;
    state.igniteTurns = 0;
    state.igniteDps = 0;
    state.playerHp = Math.min(
      state.playerMaxHp,
      state.playerHp + Math.round(state.playerMaxHp * 0.2)
    );
  } else {
    const armorFireRes = Math.max(0, Math.min(0.75, state.armor?.fireRes ?? 0));
    const baseCounter = state.enemyDamage ?? 10;
    enemyCounter = Math.max(1, Math.round(baseCounter * (1 - armorFireRes)));
    state.playerHp = Math.max(0, state.playerHp - enemyCounter);

    if (state.playerHp <= 0) {
      playerDown = true;
      state.playerHp = state.playerMaxHp;
      state.mana = state.maxMana ?? 50;
      state.igniteTurns = 0;
      state.igniteDps = 0;
    }
  }

  return {
    mitigated,
    defeated,
    isCrit,
    effectiveRes,
    extraHits,
    enemyCounter,
    playerDown,
  };
}
