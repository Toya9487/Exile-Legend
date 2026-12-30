export function computeStats(state) {
  const baseAvg = ((state.weaponBase?.baseMin ?? 5) + (state.weaponBase?.baseMax ?? 10)) / 2;

  const baseCrit = state.weaponBase?.baseCrit ?? 0.06;
  const baseCritMulti = 1.5;

  let flat = 0;
  let inc = 0;
  let moreProd = 1;
  let flatCrit = 0;
  let critInc = 0;
  let critMultiFlat = 0;
  let firePen = 0.1;

  for (const mod of state.weaponMods ?? []) {
    flat += ((mod.flatMin ?? 0) + (mod.flatMax ?? 0)) / 2;
    inc += mod.inc ?? 0;
    if (mod.more) moreProd *= 1 + mod.more;

    flatCrit += mod.flatCrit ?? 0;
    critInc += mod.critInc ?? 0;
    critMultiFlat += mod.critMultiFlat ?? 0;
    firePen += mod.firePen ?? 0;
  }

  const critChance = Math.min(1, (baseCrit + flatCrit) * (1 + critInc));
  const critMulti = baseCritMulti + critMultiFlat;

  return {
    baseDamage: baseAvg + flat,
    inc,
    moreProd,
    critChance,
    critMulti,
    firePen,
  };
}
