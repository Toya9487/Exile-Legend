export function computeStats(state, options = {}) {
  const base = state?.weaponBase ?? {
    baseMin: 10,
    baseMax: 16,
    baseCrit: 0.06,
  };

  let flatMinAdd = 0;
  let flatMaxAdd = 0;
  let inc = 0;
  let moreProd = 1;
  let flatCrit = 0;
  let critInc = 0;
  let critMultiFlat = 0;
  let firePen = 0;

  for (const mod of state?.weaponMods ?? []) {
    if (typeof mod.flatMin === "number") flatMinAdd += mod.flatMin;
    if (typeof mod.flatMax === "number") flatMaxAdd += mod.flatMax;
    if (typeof mod.inc === "number") inc += mod.inc;
    if (typeof mod.more === "number") moreProd *= 1 + mod.more;
    if (typeof mod.flatCrit === "number") flatCrit += mod.flatCrit;
    if (typeof mod.critInc === "number") critInc += mod.critInc;
    if (typeof mod.critMultiFlat === "number") critMultiFlat += mod.critMultiFlat;
    if (typeof mod.firePen === "number") firePen += mod.firePen;
  }

  const passiveInc = Number(options.passiveInc ?? 0);
  const linkMore = Number(options.linkMore ?? 1);
  const armorLife = Math.max(0, Number(state?.armor?.life ?? 0));
  const armorFireRes = Math.max(0, Math.min(0.75, Number(state?.armor?.fireRes ?? 0)));
  const baseMaxHp = Math.max(100, Number(state?.baseMaxHp ?? 100));
  const maxHp = baseMaxHp + armorLife;

  const minDmg = Math.max(0, (base.baseMin ?? 0) + flatMinAdd);
  const maxDmg = Math.max(minDmg, (base.baseMax ?? 0) + flatMaxAdd);
  const baseDamage = (minDmg + maxDmg) / 2;

  const baseCrit = base.baseCrit ?? 0.06;
  const critChance = Math.max(0, Math.min(1, (baseCrit + flatCrit) * (1 + critInc)));

  const baseCritMulti = 1.5;
  const critMulti = Math.max(1, baseCritMulti + critMultiFlat);

  const totalInc = inc + passiveInc;
  const totalMoreProd = moreProd * Math.max(0.1, linkMore);

  return {
    minDmg,
    maxDmg,
    baseDamage,
    inc: totalInc,
    moreProd: totalMoreProd,
    critChance,
    critMulti,
    firePen,
    armorLife,
    armorFireRes,
    maxHp,
  };
}
