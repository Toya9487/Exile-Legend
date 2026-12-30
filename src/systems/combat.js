export function resolveAttack(state, stats) {
  const raw = stats.baseDamage * (1 + stats.inc) * stats.moreProd;
  const mitigated = Math.max(1, Math.round(raw * (1 - (state.enemyFireRes ?? 0))));
  state.enemyHp = Math.max(0, state.enemyHp - mitigated);
  let defeated = false;
  if (state.enemyHp === 0) {
    defeated = true;
    state.enemyHp = state.enemyMaxHp;
  }
  return { mitigated, defeated };
}
