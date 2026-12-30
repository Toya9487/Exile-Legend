export function computeStats(state) {
  const baseAvg = ((state.weaponBase?.baseMin ?? 5) + (state.weaponBase?.baseMax ?? 10)) / 2;
  let flat = 0, inc = 0, moreProd = 1;
  for (const mod of state.weaponMods) {
    flat += ((mod.flatMin ?? 0) + (mod.flatMax ?? 0)) / 2;
    inc += mod.inc ?? 0;
    if (mod.more) moreProd *= 1 + mod.more;
  }
  return { baseDamage: baseAvg + flat, inc, moreProd };
}
