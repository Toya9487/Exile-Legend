function formatModSummary(mod) {
  const parts = [];
  if (mod.flatMin || mod.flatMax) parts.push(`+${mod.flatMin ?? 0}-${mod.flatMax ?? 0}點傷`);
  if (mod.inc) parts.push(`+${Math.round(mod.inc * 100)}% inc`);
  if (mod.more) parts.push(`${Math.round(mod.more * 100)}% more`);
  if (mod.flatCrit) parts.push(`+${(mod.flatCrit * 100).toFixed(1)}%基礎暴率`);
  if (mod.critInc) parts.push(`+${Math.round(mod.critInc * 100)}%暴率inc`);
  if (mod.critMultiFlat) parts.push(`+${Math.round(mod.critMultiFlat * 100)}%暴傷`);
  if (mod.firePen) parts.push(`+${Math.round(mod.firePen * 100)}%火穿`);
  return parts.length ? `${mod.name}（${parts.join(", ")}）` : mod.name;
}

export function renderPanels(container, state, stats) {
  const modText = state.weaponMods.map(formatModSummary).join("、") || "無";
  container.innerHTML = `
    <div>武器基底：${state.weaponBase.name}｜詞綴：${modText}</div>
    <div>均傷預估：${stats.baseDamage.toFixed(1)}｜Inc：${(stats.inc * 100).toFixed(0)}%｜More：x${stats.moreProd.toFixed(2)}</div>
    <div>暴率：${(stats.critChance * 100).toFixed(1)}%｜暴傷：${(stats.critMulti * 100).toFixed(0)}%｜火穿：${(stats.firePen * 100).toFixed(0)}%</div>
    <div>目標血量：${state.enemyHp} / ${state.enemyMaxHp}（火抗 ${(state.enemyFireRes * 100).toFixed(0)}%）</div>
  `;
}
