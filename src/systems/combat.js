export function applyDamage(state, rawDamage) {
  const mitigated = Math.max(1, Math.round(rawDamage));
  state.enemyHp = Math.max(0, state.enemyHp - mitigated);
  let defeated = false;
  if (state.enemyHp === 0) {
    defeated = true;
    state.enemyHp = state.enemyMaxHp;
  }
  return { mitigated, defeated };
}

export function resolveAttack(state, stats, triggerBus = null) {
  triggerBus?.tickTurns(1);

  let dmg = stats.baseDamage * (1 + stats.inc) * stats.moreProd;

  const isCrit = Math.random() < stats.critChance;
  if (isCrit) {
    dmg *= stats.critMulti;
  }

  const effectiveRes = (state.enemyFireRes ?? 0) - (stats.firePen ?? 0);
  const mainHit = applyDamage(state, dmg * (1 - effectiveRes));

  const extraHits = [];
  if (isCrit && triggerBus) {
    triggerBus.emit("OnCrit", {
      state,
      stats,
      effectiveRes,
      recordHit(label, rawDamage) {
        const res = applyDamage(state, rawDamage * (1 - effectiveRes));
        extraHits.push({ label, ...res });
      },
    });
  }

  const defeated = mainHit.defeated || extraHits.some((h) => h.defeated);

  let enemyCounter = 0;
  let playerDown = false;

  if (defeated) {
    state.enemyHp = state.enemyMaxHp;
    const heal = Math.max(1, Math.round((state.playerMaxHp ?? 100) * 0.2));
    state.playerHp = Math.min(state.playerMaxHp ?? 100, (state.playerHp ?? 100) + heal);
  } else {
    enemyCounter = Math.max(1, Math.round(state.enemyDamage ?? 12));
    state.playerHp = Math.max(0, (state.playerHp ?? 100) - enemyCounter);
    if (state.playerHp === 0) {
      playerDown = true;
      state.playerHp = state.playerMaxHp ?? 100;
    }
  }

  return {
    mitigated: mainHit.mitigated,
    defeated,
    isCrit,
    effectiveRes,
    extraHits,
    enemyCounter,
    playerDown,
  };
}
